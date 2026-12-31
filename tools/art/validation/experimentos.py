"""Compara técnicas de redução e de contorno na vista SE. Roda depois de gerar.py.

    python tools/art/validation/experimentos.py

Gera output/padaria/experimentos.png (e um passo no Blender para Freestyle e casca invertida).
"""
import json
import subprocess
import sys
from pathlib import Path

RAIZ = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(RAIZ))
SAIDA = RAIZ / "output" / "padaria"


def no_blender():
    import bpy
    cfg = json.loads((SAIDA / "brutos" / "cfg_experimento.json").read_text())
    bpy.ops.wm.open_mainfile(filepath=str(SAIDA / "padaria.blend"))
    import addon_utils
    addon_utils.enable("cycles")
    cena = bpy.context.scene
    cena.render.resolution_x, cena.render.resolution_y = [v * 4 for v in cfg["tela"]]
    cena.view_settings.view_transform = "Standard"
    cena.render.image_settings.color_depth = "8"

    def gravar(nome):
        cena.render.filepath = str(SAIDA / "brutos" / nome)
        bpy.ops.render.render(write_still=True)

    tinta = (0.061, 0.0137, 0.0048)
    # Freestyle: linhas vetoriais sobre o render
    cena.render.use_freestyle = True
    cena.render.line_thickness = 4.0
    vl = cena.view_layers[0]
    vl.use_freestyle = True
    fs = vl.freestyle_settings
    linhas = fs.linesets[0] if fs.linesets else fs.linesets.new("contorno")
    if linhas.linestyle is None:
        linhas.linestyle = bpy.data.linestyles.new("tinta")
    linhas.linestyle.color = tinta
    gravar("exp_freestyle.png")
    cena.render.use_freestyle = False
    # Casca invertida: geometria inflada, visível só pelas costas
    mat = bpy.data.materials.new("casca")
    mat.use_nodes = True
    n, l = mat.node_tree.nodes, mat.node_tree.links.new
    n.clear()
    saida, mix = n.new("ShaderNodeOutputMaterial"), n.new("ShaderNodeMixShader")
    geo, em, tr = n.new("ShaderNodeNewGeometry"), n.new("ShaderNodeEmission"), n.new("ShaderNodeBsdfTransparent")
    em.inputs[0].default_value = tinta + (1,)
    l(geo.outputs["Backfacing"], mix.inputs[0])
    l(em.outputs[0], mix.inputs[1])
    l(tr.outputs[0], mix.inputs[2])
    l(mix.outputs[0], saida.inputs[0])
    cena.cycles.transparent_max_bounces = 16
    for o in [o for o in cena.collection.all_objects if o.type == "MESH" and not o.hide_render]:
        casca = o.copy()
        casca.data = o.data.copy()
        casca.data.materials.clear()
        casca.data.materials.append(mat)
        casca.data.polygons.foreach_set("material_index", [0] * len(casca.data.polygons))
        o.users_collection[0].objects.link(casca)
        m = casca.modifiers.new("casca", "SOLIDIFY")
        m.thickness, m.offset, m.use_flip_normals, m.use_rim = 1.2 / cfg["ppu"], 1.0, True, False
    gravar("exp_casca.png")


def montar():
    import numpy as np
    from PIL import Image, ImageDraw
    from rendering import pixelar
    import gerar

    cfg = gerar.config("padaria", 32, SAIDA / "brutos", None, 0)
    (SAIDA / "brutos" / "cfg_experimento.json").write_text(json.dumps(cfg))
    subprocess.run([gerar.BLENDER, "--background", "--factory-startup", "--threads", "4", "--python", __file__],
                   check=True, capture_output=True)
    info = json.loads((SAIDA / "brutos" / "info.json").read_text(encoding="utf-8"))
    paleta = pixelar.Paleta(RAIZ / "config" / "palette.json")
    grupos = info["grupos"]
    sem = {"externo_px": 0, "interno_silhueta_px": 0, "entre_pecas_px": 0}
    bruto = Image.open(SAIDA / "brutos" / "se_cor.png").convert("RGBA")
    tela = tuple(cfg["tela"])

    def dura(img):
        a = np.array(img.resize(tela, Image.BOX))
        a[..., 3] = np.where(a[..., 3] >= 128, 255, 0)
        return Image.fromarray(a)

    casos = [
        ("1 reducao por media (cores sujas)", dura(bruto)),
        ("2 vizinho mais proximo, sem contorno", pixelar.processar(SAIDA / "brutos", "se", grupos, paleta, cfg, "centro", sem)[0]),
        ("3 moda 4x, sem contorno", pixelar.processar(SAIDA / "brutos", "se", grupos, paleta, cfg, "moda", sem)[0]),
        ("4 Freestyle", dura(Image.open(SAIDA / "brutos" / "exp_freestyle.png").convert("RGBA"))),
        ("5 casca invertida (geometria)", dura(Image.open(SAIDA / "brutos" / "exp_casca.png").convert("RGBA"))),
        ("6 escolhido: moda 4x + contorno em pos", pixelar.processar(SAIDA / "brutos", "se", grupos, paleta, cfg)[0]),
    ]
    L, A = tela
    folha = Image.new("RGB", (L * 3 * 4, (A * 4 + 24) * 2), (92, 200, 74))
    d = ImageDraw.Draw(folha)
    for k, (nome, img) in enumerate(casos):
        x, y = (k % 3) * L * 4, (k // 3) * (A * 4 + 24)
        grande = img.resize((L * 4, A * 4), Image.NEAREST)
        folha.paste(grande, (x, y + 24), grande)
        d.text((x + 8, y + 6), nome, fill=(30, 10, 0))
    folha.save(SAIDA / "experimentos.png", optimize=True)
    print(SAIDA / "experimentos.png")


if __name__ == "__main__":
    try:
        import bpy  # noqa: F401
    except ImportError:
        montar()
    else:
        no_blender()
