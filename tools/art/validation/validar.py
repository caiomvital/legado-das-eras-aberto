"""Confere por script: tamanho, alfa binário, paleta, âncora e correspondência das direções."""
import json
import math
import sys
from pathlib import Path

import numpy as np
from PIL import Image

RAIZ = Path(__file__).resolve().parents[1]


def blocos_png(caminho):
    dados, i, nomes = caminho.read_bytes(), 8, []
    while i < len(dados):
        nomes.append(dados[i + 4:i + 8].decode("ascii"))
        i += 12 + int.from_bytes(dados[i:i + 4], "big")
    return nomes


def validar_integracao(saida, asset, meta, cores, confere):
    pasta = saida / "integracao"
    ficha = json.loads((pasta / f"{asset}_integracao.json").read_text(encoding="utf-8"))
    L, A = ficha["tela"]
    atlas = Image.open(pasta / f"{asset}_atlas.png")
    relevo = Image.open(pasta / f"{asset}_relevo.png")
    confere(atlas.mode == "RGBA" and atlas.size == (2 * L, 2 * A), f"atlas {atlas.mode} {atlas.size}")
    confere(relevo.mode == "RGB" and relevo.size == atlas.size, f"relevo {relevo.mode} {relevo.size}, sem alfa")
    extras = set(blocos_png(pasta / f"{asset}_relevo.png")) - {"IHDR", "IDAT", "IEND"}
    confere(not extras, f"relevo sem perfil de cor nem gama (blocos extras: {sorted(extras) or 'nenhum'})")
    a, r = np.array(atlas), np.array(relevo).astype(np.int32)
    v = r[..., 0] * 256 + r[..., 1]
    opaco = a[..., 3] == 255
    confere(set(np.unique(a[..., 3])) <= {0, 255}, "atlas com alfa 0 ou 255")
    confere({tuple(c) for c in a[opaco][:, :3].tolist()} <= cores, "atlas só com cores da paleta")
    confere(bool((opaco == (v != 0)).all()), f"cobertura do relevo = cobertura do atlas ({int(opaco.sum())} px)")
    confere(int(r[..., 2].max()) == 0, "canal B do relevo zerado")
    rel = (v[opaco] - 32768) / 1000
    confere(rel.min() > -7 and rel.max() < 4, f"profundidade plausível: {rel.min():.2f} a {rel.max():.2f} células da âncora")
    # entre vizinhos opacos, um salto de mais de 3 células denunciaria valor inventado
    salto = 0.0
    for eixo in (0, 1):
        par = opaco & np.roll(opaco, 1, eixo)
        salto = max(salto, float(np.abs(v - np.roll(v, 1, eixo))[par].max()) / 1000)
    # a capa da chaminé sobre o telhado atrás dá cerca de 3 células
    confere(salto < 4, f"maior salto entre vizinhos: {salto:.2f} células")
    confere(ficha["ancora"] == meta["ancora_px"] and ficha["ppu"] == meta["ppu"], "âncora e ppu iguais aos do asset")
    noite = pasta / f"{asset}_fechada_atlas.png"
    if noite.exists():
        f = np.array(Image.open(noite).convert("RGBA"))
        confere(f.shape == a.shape and bool((f[..., 3] == a[..., 3]).all()), "atlas fechado com alfa idêntico, pixel a pixel")
        confere({tuple(c) for c in f[f[..., 3] == 255][:, :3].tolist()} <= cores, "atlas fechado só com cores da paleta")
        muda = int((f != a).any(-1).sum())
        confere(muda > 0, f"atlas fechado difere do aberto em {muda} px")
    for chave in ("sombra", "topo_aviso"):
        confere(chave in ficha, f"integração traz {chave}")
    for nome, (x, y) in ficha["posicoes_no_atlas"].items():
        solto = np.array(Image.open(saida / f"{asset}_{nome}.png").convert("RGBA"))
        confere(bool((a[y:y + A, x:x + L] == solto).all()), f"atlas[{nome}] em ({x},{y}) igual ao PNG solto")


