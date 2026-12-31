"""Açougue, curtume, fundição, estábulo, adega, porcos, cavalos e parreiras, na faixa de baixo da folha.

Os prédios partem dos que já existem, com telhado de outra cor e o sinal do ofício
desenhado por cima. Provisórios, até virem desenhos próprios. Pode ser repetido.
Uso: python tools/art/pintura/oficios.py [previa.png]
"""
import colorsys, json, pathlib, runpy, sys
from PIL import Image

AQUI = pathlib.Path(__file__).resolve().parent
PASTA = AQUI.parents[2] / "src/view/pintura"
argv, sys.argv = sys.argv, sys.argv[:1]
base = runpy.run_path(str(AQUI / "caca.py"))
sys.argv = argv
Tela, PASSOS = base["Tela"], base["PASSOS"]
folha = json.loads((PASTA / "pecas.json").read_text())
atlas = Image.open(PASTA / "pecas.png").convert("RGBA")
P = folha["pieces"]
FAIXA, ALTURA = 1030, 1536
if atlas.height < ALTURA:
    maior = Image.new("RGBA", (atlas.width, ALTURA)); maior.paste(atlas, (0, 0)); atlas = maior
    folha["size"] = [atlas.width, ALTURA]


def peca(nome):
    q = P[nome]; return atlas.crop((q["u"], q["v"], q["u"] + q["w"], q["v"] + q["h"]))


def telhado(im, de, ate, tom, forca, brilho):
    """Troca a cor do que está entre dois matizes, mantendo claro e escuro."""
    p = im.load()
    for y in range(im.height):
        for x in range(im.width):
            r, g, b, a = p[x, y]
            if not a: continue
            h, s, v = colorsys.rgb_to_hsv(r / 255, g / 255, b / 255)
            if (de <= h <= ate if de < ate else h >= de or h <= ate) and s > .22:
                p[x, y] = tuple(round(c * 255) for c in colorsys.hsv_to_rgb(tom, min(1, s * forca), min(1, v * brilho))) + (a,)
    return im


def acougue(nome):
    im = telhado(peca(nome), .66, .86, .995, 1.15, .95)
    s = Tela(34, 24)  # presunto na placa
    s.oval(14, 12, 10, 8, "#d8584c"); s.oval(12, 10, 6, 4.6, "#f08a78"); s.linha([(23, 13), (28, 16)], "#fff4dc", 3); s.oval(29, 15, 2.2, 2, "#fff4dc"); s.oval(28, 18, 2.2, 2, "#fff4dc")
    im.alpha_composite(s.pronto(), (163, 160))
    c = Tela(40, 40)  # linguiças no cesto
    for x in (8, 15, 22, 29):
        for y in (8, 18, 28): c.oval(x, y + (x % 3), 3.2, 5.4, "#b8442c"); c.oval(x - 1, y - 1 + (x % 3), 1, 2.6, "#e07858")
    im.alpha_composite(c.pronto(), (104, 168))
    return im


def curtume(nome):
    im = telhado(peca(nome), .95, .06, .075, .85, .72)
    for x, y, c, d in ((150, 128, "#b87c48", "#d8a068"), (184, 108, "#8a5430", "#a86c3c")):  # peles no varal da parede
        t = Tela(30, 38); t.linha([(3, 5), (27, 2)], "#5c3018", 1.8); t.poli([(5, 5), (25, 3), (23, 14), (27, 26), (18, 25), (14, 34), (10, 26), (3, 28), (7, 16)], c); t.poli([(10, 9), (20, 8), (18, 20), (11, 21)], d)
        im.alpha_composite(t.pronto(), (x, y))
    return im


def porco(q):
    t = Tela(50, 36); come = q == "come"; f, g, h, i = (v * .5 for v in PASSOS[q if q in "abc" else "a"]); chao = 32
    if q == "dorme":
        t.oval(27, 26, 16, 7.6, "#f0a898"); t.oval(27, 22, 12, 3, "#fcc8b8"); t.oval(11, 27, 7, 5.6, "#f4b8a8"); t.oval(5, 29, 2.4, 2.4, "#d87c70"); t.linha([(9, 26), (12, 26)], "#4a200e", 1); t.poli([(12, 23), (16, 17), (18, 24)], "#d88878")
        return t.pronto()
    for x, dx in ((19, g), (37, i)): t.linha([(x, 24), (x + dx, chao)], "#c87c70", 4)
    t.oval(29, 18, 15, 9.6, "#f0a898"); t.oval(29, 13.5, 11, 3.6, "#fcc8b8"); t.oval(29, 24, 11, 3.4, "#d89080")
    for x, dx in ((16, f), (40, h)): t.linha([(x, 24), (x + dx, chao)], "#e09888", 4.4); t.oval(x + dx, chao, 2.4, 1.5, "#8a4a40")
    t.linha([(43, 14), (47, 12), (46, 9), (44, 11)], "#d88878", 1.4)
    cy = 23 if come else 17
    t.oval(12, cy, 8, 7.4, "#f4b8a8"); t.poli([(11, cy - 5), (17, cy - 12), (19, cy - 2)], "#d88878"); t.oval(4.6, cy + 2, 3, 3.4, "#e08c80"); t.oval(4, cy + 1.4, .8, 1.2, "#8a3c34")
    t.oval(10, cy - 1.8, 1.1, 1.5, "#2c1408")
    return t.pronto()


