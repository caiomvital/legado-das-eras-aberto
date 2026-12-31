"""Acrescenta à folha da pintura os quadros dos bichos e a madeira cortada.

Parte das peças já recortadas (gato, galinha2, toco) e desenha o que falta nelas.
Pode ser repetido: sempre grava na faixa livre, a partir de FAIXA.
Uso: python tools/art/pintura/bichos.py
"""
import json, math, pathlib
from PIL import Image, ImageDraw

PASTA = pathlib.Path(__file__).resolve().parents[3] / "src/view/pintura"
FAIXA = 820
folha = json.loads((PASTA / "pecas.json").read_text())
atlas = Image.open(PASTA / "pecas.png").convert("RGBA")
P = folha["pieces"]
peca = lambda n: atlas.crop((P[n]["u"], P[n]["v"], P[n]["u"] + P[n]["w"], P[n]["v"] + P[n]["h"]))
LINHA, ESC, MEIO, CLARO, LUZ = (74, 32, 14, 255), (176, 84, 18, 255), (224, 128, 28, 255), (246, 168, 54, 255), (255, 214, 130, 255)
novas = {}

def limpa(im):
    """Sem meio-tom na borda."""
    a = im.split()[3].point(lambda v: 255 if v > 120 else 0)
    im.putalpha(a)
    return im

def contorno(im, cor=LINHA):
    out = Image.new("RGBA", im.size); a = im.split()[3]
    for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)):
        out.paste(cor, (dx, dy), a)
    out.alpha_composite(im)
    return out

# ---- galinha: olha para a esquerda ----
base = limpa(peca("galinha2")); W, H = base.size
corpo = base.copy(); corpo.paste((0, 0, 0, 0), (0, H - 4, W, H))
PATA = (214, 110, 28, 255)
def galinha(pes, giro=0, sobe=0):
    im = Image.new("RGBA", (W + 8, H + 4)); d = ImageDraw.Draw(im)
    for x, alto in pes:
        y = H + 2 - alto
        d.line((x, H - 6, x, y), fill=LINHA, width=3); d.line((x, H - 6, x, y - 1), fill=PATA)
        d.line((x - 2, y, x + 1, y), fill=PATA)
    c = corpo
    if giro:
        g = corpo.resize((W * 6, H * 6), 0).rotate(giro, center=(W * 3.6, H * 4.2), resample=0)
        c = limpa(g.resize((W, H), Image.BOX))
    im.alpha_composite(c, (4, 3 - sobe) if sobe <= 3 else (4, 0))
    return im
novas["galinha_a"] = galinha([(18, 0), (23, 0)])
novas["galinha_b"] = galinha([(15, 0), (25, 2)], sobe=1)
novas["galinha_c"] = galinha([(20, 2), (21, 0)], sobe=0)
novas["galinha_cisca"] = galinha([(19, 0), (24, 0)], giro=32)
dorme = Image.new("RGBA", (W + 8, H + 4)); dorme.alpha_composite(limpa(corpo.resize((W, H - 7), Image.BOX)), (4, 11))
novas["galinha_dorme"] = dorme

# ---- gato: olha para a esquerda, com a cabeça da própria imagem ----
gato = limpa(peca("gato"))
mask = Image.new("L", gato.size); ImageDraw.Draw(mask).polygon([(0, 1), (8, 1), (20, 4), (24, 1), (27, 5), (27, 20), (22, 26), (4, 26), (0, 20)], fill=255)
cabeca = Image.new("RGBA", gato.size); cabeca.paste(gato, (0, 0), Image.composite(gato.split()[3], Image.new("L", gato.size), mask)); cabeca = cabeca.crop((0, 0, 28, 27))
cabeca = limpa(cabeca.resize((23, 22), Image.LANCZOS))
def tronco(d, x0, y0, x1, y1):
    d.ellipse((x0, y0, x1, y1), fill=MEIO); d.ellipse((x0 + 2, y0 + 1, x1 - 3, y1 - 5), fill=CLARO)
    d.ellipse((x0 + 5, y0 + 2, x1 - 8, y0 + 5), fill=LUZ)
