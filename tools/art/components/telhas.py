"""Telhas cerâmicas desenhadas uma a uma sobre um plano inclinado.

`plano(u, v, n)` devolve um ponto do jogo: u ao longo do beiral, v descendo da
cumeeira, n para fora do telhado. Cada telha tem corpo, brilho no alto à esquerda
e cantos inferiores arredondados; o fundo escuro aparece como rejunte.
"""


def telhas(m, grupo, plano, normal, comprimento, descida, largura=0.33, fiada=0.235, inverter_u=False, cor=""):
    colunas = max(1, round(comprimento / largura))
    linhas = max(1, round(descida / fiada))
    lu, lv = comprimento / colunas, descida / linhas

    def poli(mat, pontos, n):
        pts = []
        for u, v in pontos:
            u = min(comprimento, max(0.0, u))
            p = (min(descida, max(0.0, v)))
            q = plano(comprimento - u if inverter_u else u, p, n)
            if not pts or max(abs(a - b) for a, b in zip(q, pts[-1])) > 1e-6:
                pts.append(q)
        if len(pts) >= 3:
            m.poli(grupo, mat, pts, fora=normal)

    poli("rejunte" + cor, [(0, 0), (comprimento, 0), (comprimento, descida), (0, descida)], 0.0)
    fresta, canto = 0.026, 0.062
    for i in range(linhas):
        v0, v1 = i * lv + 0.012, (i + 1) * lv - 0.022
        desloca = (i % 2) * lu / 2
        for j in range(-1, colunas + 1):
            u0, u1 = j * lu + desloca + fresta / 2, (j + 1) * lu + desloca - fresta / 2
            if u1 <= 0.02 or u0 >= comprimento - 0.02:
                continue
            gasta = m.rng.random() < 0.07  # telha gasta, sem brilho
            poli("telha" + cor, [(u0, v0), (u1, v0), (u1, v1 - canto), (u1 - canto, v1), (u0 + canto, v1), (u0, v1 - canto)], 0.008)
            if not gasta:
                poli("telha" + cor + "_luz", [(u0, v0), (u0 + lu * 0.62, v0), (u0 + lu * 0.62, v0 + lv * 0.42), (u0, v0 + lv * 0.42)], 0.012)
