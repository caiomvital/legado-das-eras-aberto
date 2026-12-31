"""Casa: um pavimento, telhado vermelho com a empena virada para o sul, porta a leste.

Lote 3 x 3. Sem placa: chaminé, floreiras, óculo e soleira dizem que é moradia.
Varal, horta e canteiro em volta são do jogo (src/view/pixel/ambiente.ts).
"""
import math

from components.chamines import chamine
from components.fundacoes import fundacao
from components.janelas import janela
from components.nucleo import encaixar, faces_da_casa
from components.paredes import paredes
from components.portas import porta
from components.telhado import meia_agua, telhado
from props.comercio import floreira, lanterna

FICHA = {
    "id": "casa",
    "nome": "Casa",
    "lote": [3, 3],
    "porta": "leste",
    "semente": 5251,
    "largura": 2.7,
    "fundo": 2.7,
    "parede": 2.38,
    "subida": 1.18,
    "tela": [176, 192],
    "ancora": [88, 136],
    "integracao": {
        "sombra": {"paredes": [2.7, 2.38, 2.7], "cumeeira": "z", "beiral": 2.22, "topo": 3.62, "telhado": [2.98, 2.98]},
        "topo_aviso": 4.22,
    },
}
CHAMINE = (-0.62, -0.50)


def oculo(m, face, u, v, raio=0.21):
    """Janelinha redonda do sótão."""
    anel = lambda r, n=12: [(u + r * math.cos(2 * math.pi * (i + 0.5) / n), v + r * math.sin(2 * math.pi * (i + 0.5) / n)) for i in range(n)]
    face.poli(m, "oculo", "madeira_media", anel(raio + 0.07), 0.03)
    face.poli(m, "oculo", "vidro", anel(raio), 0.036)
    face.placa(m, "oculo", "madeira_media", u - 0.025, u + 0.025, v - raio, v + raio, 0.042)
    face.placa(m, "oculo", "madeira_media", u - raio, u + raio, v - 0.025, v + 0.025, 0.042)
    m.grupo("fechada_oculo", camada="fechada")
    face.poli(m, "fechada_oculo", "porta", anel(raio + 0.02), 0.05)
    for dv in (-0.08, 0.06):
        face.placa(m, "fechada_oculo", "madeira_escura", u - raio * 0.85, u + raio * 0.85, v + dv, v + dv + 0.035, 0.052)


def construir(m):
    w, d, h, s = FICHA["largura"], FICHA["fundo"], FICHA["parede"], FICHA["subida"]
    faces = faces_da_casa(w, d)

    def casca(sub):
        f = faces_da_casa(d, w)
        paredes(sub, f, d, w, h, s)
        telhado(sub, f, d, w, h, s, beiral=0.14, aba=0.14, cor="_rubro")

    encaixar(m, casca, giros=1)  # cumeeira de norte a sul: as empenas olham para sul e norte
    fundacao(m, w, d, altura=0.20, folga=0.05, material="pedra")
    m.grupo("vigas", contorno=False)
    for nome, f in faces.items():
        for u in (0.0, 2.7 - 0.14):
            f.bloco(m, "vigas", "madeira", u - 0.035, u + 0.175, 0.20, h, 0, 0.04)
        f.bloco(m, "vigas", "madeira_media", 0, 2.7, h - 0.11, h, 0, 0.045)
        f.bloco(m, "vigas", "madeira", 0, 2.7, 0.20, 0.29, 0, 0.04)
    for nome in ("sul", "norte"):
        f = faces[nome]
        f.bloco(m, "vigas", "madeira", 1.30, 1.40, 3.16, h + s - 0.08, 0, 0.05)
        oculo(m, f, 1.35, 2.80)
    for u in (0.46, 2.24):  # mãos-francesas pintadas no sul
        faces["oeste"].bloco(m, "vigas", "madeira", u - 0.05, u + 0.05, 0.29, h - 0.1, 0, 0.033)

    leste, sul, norte, oeste = faces["leste"], faces["sul"], faces["norte"], faces["oeste"]
    porta(m, leste, 1.35, soleira=True)
    meia_agua(m, leste, 0.70, 2.00, 2.16, 1.88, 0.30, cor="_rubro", prefixo="toldinho_")
    janela(m, leste, 0.47, 0.92, 0.50, 0.62, folhas=1, travessas=1, nome="janela_frente")
    floreira(m, leste, 0.47, 0.845, 0.60)
    janela(m, leste, 2.31, 0.92, 0.44, 0.62, folhas=1, travessas=1, nome="janela_frente_2")
    lanterna(m, leste, 1.96, 1.20)

    janela(m, sul, 1.35, 0.92, 1.04, 0.74, folhas=3, nome="janela_sul")
    floreira(m, sul, 1.35, 0.845, 1.16, grupo="floreira_sul")
    janela(m, norte, 1.35, 0.92, 0.84, 0.72, folhas=2, nome="janela_norte")
    floreira(m, norte, 1.35, 0.845, 0.96, grupo="floreira_norte")
    for u in (0.90, 1.80):
        janela(m, oeste, u, 0.98, 0.50, 0.60, folhas=2, travessas=1, nome="janela_oeste")

    chamine(m, CHAMINE[0], CHAMINE[1], 2.73, 3.80, lado=0.46)

    return {
        "porta": leste.p(1.35, 0, 0.08),
        "chamine_boca": (CHAMINE[0], 4.02, CHAMINE[1]),
    }