def fundicao(nome):
    im = telhado(peca(nome), .12, .28, .68, .35, .62)
    b = Tela(34, 22)  # barras de ferro ao lado da porta
    for x, y, c in ((17, 17, "#7a8498"), (13, 12, "#9aa4b8"), (20, 12, "#8a94a8"), (17, 7, "#b8c4d8")): b.poli([(x - 8, y - 2), (x + 6, y - 4), (x + 9, y), (x - 5, y + 3)], c)
    im.alpha_composite(b.pronto(), (150, 178))
    return im


def estabulo(nome):
    im = telhado(peca(nome), .95, .06, .125, .8, 1.02)
    t = Tela(30, 30)  # ferradura na parede
    t.linha([(9, 5), (6, 13), (9, 22), (15, 25), (21, 22), (24, 13), (21, 5)], "#8a94a8", 5)
    for x, y in ((7, 9), (8, 18), (22, 18), (23, 9)): t.oval(x, y, 1, 1, "#34303c")
    im.alpha_composite(t.pronto(), (182, 98))
    f = Tela(44, 30)  # feno
    f.poli([(3, 26), (8, 10), (22, 4), (36, 10), (41, 26)], "#e0b440"); f.poli([(8, 14), (20, 6), (30, 10), (16, 16)], "#f8dc78")
    for a, b_ in ((10, 22), (18, 18), (27, 22), (34, 18)): f.linha([(a, b_), (a + 4, b_ - 5)], "#b8842c", 1.2)
    im.alpha_composite(f.pronto(), (20, 150))
    return im


def adega(nome):
    im = telhado(peca(nome), .95, .06, .92, .8, .62)
    b = Tela(38, 40)  # pipa de vinho
    b.oval(19, 20, 15, 17, "#a8642c"); b.oval(19, 20, 11, 13, "#c8843c"); b.linha([(19, 8), (19, 32)], "#8a4e28", 1.4); b.linha([(9, 20), (29, 20)], "#8a4e28", 1.4); b.oval(19, 26, 2.4, 2.4, "#5a1f3a")
    im.alpha_composite(b.pronto(), (150, 140))
    u = Tela(24, 28)  # cacho na parede
    for x, y in ((6, 8), (12, 7), (18, 8), (9, 13), (15, 13), (12, 19)): u.oval(x, y, 3.4, 3.4, "#7a3a9a"); u.oval(x - 1, y - 1, 1, 1, "#c08ae0")
    u.poli([(8, 4), (12, 1), (18, 4), (12, 7)], "#58a838")
    im.alpha_composite(u.pronto(), (186, 100))
    return im


def parreira():
    t = Tela(56, 60)
    for x in (8, 48): t.linha([(x, 16), (x, 55)], "#7a4a24", 3.4)
    t.linha([(6, 20), (50, 20)], "#a87440", 2.2); t.linha([(6, 36), (50, 36)], "#a87440", 2)
    t.linha([(28, 55), (25, 42), (30, 30), (27, 18)], "#6e4326", 3)
    for x, y, r in ((12, 20, 8), (24, 14, 9), (36, 16, 9), (46, 22, 7), (18, 30, 8), (32, 28, 9), (43, 34, 7)): t.oval(x, y, r, r * .8, "#3f8a2c")
    for x, y, r in ((11, 17, 5), (23, 11, 6), (36, 13, 6), (45, 20, 4), (18, 27, 5), (32, 25, 5)): t.oval(x, y, r, r * .7, "#7cc83c")
    for x, y in ((17, 36), (30, 38), (41, 41)):
        for a, b in ((-3, 0), (3, 0), (0, 1), (-1.5, 4), (1.5, 4), (0, 8)): t.oval(x + a, y + b, 2.4, 2.4, "#7a3a9a"); t.oval(x + a - .7, y + b - .7, .8, .8, "#c08ae0")
    return t.pronto()


