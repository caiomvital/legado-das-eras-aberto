"""Comando único: modela no Blender, renderiza as quatro direções e monta os arquivos finais.

    python tools/art/gerar.py padaria            (tudo)
    python tools/art/gerar.py padaria --so-pixel (reaproveita os passes brutos)
    python tools/art/gerar.py padaria --ppu 20   (variante de densidade)
"""
import argparse
import ctypes
import importlib
import json
import os
import subprocess
import sys
import tempfile
import time
from ctypes import wintypes
from pathlib import Path

from PIL import Image

RAIZ = Path(__file__).resolve().parent
sys.path.insert(0, str(RAIZ))
from rendering import integracao, pixelar  # noqa: E402

BLENDER = os.environ.get("BLENDER", r"C:\Program Files\Blender Foundation\Blender 5.3\blender.exe")
NOMES = {"se": "SE (frente e empena da placa)", "ne": "NE", "no": "NO (fundos)", "so": "SO"}


def pico_de_memoria(processo):
    """Pico do conjunto de trabalho do Blender, em MB (só Windows)."""
    if os.name != "nt":
        return None

    class Contadores(ctypes.Structure):
        _fields_ = [("cb", wintypes.DWORD), ("faltas", wintypes.DWORD)] + [
            (n, ctypes.c_size_t) for n in ("pico", "atual", "a", "b", "c", "d", "e", "f")]

    c = Contadores()
    c.cb = ctypes.sizeof(c)
    ok = ctypes.windll.psapi.GetProcessMemoryInfo(wintypes.HANDLE(int(processo._handle)), ctypes.byref(c), c.cb)
    return round(c.pico / 1048576) if ok else None


def config(asset, ppu, brutos, blend, quadros):
    cfg = json.loads((RAIZ / "config" / "pipeline.json").read_text(encoding="utf-8"))
    ficha = importlib.import_module("buildings." + asset).FICHA
    cfg.update({k: ficha[k] for k in ("tela", "ancora") if k in ficha})
    escala = ppu / cfg["ppu"]
    par = lambda v: [int(round(v[0] * escala / 8)) * 8, int(round(v[1] * escala / 8)) * 8]
    cfg.update(asset=asset, ppu=ppu, tela=par(cfg["tela"]), ancora_px=par(cfg["ancora"]),
               superamostragem=cfg["amostragem"]["superamostragem"], reducao=cfg["amostragem"]["reducao"],
               brutos=str(brutos), blend=str(blend) if blend else None, giro_quadros=quadros)
    return cfg


