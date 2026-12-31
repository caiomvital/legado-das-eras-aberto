"""Barril com aros."""


def barril(m, x, z, raio=0.24, altura=0.52, grupo="barril"):
    m.cilindro(grupo, "madeira", (x, 0, z), raio * 0.86, raio, altura / 2)
    m.cilindro(grupo, "madeira", (x, altura / 2, z), raio, raio * 0.86, altura / 2, tampa="madeira_media")
    for y in (0.08, altura - 0.13):
        m.cilindro(grupo, "pedra_capa", (x, y, z), raio * 0.95, raio * 0.95, 0.05, tampa="pedra_capa")
