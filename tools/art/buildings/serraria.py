"""Serraria: galpão aberto de meia-água marrom (alta nos fundos, para a serra aparecer das quatro vistas), bancada com a fenda da serra, toras e tábuas.

Lote 3 x 2, sem porta. A lâmina NÃO é modelada: o jogo gira a dele no centro informado em "serra".
"""
import math

from components.nucleo import Face
from components.telhado import meia_agua
from props.comercio import tora

BORDA, ALTO, BAIXO = 0.97, 3.10, 2.20


def altura(z):
    """Altura do telhado sobre a linha z."""
    return ALTO - (ALTO - BAIXO) * (z + BORDA) / (2 * BORDA)


SERRA = {"centro": [0.1, 0.92, 0.30], "raio": 0.36}
FICHA = {
    "id": "serraria",
    "nome": "Serraria",
    "lote": [3, 2],
    "porta": None,
    "semente": 4127,
    "largura": 2.7,
    "fundo": 1.6,
    "base": [2.9, 1.9],
    "parede": 2.20,
    "subida": 0.75,
    "tela": [144, 168],
    "ancora": [72, 120],
    "integracao": {
        "sombra": {"paredes": [2.7, 2.2, 1.7], "cumeeira": "x", "beiral": 2.20, "topo": 3.10, "telhado": [3.0, 1.94]},
        "topo_aviso": 3.50,
        "serra": SERRA,
        "fecha": False,
    },
}


