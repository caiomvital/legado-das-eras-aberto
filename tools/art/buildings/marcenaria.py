"""Marcenaria: base de pedra, tábuas deitadas, telhado mostarda e portão aberto para a bancada.

Lote 3 x 2, porta (o portão) ao sul na célula central. A empena olha para a rua e para os
fundos, com a placa de cadeira nas duas. Do lado de fora ficam os móveis prontos.
"""
from components.alvenaria import alvenaria
from components.janelas import janela
from components.nucleo import encaixar, faces_da_casa
from components.telhado import telhado
from props.moveis import cadeira, mesa, simbolo_cadeira

BASE = (2.9, 1.9)
PISO = 0.09
X0, X1, Z0, Z1 = -0.90, 1.30, -0.93, 0.45
W, D = X1 - X0, Z1 - Z0
CX, CZ = (X0 + X1) / 2, (Z0 + Z1) / 2
H, SUBIDA = 1.92, 1.04
VAO, ALTO_VAO = 1.16, 1.54  # portão, centrado em x = 0 do lote
PEDRA = 0.56

FICHA = {
    "id": "marcenaria",
    "nome": "Marcenaria",
    "lote": [3, 2],
    "porta": "sul",
    "semente": 8443,
    "largura": BASE[0],
    "fundo": BASE[1],
    "base": list(BASE),
    "parede": H + PISO,
    "subida": SUBIDA,
    "tela": [144, 168],
    "ancora": [72, 120],
    "integracao": {
        "sombra": {"paredes": [W, H + PISO, round(D, 2)], "cumeeira": "z", "beiral": 1.87, "topo": 3.08, "telhado": [2.44, 1.52]},
        "topo_aviso": 3.60,
    },
}


def tabuado(m, face, largo, v0, v1, prefixo, limite=None):
    """Tábuas deitadas; `limite(v)` dá o intervalo de u em cada altura (empena)."""
    g = prefixo + "_frestas"
    m.grupo(g, contorno=False)
    v = v0 + 0.21
    while v < v1 - 0.06:
        a, b = limite(v) if limite else (0, largo)
        face.placa(m, g, "madeira_media", a, b, v, v + 0.034, 0.006)
        v += 0.21


def placa_cadeira(m, face, u, v0, grupo, largura=0.70, altura=0.60):
    u0, u1, v1 = u - largura / 2, u + largura / 2, v0 + altura
    face.bloco(m, grupo, "madeira_escura", u0, u1, v0, v1, 0.02, 0.10)
    face.placa(m, grupo, "toldo_creme", u0 + 0.055, u1 - 0.055, v0 + 0.055, v1 - 0.055, 0.105)
    simbolo_cadeira(m, face, u, (v0 + v1) / 2, 0.112, grupo + "_simbolo", k=1.08)


