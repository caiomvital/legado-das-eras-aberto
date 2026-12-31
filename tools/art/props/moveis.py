"""Móveis prontos: cadeira, mesa, banco e o símbolo de cadeira da placa."""


def cadeira(m, x, y, z, grupo="cadeira", costas="norte", madeira="madeira_clara", lado=0.36):
    """Cadeira com o encosto para o lado `costas` (norte, sul, leste, oeste)."""
    a = lado / 2
    for dx in (-a, a - 0.07):
        for dz in (-a, a - 0.07):
            m.caixa(grupo + "_pe", "madeira", x + dx, x + dx + 0.07, y, y + 0.34, z + dz, z + dz + 0.07)
    m.caixa(grupo, madeira, x - a - 0.02, x + a + 0.02, y + 0.34, y + 0.43, z - a - 0.02, z + a + 0.02)
    ex, ez = {"norte": (0, -1), "sul": (0, 1), "leste": (1, 0), "oeste": (-1, 0)}[costas]

    def peca(g, mat, t0, t1, y0, y1):
        """t corre ao longo do encosto, de -a a a."""
        if ez:
            z0 = z + ez * a - (0.06 if ez > 0 else 0.0)
            m.caixa(g, mat, x + t0, x + t1, y0, y1, z0, z0 + 0.06)
        else:
            x0 = x + ex * a - (0.06 if ex > 0 else 0.0)
            m.caixa(g, mat, x0, x0 + 0.06, y0, y1, z + t0, z + t1)

    for t in (-a, a - 0.07):
        peca(grupo + "_encosto", "madeira", t, t + 0.07, y + 0.43, y + 0.90)
    peca(grupo + "_encosto", madeira, -a, a, y + 0.78, y + 0.93)
    peca(grupo + "_encosto", madeira, -a + 0.05, a - 0.05, y + 0.60, y + 0.68)


def mesa(m, x0, x1, y, z0, z1, altura=0.55, grupo="mesa", madeira="madeira_clara"):
    for x in (x0 + 0.04, x1 - 0.12):
        for z in (z0 + 0.04, z1 - 0.12):
            m.caixa(grupo + "_pe", "madeira_media", x, x + 0.08, y, y + altura - 0.07, z, z + 0.08)
    m.caixa(grupo, madeira, x0, x1, y + altura - 0.08, y + altura, z0, z1)


def banco(m, x0, x1, y, z0, z1, altura=0.34, grupo="banco"):
    mesa(m, x0, x1, y, z0, z1, altura=altura, grupo=grupo, madeira="madeira")


def simbolo_cadeira(m, face, u, v, d, grupo, k=1.0, cor="madeira_escura"):
    """Cadeira de perfil, com traços grossos para ler em tela pequena."""
    q = lambda a0, a1, b0, b1: face.placa(m, grupo, cor, u + a0 * k, u + a1 * k, v + b0 * k, v + b1 * k, d)
    q(-0.19, -0.08, -0.23, 0.25)  # encosto e perna de trás
    q(-0.08, 0.20, -0.04, 0.07)   # assento
    q(0.09, 0.20, -0.23, -0.04)   # perna da frente
