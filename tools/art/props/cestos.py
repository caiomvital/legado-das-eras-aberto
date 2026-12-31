"""Cesto de ripas com baguetes em pé."""
import math


def cesto(m, x, z, raio=0.30, altura=0.44):
    """Cesto de vime: ripas claras, frisos e montantes escuros formando a trama, borda grossa."""
    g = "cesto"
    base = raio * 0.82
    m.cilindro(g, "vime", (x, 0, z), base, raio, altura, lados=12, tampa="madeira_escura")

    def ponto(t, y, folga=0.008):
        r = base + (raio - base) * y / altura + folga
        return (x + r * math.cos(t), y, z + r * math.sin(t))

    for k in range(12):
        t = 2 * math.pi * k / 12 + 0.13
        dt = 0.075
        m.poli(g, "vime_linha", [ponto(t - dt, 0.02), ponto(t + dt, 0.02), ponto(t + dt, altura), ponto(t - dt, altura)],
               fora=(math.cos(t), 0, math.sin(t)))
    for y in (0.09, 0.22):  # frisos horizontais, um pixel cada
        for k in range(24):
            a, b = 2 * math.pi * k / 24, 2 * math.pi * (k + 1) / 24
            m.poli(g, "vime_linha", [ponto(a, y, 0.014), ponto(b, y, 0.014), ponto(b, y + 0.042, 0.014), ponto(a, y + 0.042, 0.014)],
                   fora=(math.cos((a + b) / 2), 0, math.sin((a + b) / 2)))
    m.cilindro(g, "vime_borda", (x, altura - 0.04, z), raio + 0.035, raio + 0.035, 0.10, lados=14, tampa="vime_borda")
    m.cilindro(g, "madeira_escura", (x, altura + 0.055, z), raio * 0.74, raio * 0.74, 0.01, lados=14, tampa="madeira_escura")


def _pao(m, grupo, pe, ponta, grossura, lados=12, fatias=26):
    """Baguete: sólido alongado de `pe` a `ponta`, extremidades redondas e cortes claros em diagonal."""
    eixo = [ponta[i] - pe[i] for i in range(3)]
    comp = math.sqrt(sum(c * c for c in eixo))
    e = [c / comp for c in eixo]
    a = (e[1], -e[0], 0.0)
    n = math.hypot(a[0], a[1])
    a = (a[0] / n, a[1] / n, 0.0)
    b = (e[1] * a[2] - e[2] * a[1], e[2] * a[0] - e[0] * a[2], e[0] * a[1] - e[1] * a[0])

    def raio(t):
        d = min(t, 1 - t) * comp  # distância até a ponta mais próxima
        calota = grossura * 1.5
        return grossura * (1.0 if d >= calota else max(0.15, math.sqrt(max(0.0, 1 - (1 - d / calota) ** 2))))

    def p(t, ang):
        r = raio(t)
        return tuple(pe[i] + eixo[i] * t + r * (a[i] * math.cos(ang) + b[i] * math.sin(ang)) for i in range(3))

    for k in range(fatias):
        t0, t1 = k / fatias, (k + 1) / fatias
        for i in range(lados):
            u, v = 2 * math.pi * i / lados, 2 * math.pi * (i + 1) / lados
            meio = (u + v) / 2
            # três cortes na metade de cima, inclinados
            s = (t0 + t1) / 2 * comp + 0.055 * math.cos(meio - 2.2)
            # corte claro com a aba de casca mais escura logo abaixo
            perto = [s - comp * c for c in (0.64, 0.84)]
            corte = any(0 <= d < 0.055 for d in perto)
            aba = any(-0.030 <= d < 0 for d in perto) and math.cos(meio - 2.2) < 0
            fora = tuple(a[j] * math.cos(meio) + b[j] * math.sin(meio) for j in range(3))
            m.poli(grupo, "pao_corte" if corte else "pao_aba" if aba else "pao_casca", [p(t0, u), p(t0, v), p(t1, v), p(t1, u)], fora=fora)


def baguetes(m, x, y, z, comprimento=0.94, grossura=0.084):
    """Três pães em leque saindo do cesto."""
    # (pé dx, pé dz, abertura em x, abertura em z, tamanho)
    vagas = [(-0.17, 0.02, -0.02, -0.06, 0.90), (0.00, -0.07, 0.12, -0.12, 1.0), (0.17, -0.02, 0.24, -0.06, 0.86)]
    for k, (dx, dz, ix, iz, c) in enumerate(vagas):
        h = comprimento * c
        pe = (x + dx * 0.6, y - 0.22, z + dz)
        _pao(m, f"baguete_{k}", pe, (pe[0] + ix, pe[1] + h, pe[2] + iz), grossura)