def oficina(m):
    faces = faces_da_casa(W, D)
    sul, leste, norte, oeste = faces["sul"], faces["leste"], faces["norte"], faces["oeste"]
    meio = -CX + W / 2  # u do centro do lote na fachada
    a, b = meio - VAO / 2, meio + VAO / 2
    m.grupo("vigas", contorno=False)

    def empena(v):
        k = 0 if v <= H else (v - H) / SUBIDA * W / 2
        return (k, W - k)

    # fachada em volta do vão, com a empena
    sul.poli(m, "parede_sul", "madeira", [(0, 0), (a, 0), (a, ALTO_VAO), (0, ALTO_VAO)], 0)
    sul.poli(m, "parede_sul", "madeira", [(b, 0), (W, 0), (W, ALTO_VAO), (b, ALTO_VAO)], 0)
    sul.poli(m, "parede_sul", "madeira", [(0, ALTO_VAO), (W, ALTO_VAO), (W, H), (W / 2, H + SUBIDA), (0, H)], 0)
    norte.poli(m, "parede_norte", "madeira", [(0, 0), (W, 0), (W, H), (W / 2, H + SUBIDA), (0, H)], 0)
    for nome, f in (("leste", leste), ("oeste", oeste)):
        f.placa(m, "parede_" + nome, "madeira", 0, D, 0, H, 0)
    tabuado(m, norte, W, PEDRA, H + SUBIDA - 0.15, "norte", empena)
    tabuado(m, sul, W, ALTO_VAO + 0.02, H + SUBIDA - 0.15, "sul", empena)
    for nome, f in (("leste", leste), ("oeste", oeste)):
        tabuado(m, f, D, PEDRA, H, nome)
        alvenaria(m, f, D, 0, PEDRA, d=0.012)
        f.placa(m, "base_" + nome, "pedra", 0, D, 0, PEDRA, 0.008)
    norte.placa(m, "base_norte", "pedra", 0, W, 0, PEDRA, 0.008)
    alvenaria(m, norte, W, 0, PEDRA, d=0.012)
    for u0, u1 in ((0, a), (b, W)):
        sul.placa(m, "base_sul", "pedra", u0, u1, 0, PEDRA, 0.008)
        tabuado(m, sul, u1, PEDRA, ALTO_VAO, "sul_%d" % int(u0 > 0), lambda v, u0=u0, u1=u1: (u0, u1))
    for f, largo in ((sul, W), (norte, W), (leste, D), (oeste, D)):
        for u in (0.0, largo - 0.11):
            f.bloco(m, "vigas", "madeira_media", u - 0.015, u + 0.125, 0, H, 0, 0.045)

    # interior visível: piso, paredes de dentro, bancada e ferramentas
    fundo = -0.80  # profundidade do interior
    sul.poli(m, "dentro_fundo", "madeira_media", [(a, 0), (b, 0), (b, ALTO_VAO), (a, ALTO_VAO)], fundo)
    for u in (a, b):
        m.poli("dentro_lado", "madeira_escura", [sul.p(u, 0, fundo), sul.p(u, 0, 0), sul.p(u, ALTO_VAO, 0), sul.p(u, ALTO_VAO, fundo)],
               fora=(1 if u == a else -1, 0, 0))
    m.poli("dentro_piso", "pedra_junta", [sul.p(a, 0.01, fundo), sul.p(b, 0.01, fundo), sul.p(b, 0.01, 0), sul.p(a, 0.01, 0)], fora=(0, 1, 0))
    sul.bloco(m, "bancada", "madeira_clara", a + 0.08, b - 0.08, 0.60, 0.72, -0.52, -0.16)
    for u in (a + 0.14, b - 0.24):
        sul.bloco(m, "bancada_pe", "madeira_escura", u, u + 0.10, 0.01, 0.60, -0.48, -0.20)
    sul.bloco(m, "tabua_na_bancada", "madeira", a + 0.20, meio + 0.10, 0.72, 0.80, -0.40, -0.26)
    sul.bloco(m, "plaina", "pedra_capa", meio + 0.18, meio + 0.40, 0.72, 0.84, -0.36, -0.24)
    sul.bloco(m, "plaina_cabo", "fogo_fundo", meio + 0.22, meio + 0.28, 0.84, 0.92, -0.33, -0.27)
    # serrote, esquadro e martelo na parede do fundo
    d = fundo + 0.02
    sul.poli(m, "serrote", "pedra_clara", [(a + 0.16, 1.36), (a + 0.70, 1.36), (a + 0.62, 1.20), (a + 0.20, 1.14)], d)
    sul.bloco(m, "serrote_cabo", "fogo_fundo", a + 0.10, a + 0.20, 1.14, 1.38, fundo, fundo + 0.05)
    sul.bloco(m, "martelo_cabo", "madeira_clara", b - 0.26, b - 0.20, 0.96, 1.34, fundo, fundo + 0.05)
    sul.bloco(m, "martelo", "pedra_capa", b - 0.36, b - 0.10, 1.34, 1.44, fundo, fundo + 0.07)

    # moldura do portão e as duas folhas recolhidas
    for u0, u1 in ((a - 0.09, a), (b, b + 0.09)):
        sul.bloco(m, "marco", "madeira_escura", u0, u1, 0, ALTO_VAO + 0.09, 0, 0.07)
    sul.bloco(m, "marco", "madeira_escura", a, b, ALTO_VAO, ALTO_VAO + 0.09, 0, 0.07)
    for nome, u0, u1 in (("folha_oeste", a - 0.36, a - 0.09), ("folha_leste", b + 0.09, b + 0.36)):
        sul.bloco(m, nome, "porta", u0, u1, 0.02, ALTO_VAO, 0.01, 0.075)
        for v in (0.30, 1.22):
            sul.bloco(m, nome + "_ferro", "pedra_capa", u0, u1, v, v + 0.07, 0.075, 0.09)
    # portão fechado (atlas fechado)
    m.grupo("fechada_portao", camada="fechada")
    sul.placa(m, "fechada_portao", "porta", a, b, 0.01, ALTO_VAO, 0.076)
    for k in range(1, 6):
        u = a + k * VAO / 6
        sul.placa(m, "fechada_portao", "madeira_escura", u - 0.018, u + 0.018, 0.02, ALTO_VAO, 0.078)
    for v in (0.30, 1.22):
        sul.placa(m, "fechada_portao", "pedra_capa", a, b, v, v + 0.07, 0.080)
    sul.placa(m, "fechada_portao", "ouro", meio - 0.12, meio - 0.04, 0.72, 0.82, 0.082)

    # placas na empena da frente e na dos fundos
    placa_cadeira(m, sul, W / 2 - 0.05, 1.68, "placa", largura=0.66, altura=0.62)
    placa_cadeira(m, norte, W / 2, 1.02, "placa_fundos", largura=0.84, altura=0.72)

    janela(m, leste, D / 2, 0.76, 0.76, 0.66, folhas=2, travessas=1, nome="janela_rio")
    janela(m, oeste, D * 0.70, 0.76, 0.58, 0.62, folhas=2, nome="janela_oeste")


