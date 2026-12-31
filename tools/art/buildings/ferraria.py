"""Ferraria: casa de pedra com telhado azul, alpendre da forja na face sul e chaminé grossa.

Lote 3 x 3, porta na face leste. Bigorna, tina e ferramentas do lado de fora são do jogo
(src/view/pixel/ambiente.ts) e não se repetem aqui.
"""
import math

from components.alvenaria import alvenaria
from components.chamines import chamine
from components.janelas import janela
from components.nucleo import Face, faces_da_casa
from components.paredes import paredes
from components.placas import placa
from components.portas import porta
from components.telhado import meia_agua, telhado
from components.nucleo import encaixar
from props.comercio import lanterna, simbolo_bigorna

FICHA = {
    "id": "ferraria",
    "nome": "Ferraria",
    "lote": [3, 3],
    "porta": "leste",
    "semente": 3109,
    "largura": 2.7,
    "fundo": 2.0,
    "base": [2.7, 2.7],
    "parede": 2.20,
    "subida": 0.98,
    "tela": [176, 192],
    "ancora": [88, 136],
    "integracao": {
        "sombra": {"paredes": [2.7, 2.2, 2.7], "cumeeira": "x", "beiral": 2.06, "topo": 3.24, "telhado": [3.18, 2.82]},
        "topo_aviso": 4.20,
    },
}
MEIO = -0.35  # o corpo recua para o norte e abre espaço para o alpendre
CHAMINE = (-0.22, 0.42)


def _chama(m, face, grupo, u, v0, largura, altura, d, material, fechado):
    pontos = [(u - largura / 2, v0), (u + largura / 2, v0), (u + largura * 0.42, v0 + altura * 0.55),
              (u + largura * 0.16, v0 + altura * 0.40), (u - largura * 0.04, v0 + altura),
              (u - largura * 0.24, v0 + altura * 0.45), (u - largura * 0.44, v0 + altura * 0.70)]
    face.poli(m, grupo, material, pontos, d)
    m.grupo(fechado, camada="fechada")
    face.poli(m, fechado, "carvao", pontos, d + 0.002)


