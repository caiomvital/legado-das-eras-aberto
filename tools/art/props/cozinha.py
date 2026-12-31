"""Restaurante: placa de prato com peixe, caldeirão, ervas penduradas e louça."""
import math

from components.placas import _oval
from props.pesca import peixe


def simbolo_prato(m, face, u, v, d, grupo):
    """Prato grande com um peixe atravessado."""
    face.poli(m, grupo, "toldo_creme", _oval(u, v, 0.34, 0.28, n=18, expoente=1.0), d)
    face.poli(m, grupo, "pedra_clara", _oval(u, v, 0.25, 0.20, n=18, expoente=1.0), d + 0.003)
    peixe(m, face, u + 0.01, v, d + 0.008, grupo, comp=0.62, alto=0.27, corpo="peixe_azul", dorso="peixe_azul")


def ervas(m, face, u0, u1, v, d=0.07, grupo="ervas", n=3):
    """Vara com maços de ervas, réstia de alho e pimentas."""
    face.bloco(m, grupo + "_vara", "madeira_escura", u0, u1, v, v + 0.06, 0, d)
    for i in range(n):
        u = u0 + (i + 0.5) * (u1 - u0) / n
        g = grupo + "_%d" % i
        face.placa(m, g, "madeira_escura", u - 0.015, u + 0.015, v - 0.09, v, d)
        if i % 3 == 1:  # réstia de alho
            for k, du in enumerate((-0.04, 0.05, -0.02)):
                face.poli(m, g + "_%d" % k, "toldo_creme", _oval(u + du, v - 0.13 - k * 0.12, 0.10, 0.085, n=10, expoente=1.0), d + 0.003 * k)
        else:  # maço de folhas, largo embaixo
            cor, sombra = ("folha", "folha_escura") if i % 3 == 0 else ("folha_escura", "folha")
            face.poli(m, g, cor, [(u - 0.035, v - 0.07), (u + 0.035, v - 0.07), (u + 0.15, v - 0.36), (u + 0.08, v - 0.34),
                                  (u + 0.05, v - 0.46), (u, v - 0.37), (u - 0.07, v - 0.45), (u - 0.09, v - 0.34), (u - 0.15, v - 0.35)], d)
            face.poli(m, g, sombra, [(u - 0.012, v - 0.08), (u + 0.012, v - 0.08), (u + 0.05, v - 0.36), (u + 0.015, v - 0.36)], d + 0.003)
            face.placa(m, g, "toldo_vermelho", u - 0.05, u + 0.05, v - 0.12, v - 0.07, d + 0.006)


def prato(m, x, y, z, grupo="louca"):
    m.cilindro(grupo, "toldo_creme", (x, y, z), 0.08, 0.10, 0.03, lados=10)
    m.cilindro(grupo, "pao_sombra", (x, y + 0.03, z), 0.05, 0.05, 0.015, lados=8)


def caneca(m, x, y, z, grupo="caneca"):
    m.cilindro(grupo, "madeira", (x, y, z), 0.05, 0.055, 0.12, lados=8, tampa="toldo_creme")


def caldeirao(m, x, y, z, raio=0.24):
    """Caldeirão sobre brasas, com ensopado e concha."""
    for k in range(8):
        a = 2 * math.pi * k / 8
        cx, cz = x + math.cos(a) * raio, z + math.sin(a) * raio
        m.caixa("brasa_pedra", "pedra", cx - 0.055, cx + 0.055, y, y + 0.09, cz - 0.055, cz + 0.055)
    m.cilindro("brasa_fogo", "fogo", (x, y + 0.01, z), raio * 0.92, raio * 0.6, 0.17, lados=10)
    m.cilindro("caldeirao", "carvao", (x, y + 0.13, z), raio * 0.66, raio, 0.14, lados=12)
    m.cilindro("caldeirao", "carvao", (x, y + 0.27, z), raio, raio * 0.86, 0.15, lados=12)
    m.cilindro("caldeirao_borda", "pedra_capa", (x, y + 0.42, z), raio * 0.95, raio * 0.95, 0.06, lados=12)
    m.cilindro("ensopado", "pao", (x, y + 0.48, z), raio * 0.66, raio * 0.66, 0.012, lados=12)
    m.hexaedro("concha", "madeira_clara",
               [(x + 0.02, y + 0.47, z), (x + 0.07, y + 0.47, z), (x + 0.07, y + 0.47, z + 0.05), (x + 0.02, y + 0.47, z + 0.05)],
               [(x + 0.17, y + 0.82, z), (x + 0.22, y + 0.82, z), (x + 0.22, y + 0.82, z + 0.05), (x + 0.17, y + 0.82, z + 0.05)])