def telhado_de_frente(m):
    """Cumeeira norte-sul: a peça é montada de lado e girada um quarto de volta."""
    def peca(sub):
        telhado(sub, faces_da_casa(D, W), D, W, H, SUBIDA, beiral=0.12, aba=0.07, cor="_mostarda", largura=0.29)

    encaixar(m, peca, giros=1, desloc=(CX, PISO, CZ))


def construir(m):
    a, b = BASE[0] / 2, BASE[1] / 2
    m.caixa("soco", "pedra_junta", -a, a, 0, 0.06, -b, b)
    m.caixa("piso", "pedra", -a + 0.05, a - 0.05, 0.06, PISO, -b + 0.05, b - 0.05)
    encaixar(m, oficina, desloc=(CX, PISO, CZ))
    telhado_de_frente(m)

    # móveis prontos do lado de fora, sem tapar o portão
    cadeira(m, -1.14, PISO, 0.68, grupo="cadeira_frente", costas="oeste", lado=0.38)
    mesa(m, 0.80, 1.38, PISO, 0.54, 0.92, altura=0.50, grupo="mesinha")
    m.cilindro("vaso", "beiral", (1.09, PISO + 0.50, 0.73), 0.06, 0.085, 0.13, lados=8, tampa="folha")
    cadeira(m, -1.17, PISO, -0.56, grupo="cadeira_oeste", costas="oeste")
    # tábuas encostadas na parede oeste
    for i, (z, alto, mat) in enumerate(((-0.24, 1.62, "madeira_clara"), (-0.05, 1.78, "madeira"), (0.14, 1.50, "madeira_clara"))):
        m.hexaedro("tabua_%d" % i, mat,
                   [(X0 - 0.30, PISO, z), (X0 - 0.22, PISO, z), (X0 - 0.22, PISO, z + 0.15), (X0 - 0.30, PISO, z + 0.15)],
                   [(X0 - 0.10, alto, z), (X0 - 0.02, alto, z), (X0 - 0.02, alto, z + 0.15), (X0 - 0.10, alto, z + 0.15)])

    return {"porta": (0.0, 0.0, Z1 + 0.08)}
