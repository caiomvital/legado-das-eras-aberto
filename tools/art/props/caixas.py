"""Caixote com moldura."""


def caixote(m, x, z, lado=0.44, grupo="caixote"):
    a = lado / 2
    m.caixa(grupo, "madeira", x - a, x + a, 0, lado, z - a, z + a)
    for y in (0.0, lado - 0.06):
        m.caixa(grupo, "madeira_media", x - a - 0.012, x + a + 0.012, y, y + 0.06, z - a - 0.012, z + a + 0.012)