def cauda(d, pontos):
    d.line(pontos, fill=MEIO, width=4, joint="curve"); d.line([(x - 1, y) for x, y in pontos], fill=CLARO, width=1)
    x, y = pontos[-1]; d.ellipse((x - 2, y - 2, x + 2, y + 2), fill=(255, 238, 206, 255))
def anda(pernas, ponta, baixa=0):
    im = Image.new("RGBA", (54, 38)); d = ImageDraw.Draw(im)
    cauda(d, [(43, 19), (48, 15), (49, 9), ponta])
    for n, (x, pe) in enumerate(pernas):
        cor = ESC if n % 2 else MEIO
        d.line((x, 24, x + pe, 34), fill=cor, width=4); d.rectangle((x + pe - 2, 33, x + pe + 1, 35), fill=(255, 238, 206, 255) if n % 2 == 0 else CLARO)
    tronco(d, 14, 13 + baixa, 45, 29 + baixa)
    for x in (27, 32, 37): d.line((x, 14 + baixa, x + 1, 19 + baixa), fill=ESC, width=2)
    im = contorno(im); im.alpha_composite(cabeca, (2, 3 + baixa))
    return im
novas["gato_a"] = anda([(20, -3), (24, 3), (37, 3), (41, -3)], (46, 4))
novas["gato_b"] = anda([(21, 0), (23, 0), (38, 0), (40, 0)], (48, 4), 1)
novas["gato_c"] = anda([(20, 3), (24, -3), (37, -3), (41, 3)], (50, 5))
senta = Image.new("RGBA", (54, 38)); d = ImageDraw.Draw(senta)
cauda(d, [(33, 32), (40, 33), (44, 30), (44, 26)])
d.ellipse((17, 14, 38, 36), fill=MEIO); d.ellipse((18, 15, 33, 31), fill=CLARO)
for y in (19, 23, 27): d.line((32, y, 36, y + 1), fill=ESC, width=2)
for x in (17, 22): d.rectangle((x, 26, x + 3, 35), fill=CLARO); d.rectangle((x, 33, x + 3, 35), fill=(255, 238, 206, 255))
senta = contorno(senta); senta.alpha_composite(cabeca, (8, 0)); novas["gato_senta"] = senta

# ---- madeira: cores do toco ----
CASCA, CASCA_L, CASCA_E, CERNE, ANEL = (142, 78, 34, 255), (184, 112, 54, 255), (92, 48, 24, 255), (244, 186, 112, 255), (204, 132, 66, 255)
def tora(comp, r):
    """Deitada na diagonal do chão, com o corte virado para a frente."""
    dx, dy = comp, comp // 2; w, h = dx + 2 * r + 4, dy + 2 * r + 4
    im = Image.new("RGBA", (w, h)); d = ImageDraw.Draw(im); rx = max(3, round(r * 0.8))
    cx, cy = rx + 2, h - r - 2
    for k in range(dx, -1, -1):
        x, y = cx + k, cy - k // 2
        d.ellipse((x - rx, y - r, x + rx, y + r), fill=CASCA)
    for off, cor in ((-r * 0.62, CASCA_L), (-r * 0.25, CASCA_L), (r * 0.35, CASCA_E), (r * 0.72, CASCA_E)):
        d.line((cx + rx * 0.7, cy + off, cx + dx + rx * 0.5, cy + off - dx / 2), fill=cor, width=2)
    d.ellipse((cx - rx, cy - r, cx + rx, cy + r), fill=CERNE, outline=CASCA_E)
    d.ellipse((cx - rx * .5, cy - r * .5, cx + rx * .5, cy + r * .5), outline=ANEL)
    return contorno(im, (58, 30, 18, 255))
novas["tora"] = tora(30, 7)
novas["tronco"] = tora(74, 10)

x = 6
for n, im in novas.items():
    w, h = im.size
    atlas.paste((0, 0, 0, 0), (x - 4, FAIXA - 4, x + w + 4, FAIXA + h + 4)); atlas.paste(im, (x, FAIXA))
    P[n] = dict(x=0, y=0, w=w, h=h, u=x, v=FAIXA); x += w + 8
atlas.save(PASTA / "pecas.png", optimize=True)
(PASTA / "pecas.json").write_text(json.dumps(folha, separators=(",", ":")))
print(x, list(novas))
