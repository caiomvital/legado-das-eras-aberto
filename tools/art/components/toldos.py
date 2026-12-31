"""Toldo listrado inclinado, com saia na frente."""


def toldo(m, face, u0, u1, alto=1.88, baixo=1.62, avanco=0.34, saia=0.18, listras=8, cores=("toldo_vermelho", "toldo_creme")):
    passo = (u1 - u0) / listras
    for k in range(listras):
        cor = cores[k % 2]
        a, b = u0 + k * passo, u0 + (k + 1) * passo
        m.poli("toldo", cor, [face.p(a, alto, 0.02), face.p(b, alto, 0.02), face.p(b, baixo, avanco), face.p(a, baixo, avanco)],
               fora=(0, 1, 0))
        m.poli("toldo", cor, [face.p(a, baixo, avanco), face.p(b, baixo, avanco), face.p(b, baixo - saia, avanco), face.p(a, baixo - saia, avanco)],
               fora=face.n)
    for u, k, sinal in ((u0, 0, -1), (u1, listras - 1, 1)):
        cor = cores[k % 2]
        m.poli("toldo", cor, [face.p(u, alto, 0.02), face.p(u, baixo, avanco), face.p(u, baixo - saia, avanco), face.p(u, baixo - saia, 0.02)],
               fora=(face.u[0] * sinal, 0, face.u[2] * sinal))
