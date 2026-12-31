"""Telhado de duas águas com cumeeira em x, telhas, testeiras e tábuas de empena."""
import math

from components.telhas import telhas


def sulcos(cor):
    """Cores (água, sulco) da hachura usada quando a água é vista quase de lado."""
    return ("telha" + cor + "_media", "telha" + cor + "_funda")


def meia_agua(m, face, u0, u1, alto, baixo, avanco, cor="", prefixo="meia_", espessura=0.07):
    """Telhadinho de uma água encostado numa parede, descendo para fora dela."""
    descida = math.hypot(avanco, alto - baixo)
    fora_v, fora_n = avanco / descida, (alto - baixo) / descida
    normal = (face.n[0] * fora_n, fora_v, face.n[2] * fora_n)

    def plano(u, v, n):
        return face.p(u0 + u, alto - (alto - baixo) / descida * v + fora_v * n, avanco / descida * v + fora_n * n)

    comp = u1 - u0
    telhas(m, prefixo + "telhado", plano, normal, comp, descida, cor=cor)
    m.grupo(prefixo + "rasante")["rasante_de"] = normal
    m.grupo(prefixo + "rasante")["hachura"] = sulcos(cor) + ("x" if face.u[0] else "z",)
    m.grupo(prefixo + "telhado")["plano_de"] = normal
    cantos = [(0, 0), (comp, 0), (comp, descida), (0, descida)]
    m.poli(prefixo + "rasante", "rasante" + cor, [plano(u, v, 0) for u, v in cantos], fora=normal)
    m.poli(prefixo + "forro", "madeira_escura", [plano(u, v, -espessura) for u, v in cantos], fora=(0, -1, 0))
    m.poli(prefixo + "beiral", "beiral" + cor,
           [plano(0, descida, 0.01), plano(comp, descida, 0.01), plano(comp, descida, -espessura), plano(0, descida, -espessura)], fora=face.n)
    for u, s in ((0, -1), (comp, 1)):
        m.poli(prefixo + "beiral", "beiral" + cor,
               [plano(u, 0, 0.01), plano(u, descida, 0.01), plano(u, descida, -espessura), plano(u, 0, -espessura)],
               fora=(face.u[0] * s, 0, face.u[2] * s))


def telhado(m, faces, w, d, h, subida, beiral=0.26, aba=0.24, espessura=0.10, cor="", prefixo="", **telha):
    incl = subida / (d / 2)
    comp = w + 2 * aba
    zb = d / 2 + beiral                       # projeção horizontal do beiral
    yb = h + subida - incl * zb               # altura da borda do beiral
    topo = h + subida + 0.06                  # cumeeira
    baixo = yb + 0.06
    descida = math.hypot(zb, topo - baixo)
    for lado, nome in ((1, "frente"), (-1, "fundo")):
        dz, dy = lado * zb / descida, -(topo - baixo) / descida
        normal = (0, zb / descida, lado * (topo - baixo) / descida)

        def plano(u, v, n, dz=dz, dy=dy, normal=normal):
            return (-comp / 2 + u, topo + dy * v + normal[1] * n, dz * v + normal[2] * n)

        telhas(m, prefixo + "telhado_" + nome, plano, normal, comp, descida, inverter_u=lado < 0, cor=cor, **telha)
        # versão para quando a água é vista quase de lado: cor chapada, riscada em pixelar.py
        m.grupo(prefixo + "rasante_" + nome)["rasante_de"] = normal
        m.grupo(prefixo + "rasante_" + nome)["hachura"] = sulcos(cor) + ("x",)
        m.grupo(prefixo + "telhado_" + nome)["plano_de"] = normal
        m.poli(prefixo + "rasante_" + nome, "rasante" + cor,
               [plano(0, 0, 0.0), plano(comp, 0, 0.0), plano(comp, descida, 0.0), plano(0, descida, 0.0)], fora=normal)
        # forro (a face de baixo)
        m.poli(prefixo + "forro_" + nome, "madeira_escura",
               [plano(0, 0, -espessura), plano(comp, 0, -espessura), plano(comp, descida, -espessura), plano(0, descida, -espessura)],
               fora=(0, -1, 0))
        # testeira do beiral
        m.poli(prefixo + "beiral_" + nome, "beiral" + cor,
               [plano(0, descida, 0.01), plano(comp, descida, 0.01), plano(comp, descida, -espessura), plano(0, descida, -espessura)],
               fora=(0, 0, lado))
        for u, sx in ((0, -1), (comp, 1)):
            m.poli(prefixo + "beiral_" + nome, "beiral" + cor,
                   [plano(u, 0, 0.01), plano(u, descida, 0.01), plano(u, descida, -espessura), plano(u, 0, -espessura)],
                   fora=(sx, 0, 0))
    # cumeeira: fieira de capas
    n = max(1, round(comp / 0.33))
    for i in range(n):
        x0, x1 = -comp / 2 + i * comp / n, -comp / 2 + (i + 1) * comp / n
        m.caixa(prefixo + "cumeeira", "beiral" + cor, x0 + 0.02, x1 - 0.02, topo - 0.05, topo + 0.06, -0.07, 0.07)
    # tábuas de empena, acompanhando as duas águas na parede
    for nome in ("leste", "oeste"):
        f = faces[nome]
        queda = 0.16
        for u0, v0, u1, v1 in ((-0.05, h - 0.05 * incl, d / 2, h + subida), (d / 2, h + subida, d + 0.05, h - 0.05 * incl)):
            f.poli(m, "empena", "madeira_media", [(u0, v0 - queda), (u1, v1 - queda), (u1, v1), (u0, v0)], 0.045)
        f.bloco(m, "vigas", "madeira_media", 0, d, h - 0.09, h + 0.02, 0, 0.05)
    return {"beiral_y": yb, "topo": topo, "comprimento": comp, "avanco": zb}
