"""Soco de pedra. A padaria da referência não tem: fica para as outras construções."""


def fundacao(m, w, d, altura=0.14, folga=0.04, material="pedra_junta"):
    m.caixa("fundacao", material, -w / 2 - folga, w / 2 + folga, 0, altura, -d / 2 - folga, d / 2 + folga)
