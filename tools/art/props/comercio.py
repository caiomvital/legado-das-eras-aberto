"""Peças que dizem para que o prédio serve: símbolos de placa, floreira, lanterna, toras, serrote."""
import math

from components.placas import _oval


def simbolo_caneca(m, face, u, v, d, grupo, k=1.0):
    q = lambda mat, pts, dd=0.0: face.poli(m, grupo, mat, [(u + a * k, v + b * k) for a, b in pts], d + dd)
    q("ouro", [(0.11, 0.11), (0.29, 0.11), (0.29, -0.13), (0.11, -0.13), (0.11, -0.06), (0.21, -0.06), (0.21, 0.04), (0.11, 0.04)])
    q("pao_placa", [(-0.20, -0.21), (0.12, -0.21), (0.12, 0.12), (-0.20, 0.12)], 0.003)
    q("pao_placa_luz", [(-0.15, -0.17), (-0.07, -0.17), (-0.07, 0.10), (-0.15, 0.10)], 0.006)
    face.poli(m, grupo, "toldo_creme", _oval(u - 0.04 * k, v + 0.14 * k, 0.23 * k, 0.09 * k), d + 0.008)


def simbolo_bigorna(m, face, u, v, d, grupo, k=1.0):
    q = lambda mat, pts, dd=0.0: face.poli(m, grupo, mat, [(u + a * k, v + b * k) for a, b in pts], d + dd)
    q("toldo_creme", [(-0.34, 0.15), (0.25, 0.15), (0.25, 0.0), (0.09, -0.02), (0.07, -0.11), (0.19, -0.14), (0.19, -0.23),
                      (-0.19, -0.23), (-0.19, -0.14), (-0.07, -0.11), (-0.09, -0.02), (-0.20, 0.03)])
    q("pedra", [(-0.19, -0.23), (0.19, -0.23), (0.19, -0.17), (-0.19, -0.17)], 0.003)


def tabuleta(m, face, u, v0, largura=0.92, altura=0.52, simbolo=simbolo_caneca, k=0.9, grupo="tabuleta"):
    """Placa fixa sobre a porta."""
    u0, u1, v1 = u - largura / 2, u + largura / 2, v0 + altura
    face.bloco(m, grupo, "madeira", u0, u1, v0, v1, 0.07, 0.15)
    face.placa(m, grupo, "madeira_escura", u0 + 0.07, u1 - 0.07, v0 + 0.07, v1 - 0.07, 0.155)
    simbolo(m, face, u, (v0 + v1) / 2, 0.16, grupo + "_simbolo", k=k)


def floreira(m, face, u, v, largura, grupo="floreira", avanco=0.13):
    """Caixa de flores presa sob a janela; `v` é o topo da caixa."""
    u0, u1 = u - largura / 2, u + largura / 2
    face.bloco(m, grupo, "madeira_media", u0, u1, v - 0.13, v, 0, avanco)
    n = max(3, int(largura / 0.17))
    cores = ("toldo_vermelho", "ouro", "toldo_creme")
    for i in range(n):
        x = u0 + 0.07 + i * (largura - 0.14) / (n - 1)
        face.bloco(m, grupo + "_folha", "folha", x - 0.07, x + 0.07, v, v + 0.08, avanco - 0.09, avanco + 0.01)
        cor = cores[i % 3]
        face.bloco(m, grupo + "_flor_%d" % (i % 3), cor, x - 0.038, x + 0.038, v + 0.07, v + 0.15, avanco - 0.05, avanco + 0.02)


def lanterna(m, face, u, v, grupo="lanterna"):
    face.bloco(m, grupo, "madeira_escura", u - 0.025, u + 0.025, v + 0.22, v + 0.28, 0, 0.14)
    face.bloco(m, grupo, "pedra_capa", u - 0.09, u + 0.09, v + 0.17, v + 0.23, 0.05, 0.22)
    face.bloco(m, grupo, "fogo_claro", u - 0.065, u + 0.065, v - 0.03, v + 0.17, 0.07, 0.20)
    face.bloco(m, grupo, "pedra_capa", u - 0.08, u + 0.08, v - 0.08, v - 0.03, 0.06, 0.21)


def tora(m, grupo, p0, p1, raio, lados=9, casca="madeira_media", topo="madeira_clara"):
    """Tronco deitado de p0 a p1 (eixo x ou z), com o anel do cerne nas pontas."""
    eixo = 0 if abs(p1[0] - p0[0]) > abs(p1[2] - p0[2]) else 2

    def p(base, ang, r, avanca=0.0):
        q = list(base)
        q[2 - eixo] += r * math.cos(ang)
        q[1] += r * math.sin(ang)
        q[eixo] += avanca
        return tuple(q)

    ang = [2 * math.pi * (i + 0.5) / lados for i in range(lados)]
    for i in range(lados):
        a, b = ang[i], ang[(i + 1) % lados]
        meio = 2 * math.pi * (i + 1) / lados
        fora = [0.0, math.sin(meio), 0.0]
        fora[2 - eixo] = math.cos(meio)
        m.poli(grupo, casca, [p(p0, a, raio), p(p0, b, raio), p(p1, b, raio), p(p1, a, raio)], fora=fora)
    for base, outro in ((p0, p1), (p1, p0)):
        s = 1.0 if base[eixo] > outro[eixo] else -1.0
        fora = [0.0, 0.0, 0.0]
        fora[eixo] = s
        for r, mat, dd in ((raio, topo, 0.0), (raio * 0.55, "madeira", 0.004), (raio * 0.28, topo, 0.008)):
            m.poli(grupo, mat, [p(base, a, r, s * dd) for a in ang], fora=fora)
