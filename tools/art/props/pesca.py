"""Pesca: peixe, símbolo de placa, rede estendida, boias, remos e paredes de tábuas verticais."""
import math


def peixe(m, face, u, v, d, grupo, comp=0.46, alto=0.20, ang=0.0, corpo="peixe_claro", dorso="peixe_azul"):
    """Peixe chapado no plano de `face`, centrado em (u, v). `ang` em graus: 0 nada para a direita, 90 sobe."""
    c, s = math.cos(math.radians(ang)), math.sin(math.radians(ang))
    q = lambda mat, pts, dd: face.poli(m, grupo, mat, [(u + a * comp * c - b * alto * s, v + a * comp * s + b * alto * c) for a, b in pts], d + dd)
    q(corpo, [(0.50, 0.0), (0.32, 0.36), (0.05, 0.52), (-0.22, 0.30), (-0.30, 0.12), (-0.30, -0.12), (-0.22, -0.30), (0.05, -0.52), (0.32, -0.36)], 0.0)
    q(dorso, [(-0.27, -0.14), (-0.50, -0.55), (-0.43, 0.0), (-0.50, 0.55), (-0.27, 0.14)], 0.001)  # cauda
    q(dorso, [(0.48, 0.05), (0.32, 0.36), (0.05, 0.52), (-0.22, 0.30), (-0.29, 0.10), (0.05, 0.14)], 0.003)  # lombo
    q("vidro_brilho", [(-0.20, -0.14), (0.05, -0.34), (0.30, -0.22), (0.38, -0.08), (0.05, -0.10)], 0.004)  # barriga
    q("tinta", [(0.25, -0.02), (0.36, -0.02), (0.36, 0.20), (0.25, 0.20)], 0.006)  # olho


def placa_peixe(m, face, u, v0, largura=0.68, altura=0.52, grupo="placa"):
    """Tabuleta de madeira escura com um peixe grande."""
    u0, u1, v1 = u - largura / 2, u + largura / 2, v0 + altura
    face.bloco(m, grupo, "madeira_escura", u0, u1, v0, v1, 0.0, 0.09)
    face.placa(m, grupo, "toldo_creme", u0 + 0.055, u1 - 0.055, v0 + 0.055, v1 - 0.055, 0.095)
    peixe(m, face, u + 0.005, (v0 + v1) / 2, 0.102, grupo + "_peixe", comp=largura - 0.12, alto=altura * 0.66,
          corpo="peixe_azul", dorso="peixe_azul")


def boia(m, face, u, v, d, grupo, raio=0.17):
    """Boia redonda (anel vermelho e creme) pendurada na parede."""
    n = 16
    face.bloco(m, grupo + "_prego", "madeira_escura", u - 0.02, u + 0.02, v + raio - 0.02, v + raio + 0.08, 0, d)
    for k in range(n):
        a, b = 2 * math.pi * k / n, 2 * math.pi * (k + 1) / n
        p = lambda t, r: (u + r * math.cos(t), v + r * math.sin(t))
        cor = "toldo_vermelho" if (k + 2) % 8 < 4 else "toldo_creme"
        face.poli(m, grupo, cor, [p(a, raio * 0.48), p(a, raio), p(b, raio), p(b, raio * 0.48)], d)


def rede(m, face, u0, u1, v0, v1, d, grupo="rede", passo=0.27, fio=0.046):
    """Malha em losangos, corda no alto e boias de cortiça. A corda de cima faz barriga."""
    m.grupo(grupo, contorno=False)

    def topo(u):
        t = (u - u0) / (u1 - u0)
        return v1 - 0.20 * 4 * t * (1 - t)

    for sinal in (1, -1):
        k = -12
        while k < 24:
            base = u0 + k * passo
            k += 1
            # trecho da reta u = base + sinal * (v - v0) dentro do retângulo, em pedacinhos para seguir a corda
            n = 24
            for i in range(n):
                va, vb = v0 + (v1 - v0) * i / n, v0 + (v1 - v0) * (i + 1) / n
                ua, ub = base + sinal * (va - v0), base + sinal * (vb - v0)
                if min(ua, ub) < u0 or max(ua, ub) > u1 - fio or vb > topo(ub):
                    continue
                face.poli(m, grupo, "rede", [(ua, va), (ua + fio * 1.4, va), (ub + fio * 1.4, vb), (ub, vb)], d)
    n = 12
    for i in range(n):
        a, b = u0 + (u1 - u0) * i / n, u0 + (u1 - u0) * (i + 1) / n
        face.poli(m, grupo, "corda", [(a, topo(a) - 0.04), (b, topo(b) - 0.04), (b, topo(b) + 0.01), (a, topo(a) + 0.01)], d + 0.004)
    for i in range(5):
        u = u0 + 0.06 + i * (u1 - u0 - 0.12) / 4
        cor = "toldo_vermelho" if i % 2 == 0 else "ouro"
        face.bloco(m, grupo + "_cortica_%d" % i, cor, u - 0.065, u + 0.065, topo(u) - 0.085, topo(u) + 0.035, d, d + 0.06)
    face.bloco(m, grupo + "_barra", "madeira_escura", u0 - 0.04, u1 + 0.04, v0 - 0.02, v0 + 0.04, d - 0.02, d + 0.03)


