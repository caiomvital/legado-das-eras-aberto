"""Desenha os bichos da caça (coelho, veado, javali, lobo e perdiz), na faixa livre da folha.

Desenhos provisórios, feitos por código e olhando para a esquerda. Pode ser repetido.
Uso: python tools/art/pintura/caca.py [previa.png]
"""
import json, pathlib, sys
from PIL import Image, ImageDraw

PASTA = pathlib.Path(__file__).resolve().parents[3] / "src/view/pintura"
folha = json.loads((PASTA / "pecas.json").read_text())
atlas = Image.open(PASTA / "pecas.png").convert("RGBA")
P = folha["pieces"]
Z = 6


def cor(h): return tuple(int(h[i:i + 2], 16) for i in (1, 3, 5)) + (255,)


L = cor("#4a200e")


class Tela:
    """Desenha grande e reduz sem misturar cores; o contorno entra no fim."""
    def __init__(self, w, h):
        self.im = Image.new("RGBA", (w * Z, h * Z)); self.d = ImageDraw.Draw(self.im); self.w, self.h = w, h
    def oval(self, x, y, a, b, c): self.d.ellipse(((x - a) * Z, (y - b) * Z, (x + a) * Z, (y + b) * Z), fill=cor(c))
    def poli(self, pts, c): self.d.polygon([(x * Z, y * Z) for x, y in pts], fill=cor(c))
    def linha(self, pts, c, w=2):
        self.d.line([(x * Z, y * Z) for x, y in pts], fill=cor(c), width=round(w * Z), joint="curve")
        for x, y in pts: self.oval(x, y, w / 2, w / 2, c)
    def pronto(self):
        im = self.im.resize((self.w, self.h), 0); fora = im.copy(); p, q = im.load(), fora.load()
        for y in range(self.h):
            for x in range(self.w):
                if p[x, y][3] == 0 and any(0 <= x + a < self.w and 0 <= y + b < self.h and p[x + a, y + b][3] for a, b in ((1, 0), (-1, 0), (0, 1), (0, -1))): q[x, y] = L
        return fora


# Posição dos pés em cada quadro: frente perto, frente longe, trás perto, trás longe.
PASSOS = {"a": (0, 0, 0, 0), "b": (-4, 3, 3, -3), "c": (3, -4, -3, 4)}


def veado(q):
    t = Tela(66, 64); come = q == "come"; f, g, h, i = PASSOS["a" if come else q]
    chao = 60
    for x, dx, c in ((25, g, "#8c4c20"), (47, i, "#8c4c20")): t.linha([(x, 40), (x + dx * .3, 49), (x + dx, chao)], c, 2.2)
    t.oval(36, 35, 15, 8.5, "#c47830"); t.oval(46, 34, 8, 8.5, "#c47830"); t.oval(36, 40, 12, 4, "#e8bc7c"); t.oval(37, 30, 12, 3.4, "#dc9444")
    for x, y in ((33, 31), (39, 29), (44, 32), (37, 34), (48, 30)): t.oval(x, y, 1.1, 1, "#fce8bc")
    t.oval(54, 32, 3, 3.6, "#fff4dc"); t.oval(53, 29, 2.4, 2, "#a85c24")
    for x, dx in ((22, f), (50, h)):
        t.linha([(x, 40), (x + dx * .3, 49), (x + dx, chao)], "#b86c2c", 2.6); t.oval(x + dx - .4, chao, 2, 1.6, "#5c3018")
    if come:
        t.poli([(20, 28), (30, 32), (20, 48), (13, 48)], "#c47830"); cx, cy = 13, 51
    else:
        t.poli([(16, 20), (24, 18), (33, 33), (22, 40)], "#c47830"); t.poli([(17, 24), (20, 22), (25, 38), (22, 39)], "#e8bc7c"); cx, cy = 17, 18
    t.poli([(cx + 4, cy - 4), (cx + 12, cy - 6), (cx + 5, cy + 1)], "#b86c2c")
    t.linha([(cx + 2, cy - 4), (cx + 4, cy - 10), (cx + 1, cy - 15)], "#f0d8a4", 1.8); t.linha([(cx + 4, cy - 9), (cx + 9, cy - 14)], "#f0d8a4", 1.8)
    t.linha([(cx - 1, cy - 4), (cx - 2, cy - 9), (cx - 5, cy - 13)], "#dcbc80", 1.6)
    t.oval(cx, cy, 6, 4.8, "#d08438"); t.oval(cx - 5, cy + 1.6, 4, 2.8, "#f0cc94"); t.oval(cx - 8.4, cy + .8, 1.3, 1.2, "#4a200e")
    t.oval(cx - .6, cy - .8, 1.2, 1.7, "#2c1408")
    return t.pronto()