def forja(m, z0):
    """Fornalha de pedra com boca acesa, brasas por cima e coifa que entra na chaminé."""
    x0, x1, z1 = -0.82, 0.40, 1.24
    m.caixa("fornalha", "pedra", x0, x1, 0, 0.66, z0, z1)
    m.caixa("fornalha_borda", "pedra_capa", x0 - 0.04, x1 + 0.04, 0.66, 0.76, z0, z1 + 0.03)
    frente = Face((x0, 0, z1), (1, 0, 0), (0, 0, 1))
    frente.placa(m, "forja_boca", "carvao", 0.12, 1.10, 0.08, 0.60, 0.006)
    for u, larg, alt, mat, d in ((0.61, 0.90, 0.50, "fogo_fundo", 0.010), (0.58, 0.66, 0.42, "fogo", 0.016), (0.63, 0.36, 0.30, "fogo_claro", 0.022)):
        _chama(m, frente, "forja_fogo", u, 0.09, larg, alt, d, mat, "fechada_boca")
    # leito de carvão com brasas espalhadas e labaredas
    m.caixa("brasas", "carvao", x0 + 0.08, x1 - 0.08, 0.76, 0.80, z0 + 0.10, z1 - 0.06)
    for i in range(16):
        x = x0 + 0.12 + (i % 8) * 0.128 + m.rng.uniform(-0.02, 0.02)
        z = z0 + 0.16 + (i // 8) * 0.22 + m.rng.uniform(-0.03, 0.05)
        mat = ("fogo_fundo", "fogo", "fogo_fundo", "fogo_claro")[i % 4]
        m.caixa("brasa_%d" % (i % 4), mat, x, x + 0.09, 0.80, 0.83, z, z + 0.11)
        m.caixa("fechada_brasa", "pedra_capa" if i % 4 == 3 else "carvao", x - 0.005, x + 0.095, 0.80, 0.836, z - 0.005, z + 0.115)
    m.grupo("fechada_brasa")["camada"] = "fechada"
    fundo = Face((x0, 0, z0 + 0.30), (1, 0, 0), (0, 0, 1))
    for u, larg, alt, mat, d in ((0.45, 0.44, 0.52, "fogo", 0.02), (0.82, 0.40, 0.42, "fogo_fundo", 0.03), (0.60, 0.30, 0.34, "fogo_claro", 0.04)):
        _chama(m, fundo, "forja_labareda", u, 0.80, larg, alt, d, mat, "fechada_labareda")
    # coifa
    m.hexaedro("coifa", "pedra",
               [(x0 + 0.06, 1.46, z0), (x1 - 0.06, 1.46, z0), (x1 - 0.06, 1.46, z1 - 0.14), (x0 + 0.06, 1.46, z1 - 0.14)],
               [(x0 + 0.30, 2.00, z0), (x1 - 0.30, 2.00, z0), (x1 - 0.30, 2.00, z0 + 0.14), (x0 + 0.30, 2.00, z0 + 0.14)])
    m.caixa("coifa_borda", "pedra_capa", x0 + 0.04, x1 - 0.04, 1.42, 1.52, z0, z1 - 0.12)


def construir(m):
    w, d, h, s = FICHA["largura"], FICHA["fundo"], FICHA["parede"], FICHA["subida"]
    faces = faces_da_casa(w, d)
    for f in faces.values():
        f.origem = (f.origem[0], f.origem[1], f.origem[2] + MEIO)
    sul, leste, norte, oeste = faces["sul"], faces["leste"], faces["norte"], faces["oeste"]
    paredes(m, faces, w, d, h, s, material="pedra")
    for nome, f in faces.items():
        if nome in ("sul", "norte"):
            alvenaria(m, f, w, 0, h)
        else:
            alvenaria(m, f, d, 0, h + s - 0.2, empena=(h, s))
        largo = w if nome in ("sul", "norte") else d
        m.grupo("cunhais", contorno=False)
        for u in (0.0, largo - 0.14):
            f.bloco(m, "cunhais", "madeira_media", u - 0.02, u + 0.16, 0, h, 0, 0.04)

    z_sul = MEIO + d / 2
    encaixar(m, lambda sub: telhado(sub, faces_da_casa(w, d), w, d, h, s, beiral=0.12, aba=0.22, cor="_azul"),
             desloc=(0, 0, MEIO))

    # alpendre da forja
    meia_agua(m, sul, -0.04, w + 0.04, 2.14, 1.94, 0.66, cor="_azul", prefixo="alpendre_")
    for x in (-1.29, 1.29):
        m.caixa("esteio", "madeira", x - 0.065, x + 0.065, 0, 1.92, z_sul + 0.52, z_sul + 0.65)
    forja(m, z_sul + 0.002)
    # fole à esquerda
    m.hexaedro("fole", "madeira",
               [(-1.20, 0.30, z_sul + 0.10), (-0.84, 0.42, z_sul + 0.10), (-0.84, 0.42, z_sul + 0.40), (-1.20, 0.30, z_sul + 0.40)],
               [(-1.20, 0.66, z_sul + 0.10), (-0.84, 0.50, z_sul + 0.10), (-0.84, 0.50, z_sul + 0.40), (-1.20, 0.66, z_sul + 0.40)])
    m.caixa("fole_base", "madeira_escura", -1.12, -0.98, 0, 0.32, z_sul + 0.16, z_sul + 0.34)
    # tenazes e martelos pendurados à direita
    sul.bloco(m, "suporte", "madeira", 1.90, 2.55, 1.24, 1.34, 0, 0.07)
    for u, tipo in ((1.98, 0), (2.20, 1), (2.42, 0)):
        sul.bloco(m, "ferramenta", "madeira_clara", u - 0.022, u + 0.022, 0.78, 1.26, 0.05, 0.09)
        a, b = ((0.09, 0.14) if tipo else (0.06, 0.10))
        sul.bloco(m, "ferramenta_ponta", "pedra_capa", u - a, u + a, 0.74, 0.74 + b, 0.05, 0.11)

    # frente (leste): porta na célula do jogo (z = 0) e a placa
    u_porta = z_sul - 0.0
    porta(m, leste, u_porta, soleira=True)
    placa(m, leste, 1.60, 0.96, largura=0.74, altura=0.66, simbolo=simbolo_bigorna, prefixo="placa")
    # oeste: a segunda placa e uma janela
    placa(m, oeste, 0.66, 0.96, largura=0.80, altura=0.66, simbolo=simbolo_bigorna, prefixo="placa_fundos")
    janela(m, oeste, 1.50, 0.92, 0.50, 0.62, folhas=2, nome="janela_oeste")
    # norte: janela e ferraduras numa tábua
    janela(m, norte, 0.72, 0.94, 0.62, 0.62, folhas=2, travessas=1, nome="janela_fundos")
    norte.bloco(m, "tabua", "madeira_escura", 1.34, 2.46, 0.98, 1.56, 0, 0.05)
    for u in (1.55, 1.90, 2.25):  # ferraduras
        arco = lambda r, k: (u + r * math.cos(math.radians(-55 + k * 29)), 1.27 + r * 1.15 * math.sin(math.radians(-55 + k * 29)))
        for k in range(10):
            norte.poli(m, "ferradura", "pedra_clara", [arco(0.15, k), arco(0.15, k + 1), arco(0.075, k + 1), arco(0.075, k)], 0.056)

    chamine(m, CHAMINE[0], CHAMINE[1], 1.85, h + s + 0.55, lado=0.62, capa=0.22)

    return {
        "porta": leste.p(u_porta, 0, 0.08),
        "chamine_boca": (CHAMINE[0], h + s + 0.79, CHAMINE[1]),
        "placa": leste.p(1.60, 1.29, 0.26),
        "placa_fundos": oeste.p(0.66, 1.29, 0.26),
        "forja": (-0.22, 0.5, 1.22),
    }