def construir(m):
    # piso: soco de pedra e assoalho
    m.caixa("soco", "pedra_junta", -1.45, 1.45, 0, 0.09, -0.95, 0.95)
    m.caixa("assoalho", "pedra", -1.40, 1.40, 0.09, 0.13, -0.90, 0.90)
    m.grupo("frestas", contorno=False)
    for k in range(1, 6):
        z = -0.90 + k * 0.30
        m.caixa("frestas", "pedra_junta", -1.40, 1.40, 0.13, 0.134, z - 0.018, z + 0.018)
        for j in range(-2, 3):
            x = j * 0.56 + (k % 2) * 0.28
            m.caixa("frestas", "pedra_junta", x - 0.018, x + 0.018, 0.13, 0.134, z - 0.30, z)
    for _ in range(34):  # serragem
        x, z = m.rng.uniform(-0.5, 0.9), m.rng.uniform(0.55, 0.86)
        m.caixa("frestas", "madeira_clara", x, x + 0.08, 0.134, 0.14, z, z + 0.05)

    # quatro esteios (os do fundo mais altos), frechais inclinados e mãos-francesas
    for x in (-1.30, 1.30):
        for z in (-0.78, 0.78):
            m.caixa("esteio", "madeira", x - 0.075, x + 0.075, 0.13, altura(z) - 0.08, z - 0.075, z + 0.075)
    for z in (-0.78, 0.78):
        y = altura(z) - 0.07
        m.caixa("frechal", "madeira_media", -1.42, 1.42, y - 0.13, y, z - 0.07, z + 0.07)
        for x, sx in ((-1.22, 1), (1.22, -1)):
            m.hexaedro("mao_francesa", "madeira_media",
                       [(x, y - 0.50, z - 0.04), (x, y - 0.38, z - 0.04), (x, y - 0.38, z + 0.04), (x, y - 0.50, z + 0.04)],
                       [(x + sx * 0.36, y - 0.14, z - 0.04), (x + sx * 0.24, y - 0.14, z - 0.04), (x + sx * 0.24, y - 0.14, z + 0.04), (x + sx * 0.36, y - 0.14, z + 0.04)])
    for x in (-1.30, 1.30):
        y0, y1 = altura(-0.85) - 0.09, altura(0.85) - 0.09
        m.hexaedro("frechal_lado", "madeira_media",
                   [(x - 0.06, y0 - 0.11, -0.85), (x + 0.06, y0 - 0.11, -0.85), (x + 0.06, y1 - 0.11, 0.85), (x - 0.06, y1 - 0.11, 0.85)],
                   [(x - 0.06, y0, -0.85), (x + 0.06, y0, -0.85), (x + 0.06, y1, 0.85), (x - 0.06, y1, 0.85)])

    for x in (-1.30, 1.30):  # travessa onde os serrotes ficam pendurados
        m.caixa("travessa", "madeira_media", x - 0.05, x + 0.05, 1.96, 2.06, -0.72, 0.72)

    # telhado de uma água
    fundo = Face((-1.50, 0, -BORDA), (1, 0, 0), (0, 0, 1))
    meia_agua(m, fundo, 0, 3.0, ALTO, BAIXO, 2 * BORDA, cor="_marrom", prefixo="telhado_", espessura=0.09)
    m.caixa("cumeeira", "beiral_marrom", -1.52, 1.52, ALTO - 0.09, ALTO + 0.08, -BORDA - 0.06, -BORDA + 0.08)

    # meia parede de tábuas nos fundos, com frestas
    n = 12
    for k in range(n):
        x = -1.22 + k * 2.44 / n
        alto = 0.62 + (0.04 if k % 3 == 0 else 0.0)
        m.caixa("tapume", "madeira" if k % 2 else "madeira_media", x + 0.012, x + 2.44 / n - 0.012, 0.13, alto, -0.84, -0.76)
    m.caixa("tapume_trave", "madeira_media", -1.24, 1.24, 0.46, 0.54, -0.87, -0.73)

    # bancada com a fenda da lâmina (ao longo de x, em z = centro da serra)
    zs = SERRA["centro"][2]
    for z0, z1 in ((zs - 0.29, zs - 0.045), (zs + 0.045, zs + 0.29)):
        m.caixa("bancada", "madeira_clara", -0.48, 0.86, 0.64, 0.76, z0, z1)
    for x in (-0.40, 0.70):
        m.caixa("bancada_pe", "madeira_escura", x, x + 0.10, 0.13, 0.64, zs - 0.24, zs + 0.24)
    m.caixa("bancada_trave", "madeira_media", -0.40, 0.80, 0.30, 0.38, zs - 0.05, zs + 0.05)
    # tora entrando na serra e tábuas já cortadas
    tora(m, "tora_na_bancada", (-0.82, 0.90, zs), (-0.29, 0.90, zs), 0.14, casca="madeira_escura")
    for k in range(2):
        m.caixa("tabua_cortada_%d" % k, "madeira_clara", 0.50, 1.02, 0.76 + k * 0.07, 0.82 + k * 0.07, zs - 0.27 + k * 0.03, zs - 0.07 + k * 0.03)

    # pilha de toras a oeste
    for i, (x, y) in enumerate(((-1.14, 0.27), (-0.85, 0.27), (-0.995, 0.51))):
        tora(m, "tora_%d" % i, (x, y, -0.66), (x, y, 0.02 + i * 0.03), 0.145, casca="madeira_escura" if i < 2 else "madeira_media")
    tora(m, "tora_solta", (-1.06, 0.27, 0.30), (-1.06, 0.27, 0.84), 0.14, casca="madeira_escura")
    # pilha de tábuas a leste
    for k in range(5):
        y = 0.13 + k * 0.115
        x0 = 0.98 + (0.025 if k % 2 else 0.0)
        m.caixa("pilha_%d" % k, "madeira_clara" if k % 2 else "madeira", x0, x0 + 0.29, y, y + 0.085, -0.66, 0.58)
        m.caixa("calco", "madeira_escura", 1.02, 1.24, y + 0.085, y + 0.115, -0.40, -0.32)

    # serrotes de duas mãos pendurados nas empenas
    for x, sx in ((1.385, 1), (-1.385, -1)):
        f = Face((x, 0, 0.55 * sx), (0, 0, -sx), (sx, 0, 0))
        f.poli(m, "serrote", "pedra_clara", [(0.04, 2.06 - 0.12), (1.06, 2.06 - 0.12), (0.94, 2.06 - 0.30), (0.55, 2.06 - 0.34), (0.16, 2.06 - 0.30)], 0.02)
        for k in range(8):
            u = 0.20 + k * 0.095
            f.poli(m, "serrote", "pedra_capa", [(u, 2.06 - 0.29), (u + 0.05, 2.06 - 0.39), (u + 0.095, 2.06 - 0.30)], 0.026)
        for u in (0.0, 1.02):
            f.bloco(m, "serrote_cabo", "fogo_fundo", u, u + 0.09, 2.06 - 0.34, 2.06 - 0.08, 0.0, 0.05)

    return {"serra": tuple(SERRA["centro"])}