def validar(asset):
    saida = RAIZ / "output" / asset
    meta = json.loads((saida / f"{asset}.json").read_text(encoding="utf-8"))
    paleta = json.loads((RAIZ / "config" / "palette.json").read_text(encoding="utf-8"))
    cores = {tuple(int(h[i:i + 2], 16) for i in (1, 3, 5)) for h in paleta["cores"].values()}
    medidas_jogo = saida / "jogo" / "medidas.json"
    jogo = json.loads(medidas_jogo.read_text(encoding="utf-8")) if medidas_jogo.exists() else None
    falhas, linhas = [], []

    def confere(ok, texto):
        linhas.append(("ok    " if ok else "FALHA ") + texto)
        if not ok:
            falhas.append(texto)

    ax, ay = meta["ancora_px"]
    ppu = meta["ppu"]
    inc = math.radians(meta["camera"]["inclinacao_graus"])
    for nome, d in meta["direcoes"].items():
        a = np.array(Image.open(saida / d["arquivo"]).convert("RGBA"))
        confere(list(a.shape[1::-1]) == meta["tela_px"], f"{nome}: tela {a.shape[1]}x{a.shape[0]}")
        confere(set(np.unique(a[..., 3])) <= {0, 255}, f"{nome}: alfa binário {sorted(set(np.unique(a[..., 3]).tolist()))}")
        usadas = {tuple(c) for c in a[a[..., 3] == 255][:, :3].tolist()}
        confere(usadas <= cores, f"{nome}: {len(usadas)} cores, todas da paleta")
        ys, xs = np.nonzero(a[..., 3])
        confere(xs.min() > 0 and ys.min() > 0 and xs.max() < a.shape[1] - 1 and ys.max() < a.shape[0] - 1,
                f"{nome}: nada cortado na borda (caixa {xs.min()},{ys.min()}-{xs.max()},{ys.max()})")

        # eixos do modelo na tela contra a fórmula da câmera do jogo (camera-math.ts + inclinação)
        yaw = math.radians(d["guinada_graus"])
        for eixo, (x, z) in (("eixo_x", (1, 0)), ("eixo_z", (0, 1))):
            esperado = (ax + ppu * (x * math.cos(yaw) - z * math.sin(yaw)),
                        ay - ppu * (-x * math.sin(yaw) - z * math.cos(yaw)) * math.sin(inc))
            visto = d["pontos_px"][eixo]
            erro = math.dist(esperado, visto)
            confere(erro < 0.1, f"{nome}: {eixo} na tela {visto} = fórmula do jogo (erro {erro:.3f} px)")
            if jogo and nome in jogo:
                m = jogo[nome]
                chave = "umX" if eixo == "eixo_x" else "umZ"
                medido = (m[chave]["x"] - m["origem"]["x"], m[chave]["y"] - m["origem"]["y"])
                modelo = (visto[0] - ax, visto[1] - ay)
                confere(math.dist(medido, modelo) < 0.15, f"{nome}: {eixo} igual ao medido no jogo rodando ({medido[0]:.2f}, {medido[1]:.2f})")

        # âncora no terreno: o ponto mais baixo da base precisa bater com o canto do corpo
        w, p = meta.get("base_celulas") or (meta["lote_celulas"][0] - 0.3, meta["lote_celulas"][1] - 0.3)
        cantos = []
        for x, z in ((-w / 2, -p / 2), (w / 2, -p / 2), (w / 2, p / 2), (-w / 2, p / 2)):
            cantos.append((ax + ppu * (x * math.cos(yaw) - z * math.sin(yaw)),
                           ay + ppu * (x * math.sin(yaw) + z * math.cos(yaw)) * math.sin(inc)))
        cx, cy = max(cantos, key=lambda c: c[1])
        faixa = a[:, max(0, int(cx) - 3):int(cx) + 4, 3]
        base = int(np.nonzero(faixa.any(1))[0].max()) + 1
        confere(abs(base - cy) <= 3, f"{nome}: quina da frente no chão em y={base} (geometria: {cy:.1f})")

    validar_integracao(saida, asset, meta, cores, confere)

    (saida / "validacao.txt").write_text("\n".join(linhas) + "\n", encoding="utf-8")
    print(f"validação: {len(linhas) - len(falhas)}/{len(linhas)} ok")
    for f in falhas:
        print("  FALHA", f)
    return not falhas


if __name__ == "__main__":
    sys.exit(0 if validar(sys.argv[1] if len(sys.argv) > 1 else "padaria") else 1)