def renderizar(cfg, registro):
    with tempfile.NamedTemporaryFile("w", suffix=".json", delete=False, encoding="utf-8") as f:
        json.dump(cfg, f)
    inicio = time.time()
    with open(registro, "w", encoding="utf-8") as log:
        p = subprocess.Popen([BLENDER, "--background", "--factory-startup", "--threads", "4",
                              "--python-exit-code", "1", "--python", str(RAIZ / "rendering" / "render.py"), "--", f.name],
                             stdout=log, stderr=subprocess.STDOUT)
        p.wait()
        memoria = pico_de_memoria(p)
    os.unlink(f.name)
    if p.returncode:
        sys.exit(Path(registro).read_text(encoding="utf-8", errors="replace")[-4000:])
    return round(time.time() - inicio, 1), memoria


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("asset")
    ap.add_argument("--ppu", type=int, default=None)
    ap.add_argument("--so-pixel", action="store_true")
    ap.add_argument("--giro", type=int, default=24, help="quadros da prévia de rotação (0 = sem)")
    args = ap.parse_args()

    base = json.loads((RAIZ / "config" / "pipeline.json").read_text(encoding="utf-8"))
    ppu = args.ppu or base["ppu"]
    variante = ppu != base["ppu"]
    saida = RAIZ / "output" / args.asset / (f"variantes/ppu{ppu}" if variante else "")
    brutos = saida / "brutos"
    brutos.mkdir(parents=True, exist_ok=True)
    blend = None if variante else saida / f"{args.asset}.blend"
    cfg = config(args.asset, ppu, brutos, blend, 0 if variante else args.giro)

    tempo_blender, memoria = (None, None) if args.so_pixel else renderizar(cfg, saida / "blender.log")
    inicio = time.time()
    info = json.loads((brutos / "info.json").read_text(encoding="utf-8"))
    paleta = pixelar.Paleta(RAIZ / "config" / "palette.json")
    grupos = info["grupos"]
    imagens, orfaos, relevos, fechadas = {}, {}, {}, {}

    def hachura_sobe(nome):
        """Cumeeira descendo na tela pede sulcos subindo, e vice-versa (por eixo da cumeeira)."""
        d = info["direcoes"][nome]
        sobe = {}
        for eixo in ("x", "z"):
            p = d["pontos"]["eixo_" + eixo]
            sobe[eixo] = (p[0] - d["ancora"][0]) * (p[1] - d["ancora"][1]) > 0
        return sobe

    for nome in cfg["direcoes"]:
        img, indices, prof, n = pixelar.processar(brutos, nome, grupos, paleta, cfg, subindo=hachura_sobe(nome))
        imagens[nome], orfaos[nome] = img, n
        img.save(saida / f"{args.asset}_{nome}.png", optimize=True)
        if (brutos / f"{nome}_fechada.png").exists() and info["ficha"].get("integracao", {}).get("fecha", True):
            fechadas[nome] = pixelar.fechado(brutos, nome, indices, paleta, cfg)
            fechadas[nome].save(saida / f"{args.asset}_{nome}_fechada.png", optimize=True)

        meia_w, meia_d = info["ficha"]["largura"] / 2, info["ficha"]["fundo"] / 2
        if cfg["direcoes"][nome] % 2:
            meia_w, meia_d = meia_d, meia_w
        pixelar.sombra(cfg["tela"], cfg["ancora_px"], ppu, cfg["camera"], meia_w, meia_d,
                       cfg["sombra"]["deslocamento"]).save(saida / f"{args.asset}_{nome}_sombra.png")
        # profundidade relativa à âncora, para o jogo poder ocultar quem passa atrás
        relevos[nome] = integracao.relevo_16(img, prof)
        Image.fromarray(relevos[nome]).save(saida / f"{args.asset}_{nome}_prof.png")

    L, A = cfg["tela"]
    folha = Image.new("RGBA", (L * 2, A * 2), (0, 0, 0, 0))
    for k, nome in enumerate(("se", "so", "ne", "no")):
        folha.paste(imagens[nome], ((k % 2) * L, (k // 2) * A))
    folha.save(saida / f"{args.asset}_folha_2x2.png")

    previa = Image.new("RGB", (L * 4, A), (92, 200, 74))
    for k, nome in enumerate(("se", "ne", "no", "so")):
        previa.paste(imagens[nome], (k * L, 0), imagens[nome])
    previa.resize((L * 16, A * 4), Image.NEAREST).save(saida / f"{args.asset}_previa.png")

    def quadro(img):
        fundo = Image.new("RGB", (L, A), (92, 200, 74))
        fundo.paste(img, (0, 0), img)
        return fundo.resize((L * 3, A * 3), Image.NEAREST)

    if cfg["giro_quadros"]:
        seq = [quadro(pixelar.processar(brutos, f"giro_{i:02d}", grupos, paleta, cfg, subindo=hachura_sobe(f"giro_{i:02d}"))[0]) for i in range(cfg["giro_quadros"])]
        seq[0].save(saida / f"{args.asset}_rotacao.gif", save_all=True, append_images=seq[1:], duration=110, loop=0)
    quatro = [quadro(imagens[n]) for n in ("se", "ne", "no", "so")]
    quatro[0].save(saida / f"{args.asset}_quatro_direcoes.gif", save_all=True, append_images=quatro[1:], duration=900, loop=0)

    cores = sorted({"#%02x%02x%02x" % c[:3] for img in imagens.values() for _, c in img.getcolors(100000) if c[3]})
    meta = {
        "id": args.asset,
        "nome": info["ficha"]["nome"],
        "status": info["ficha"].get("status", "PROPOSTO: produção autorizada, visual ainda não visto por Caio"),
        "base_celulas": info["ficha"].get("base"),
        "tela_px": cfg["tela"],
        "ancora_px": cfg["ancora_px"],
        "ancora_significado": "centro do lote, no chão (x + w/2, 0, z + d/2)",
        "ppu": ppu,
        "losango_1x1_px": [round(ppu * 2 ** 0.5, 2), round(ppu * 2 ** 0.5 * 0.6691, 2)],
        "lote_celulas": info["ficha"]["lote"],
        "porta": info["ficha"]["porta"],
        "camera": cfg["camera"],
        "direcoes": {n: {"arquivo": f"{args.asset}_{n}.png", "rotacoes_da_camera": t, "guinada_graus": 45 + 90 * t,
                         "pontos_px": info["direcoes"][n]["pontos"]} for n, t in cfg["direcoes"].items()},
        "profundidade": "PNG 16 bits: 32768 = plano da âncora; 1000 = 1 célula ao longo da vista; 0 = vazio",
        "semente": info["ficha"]["semente"],
        "paleta_usada": cores,
        "geracao": {"blender": info["blender"], "poligonos": info["faces"], "segundos_blender": tempo_blender,
                    "pico_memoria_blender_mb": memoria, "segundos_pixel": round(time.time() - inicio, 1),
                    "pixels_orfaos_por_direcao": orfaos},
    }
    antigo = saida / f"{args.asset}.json"
    if args.so_pixel and antigo.exists():
        g = json.loads(antigo.read_text(encoding="utf-8"))["geracao"]
        meta["geracao"]["segundos_blender"] = g["segundos_blender"]
        meta["geracao"]["pico_memoria_blender_mb"] = g["pico_memoria_blender_mb"]
    antigo.write_text(json.dumps(meta, indent=2, ensure_ascii=False), encoding="utf-8")
    print(json.dumps(meta["geracao"]), "cores:", len(cores))

    if not variante:
        integracao.exportar(saida, args.asset, cfg, info, imagens, relevos, fechadas)

    if not variante and not info["ficha"].get("amostra"):
        from validation import validar, comparativo
        ok = validar.validar(args.asset)
        if args.asset == "padaria":
            comparativo.gerar(args.asset)
        if not ok:
            sys.exit(1)


if __name__ == "__main__":
    main()