def javali(q):
    t = Tela(56, 42); come = q == "come"; f, g, h, i = (v * .6 for v in PASSOS["a" if come else q])
    chao = 38
    for x, dx in ((19, g), (42, i)): t.linha([(x, 28), (x + dx, chao)], "#3c241c", 4)
    t.oval(32, 21, 17, 11, "#6c4430"); t.oval(20, 20, 10, 11, "#6c4430"); t.oval(33, 27, 13, 4.6, "#8c6044")
    t.poli([(12, 13), (15, 6), (18, 10), (21, 4), (24, 9), (28, 4), (31, 9), (35, 6), (38, 11), (30, 14), (18, 15)], "#40281c")
    for x in (24, 30, 36, 41): t.linha([(x, 16), (x + 2, 19)], "#8c6044", 1.2)
    for x, dx in ((16, f), (45, h)): t.linha([(x, 28), (x + dx, chao)], "#543424", 4.6); t.oval(x + dx, chao, 2.4, 1.6, "#2c1810")
    t.linha([(48, 18), (52, 21), (51, 25)], "#543424", 1.6)
    cy = 27 if come else 22
    t.oval(13, cy, 8, 7, "#7c5038"); t.poli([(11, cy - 6), (15, cy - 13), (18, cy - 4)], "#543424")
    t.poli([(10, cy - 2), (2, cy + 1), (2, cy + 6), (10, cy + 6)], "#9c6c50"); t.oval(2.8, cy + 3.4, 1.8, 2.8, "#dc9c88")
    t.linha([(8, cy + 5), (6, cy + 1)], "#fff4dc", 1.8); t.oval(10.5, cy - 2, 1.2, 1.4, "#1c0c08")
    return t.pronto()


def coelho(q):
    t = Tela(32, 34); salto = {"a": 0, "b": 2, "c": 4}.get(q, 0); come = q == "come"; chao = 31
    y = chao - 7 - salto
    if salto:
        t.linha([(22, y + 3), (28, y + 6 + salto / 2)], "#a88460", 3); t.linha([(11, y + 4), (6, y + 7)], "#a88460", 2.6)
    t.oval(18, y, 8.4, 6.6, "#c4a078"); t.oval(19, y - 2.4, 6, 3, "#dcbc94"); t.oval(26.5, y - .6, 2.6, 2.6, "#fffaf0")
    if not salto: t.oval(21, chao - 1.6, 5, 2.2, "#a88460"); t.oval(11, chao - 1.4, 2.6, 1.8, "#dcbc94")
    hx, hy = 9, y - (0 if come else 5)
    t.linha([(hx + 2, hy - 3), (hx + 5, hy - 10)], "#a88460", 3); t.linha([(hx, hy - 3), (hx + 1, hy - 11)], "#c4a078", 3.2); t.linha([(hx + .2, hy - 5), (hx + .9, hy - 10)], "#f0b0a0", 1.2)
    t.oval(hx, hy, 5.2, 4.6, "#d0ac84"); t.oval(hx - 2.6, hy + 1.8, 2.4, 1.9, "#fff0dc"); t.oval(hx - 4.8, hy + .8, .8, .7, "#c46c60"); t.oval(hx - 1.4, hy - .8, 1, 1.4, "#2c1408")
    return t.pronto()


