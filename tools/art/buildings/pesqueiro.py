"""Cabana do pescador: tábuas gastas, telhado de palha acinzentada, porta ao sul e o lago a leste.

Lote 3 x 2. Um estrado cobre o lote; a cabana fica recuada para o fundo e para leste.
Sinais de peixe: tabuletas ao sul e ao norte, cata-vento na cumeeira, varal a oeste,
rede a leste (o lado do lago), remos ao norte, cesto e boias no estrado.
"""
from components.chamines import chamine
from components.janelas import janela
from components.nucleo import Face, encaixar, faces_da_casa
from components.portas import porta
from components.telhado import telhado
from props.cestos import cesto
from props.pesca import boia, peixe, placa_peixe, rede, remo, tabuas

ESTRADO = (2.9, 1.9)
PISO = 0.10
X0, X1, Z0, Z1 = -0.72, 1.24, -0.78, 0.56  # paredes da cabana
W, D = X1 - X0, Z1 - Z0
CX, CZ = (X0 + X1) / 2, (Z0 + Z1) / 2
H, SUBIDA = 2.12, 0.62
CHAMINE = (0.50, -0.30)  # no sistema da cabana

FICHA = {
    "id": "pesqueiro",
    "nome": "Cabana do pescador",
    "lote": [3, 2],
    "porta": "sul",
    "semente": 6173,
    "largura": ESTRADO[0],
    "fundo": ESTRADO[1],
    "base": list(ESTRADO),
    "parede": H + PISO,
    "subida": SUBIDA,
    "tela": [144, 168],
    "ancora": [72, 120],
    "integracao": {
        "sombra": {"paredes": [round(W, 2), H + PISO, round(D, 2)], "cumeeira": "x", "beiral": 2.03,
                   "topo": 2.90, "telhado": [round(W + 0.28, 2), round(D + 0.28, 2)]},
        "topo_aviso": 3.90,
    },
}


def cabana(m):
    """A casinha, centrada na origem, com o chão em y = 0."""
    faces = faces_da_casa(W, D)
    sul, leste, norte, oeste = faces["sul"], faces["leste"], faces["norte"], faces["oeste"]
    m.grupo("vigas", contorno=False)
    for nome, f in (("sul", sul), ("norte", norte)):
        tabuas(m, f, W, H, prefixo="parede_" + nome)
    for nome, f in (("leste", leste), ("oeste", oeste)):
        tabuas(m, f, D, H, SUBIDA, prefixo="parede_" + nome)
    for f, largo in ((sul, W), (norte, W), (leste, D), (oeste, D)):
        for u in (0.0, largo - 0.11):  # cunhais
            f.bloco(m, "vigas", "madeira_escura", u - 0.01, u + 0.12, 0, H, 0, 0.04)
        f.bloco(m, "vigas", "madeira_escura", 0, largo, 0, 0.11, 0, 0.045)
    telhado(m, faces, W, D, H, SUBIDA, beiral=0.09, aba=0.14, cor="_palha", largura=0.25, fiada=0.21)

    # sul: porta na célula do meio do lote, tabuleta e janelinha à direita
    u_porta = -CX + W / 2
    porta(m, sul, u_porta)
    direita = (u_porta + 0.50 + W - 0.11) / 2
    janela(m, sul, direita, 0.34, 0.50, 0.50, folhas=1, travessas=1, nome="janela_sul")
    placa_peixe(m, sul, direita + 0.01, 1.04, largura=0.76, altura=0.56, grupo="placa_sul")

    # norte (fundos): tabuleta, janela e dois remos encostados
    placa_peixe(m, norte, 0.54, 1.06, largura=0.80, altura=0.58, grupo="placa_norte")
    janela(m, norte, 0.54, 0.36, 0.50, 0.50, folhas=1, travessas=1, nome="janela_norte")
    remo(m, norte, 1.12, 0.05, 0.13, 1.76, 1.72, 0.07, grupo="remo_1")
    remo(m, norte, 1.76, 0.05, 0.17, 1.12, 1.72, 0.10, grupo="remo_2")

    # leste (lado do lago): rede estendida para secar e uma boia na empena
    rede(m, leste, 0.12, D - 0.12, 0.30, 1.62, 0.085)
    boia(m, leste, D / 2, 1.83, 0.10, "boia_leste", raio=0.22)

    # oeste: janela atrás do varal
    janela(m, oeste, D / 2, 0.85, 0.66, 0.60, folhas=2, travessas=1, nome="janela_oeste")
    boia(m, oeste, D / 2, H - 0.26, 0.08, "boia_oeste", raio=0.20)

    chamine(m, CHAMINE[0], CHAMINE[1], H + 0.15, H + 0.82, lado=0.27, capa=0.14)


