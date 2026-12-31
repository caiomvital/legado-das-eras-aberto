"""Roda dentro do Blender: monta o modelo, salva o .blend e grava os passes brutos.

blender --background --factory-startup --threads 4 --python render.py -- <config.json>
"""
import importlib
import json
import math
import sys
from pathlib import Path

import addon_utils
import bpy
from bpy_extras.object_utils import world_to_camera_view
from mathutils import Vector

RAIZ = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(RAIZ))

from components.nucleo import Montador  # noqa: E402
from materials import materiais  # noqa: E402


def b(p):
    """Jogo (x leste, y alto, z sul) para Blender (X, Y norte, Z alto)."""
    return Vector((p[0], -p[2], p[1]))


def criar_objetos(m, mats):
    raiz = bpy.data.objects.new("modelo", None)
    bpy.context.scene.collection.objects.link(raiz)
    colecoes, objetos = {}, []
    for nome, g in m.grupos.items():
        col = colecoes.get(g["camada"])
        if col is None:
            col = colecoes[g["camada"]] = bpy.data.collections.new(g["camada"])
            bpy.context.scene.collection.children.link(col)
        verts, faces, indices, usados = [], [], [], []
        for material, pontos in g["faces"]:
            base = len(verts)
            verts += [b(p) for p in pontos]
            faces.append(list(range(base, len(verts))))
            if material not in usados:
                usados.append(material)
            indices.append(usados.index(material))
        malha = bpy.data.meshes.new(nome)
        malha.from_pydata(verts, [], faces)
        for material in usados:
            malha.materials.append(mats[material])
        malha.polygons.foreach_set("material_index", indices)
        malha.update()
        obj = bpy.data.objects.new(nome, malha)
        obj.parent = raiz
        col.objects.link(obj)
        objetos.append((obj, nome, g["contorno"]))
    return raiz, objetos


def configurar_cena(cfg, tela, ss):
    cena = bpy.context.scene
    # Cycles na CPU: o EEVEE não roda na placa desta máquina (falha os shaders de computação).
    addon_utils.enable("cycles")
    cena.render.engine = "CYCLES"
    cy = cena.cycles
    cy.device = "CPU"
    cy.samples = 1
    cy.use_adaptive_sampling = False
    cy.use_denoising = False
    cy.seed = 0
    cy.max_bounces = 0
    cy.transparent_max_bounces = 0
    cy.pixel_filter_type = "BOX"
    cy.filter_width = 0.01
    cena.render.resolution_x, cena.render.resolution_y = tela[0] * ss, tela[1] * ss
    cena.render.resolution_percentage = 100
    cena.render.film_transparent = True
    cena.render.dither_intensity = 0.0
    cena.render.use_persistent_data = False
    cena.render.image_settings.file_format = "PNG"
    cena.render.image_settings.color_mode = "RGBA"
    cena.display_settings.display_device = "sRGB"

    inc = math.radians(cfg["camera"]["inclinacao_graus"])
    gui = math.radians(cfg["camera"]["guinada_graus"])
    para_camera = b((math.sin(gui) * math.cos(inc), math.sin(inc), math.cos(gui) * math.cos(inc))).normalized()
    cam = bpy.data.cameras.new("camera_jogo")
    cam.type = "ORTHO"
    cam.sensor_fit = "HORIZONTAL"
    cam.ortho_scale = tela[0] / cfg["ppu"]
    obj = bpy.data.objects.new("camera_jogo", cam)
    cena.collection.objects.link(obj)
    obj.rotation_euler = (math.pi / 2 - inc, 0, gui)
    bpy.context.view_layer.update()
    direita = obj.rotation_euler.to_matrix() @ Vector((1, 0, 0))
    cima = obj.rotation_euler.to_matrix() @ Vector((0, 1, 0))
    ax, ay = cfg["ancora_px"]
    # a âncora (origem, centro do lote no chão) cai no pixel (ax, ay)
    obj.location = direita * ((tela[0] / 2 - ax) / cfg["ppu"]) + cima * ((ay - tela[1] / 2) / cfg["ppu"]) + para_camera * 30
    cena.camera = obj
    return cena, obj, -para_camera


def gravar(cena, caminho, cru, bits="8"):
    cena.view_settings.view_transform = "Raw" if cru else "Standard"
    cena.view_settings.look = "None"
    cena.render.image_settings.color_depth = bits
    cena.render.filepath = str(caminho)
    bpy.ops.render.render(write_still=True)


