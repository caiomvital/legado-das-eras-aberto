"""Arquivos que o jogo consumiria: atlas das quatro direções, relevo (profundidade) e JSON."""
import json

import numpy as np
from PIL import Image

#: posição de cada direção no atlas, em telas (coluna, linha)
ORDEM = {"se": (0, 0), "ne": (1, 0), "no": (0, 1), "so": (1, 1)}
#: distância câmera-âncora (30) menos o "perto" do passe de profundidade (20), em render.py
PROF_ANCORA = 10.0


def relevo_16(img, prof):
    """32768 = plano da âncora; +1000 = 1 célula MAIS LONGE da câmera; 0 = vazio."""
    opaco = np.array(img.getchannel("A")) > 0
    v = np.clip(np.rint((prof - PROF_ANCORA) * 1000 + 32768), 1, 65535)
    return np.where(opaco, v, 0).astype(np.uint16)


def exportar(saida, asset, cfg, info, imagens, relevos, fechadas=None):
    pasta = saida / "integracao"
    pasta.mkdir(exist_ok=True)
    largura, altura = cfg["tela"]
    atlas = Image.new("RGBA", (largura * 2, altura * 2), (0, 0, 0, 0))
    rgb = np.zeros((altura * 2, largura * 2, 3), np.uint8)
    for nome, (col, lin) in ORDEM.items():
        x, y = col * largura, lin * altura
        atlas.paste(imagens[nome], (x, y))
        rgb[y:y + altura, x:x + largura, 0] = relevos[nome] >> 8
        rgb[y:y + altura, x:x + largura, 1] = relevos[nome] & 255
    atlas.save(pasta / f"{asset}_atlas.png", optimize=True)
    # RGB puro: sem alfa, sem perfil de cor nem gama, para o navegador não converter os valores
    Image.fromarray(rgb, "RGB").save(pasta / f"{asset}_relevo.png", optimize=True)
    if fechadas:
        noite = Image.new("RGBA", atlas.size, (0, 0, 0, 0))
        for nome, (col, lin) in ORDEM.items():
            noite.paste(fechadas[nome], (col * largura, lin * altura))
        noite.save(pasta / f"{asset}_fechada_atlas.png", optimize=True)
    boca = info["pontos_locais"].get("chamine_boca")
    dados = {
        "id": asset,
        "tela": cfg["tela"],
        "ancora": cfg["ancora_px"],
        "ppu": cfg["ppu"],
        "ordem": list(ORDEM),
        "posicoes_no_atlas": {n: [c * largura, l * altura] for n, (c, l) in ORDEM.items()},
        "chamine_boca": [round(v, 4) for v in boca] if boca else None,
        "chamine_boca_eixos": "células relativas à âncora: x leste, y para cima, z sul",
        "relevo": {
            "codificacao": "R*256 + G",
            "plano_da_ancora": 32768,
            "unidades_por_celula": 1000,
            "vazio": 0,
            "sinal": "valor MAIOR = MAIS LONGE da câmera (profundidade ao longo da vista)",
        },
    }
    dados.update(info["ficha"].get("integracao", {}))
    (pasta / f"{asset}_integracao.json").write_text(json.dumps(dados, indent=2, ensure_ascii=False), encoding="utf-8")
