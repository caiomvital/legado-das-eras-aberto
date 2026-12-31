"""Enfeites pequenos e opcionais (não usados na padaria da referência)."""


def vaso(m, x, z, grupo="vaso"):
    m.cilindro(grupo, "beiral", (x, 0, z), 0.08, 0.11, 0.16, lados=8, tampa="madeira_escura")
    for dx, dz, cor in ((0.0, 0.0, "toldo_vermelho"), (0.07, 0.03, "ouro"), (-0.06, 0.05, "toldo_creme")):
        m.caixa(grupo, cor, x + dx - 0.035, x + dx + 0.035, 0.18, 0.25, z + dz - 0.035, z + dz + 0.035)
