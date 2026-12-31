"""Juntas de blocos de pedra sobre uma parede lisa do material "pedra"."""


def alvenaria(m, face, largura, v0, v1, d=0.006, bloco=0.50, fiada=0.27, empena=None, grupo="alvenaria"):
    """`empena` = (h, subida): acima de h as juntas acompanham o triângulo do oitão."""
    m.grupo(grupo, contorno=False)

    def limites(v):
        if empena and v > empena[0]:
            r = (v - empena[0]) / empena[1] * largura / 2
            return r, largura - r
        return 0.0, largura

    v, i = v0, 0
    while v < v1 - 0.06:
        topo = min(v + fiada, v1)
        a, b = limites(topo)
        if b - a > 0.2:
            face.placa(m, grupo, "pedra_junta", a, b, v, v + 0.034, d)
            u = (i % 2) * bloco / 2 + 0.12
            while u < largura:
                if a + 0.05 < u < b - 0.08:
                    face.placa(m, grupo, "pedra_junta", u, u + 0.034, v, topo, d + 0.001)
                    if m.rng.random() < 0.14 and u + bloco < b:  # pedra mais escura
                        face.placa(m, grupo, "pedra_junta", u + 0.034, u + bloco, v + 0.034, topo, d + 0.002)
                u += bloco
        v, i = v + fiada, i + 1
