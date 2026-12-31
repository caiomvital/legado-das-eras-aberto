"""Prepara a gente que anda: corpo aprovado por Caio, na escala do jogo, com as cabeças da imagem de referência.

Provisório: as costas da cabeça são feitas aqui, até chegarem os cabelos desenhados.
Uso: python tools/art/pessoas/montar.py [previa.png]
"""
import colorsys, json, math, pathlib, sys
from PIL import Image

AQUI = pathlib.Path(__file__).resolve().parent
PINTURA = AQUI.parents[2] / "src/view/pintura"
corpo = Image.open(AQUI / "corpo.png").convert("RGBA")
reg = json.loads((AQUI / "registro.json").read_text())
folha = json.loads((PINTURA / "pecas.json").read_text())["pieces"]
pecas = Image.open(PINTURA / "pecas.png").convert("RGBA")
K = 66 / 145            # a figura inteira fica com cerca de 66 pixels
LW, LH, X0, Y0 = 52, 46, 18, 34  # recorte do corpo em cada quadro reduzido
PELE, BLUSA, CALCA, BOTA, AVENTAL = 0, 1, 2, 3, 4
REF = {BLUSA: .82, CALCA: .42, BOTA: .9}

def classe(x, y, hx, hy, c):
    h, s, v = colorsys.rgb_to_hsv(*[n / 255 for n in c[:3]]); h *= 360
    if y > hy + 50 and s < .33 and v > .55: return BLUSA, v
    if hy + 68 < y < hy + 112 and s < .5 and .22 < v <= .62: return CALCA, v
    if y > hy + 112 and s > .3 and v > .45: return BOTA, v
    return PELE, v

def quadro(vista, q):
    """Cor e máscara do quadro: no vermelho a peça de roupa, no verde a luz dela."""
    lin = ["NO", "NE", "SO", "SE"].index(vista)
    f = corpo.crop((q * 192, lin * 200, q * 192 + 192, lin * 200 + 200)); px = f.load()
    pontos = reg["frames"][vista][q]["points"]; hx, hy = pontos["head"]; tx = pontos["torso"][0]
    w, h = round(192 * K), round(200 * K)
    cor, mas = Image.new("RGBA", (w, h)), Image.new("RGBA", (w, h))
    for j in range(h):
        for i in range(w):
            pontos_, votos = [], {}
            for y in range(int(j / K), min(200, math.ceil((j + 1) / K))):
                for x in range(int(i / K), min(192, math.ceil((i + 1) / K))):
                    c = px[x, y]
                    if c[3] < 128: continue
                    k, v = classe(x, y, hx, hy, c); pontos_.append((c, k, v)); votos[k] = votos.get(k, 0) + 1
            if len(pontos_) < 4: continue
            k = max(votos, key=votos.get); dele = [p for p in pontos_ if p[1] == k]
            media = tuple(sum(p[0][n] for p in dele) // len(dele) for n in range(3)); luz = sum(p[2] for p in dele) / len(dele)
            x, y = i / K, j / K
            cor.putpixel((i, j), media + (255,))
            if k in REF:
                l = luz / REF[k]
                if vista == "SO" and k in (BLUSA, CALCA) and abs(x - tx + 2) < 15 and hy + 66 < y < hy + 100: k = AVENTAL
                mas.putpixel((i, j), (k, min(255, round(l * 160)), 0, 255))
    return cor.crop((X0, Y0, X0 + LW, Y0 + LH)), mas.crop((X0, Y0, X0 + LW, Y0 + LH)), [round(hx * K) - X0, round((hy + 61) * K) - Y0]

# Última linha da cabeça em cada figura, e até onde vai o desenho nas linhas de baixo (o resto é cenário).
CABECAS = {
    "heroi": (34, [(30, 8, 31)]),
    "loiro": (30, [(14, 0, 30), (27, 6, 27)]),
    "padeiro": (35, [(27, 5, 27), (30, 8, 24), (33, 10, 21)]),
    "ferreiro": (31, [(21, 4, 31), (27, 6, 30), (30, 10, 26)]),
    "moca": (29, [(24, 5, 33), (27, 8, 25)]),
    "mulher": (35, [(29, 3, 33), (32, 8, 30), (34, 12, 26)]),
}
def cabeca(nome):
    p = folha[nome]; ate, cortes = CABECAS[nome]; w, h = p["w"], ate + 1
    im = pecas.crop((p["u"], p["v"], p["u"] + w, p["v"] + h)); px = im.load()
    vis, fila = {(w // 2, h // 2)}, [(w // 2, h // 2)]
    def cabe(x, y):
        faixa = [c for c in cortes if y >= c[0]]
        return 0 <= x < w and 0 <= y < h and px[x, y][3] > 120 and (not faixa or faixa[-1][1] <= x <= faixa[-1][2])
    while fila:
        x, y = fila.pop()
        for a, b in ((1, 0), (-1, 0), (0, 1), (0, -1)):
            if (x + a, y + b) not in vis and cabe(x + a, y + b): vis.add((x + a, y + b)); fila.append((x + a, y + b))
    frente, costas = Image.new("RGBA", (w, h)), Image.new("RGBA", (w, h))
    xs = [x for x, _ in vis]; meio, raio = (min(xs) + max(xs)) / 2, (max(xs) - min(xs)) / 2
    for x, y in vis:
        frente.putpixel((x, y), (255, 255, 255, 255))
        u, t = (x - meio) / raio, y / h
        borda = any((x + a, y + b) not in vis for a, b in ((1, 0), (-1, 0), (0, 1), (0, -1)))
        nuca = .97 - .2 * u ** 4 - (0 if nome in ("moca", "mulher") else .1)
        if borda: costas.putpixel((x, y), (3, 0, 0, 255))
        elif t > nuca and abs(u) > .42: continue
        elif t > nuca: costas.putpixel((x, y), (2, round(255 * (.8 - .1 * abs(u))), 0, 255))
        elif t > nuca - .04: costas.putpixel((x, y), (3, 0, 0, 255))
        else:
            # Mechas largas que descem do alto da cabeça, com um brilho em arco.
            mecha = .05 if math.sin(u * 9 + math.sin(t * 4) * .8) > .25 else -.03
            brilho = .28 if .2 < t + u * u * .14 < .29 and abs(u) < .55 else 0
            luz = 1.08 - t * .42 - abs(u) ** 2 * .2 + mecha + brilho
            costas.putpixel((x, y), (1, max(0, min(255, round(luz * 160))), 0, 255))
    return frente, costas

quadros, larg = {}, LW * 8
t = Image.new("RGBA", (larg, LH * 4 + 80)); dados = {"frame": [LW, LH], "heads": {}, "at": {}}
for l, vista in enumerate(("SO", "NO")):
    dados["at"][vista] = []
    for q in range(8):
        cor, mas, at = quadro(vista, q)
        t.paste(cor, (q * LW, l * 2 * LH)); t.paste(mas, (q * LW, (l * 2 + 1) * LH)); dados["at"][vista].append(at)
x = 0
for nome in CABECAS:
    f, c = cabeca(nome); t.paste(f, (x, LH * 4)); t.paste(c, (x, LH * 4 + 40))
    dados["heads"][nome] = [x, LH * 4, *f.size]; x += f.width + 2
t.save(PINTURA / "pessoas.png", optimize=True)
(PINTURA / "pessoas.json").write_text(json.dumps(dados, separators=(",", ":")))
print(t.size, dados["at"])
