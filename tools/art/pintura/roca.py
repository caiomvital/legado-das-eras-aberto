"""Desenha as etapas da roça e o galinheiro na folha da pintura, na faixa livre.

Desenhos provisórios, feitos por código. Pode ser repetido: grava sempre no mesmo lugar.
Uso: python tools/art/pintura/roca.py
"""
import json, pathlib, random
from PIL import Image, ImageDraw

PASTA = pathlib.Path(__file__).resolve().parents[3] / "src/view/pintura"
FAIXA, INICIO = 900, 6
folha = json.loads((PASTA / "pecas.json").read_text())
atlas = Image.open(PASTA / "pecas.png").convert("RGBA")
P = folha["pieces"]
novas = {}
W, H, ALTO = 60, 30, 34  # o losango de uma célula e a folga para o que cresce

def cor(h): return tuple(int(h[i:i + 2], 16) for i in (1, 3, 5)) + (255,)
SULCO, TERRA, CRISTA, TORRAO = map(cor, ("#4e2c1a", "#7a4826", "#9c6234", "#b87c46"))

def solo(claro=0):
    im = Image.new("RGBA", (W, H + ALTO)); d = ImageDraw.Draw(im); r = random.Random(4)
    for y in range(H):
        for x in range(W):
            if abs(x - W / 2 + .5) / (W / 2) + abs(y - H / 2 + .5) / (H / 2) > 1.02: continue
            # Os sulcos seguem um dos lados do quadrado na vista 2:1.
            u = (x + 2 * y) % 15
            c = SULCO if u < 4 else TERRA if u < 8 else CRISTA if u < 12 else TERRA
            if claro: c = tuple((a * 2 + b) // 3 for a, b in zip(c, cor("#a88450")))
            if r.random() < .05: c = TORRAO
            im.putpixel((x, y + ALTO), c)
    return im

def plantas(im, desenha, passo=6):
    """Pés em fileiras, dos de trás para os da frente."""
    d = ImageDraw.Draw(im); r = random.Random(9); pes = []
    for a in range(4):
        for b in range(9):
            u, v = (a + .5) / 4, (b + .5) / 9
            pes.append(((u - v) * W / 2 + W / 2, (u + v) * H / 2 + ALTO))
    for x, y in sorted(pes, key=lambda p: p[1]): desenha(d, round(x + r.uniform(-1, 1)), round(y), r)
    return im

def broto(d, x, y, r):
    d.line((x, y, x, y - 3), fill=cor("#3f7a24")); d.point([(x - 1, y - 3), (x + 1, y - 4)], fill=cor("#8ccc40"))
def verde(d, x, y, r):
    h = r.randint(9, 12)
    d.line((x, y, x, y - h), fill=cor("#2c5e20"), width=3)
    d.line((x - 1, y - 2, x - 3, y - h + 2), fill=cor("#4f9430")); d.line((x + 1, y - 2, x + 3, y - h + 1), fill=cor("#78b83c"))
    d.point((x, y - h), fill=cor("#b4dc5c"))
def espiga(d, x, y, r):
    h = r.randint(17, 21)
    d.line((x, y, x, y - h), fill=cor("#8a5a1c"), width=3); d.line((x, y, x, y - h), fill=cor("#d09a30"))
    d.line((x - 2, y, x - 3, y - h + 6), fill=cor("#b47c24"))
    t = y - h; d.ellipse((x - 2, t - 6, x + 2, t + 3), fill=cor("#e8a828"), outline=cor("#8a5218"))
    d.line((x, t - 5, x, t + 1), fill=cor("#ffe07a")); d.point((x + r.choice((-2, 2)), t - 7), fill=cor("#ffe9a0"))
def toco(d, x, y, r):
    d.line((x, y, x, y - 4), fill=cor("#a87830")); d.point((x, y - 4), fill=cor("#f0d080"))

novas["roca_lavrada"] = solo()
novas["roca_broto"] = plantas(solo(), broto)
novas["roca_verde"] = plantas(solo(), verde)
novas["roca_madura"] = plantas(solo(), espiga)
novas["roca_restolho"] = plantas(solo(1), toco)

# ---- galinheiro: casinha de tábuas com telhado de palha e ninho ----
im = Image.new("RGBA", (72, 74)); d = ImageDraw.Draw(im); L = cor("#4a200e")
esq = [(12, 34), (36, 46), (36, 68), (12, 56)]; dir_ = [(36, 46), (60, 34), (60, 56), (36, 68)]
d.polygon(esq, fill=cor("#a86630"), outline=L); d.polygon(dir_, fill=cor("#8a4e24"), outline=L)
for k in (1, 2, 3):
    y = 34 + k * 5.5; d.line((13, y, 35, y + 12), fill=cor("#7c4420")); d.line((37, y + 12, 59, y), fill=cor("#683818"))
d.polygon([(18, 45), (29, 50), (29, 64), (18, 59)], fill=cor("#2c140c"), outline=L)
d.polygon([(43, 48), (53, 43), (53, 50), (43, 55)], fill=cor("#f0cc70"), outline=L)
telha_e, telha_d = [(6, 34), (28, 12), (52, 24), (36, 50)], [(52, 24), (66, 33), (36, 50)]
d.polygon(telha_e, fill=cor("#e8b84c"), outline=L); d.polygon(telha_d, fill=cor("#b8802c"), outline=L)
r = random.Random(2)
for _ in range(60):
    x, y = r.randint(10, 50), r.randint(15, 46)
    if im.getpixel((x, y))[:3] == cor("#e8b84c")[:3] and im.getpixel((max(0, x - 2), min(73, y + 4)))[:3] == cor("#e8b84c")[:3]:
        d.line((x, y, x - 2, y + 3), fill=r.choice((cor("#c89434"), cor("#ffe08c"))))
novas["galinheiro"] = im

x = INICIO
for n, im in novas.items():
    w, h = im.size
    assert all(q["v"] + q["h"] <= FAIXA - 4 or n2 in novas for n2, q in P.items())
    atlas.paste((0, 0, 0, 0), (x - 4, FAIXA - 4, x + w + 4, FAIXA + h + 4)); atlas.paste(im, (x, FAIXA))
    P[n] = dict(x=0, y=0, w=w, h=h, u=x, v=FAIXA); x += w + 8
atlas.save(PASTA / "pecas.png", optimize=True)
(PASTA / "pecas.json").write_text(json.dumps(folha, separators=(",", ":")))
print(x, list(novas))
