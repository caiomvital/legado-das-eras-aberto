"""Materiais chapados em três tons (cel shading), escolhidos pela normal no mundo."""
import bpy


def linear(hexa):
    def canal(c):
        c /= 255
        return c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4
    return tuple(canal(int(hexa[i:i + 2], 16)) for i in (1, 3, 5)) + (1.0,)


def _novo(nome):
    mat = bpy.data.materials.new(nome)
    mat.use_nodes = True
    mat.node_tree.nodes.clear()
    saida = mat.node_tree.nodes.new("ShaderNodeOutputMaterial")
    emissao = mat.node_tree.nodes.new("ShaderNodeEmission")
    mat.node_tree.links.new(emissao.outputs[0], saida.inputs[0])
    return mat, emissao


def chapado(nome, rgba):
    mat, emissao = _novo(nome)
    emissao.inputs[0].default_value = rgba
    return mat


def cel(nome, tons, luz_blender, limiar_claro, limiar_base):
    """tons = (claro, base, sombra) em hexadecimal."""
    mat, emissao = _novo(nome)
    nos, ligar = mat.node_tree.nodes, mat.node_tree.links.new
    geo = nos.new("ShaderNodeNewGeometry")
    dot = nos.new("ShaderNodeVectorMath")
    dot.operation = "DOT_PRODUCT"
    ligar(geo.outputs["True Normal"], dot.inputs[0])
    dot.inputs[1].default_value = luz_blender
    rampa = nos.new("ShaderNodeValToRGB")
    cr = rampa.color_ramp
    cr.interpolation = "CONSTANT"
    cr.elements[0].position = 0.0
    cr.elements[0].color = linear(tons[2])
    cr.elements[1].position = limiar_base
    cr.elements[1].color = linear(tons[1])
    claro = cr.elements.new(limiar_claro)
    claro.color = linear(tons[0])
    ligar(dot.outputs["Value"], rampa.inputs[0])
    ligar(rampa.outputs[0], emissao.inputs[0])
    return mat


def profundidade(nome, direcao_vista, perto, alcance):
    """Codifica a distância ao longo da vista (para o contorno entre peças)."""
    mat, emissao = _novo(nome)
    nos, ligar = mat.node_tree.nodes, mat.node_tree.links.new
    geo = nos.new("ShaderNodeNewGeometry")
    dot = nos.new("ShaderNodeVectorMath")
    dot.operation = "DOT_PRODUCT"
    ligar(geo.outputs["Position"], dot.inputs[0])
    dot.inputs[1].default_value = direcao_vista
    sub = nos.new("ShaderNodeMath")
    sub.operation = "SUBTRACT"
    ligar(dot.outputs["Value"], sub.inputs[0])
    sub.inputs[1].default_value = perto
    div = nos.new("ShaderNodeMath")
    div.operation = "DIVIDE"
    ligar(sub.outputs[0], div.inputs[0])
    div.inputs[1].default_value = alcance
    ligar(div.outputs[0], emissao.inputs[0])
    return mat