def lobo(q):
    t = Tela(60, 44); come = q == "come"; f, g, h, i = (v * .8 for v in PASSOS["a" if come else q]); chao = 40
    t.poli([(44, 18), (56, 20), (58, 28), (52, 32), (44, 26)], "#6c7480"); t.poli([(52, 24), (58, 27), (53, 31)], "#e4e8ec")
    for x, dx in ((21, g), (41, i)): t.linha([(x, 26), (x + dx * .4, 33), (x + dx, chao)], "#4c5460", 2.6)
    t.oval(32, 21, 15, 7.6, "#7c8694"); t.oval(22, 20, 8, 8.6, "#8c96a4"); t.oval(32, 26, 11, 3.4, "#d4dae0"); t.oval(33, 16, 12, 3.4, "#5c6470")
    for x, dx in ((18, f), (44, h)): t.linha([(x, 26), (x + dx * .4, 33), (x + dx, chao)], "#8c96a4", 3.2); t.oval(x + dx - .8, chao, 2.2, 1.6, "#e4e8ec")
    cx, cy = (11, 29) if come else (13, 14)
    t.poli([(cx + 1, cy - 4), (cx + 3, cy - 12), (cx + 7, cy - 3)], "#5c6470"); t.poli([(cx + 5, cy - 3), (cx + 9, cy - 10), (cx + 10, cy)], "#7c8694")
    t.oval(cx + 3, cy, 6.6, 5.4, "#8c96a4"); t.poli([(cx + 1, cy - 1), (cx - 9, cy + 2), (cx - 8, cy + 5), (cx + 2, cy + 5)], "#d4dae0"); t.oval(cx - 8.6, cy + 2.4, 1.6, 1.4, "#1c1410")
    t.oval(cx + .4, cy - 1.2, 1.3, 1.3, "#f0c23c"); t.oval(cx + .2, cy - 1.2, .6, 1, "#1c1410")
    return t.pronto()


def perdiz(q):
    if q == "voa":
        t = Tela(44, 30); t.poli([(18, 14), (26, 2), (34, 4), (28, 15)], "#7c4c2c"); t.poli([(30, 16), (41, 14), (39, 21), (30, 20)], "#a8482c")
        t.oval(22, 17, 10, 5, "#a8784c"); t.poli([(16, 15), (22, 3), (30, 8), (26, 17)], "#c4966c"); cx, cy = 9, 14
    else:
        t = Tela(32, 28); p = {"b": 1.6}.get(q, 0)
        t.linha([(15 - p, 20), (15 - p, 25)], "#d8603c", 1.6); t.linha([(19 + p, 20), (19 + p, 25)], "#d8603c", 1.6)
        t.poli([(23, 12), (30, 12), (28, 18), (22, 18)], "#a8482c"); t.oval(17, 15, 8.4, 6.4, "#a8784c"); t.oval(13, 17, 5, 4.4, "#d4b48c")
        for x in (17, 20, 23): t.linha([(x, 13), (x - 1, 18)], "#6c3c20", 1.1)
        cx, cy = (6, 20) if q == "come" else (9, 7)
        if q != "come": t.poli([(6, 9), (13, 8), (16, 14), (9, 16)], "#a8784c")
    t.oval(cx, cy, 4, 3.6, "#c4702c"); t.poli([(cx - 3, cy - .6), (cx - 7, cy + 1), (cx - 3, cy + 2)], "#e8a03c"); t.oval(cx - 1, cy - .8, .9, 1.1, "#1c0c08")
    return t.pronto()


novas = {f"{nome}_{q}": faz(q) for nome, faz in (("coelho", coelho), ("veado", veado), ("javali", javali)) for q in ("a", "b", "c", "come")}
novas |= {f"lobo_{q}": lobo(q) for q in ("a", "b", "c", "come")} | {f"perdiz_{q}": perdiz(q) for q in ("a", "b", "come", "voa")}
FAIXA = 900
x = max(q["u"] + q["w"] for n, q in P.items() if n not in novas and q["v"] <= FAIXA < q["v"] + q["h"] + 4) + 12
for n, im in novas.items():
    w, h = im.size
    assert x + w + 4 <= atlas.width and FAIXA + h + 4 <= atlas.height, "não coube na folha"
    atlas.paste((0, 0, 0, 0), (x - 4, FAIXA - 4, x + w + 4, FAIXA + h + 4)); atlas.paste(im, (x, FAIXA))
    P[n] = {**P.get(n, {"x": 0, "y": 0}), "u": x, "v": FAIXA, "w": w, "h": h}
    x += w + 8
atlas.save(PASTA / "pecas.png", optimize=True)
(PASTA / "pecas.json").write_text(json.dumps(folha, separators=(",", ":")))
if len(sys.argv) > 1:
    v = Image.new("RGBA", (300, 290), cor("#7aa83c")); y = 6
    for nome in ("veado", "javali", "coelho", "lobo", "perdiz"):
        a = 6
        for q in ("a", "b", "c", "come") if nome != "perdiz" else ("a", "b", "come", "voa"): im = novas[f"{nome}_{q}"]; v.alpha_composite(im, (a, y)); a += im.width + 6
        y += im.height + 6
    v.resize((1200, 1160), 0).save(sys.argv[1])