def cavalo(q):
    t = Tela(92, 78); come = q == "come"; f, g, h, i = (v * 1.5 for v in PASSOS[q if q in "abc" else "a"]); chao = 73
    for x, dx in ((34, g), (64, i)): t.linha([(x, 48), (x + dx * .4, 60), (x + dx, chao)], "#74401c", 4.6)
    t.linha([(71, 34), (80, 38), (82, 52), (79, 60)], "#4a2410", 5)
    t.oval(50, 40, 22, 12, "#b0682c"); t.oval(65, 38, 11, 12, "#b0682c"); t.oval(50, 32, 18, 4.4, "#cc8840"); t.oval(50, 48, 16, 4, "#8e5020")
    for x, dx in ((30, f), (68, h)):
        t.linha([(x, 48), (x + dx * .4, 60), (x + dx, chao - 4)], "#9c5824", 5.4); t.linha([(x + dx, chao - 5), (x + dx, chao)], "#fff0dc", 5); t.oval(x + dx - .6, chao + 1, 3.4, 2.2, "#3a2418")
    if come:
        t.poli([(26, 32), (42, 36), (26, 58), (16, 58)], "#b0682c"); t.linha([(38, 31), (28, 42), (22, 54)], "#4a2410", 5); cx, cy = 14, 62
    else:
        t.poli([(18, 16), (30, 13), (45, 38), (30, 48)], "#b0682c"); t.linha([(28, 11), (36, 22), (43, 32)], "#4a2410", 6); cx, cy = 19, 18
    t.poli([(cx + 3, cy - 5), (cx + 9, cy - 15), (cx + 11, cy - 3)], "#9c5824")
    t.oval(cx + 1, cy, 9, 7, "#bc7434"); t.oval(cx - 7, cy + 4.4, 6.4, 4.8, "#d89c60"); t.oval(cx - 10.4, cy + 3.2, 1, 1.2, "#4a200e")
    t.linha([(cx + 4, cy - 6), (cx - 2, cy - 2)], "#4a2410", 3); t.oval(cx - .6, cy - .4, 1.5, 2.1, "#2c1408"); t.oval(cx - 1, cy - 1, .5, .6, "#ffffff")
    t.poli([(44, 28), (60, 28), (59, 41), (46, 41)], "#c83c3c"); t.poli([(45, 27), (59, 27), (57, 32), (47, 32)], "#8a4e28")  # manta e sela
    return t.pronto()


novas = {f"porco_{q}": porco(q) for q in ("a", "b", "c", "come", "dorme")}
novas |= {"acougue": acougue("restaurante"), "acougue_n": acougue("restaurante_n"), "curtume": curtume("casa"), "curtume_n": curtume("casa_n")}
novas |= {f"cavalo_{q}": cavalo(q) for q in ("a", "b", "c", "come")}
novas |= {"parreira": parreira()}
for nome, feito, de in (("fundicao", fundicao, "marcenaria"), ("estabulo", estabulo, "casa"), ("adega", adega, "casa")):
    novas |= {nome: feito(de), nome + "_n": feito(de + "_n")}
origem = {"fundicao": "marcenaria", "fundicao_n": "marcenaria_n", "estabulo": "casa", "estabulo_n": "casa_n", "adega": "casa", "adega_n": "casa_n", "acougue": "restaurante", "acougue_n": "restaurante_n", "curtume": "casa", "curtume_n": "casa_n"}
x = 6
for n, im in novas.items():
    w, h = im.size
    if x + w + 4 > atlas.width: x, FAIXA = 6, FAIXA + 240
    atlas.paste((0, 0, 0, 0), (x - 4, FAIXA - 4, x + w + 4, FAIXA + h + 4)); atlas.paste(im, (x, FAIXA))
    o = P[origem[n]] if n in origem else {"x": 0, "y": 0}
    P[n] = {"x": o["x"], "y": o["y"], "u": x, "v": FAIXA, "w": w, "h": h}
    x += w + 10
atlas.save(PASTA / "pecas.png", optimize=True)
(PASTA / "pecas.json").write_text(json.dumps(folha, separators=(",", ":")))
if len(sys.argv) > 1:
    v = Image.new("RGBA", (atlas.width, 500), (122, 168, 60, 255)); v.alpha_composite(atlas.crop((0, 1026, atlas.width, 1526))); v.save(sys.argv[1])
