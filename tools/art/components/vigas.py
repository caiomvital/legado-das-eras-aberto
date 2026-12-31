"""Enxaimel: cunhais, travessa baixa, montantes curtos, frechal."""


def vigas(m, faces, w, d, h, travessa=0.30, saliencia=0.035, montantes=None):
    montantes = montantes or {}
    m.grupo("vigas", contorno=False)  # a cor já separa; tinta aqui sairia pontilhada
    for nome, face in faces.items():
        largo = w if nome in ("sul", "norte") else d
        # travessa baixa, contínua, e a soleira no chão
        face.bloco(m, "vigas", "madeira", 0, largo, travessa, travessa + 0.085, 0, saliencia)
        face.bloco(m, "vigas", "madeira_media", 0, largo, 0, 0.05, 0, saliencia)
        for u in montantes.get(nome, [largo * 0.33, largo * 0.67]):
            face.bloco(m, "vigas", "madeira", u - 0.06, u + 0.06, 0.04, travessa, 0, saliencia * 0.9)
        # cunhais (um pouco além da quina, para fechar o canto)
        face.bloco(m, "vigas", "madeira", -saliencia, 0.14, 0, h, 0, saliencia)
        face.bloco(m, "vigas", "madeira", largo - 0.14, largo + saliencia, 0, h, 0, saliencia)
        # frechal
        face.bloco(m, "vigas", "madeira_media", 0, largo, h - 0.11, h, 0, saliencia * 1.1)
