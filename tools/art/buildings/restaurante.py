"""Restaurante: enxaimel, telhado ameixa, toldo verde e branco, terraço com mesa e caldeirão.

Lote 4 x 3, porta na face sul, na mesma célula da padaria (+0,5 do meio). O corpo recua
para o norte e o terraço da frente recebe mesa, banco e caldeirão; a porta fica livre.
"""
from components.chamines import chamine
from components.janelas import janela
from components.nucleo import encaixar, faces_da_casa
from components.paredes import paredes
from components.placas import placa
from components.portas import porta
from components.telhado import telhado
from components.toldos import toldo
from components.vigas import vigas
from props.comercio import floreira, lanterna
from props.cozinha import caldeirao, caneca, ervas, prato, simbolo_prato
from props.moveis import banco, mesa

BASE = (3.7, 2.7)
PISO = 0.09
W, D = 3.7, 2.10
CZ = -BASE[1] / 2 + D / 2  # encostado no fundo
H, SUBIDA = 2.45, 0.95
CHAMINE = (-1.05, -0.22)  # no sistema do corpo

FICHA = {
    "id": "restaurante",
    "nome": "Restaurante",
    "lote": [4, 3],
    "porta": "sul",
    "semente": 7331,
    "largura": BASE[0],
    "fundo": BASE[1],
    "parede": H + PISO,
    "subida": SUBIDA,
    "tela": [208, 216],
    "ancora": [104, 152],
    "integracao": {
        "sombra": {"paredes": [W, H + PISO, D], "cumeeira": "x", "beiral": 2.42, "topo": 3.55, "telhado": [4.18, 2.38]},
        "topo_aviso": 4.60,
    },
}


def corpo(m):
    faces = faces_da_casa(W, D)
    sul, leste, norte, oeste = faces["sul"], faces["leste"], faces["norte"], faces["oeste"]
    paredes(m, faces, W, D, H, SUBIDA)
    vigas(m, faces, W, D, H, montantes={"sul": [0.20], "leste": [D * 0.5], "norte": [W * 0.34, W * 0.66], "oeste": [D * 0.5]})
    telhado(m, faces, W, D, H, SUBIDA, beiral=0.14, aba=0.22, cor="_ameixa")

    # sul: janela larga, porta, placa; o toldo cobre a janela e a porta
    u_porta = W / 2 + 0.5
    janela(m, sul, 0.94, 0.66, 1.36, 0.86, folhas=3, nome="janela_salao")
    floreira(m, sul, 0.94, 0.59, 1.46)
    porta(m, sul, u_porta, largura=0.84)
    toldo(m, sul, 0.14, 2.90, alto=2.27, baixo=2.06, avanco=0.30, saia=0.14, listras=9, cores=("toldo_verde", "toldo_creme"))
    placa(m, sul, 3.27, 0.82, largura=0.82, altura=0.74, afasta=0.10, simbolo=simbolo_prato, prefixo="placa")
    lanterna(m, sul, 1.79, 1.28)

    # fundos: a segunda placa entre duas janelas
    for u in (0.66, W - 0.66):
        janela(m, norte, u, 0.80, 0.86, 0.80, folhas=2, travessas=1, nome="janela_fundos")
        floreira(m, norte, u, 0.73, 0.96, grupo="floreira_fundos")
    placa(m, norte, W / 2, 0.88, largura=0.96, altura=0.80, simbolo=simbolo_prato, prefixo="placa_fundos")

    # empenas: janela e ervas secando
    for nome, f in (("leste", leste), ("oeste", oeste)):
        janela(m, f, D / 2, 0.66, 1.00, 0.84, folhas=2, travessas=1, nome="janela_" + nome)
        ervas(m, f, 0.36, D - 0.36, 2.14, grupo="ervas_" + nome)

    chamine(m, CHAMINE[0], CHAMINE[1], H + 0.30, H + SUBIDA + 0.55, lado=0.64, capa=0.20)


def terraco(m):
    """Piso de lajotas sobre o lote."""
    a, b = BASE[0] / 2, BASE[1] / 2
    m.caixa("soco", "pedra_junta", -a, a, 0, PISO, -b, b)
    m.grupo("lajotas", contorno=False)
    z0 = CZ + D / 2
    for i in range(2):
        for k in range(10):
            x = -a + k * 2 * a / 10 + (0.18 if i else 0.0)
            z = z0 + i * (b - z0) / 2
            m.caixa("lajotas", "pedra", x + 0.02, min(a, x + 2 * a / 10) - 0.02, PISO, PISO + 0.004, z + 0.02, z + (b - z0) / 2 - 0.02)


def construir(m):
    terraco(m)
    encaixar(m, corpo, desloc=(0, PISO, CZ))
    z1 = CZ + D / 2
    # mesa posta e banco, a oeste da porta
    mesa(m, -1.52, -0.66, PISO, z1 + 0.14, z1 + 0.56, altura=0.52)
    banco(m, -1.82, -1.62, PISO, z1 + 0.10, z1 + 0.66)
    prato(m, -1.30, PISO + 0.52, z1 + 0.35)
    prato(m, -0.90, PISO + 0.52, z1 + 0.34)
    caneca(m, -1.09, PISO + 0.52, z1 + 0.25)
    caldeirao(m, 1.45, PISO, z1 + 0.37, raio=0.26)

    return {
        "porta": (0.5, 0.0, z1 + 0.08),
        "chamine_boca": (CHAMINE[0], PISO + H + SUBIDA + 0.75, CZ + CHAMINE[1]),
    }
