"""Janela de vidro azulado com brilho diagonal, caixilho, montantes e peitoril."""


def veneziana(m, face, u0, u1, v0, v1, d, grupo):
    """Duas folhas de madeira com travessas, rente ao vidro; só aparece no atlas fechado."""
    g = "fechada_" + grupo
    m.grupo(g, camada="fechada")
    face.placa(m, g, "porta", u0, u1, v0, v1, d)
    v = v0 + 0.11
    while v < v1 - 0.05:
        face.placa(m, g, "madeira_escura", u0, u1, v, v + 0.035, d + 0.002)
        v += 0.14
    meio = (u0 + u1) / 2
    face.placa(m, g, "madeira_escura", meio - 0.024, meio + 0.024, v0, v1, d + 0.004)


def janela(m, face, u, v0, largura, altura, folhas=2, travessas=0, peitoril=True, nome="janela"):
    g = nome
    u0, u1, v1 = u - largura / 2, u + largura / 2, v0 + altura
    borda = 0.085
    face.bloco(m, g, "madeira_media", u0, u1, v0, v1, 0, 0.05)
    iu0, iu1, iv0, iv1 = u0 + borda, u1 - borda, v0 + borda, v1 - borda
    face.placa(m, g, "vidro", iu0, iu1, iv0, iv1, 0.056)
    passo = (iu1 - iu0) / folhas
    for k in range(folhas):
        a, b = iu0 + k * passo, iu0 + (k + 1) * passo
        alt = iv1 - iv0
        # dois riscos diagonais de brilho por folha
        for desl, grosso in ((0.10, 0.085), (0.34, 0.05)):
            x0 = a + passo * desl
            x1 = min(b, x0 + passo * 0.55)
            topo = iv0 + alt * 0.92 * (x1 - x0) / (passo * 0.55)
            face.poli(m, g, "vidro_brilho", [(x0, iv0 + 0.02), (min(b, x0 + grosso), iv0 + 0.02), (min(b, x1 + grosso), topo), (x1, topo)], 0.059)
    for k in range(1, folhas):
        x = iu0 + k * passo
        face.bloco(m, g, "madeira_media", x - 0.032, x + 0.032, iv0, iv1, 0.05, 0.072)
    for k in range(1, travessas + 1):
        y = iv0 + k * (iv1 - iv0) / (travessas + 1)
        face.bloco(m, g, "madeira_media", iu0, iu1, y - 0.028, y + 0.028, 0.05, 0.072)
    if peitoril:
        face.bloco(m, g, "madeira", u0 - 0.05, u1 + 0.05, v0 - 0.075, v0 + 0.015, 0, 0.09)
    veneziana(m, face, iu0 - 0.035, iu1 + 0.035, iv0 - 0.02, iv1 + 0.03, 0.078, g)
