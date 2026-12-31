"""Placa de madeira pendurada em um braço paralelo à parede, com um símbolo em relevo."""
import math


def _oval(cu, cv, ru, rv, n=16, expoente=0.8):
    pts = []
    for i in range(n):
        t = 2 * math.pi * i / n
        c, s = math.cos(t), math.sin(t)
        pts.append((cu + ru * math.copysign(abs(c) ** expoente, c), cv + rv * math.copysign(abs(s) ** expoente, s)))
    return pts


def simbolo_pao(m, face, u, v, d, grupo):
    face.poli(m, grupo, "pao_placa", _oval(u, v, 0.37, 0.19), d)
    face.poli(m, grupo, "pao_placa_luz", _oval(u - 0.03, v + 0.055, 0.28, 0.09), d + 0.004)
    for k in (-1, 0, 1):
        x = u + k * 0.15
        face.poli(m, grupo, "madeira", [(x - 0.075, v - 0.01), (x - 0.02, v - 0.01), (x + 0.075, v + 0.12), (x + 0.02, v + 0.12)], d + 0.008)


def placa(m, face, u, v0, largura=0.98, altura=0.68, afasta=0.17, simbolo=simbolo_pao, prefixo="placa"):
    u0, u1, v1 = u - largura / 2, u + largura / 2, v0 + altura
    braco = v1 + 0.24
    d0, d1 = afasta, afasta + 0.09
    face.bloco(m, prefixo + "_braco", "madeira_media", u0 - 0.20, u1 + 0.06, braco, braco + 0.10, d0, d1)
    for x in (u0 - 0.14, u1 - 0.06):  # suportes até a parede
        face.bloco(m, prefixo + "_braco", "madeira_escura", x, x + 0.08, braco + 0.02, braco + 0.09, 0, d0)
    for x in (u0 + 0.16, u1 - 0.22):  # tiras
        face.bloco(m, prefixo + "_tira", "ouro", x, x + 0.065, v1 - 0.02, braco, d0 + 0.02, d0 + 0.06)
    canto = 0.09
    contorno = [(u0 + canto, v0), (u1 - canto, v0), (u1, v0 + canto), (u1, v1 - canto), (u1 - canto, v1), (u0 + canto, v1), (u0, v1 - canto), (u0, v0 + canto)]
    face.bloco(m, prefixo, "madeira_escura", u0 + 0.03, u1 - 0.03, v0 + 0.03, v1 - 0.03, d0, d1 - 0.012)
    face.poli(m, prefixo, "madeira_media", contorno, d1)
    face.placa(m, prefixo, "madeira_escura", u0 + 0.065, u1 - 0.065, v0 + 0.065, v1 - 0.065, d1 + 0.004)
    simbolo(m, face, u, (v0 + v1) / 2, d1 + 0.01, prefixo + "_simbolo")
