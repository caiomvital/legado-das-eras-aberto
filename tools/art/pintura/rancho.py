"""Desenha o acampamento e a horta de quem vive sozinho no Vau, na faixa livre da folha.

Desenhos provisórios, feitos por código. Pode ser repetido: grava sempre no mesmo lugar.
Uso: python tools/art/pintura/rancho.py
"""
import json, pathlib, random
from PIL import Image, ImageDraw

PASTA = pathlib.Path(__file__).resolve().parents[3] / "src/view/pintura"
folha = json.loads((PASTA / "pecas.json").read_text())
atlas = Image.open(PASTA / "pecas.png").convert("RGBA")
P = folha["pieces"]
novas = {}

def cor(h): return tuple(int(h[i:i + 2], 16) for i in (1, 3, 5)) + (255,)
L = cor("#4a200e")

# ---- horta madura: repolhos e cenouras sobre a terra lavrada ----
lav = P["roca_lavrada"]
im = atlas.crop((lav["u"], lav["v"], lav["u"] + lav["w"], lav["v"] + lav["h"])).convert("RGBA")
d = ImageDraw.Draw(im); W, H = lav["w"], 30; topo = lav["h"] - H; pes = []
for a in range(3):
    for b in range(4):
        u, v = (a + .5) / 3, (b + .5) / 4
        pes.append((round((u - v) * W / 2 + W / 2), round((u + v) * H / 2 + topo), a))
for x, y, fila in sorted(pes, key=lambda p: p[1]):
    if fila == 1:
        d.rectangle((x - 1, y - 2, x + 1, y + 1), fill=cor("#f08430")); d.point((x + 1, y + 1), fill=cor("#b85418"))
        for i in (-3, -1, 1, 3): d.line((x, y - 3, x + i, y - 9 + abs(i)), fill=cor("#4c9828") if i < 0 else cor("#7cc83c"))
    else:
        d.ellipse((x - 5, y - 7, x + 5, y + 1), fill=cor("#4c8c34"), outline=cor("#28501c"))
        d.ellipse((x - 3, y - 7, x + 3, y - 2), fill=cor("#a4d864")); d.point([(x - 1, y - 6), (x, y - 5)], fill=cor("#d8f4a0"))
novas["horta_madura"] = im

# ---- acampamento: lona sobre uma vara, com a fogueira na frente ----
im = Image.new("RGBA", (104, 78)); d = ImageDraw.Draw(im); r = random.Random(3)
d.polygon([(8, 44), (36, 58), (66, 43), (38, 29)], fill=cor("#8a5c34"))
fundo = [(14, 42), (44, 10), (68, 40), (40, 55)]
d.polygon([(14, 42), (44, 10), (40, 55)], fill=cor("#5c3820"), outline=L)
d.polygon([(44, 10), (40, 55), (72, 41)], fill=cor("#e8d4a4"), outline=L)
d.polygon([(44, 10), (14, 42), (26, 48)], fill=cor("#c8ac78"), outline=L)
for k in (1, 2): d.line((44, 10 + k * 14, 44 + k * 9, 10 + k * 10), fill=cor("#c8ac78"))
d.line((56, 27, 53, 48), fill=cor("#c8ac78")); d.rectangle((58, 36, 63, 41), fill=cor("#b86848"), outline=cor("#7c3c24"))
d.line((43, 5, 45, 12), fill=L, width=2); d.line((14, 42, 9, 46), fill=L); d.line((72, 41, 78, 43), fill=L)
for k in range(9):
    from math import cos, sin, tau
    x, y = 82 + 14 * cos(k * tau / 9), 62 + 7 * sin(k * tau / 9)
    d.ellipse((x - 3, y - 3, x + 3, y + 2), fill=cor("#a8a094"), outline=cor("#5c5048"))
d.line((74, 64, 90, 58), fill=cor("#7c4420"), width=3); d.line((75, 58, 90, 64), fill=cor("#9c5c2c"), width=3)
d.polygon([(76, 61), (78, 50), (81, 54), (84, 42), (87, 53), (90, 50), (89, 61), (82, 65)], fill=cor("#f07820"))
d.polygon([(79, 61), (81, 55), (84, 49), (87, 60), (83, 63)], fill=cor("#ffc838")); d.line((83, 57, 83, 61), fill=cor("#fff4b0"), width=2)
novas["acampamento"] = im

faixa = 900
usado = [(q["u"], q["u"] + q["w"], q["v"], q["v"] + q["h"]) for n, q in P.items() if n not in novas]
x = max(b for a, b, c, e in usado if e > faixa - 4) + 12
for n, im in novas.items():
    w, h = im.size
    assert x + w + 4 <= atlas.width and faixa + h + 4 <= atlas.height, "não coube na folha"
    atlas.paste((0, 0, 0, 0), (x - 4, faixa - 4, x + w + 4, faixa + h + 4)); atlas.paste(im, (x, faixa))
    P[n] = dict(x=0, y=0, w=w, h=h, u=x, v=faixa); x += w + 12
atlas.save(PASTA / "pecas.png", optimize=True)
(PASTA / "pecas.json").write_text(json.dumps(folha, separators=(",", ":")))
print(x, atlas.size, list(novas))
S = 5
t = Image.new("RGBA", (900, 400), (110, 160, 60, 255)); px = 10
for im in novas.values():
    g = im.resize((im.width * S, im.height * S), 0); t.paste(g, (px, 5), g); px += g.width + 20
import sys
if len(sys.argv) > 1: t.save(sys.argv[1])