def remo(m, face, u_pe, v_pe, d_pe, u_alto, v_alto, d_alto, grupo="remo"):
    """Remo encostado: cabo de baixo até a pá, que fica no alto."""
    pe, alto = (u_pe, v_pe, d_pe), (u_alto, v_alto, d_alto)
    em = lambda t: tuple(pe[i] + (alto[i] - pe[i]) * t for i in range(3))
    du, dv = u_alto - u_pe, v_alto - v_pe
    n = math.hypot(du, dv)
    lu, lv = -dv / n, du / n  # largura, no plano da parede

    def faixa(t0, t1, w0, w1, mat, g, dd=0.0):
        (a, b, c), (e, f, h) = em(t0), em(t1)
        m.poli(g, mat, [face.p(a - lu * w0, b - lv * w0, c + dd), face.p(a + lu * w0, b + lv * w0, c + dd),
                        face.p(e + lu * w1, f + lv * w1, h + dd), face.p(e - lu * w1, f - lv * w1, h + dd)], fora=face.n)

    faixa(0.0, 0.68, 0.035, 0.035, "madeira_clara", grupo)
    faixa(0.0, 0.07, 0.065, 0.065, "madeira", grupo, 0.003)
    faixa(0.64, 0.74, 0.035, 0.11, "madeira_clara", grupo, 0.006)
    faixa(0.74, 0.98, 0.11, 0.10, "madeira_clara", grupo, 0.006)
    faixa(0.98, 1.0, 0.10, 0.05, "madeira_clara", grupo, 0.006)
    faixa(0.82, 0.90, 0.111, 0.107, "toldo_vermelho", grupo, 0.009)


def tabuas(m, face, largura, altura, subida=0.0, passo=0.22, fresta=0.034, prefixo="parede"):
    """Parede de tábuas verticais gastas; com `subida`, fecha a empena em ponta."""
    alto = lambda u: altura + (subida * (1 - abs(2 * u / largura - 1)) if subida else 0.0)
    contorno = [(0, 0), (largura, 0), (largura, altura)] + ([(largura / 2, altura + subida)] if subida else []) + [(0, altura)]
    face.poli(m, prefixo, "tabua", contorno, 0)
    frestas = prefixo + "_frestas"
    m.grupo(frestas, contorno=False)
    n = max(1, round(largura / passo))
    lu = largura / n
    for k in range(n):
        a, b = k * lu, (k + 1) * lu
        meio = [(largura / 2, alto(largura / 2))] if subida and a < largura / 2 < b else []
        sorte = m.rng.random()
        if sorte < 0.22:  # tábua trocada ou mais encardida
            face.poli(m, frestas, "tabua_velha" if sorte < 0.13 else "tabua_nova",
                      [(a, 0), (b, 0), (b, alto(b))] + meio + [(a, alto(a))], 0.004)
        if k:
            face.poli(m, frestas, "tabua_fresta", [(a - fresta / 2, 0), (a + fresta / 2, 0), (a + fresta / 2, alto(a)), (a - fresta / 2, alto(a))], 0.008)
        if m.rng.random() < 0.4:  # prego ou nó da madeira
            u, v = a + lu * 0.5, m.rng.uniform(0.25, altura - 0.35)
            face.placa(m, frestas, "tabua_fresta", u - 0.025, u + 0.025, v, v + 0.06, 0.01)
