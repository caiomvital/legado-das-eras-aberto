"""As cinco construções lado a lado, nas quatro vistas, na mesma escala, com um morador.

    python tools/art/validation/conjunto.py
"""
import json
from pathlib import Path

from PIL import Image

RAIZ = Path(__file__).resolve().parents[1]
IDS = ("estalagem", "padaria", "ferraria", "casa", "serraria")


def main():
    fichas = {a: json.loads((RAIZ / "output" / a / "integracao" / f"{a}_integracao.json").read_text(encoding="utf-8")) for a in IDS}
    morador = Image.open(RAIZ / "output" / "padaria" / "jogo" / "personagem.png").convert("RGBA")
    # no jogo a célula do personagem tem 1,73 célula de altura
    alto = round(1.73 * 32)
    morador = morador.resize((round(morador.width * alto / morador.height), alto), Image.NEAREST)
    acima = max(f["ancora"][1] for f in fichas.values())
    linha = acima + max(f["tela"][1] - f["ancora"][1] for f in fichas.values())
    largura = sum(f["tela"][0] for f in fichas.values()) + morador.width + 16
    folha = Image.new("RGBA", (largura, linha * 4), (92, 200, 74, 255))
    for n, nome in enumerate(("se", "ne", "no", "so")):
        x = 0
        for a in IDS:
            f = fichas[a]
            img = Image.open(RAIZ / "output" / a / f"{a}_{nome}.png").convert("RGBA")
            folha.alpha_composite(img, (x, n * linha + acima - f["ancora"][1]))
            x += f["tela"][0]
        folha.alpha_composite(morador, (x + 8, n * linha + acima + 30 - alto))
    folha.convert("RGB").resize((largura * 2, linha * 8), Image.NEAREST).save(RAIZ / "output" / "conjunto.png", optimize=True)
    folha.convert("RGB").save(RAIZ / "output" / "conjunto_tamanho_real.png", optimize=True)


main()