def main():
    cfg = json.loads(Path(sys.argv[sys.argv.index("--") + 1]).read_text(encoding="utf-8"))
    paleta = json.loads((RAIZ / "config" / "palette.json").read_text(encoding="utf-8"))
    predio = importlib.import_module("buildings." + cfg["asset"])
    saida = Path(cfg["brutos"])
    saida.mkdir(parents=True, exist_ok=True)

    bpy.ops.wm.read_factory_settings(use_empty=True)
    m = Montador(predio.FICHA["semente"])
    pontos = predio.construir(m)
    pontos.update(eixo_x=(1, 0, 0), eixo_z=(0, 0, 1))  # conferência contra as medidas do jogo

    luz = b(cfg["luz"]["direcao_jogo"]).normalized()
    mats = {}
    for nome, tons in paleta["materiais"].items():
        mats[nome] = materiais.cel(nome, [paleta["cores"][t] for t in tons], luz,
                                   cfg["luz"]["limiar_claro"], cfg["luz"]["limiar_base"])
    raiz, objetos = criar_objetos(m, mats)
    ss = cfg["superamostragem"]
    cena, camera, vista = configurar_cena(cfg, cfg["tela"], ss)

    perto, alcance = 20.0, 20.0  # câmera a 30 unidades da âncora
    mat_prof = materiais.profundidade("passe_profundidade", vista, camera.location.dot(vista) + perto, alcance)
    mat_ids = [materiais.chapado(f"passe_id_{i}", ((i % 16) / 15, (i // 16) / 15, 1.0, 1.0)) for i in range(len(objetos))]
    originais = [list(o.data.materials) for o, _, _ in objetos]

    def vestir(fn):
        for i, (o, _, _) in enumerate(objetos):
            for k in range(len(o.data.materials)):
                o.data.materials[k] = fn(i, k)

    quadros = []
    for nome, giro in cfg["direcoes"].items():
        quadros.append((nome, giro * 90.0, True))
    for i in range(cfg.get("giro_quadros", 0)):
        quadros.append((f"giro_{i:02d}", i * 360.0 / cfg["giro_quadros"], True))

    info = {"grupos": [{"nome": n, "contorno": c, "hachura": m.grupos[n].get("hachura", False)} for _, n, c in objetos], "direcoes": {},
            "ficha": predio.FICHA, "blender": bpy.app.version_string,
            "faces": sum(len(g["faces"]) for g in m.grupos.values())}
    blend = cfg.get("blend")
    fechadas = [o for o, n, _ in objetos if m.grupos[n]["camada"] == "fechada"]
    for o in fechadas:
        o.hide_render = True
    for nome, graus, _ in quadros:
        # a câmera fica parada; o modelo gira no sentido oposto ao giro da câmera
        raiz.rotation_euler = (0, 0, -math.radians(graus))
        bpy.context.view_layer.update()
        # telhado visto quase de lado troca para a versão só com sulcos
        for o, n, _ in objetos:
            g = m.grupos[n]
            normal = g.get("rasante_de") or g.get("plano_de")
            if normal and m.grupos[n]["camada"] != "fechada":
                de_lado = (raiz.matrix_world.to_3x3() @ b(normal)).dot(-vista) < 0.3
                o.hide_render = de_lado != ("rasante_de" in g)
        vestir(lambda i, k: originais[i][k])
        gravar(cena, saida / f"{nome}_cor.png", False)
        vestir(lambda i, k: mat_ids[i])
        gravar(cena, saida / f"{nome}_id.png", True)
        vestir(lambda i, k: mat_prof)
        # cinza de 16 bits: o PIL só lê 16 bits de verdade em um canal
        cena.render.image_settings.color_mode = "BW"
        gravar(cena, saida / f"{nome}_prof.png", True, "16")
        cena.render.image_settings.color_mode = "RGBA"
        if fechadas and nome in cfg["direcoes"]:
            vestir(lambda i, k: originais[i][k])
            for o in fechadas:
                o.hide_render = False
            gravar(cena, saida / f"{nome}_fechada.png", False)
            for o in fechadas:
                o.hide_render = True

        def pixel(p):
            mundo = raiz.matrix_world @ b(p)
            v = world_to_camera_view(cena, camera, mundo)
            return [round(v.x * cfg["tela"][0], 2), round((1 - v.y) * cfg["tela"][1], 2)]

        info["direcoes"][nome] = {"graus": graus, "pontos": {k: pixel(p) for k, p in pontos.items()},
                                  "ancora": pixel((0, 0, 0))}
    vestir(lambda i, k: originais[i][k])
    raiz.rotation_euler = (0, 0, 0)
    for o, n, _ in objetos:
        o.hide_render = o.hide_viewport = "rasante_de" in m.grupos[n] or m.grupos[n]["camada"] == "fechada"
    info["pontos_locais"] = pontos
    if blend:
        cena.view_settings.view_transform = "Standard"
        cena.render.filepath = "//render.png"
        bpy.ops.wm.save_as_mainfile(filepath=str(blend), compress=True)
    (saida / "info.json").write_text(json.dumps(info, indent=1), encoding="utf-8")


main()
