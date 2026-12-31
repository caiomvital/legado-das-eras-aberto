"""Ícones novos por troca de cor dos que já existem: `python tools/art/icones/variar.py`. Pode rodar de novo sem duplicar."""
import colorsys, json, pathlib
from PIL import Image

PASTA = pathlib.Path(__file__).resolve().parents[3] / "src/assets/icones"
# novo: (origem, matiz de 0 a 1 ou None, saturação, brilho)
NOVOS = {
    "curativo": ("pano", 0.0, 0.25, 1.15),
    "roupa_couro": ("colete_couro", 0.08, 1.3, 0.8),
    "espada_ferro": ("sabre_vidro", 0.6, 0.25, 0.95),
    "cota_ferro": ("gibao_escama", 0.6, 0.2, 1.0),
    "concha_rouca": ("casca", 0.5, 0.8, 1.1),
    "cordao_avos": ("no_fita", 0.33, 0.9, 0.9),
    "anel_fosco": ("fivela_vidro", 0.1, 0.45, 0.8),
    "pena_pesada": ("pluma_rara", 0.72, 0.35, 0.6),
    "lanca_meio_dia": ("lanca_palmar", 0.04, 1.4, 1.05),
    "manto_jura": ("manto_linho", 0.58, 0.9, 1.0),
}

meta = json.loads((PASTA / "icones.json").read_text("utf8"))
folha = Image.open(PASTA / "icones.png").convert("RGBA")
C, colunas = meta["cell"], meta["width"] // meta["cell"]
livres = [(x, y) for y in range(99) for x in range(colunas) if [x, y] not in [v for k, v in meta["at"].items() if k not in NOVOS]]
for (nome, (origem, h, s, v)), (x, y) in zip(NOVOS.items(), livres):
    ox, oy = meta["at"][origem]
    peca = folha.crop((ox * C, oy * C, ox * C + C, oy * C + C))
    for i in range(C):
        for j in range(C):
            r, g, b, a = peca.getpixel((i, j))
            if not a:
                continue
            hh, ss, vv = colorsys.rgb_to_hsv(r / 255, g / 255, b / 255)
            # O contorno escuro fica como está.
            if vv < 0.3:
                continue
            cor = colorsys.hsv_to_rgb(h, min(1, max(ss, 0.25) * s), min(1, vv * v))
            peca.putpixel((i, j), tuple(round(c * 255) for c in cor) + (a,))
    if (y + 1) * C > folha.height:
        maior = Image.new("RGBA", (folha.width, (y + 1) * C))
        maior.paste(folha)
        folha = maior
    folha.paste(peca, (x * C, y * C))
    meta["at"][nome] = [x, y]
meta["height"] = folha.height
folha.save(PASTA / "icones.png", optimize=True)
(PASTA / "icones.json").write_text(json.dumps(meta, separators=(",", ":")), "utf8", newline="\n")
