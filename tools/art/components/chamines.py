"""Chaminé de alvenaria arroxeada com capa saliente e juntas."""
from components.nucleo import Face


def chamine(m, x, z, base, topo, lado=0.44, capa=0.20):
    a = lado / 2
    m.caixa("chamine", "pedra", x - a, x + a, base, topo, z - a, z + a)
    faces = [Face((x - a, 0, z + a), (1, 0, 0), (0, 0, 1)), Face((x + a, 0, z + a), (0, 0, -1), (1, 0, 0)),
             Face((x + a, 0, z - a), (-1, 0, 0), (0, 0, -1)), Face((x - a, 0, z - a), (0, 0, 1), (-1, 0, 0))]
    for f in faces:
        v, i = topo - 0.22, 0
        while v > base:
            f.placa(m, "chamine", "pedra_junta", 0, lado, v, v + 0.035, 0.004)
            u = lado * (0.62 if i % 2 else 0.34)
            f.placa(m, "chamine", "pedra_junta", u, u + 0.035, v - 0.21, v, 0.005)
            v -= 0.23
            i += 1
    b = a + 0.085
    m.caixa("chamine_capa", "pedra_capa", x - b, x + b, topo, topo + capa, z - b, z + b)
