"""Saco amarrado (farinha, grãos)."""


def saco(m, x, z, raio=0.18, altura=0.36, grupo="saco"):
    m.cilindro(grupo, "toldo_creme", (x, 0, z), raio * 0.85, raio, altura * 0.55, lados=9)
    m.cilindro(grupo, "toldo_creme", (x, altura * 0.55, z), raio, raio * 0.35, altura * 0.35, lados=9)
    m.cilindro(grupo, "madeira_media", (x, altura * 0.88, z), raio * 0.3, raio * 0.42, altura * 0.14, lados=9)
