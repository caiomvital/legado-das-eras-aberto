"""Padaria de Rosa, segundo a referência principal fornecida por Caio.

Lote 4 x 3 células, porta na face sul (src/content/vila.ts, BUILDINGS).
"""
from components.chamines import chamine
from components.janelas import janela
from components.nucleo import faces_da_casa
from components.paredes import paredes
from components.placas import placa
from components.portas import porta
from components.telhado import telhado
from components.toldos import toldo
from components.vigas import vigas
from props.cestos import baguetes, cesto

FICHA = {
    "id": "padaria",
    "nome": "Padaria de Rosa",
    "lote": [4, 3],
    "porta": "sul",
    "semente": 1608,
    # corpo 0,3 menor que o lote, como em src/view/pixel/construcoes.ts
    "largura": 3.7,
    "fundo": 2.7,
    "parede": 2.20,
    "subida": 1.05,
    "status": "visual aprovado por Caio em 29/12/2026; correções posteriores ainda por conferir",
    "integracao": {
        "sombra": {"paredes": [3.7, 2.2, 2.7], "cumeeira": "x", "beiral": 2.09, "topo": 3.31, "telhado": [4.18, 2.98]},
        "topo_aviso": 4.17,
    },
}


def construir(m):
    w, d, h, s = FICHA["largura"], FICHA["fundo"], FICHA["parede"], FICHA["subida"]
    faces = faces_da_casa(w, d)
    # A porta fica na célula onde as pessoas param (doorCell): +0,5 do meio.
    u_porta = w / 2 + 0.5
    paredes(m, faces, w, d, h, s)
    vigas(m, faces, w, d, h, montantes={
        "sul": [w * 0.09, w * 0.42],
        "leste": [d * 0.34, d * 0.72],
        "norte": [w * 0.33, w * 0.67],
        "oeste": [d * 0.34, d * 0.72],
    })
    telhado(m, faces, w, d, h, s, beiral=0.14)

    # frente (sul)
    janela(m, faces["sul"], w * 0.27, 0.56, 1.20, 0.80, folhas=2)
    porta(m, faces["sul"], u_porta)
    toldo(m, faces["sul"], -0.16, w * 0.915, alto=2.20, baixo=1.97, avanco=0.30, saia=0.18)
    cesto(m, w / 2 - 0.28, d / 2 + 0.26)
    baguetes(m, w / 2 - 0.28, 0.48, d / 2 + 0.26)

    # empena leste: placa do pão e janela
    placa(m, faces["leste"], d * 0.29, 0.62)
    janela(m, faces["leste"], d * 0.76, 0.96, 0.72, 0.68, folhas=2)
    # fundos (norte): duas janelinhas de quatro vidros; empena oeste: a segunda placa e uma janela
    for u in (w * 0.24, w * 0.74):
        janela(m, faces["norte"], u, 0.90, 0.54, 0.60, folhas=2, travessas=1, peitoril=False, nome="janela_fundos")
    janela(m, faces["oeste"], d * 0.23, 0.96, 0.70, 0.68, folhas=2, nome="janela_oeste")
    placa(m, faces["oeste"], d * 0.70, 0.62, prefixo="placa_fundos")

    chamine(m, -0.55, -0.02, h + s - 0.45, h + s + 0.52)

    return {
        "porta": faces["sul"].p(u_porta, 0, 0.08),
        "chamine_boca": (-0.55, h + s + 0.72, -0.02),
        "placa": faces["leste"].p(d * 0.29, 0.94, 0.26),
        "placa_fundos": faces["oeste"].p(d * 0.70, 0.94, 0.26),
        "cesto": (w / 2 - 0.29, 0.2, d / 2 + 0.24),
    }