def estrado(m):
    """Deque de tábuas sobre o lote inteiro."""
    a, b = ESTRADO[0] / 2, ESTRADO[1] / 2
    m.caixa("estrado_borda", "madeira_escura", -a, a, 0, 0.065, -b, b)
    n = 12
    for k in range(n):
        x0, x1 = -a + k * 2 * a / n, -a + (k + 1) * 2 * a / n
        m.grupo("estrado", contorno=False)
        m.caixa("estrado", "tabua_velha" if k % 4 == 2 else "tabua", x0 + 0.015, x1 - 0.015, 0.065, PISO, -b + 0.01, b - 0.01)
    m.caixa("estrado_junta", "tabua_fresta", -a + 0.02, a - 0.02, 0.055, 0.08, -b + 0.02, b - 0.02)


def varal(m):
    """Peixes pendurados pelo rabo para secar, a oeste da cabana."""
    x = -1.20
    za, zb = -0.80, 0.42
    for z in (za, zb):
        m.caixa("varal_poste", "madeira_media", x - 0.055, x + 0.055, PISO, 1.66, z - 0.055, z + 0.055)
        m.caixa("varal_pe", "madeira_escura", x - 0.10, x + 0.10, PISO, PISO + 0.07, z - 0.10, z + 0.10)
    m.caixa("varal_vara", "madeira", x - 0.04, x + 0.04, 1.55, 1.63, za - 0.08, zb + 0.08)
    f = Face((x, 0, za), (0, 0, 1), (-1, 0, 0))
    for i in range(3):
        u = 0.22 + i * 0.39
        v = 1.05 - (0.07 if i % 2 else 0.0)
        f.bloco(m, "varal_cordao", "rede", u - 0.015, u + 0.015, v + 0.22, 1.57, -0.015, 0.015)
        for lado, n in ((f, 0.02), (Face((x, 0, za), (0, 0, 1), (1, 0, 0)), 0.02)):  # os dois lados do peixe
            peixe(m, lado, u, v, n, "varal_peixe_%d" % i, comp=0.60, alto=0.28, ang=-90)


def cesto_de_peixe(m, x, z):
    def montar(sub):
        cesto(sub, 0, 0, raio=0.21, altura=0.30)
        for i, (dx, ang) in enumerate(((-0.12, 112), (0.13, 66))):
            f = Face((0, 0, 0.02 - i * 0.03), (1, 0, 0), (0, 0, 1))
            peixe(sub, f, dx, 0.50, 0.0, "cesto_peixe_%d" % i, comp=0.52, alto=0.22, ang=ang,
                  corpo="peixe_claro" if i == 0 else "vidro_brilho", dorso="peixe_azul")
            f2 = Face((0, 0, 0.015 - i * 0.03), (1, 0, 0), (0, 0, -1))
            peixe(sub, f2, dx, 0.50, 0.0, "cesto_peixe_%d" % i, comp=0.52, alto=0.22, ang=ang,
                  corpo="peixe_claro" if i == 0 else "vidro_brilho", dorso="peixe_azul")

    encaixar(m, montar, desloc=(x, PISO, z))


def boia_solta(m, x, z, grupo):
    """Boia de cortiça no chão, com duas faixas."""
    m.cilindro(grupo, "toldo_vermelho", (x, PISO, z), 0.09, 0.14, 0.11, lados=10)
    m.cilindro(grupo, "toldo_creme", (x, PISO + 0.11, z), 0.14, 0.14, 0.07, lados=10)
    m.cilindro(grupo, "toldo_vermelho", (x, PISO + 0.18, z), 0.14, 0.07, 0.10, lados=10)


def cata_vento(m):
    """Peixe de madeira na ponta oeste da cumeeira; lê-se das quatro vistas."""
    x, y = X0 + 0.20, PISO + H + SUBIDA
    m.caixa("cata_vento_haste", "madeira_escura", x - 0.025, x + 0.025, y, y + 0.34, CZ - 0.025, CZ + 0.025)
    for n in (1, -1):
        f = Face((x, 0, CZ), (1, 0, 0), (0, 0, n))
        peixe(m, f, 0.0, y + 0.48, 0.01, "cata_vento", comp=0.66, alto=0.36, ang=0 if n > 0 else 180,
              corpo="peixe_claro", dorso="peixe_azul")


def construir(m):
    estrado(m)
    encaixar(m, cabana, desloc=(CX, PISO, CZ))
    varal(m)
    cata_vento(m)
    cesto_de_peixe(m, -0.94, 0.73)
    boia_solta(m, 1.08, 0.76, "boia_chao")

    return {
        "porta": (0.0, 0.0, Z1 + 0.08),
        "chamine_boca": (CX + CHAMINE[0], PISO + H + 0.82 + 0.15, CZ + CHAMINE[1]),
    }
