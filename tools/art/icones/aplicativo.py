"""Ícones do jogo instalado, com a estalagem da folha de peças: python tools/art/icones/aplicativo.py"""
import json
from PIL import Image, ImageDraw

folha = json.load(open("src/view/pintura/pecas.json", encoding="utf8"))
atlas = Image.open("src/view/pintura/pecas.png").convert("RGBA")
p = folha["pieces"]["estalagem"]
casa = atlas.crop((p["u"], p["v"], p["u"] + p["w"], p["v"] + p["h"]))
grama = Image.open("src/view/pintura/grama.png").convert("RGBA").resize((512, 512))


def icone(lado, ocupa, redondo):
    base = Image.new("RGBA", (512, 512), "#bfe3f2")
    base.paste(grama.crop((0, 0, 512, 210)), (0, 302))
    k = 512 * ocupa / max(casa.size)
    c = casa.resize((round(casa.width * k), round(casa.height * k)), Image.LANCZOS)
    base.alpha_composite(c, ((512 - c.width) // 2, (512 - c.height) // 2 + 8))
    if redondo:
        mascara = Image.new("L", (512, 512))
        ImageDraw.Draw(mascara).rounded_rectangle((0, 0, 511, 511), 96, fill=255)
        base.putalpha(mascara)
    return base.resize((lado, lado), Image.LANCZOS)


icone(192, 0.86, True).save("public/icone-192.png")
icone(512, 0.86, True).save("public/icone-512.png")
# O Android corta as bordas deste em círculo.
icone(512, 0.62, False).convert("RGB").save("public/icone-cheio-512.png")
