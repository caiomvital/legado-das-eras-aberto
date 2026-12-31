"""Paredes de reboco com empena de duas águas (cumeeira ao longo de x)."""


def paredes(m, faces, w, d, h, subida, material="reboco"):
    for nome in ("sul", "norte"):
        faces[nome].placa(m, "paredes", material, 0, w, 0, h, 0)
    for nome in ("leste", "oeste"):
        faces[nome].poli(m, "paredes", material, [(0, 0), (d, 0), (d, h), (d / 2, h + subida), (0, h)], 0)
