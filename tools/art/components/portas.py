"""Porta de tábuas com postigo de quatro vidros e maçaneta dourada."""
from components.janelas import veneziana


def porta(m, face, u, largura=0.80, altura=1.50, postigo=True, soleira=False):
    u0, u1 = u - largura / 2, u + largura / 2
    face.bloco(m, "porta_marco", "madeira", u0 - 0.10, u1 + 0.10, 0, altura + 0.10, 0, 0.055)
    face.bloco(m, "porta", "porta", u0, u1, 0.0, altura, 0, 0.075)
    n = 4
    for k in range(1, n):  # frestas entre as tábuas
        x = u0 + k * largura / n
        face.placa(m, "porta", "madeira_escura", x - 0.018, x + 0.018, 0.02, altura - 0.02, 0.079)
    if postigo:
        a, b, c, d = u - 0.23, u + 0.23, altura * 0.55, altura * 0.86
        face.placa(m, "porta", "madeira_escura", a - 0.04, b + 0.04, c - 0.04, d + 0.04, 0.083)
        veneziana(m, face, a, b, c, d, 0.092, "postigo")
        for i in range(2):
            for j in range(2):
                x = a + i * (b - a) / 2
                y = c + j * (d - c) / 2
                face.placa(m, "porta", "vidro", x + 0.022, x + (b - a) / 2 - 0.022, y + 0.022, y + (d - c) / 2 - 0.022, 0.087)
    face.bloco(m, "porta_macaneta", "ouro", u1 - 0.18, u1 - 0.07, altura * 0.39, altura * 0.39 + 0.11, 0.075, 0.12)
    if soleira:
        face.bloco(m, "soleira", "pedra_junta", u0 - 0.12, u1 + 0.12, 0, 0.05, 0, 0.16)
