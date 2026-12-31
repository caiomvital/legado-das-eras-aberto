"""Trecho de cerca ao longo de x."""


def cerca(m, x0, x1, z, altura=0.55, grupo="cerca"):
    n = max(1, round((x1 - x0) / 0.5))
    for i in range(n + 1):
        x = x0 + i * (x1 - x0) / n
        m.caixa(grupo, "madeira_media", x - 0.05, x + 0.05, 0, altura, z - 0.05, z + 0.05)
    for y in (altura * 0.4, altura * 0.75):
        m.caixa(grupo, "madeira", x0, x1, y, y + 0.07, z - 0.025, z + 0.025)
