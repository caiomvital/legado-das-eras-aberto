"""Estalagem: sobrado de térreo de pedra, andar de enxaimel, telhado azul-esverdeado com empena na frente.

Lote 5 x 3, porta na face sul.
"""
from components.alvenaria import alvenaria
from components.chamines import chamine
from components.janelas import janela
from components.nucleo import encaixar, faces_da_casa
from components.paredes import paredes
from components.placas import placa
from components.portas import porta
from components.telhado import telhado
from props.comercio import floreira, lanterna, simbolo_caneca, tabuleta

TERREO = 1.92
FICHA = {
    "id": "estalagem",
    "nome": "Estalagem",
    "lote": [5, 3],
    "porta": "sul",
    "semente": 2207,
    "largura": 4.7,
    "fundo": 2.7,
    "parede": 3.25,
    "subida": 1.10,
    "tela": [208, 224],
    "ancora": [104, 160],
    "integracao": {
        "sombra": {"paredes": [4.7, 3.25, 2.7], "cumeeira": "x", "beiral": 3.14, "topo": 4.41, "telhado": [5.18, 2.98]},
        "topo_aviso": 5.05,
    },
}
CHAMINE = (1.55, -0.55)


def construir(m):
    w, d, h, s = FICHA["largura"], FICHA["fundo"], FICHA["parede"], FICHA["subida"]
    faces = faces_da_casa(w, d)
    u_porta = w / 2  # lote ímpar: a célula da porta é a do meio
    paredes(m, faces, w, d, h, s)
    for nome, face in faces.items():
        largo = w if nome in ("sul", "norte") else d
        # térreo de pedra
        face.placa(m, "terreo", "pedra", 0, largo, 0, TERREO, 0.004)
        alvenaria(m, face, largo, 0.0, TERREO - 0.08, d=0.008)
        # viga grossa entre os andares, cunhais, frechal e montantes do andar de cima
        face.bloco(m, "vigao", "madeira", -0.06, largo + 0.06, TERREO - 0.06, TERREO + 0.13, 0, 0.07)
        m.grupo("vigas", contorno=False)
        for u in (0.0, largo - 0.13):
            face.bloco(m, "vigas", "madeira", u - 0.02, u + 0.15, 0, h, 0, 0.035)
        face.bloco(m, "vigas", "madeira_media", 0, largo, h - 0.10, h, 0, 0.04)
    for nome, us in (("sul", (1.32, 3.38)), ("norte", (1.55, 3.15)), ("leste", (1.30,)), ("oeste", (1.40,))):
        for u in us:
            faces[nome].bloco(m, "vigas", "madeira", u - 0.055, u + 0.055, TERREO, h, 0, 0.032)

    telhado(m, faces, w, d, h, s, beiral=0.14, aba=0.24, cor="_verde")

    # empena da frente, sobre a porta
    largura_e, fundo_e, subida_e = 2.00, 1.55, 0.88

    def empena(sub):
        f = faces_da_casa(fundo_e, largura_e)
        telhado(sub, f, fundo_e, largura_e, h, subida_e, beiral=0.10, aba=0.13, cor="_verde", prefixo="lucarna_")
        f["oeste"].poli(sub, "oitao", "reboco", [(0, h - 0.02), (largura_e, h - 0.02), (largura_e / 2, h + subida_e)], 0.008)
        f["oeste"].bloco(sub, "vigas", "madeira", largura_e / 2 - 0.05, largura_e / 2 + 0.05, h + 0.68, h + subida_e - 0.05, 0, 0.04)
        janela(sub, f["oeste"], largura_e / 2, h + 0.14, 0.62, 0.50, folhas=2, peitoril=False, nome="janela_oitao")

    # giro de um quarto: o "oeste" da peça passa a olhar para o sul
    encaixar(m, empena, giros=1, desloc=(0, 0, d / 2 - fundo_e / 2 + 0.07))

    sul = faces["sul"]
    porta(m, sul, u_porta, largura=0.86, soleira=True)
    tabuleta(m, sul, u_porta, 1.68, largura=0.96, altura=0.56, k=1.05)
    for lado in (-0.70, 0.70):
        lanterna(m, sul, u_porta + lado, 1.22)
    for u in (0.78, w - 0.78):
        janela(m, sul, u, 0.70, 0.92, 0.74, folhas=2, nome="janela_terreo")
    for u, larg in ((0.70, 0.80), (1.86, 0.62), (w - 1.86, 0.62), (w - 0.70, 0.80)):
        janela(m, sul, u, 2.38, larg, 0.62, folhas=2, peitoril=False, nome="janela_alta")
        if larg > 0.7:  # sobre a tabuleta não vai floreira
            floreira(m, sul, u, 2.38, larg + 0.10)

    norte = faces["norte"]
    for u in (0.85, w / 2, w - 0.85):
        janela(m, norte, u, 0.78, 0.66, 0.64, folhas=2, nome="janela_fundos")
        janela(m, norte, u, 2.36, 0.62, 0.62, folhas=2, peitoril=False, nome="janela_fundos_alta")
        floreira(m, norte, u, 2.36, 0.72, grupo="floreira_fundos")

    # empenas: a caneca nas duas, para aparecer nas quatro vistas
    for nome, u_placa, u_janela in (("leste", d * 0.29, d * 0.74), ("oeste", d * 0.71, d * 0.26)):
        f = faces[nome]
        placa(m, f, u_placa, 0.86, largura=0.90, altura=0.70, simbolo=simbolo_caneca, prefixo="placa_" + nome)
        janela(m, f, u_janela, 0.74, 0.68, 0.70, folhas=2, nome="janela_" + nome)
        for u in (d * 0.27, d * 0.73):
            janela(m, f, u, 2.36, 0.58, 0.62, folhas=2, nome="janela_" + nome + "_alta")

    chamine(m, CHAMINE[0], CHAMINE[1], h + 0.25, h + s + 0.35, lado=0.50)

    return {
        "porta": sul.p(u_porta, 0, 0.08),
        "chamine_boca": (CHAMINE[0], h + s + 0.57, CHAMINE[1]),
        "placa": faces["leste"].p(d * 0.29, 1.21, 0.26),
        "placa_fundos": faces["oeste"].p(d * 0.71, 1.21, 0.26),
    }
