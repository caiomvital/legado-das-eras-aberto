"""Transforma os passes brutos em pixel art: redução, paleta, contorno, alfa binário."""
import json
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw

SEM = 255  # índice de cor "vazio"


def hex_rgb(h):
    return tuple(int(h[i:i + 2], 16) for i in (1, 3, 5))


class Paleta:
    def __init__(self, caminho):
        d = json.loads(Path(caminho).read_text(encoding="utf-8"))
        self.nomes = list(d["cores"])
        self.rgb = np.array([hex_rgb(d["cores"][n]) for n in self.nomes], dtype=np.int32)
        self.tinta = self.nomes.index("tinta")

    def indices(self, rgb):
        """Cor da paleta mais próxima de cada pixel."""
        dif = rgb[..., None, :].astype(np.int32) - self.rgb
        return np.argmin((dif * dif).sum(-1), axis=-1).astype(np.uint8)


def ler_passes(brutos, nome):
    cor = np.array(Image.open(Path(brutos) / f"{nome}_cor.png").convert("RGBA"))
    ident = np.array(Image.open(Path(brutos) / f"{nome}_id.png").convert("RGBA")).astype(np.int32)
    gid = np.rint(ident[..., 0] / 17).astype(np.int32) + 16 * np.rint(ident[..., 1] / 17).astype(np.int32)
    gid[ident[..., 3] < 128] = -1
    prof = np.array(Image.open(Path(brutos) / f"{nome}_prof.png")).astype(np.float64)
    assert prof.ndim == 2 and prof.max() > 255, "o passe de profundidade precisa ser cinza de 16 bits"
    prof = prof / 65535 * 20
    return cor, gid, prof


def reduzir(idx, gid, prof, ss, modo):
    """De ss x ss amostras para 1 pixel. 'moda' = cor majoritária; 'centro' = vizinho mais próximo."""
    h, w = idx.shape[0] // ss, idx.shape[1] // ss

    def blocos(a):
        return a.reshape(h, ss, w, ss).transpose(0, 2, 1, 3).reshape(h, w, ss * ss)

    bi, bg, bp = blocos(idx), blocos(gid), blocos(prof)
    if modo == "centro":
        k = np.full((h, w), (ss // 2) * ss + ss // 2)
    else:
        cheio = bi != SEM
        conta = ((bi[..., :, None] == bi[..., None, :]) & cheio[..., None, :]).sum(-1) * cheio
        k = np.argmax(conta, axis=-1)
    pega = lambda a: np.take_along_axis(a, k[..., None], -1)[..., 0]
    i, g, p = pega(bi).copy(), pega(bg).copy(), pega(bp).copy()
    p = plano_no_centro(bg, bp, g, ss, p)
    if modo != "centro":
        vazio = (bi != SEM).sum(-1) < ss * ss / 2
        i[vazio], g[vazio] = SEM, -1
    return i, g, p


def plano_no_centro(bg, bp, g, ss, reserva):
    """Profundidade no centro do pixel: ajusta um plano às amostras da peça escolhida.
    Sem isso o ponto amostrado varia de pixel a pixel e o traço entre peças pontilha."""
    y, x = np.mgrid[0:ss, 0:ss]
    x, y = (x.ravel() - (ss - 1) / 2) / ss, (y.ravel() - (ss - 1) / 2) / ss
    base = np.stack([np.ones_like(x), x, y])  # 3 x amostras
    peso = (bg == g[..., None]).astype(np.float64)
    m = np.einsum("hwk,ik,jk->hwij", peso, base, base)
    v = np.einsum("hwk,ik,hwk->hwi", peso, base, bp)
    bom = np.linalg.det(m) > 1e-3
    r = reserva.copy()
    r[bom] = np.linalg.solve(m[bom], v[bom][..., None])[:, 0, 0]
    # o plano não pode extrapolar para fora do que foi amostrado
    menor = np.where(peso > 0, bp, np.inf).min(-1)
    maior = np.where(peso > 0, bp, -np.inf).max(-1)
    tem = peso.sum(-1) > 0
    return np.where(tem, np.clip(r, np.where(tem, menor, 0) - 0.03, np.where(tem, maior, 0) + 0.03), reserva)


def viz(a, dy, dx, fora):
    r = np.full_like(a, fora)
    h, w = a.shape
    r[max(0, dy):h + min(0, dy), max(0, dx):w + min(0, dx)] = a[max(0, -dy):h + min(0, -dy), max(0, -dx):w + min(0, -dx)]
    return r


QUATRO = ((1, 0), (-1, 0), (0, 1), (0, -1))


def contornar(i, g, p, grupos, paleta, cfg):
    i = i.copy()
    cheio = i != SEM
    com = np.array([x["contorno"] for x in grupos] + [False])
    tinta_entre = np.zeros(i.shape, bool)
    if cfg["entre_pecas_px"]:
        for dy, dx in QUATRO:
            og, op = viz(g, dy, dx, -1), viz(p, dy, dx, 1e9)
            # o traço fica no pixel de trás; a peça da frente mantém o tamanho
            # desconta a inclinação da própria superfície, senão o traço sai pontilhado
            atras_g, atras_p = viz(g, -dy, -dx, -1), viz(p, -dy, -dx, 0.0)
            esperado = np.where(atras_g == g, p + np.clip(p - atras_p, -0.08, 0.08), p)
            tinta_entre |= cheio & (og >= 0) & (og != g) & com[g] & com[og] & (op < esperado - cfg.get("salto_minimo", 0.018))
    i[tinta_entre] = paleta.tinta
    if cfg["interno_silhueta_px"]:
        borda = np.zeros(i.shape, bool)
        for dy, dx in QUATRO:
            borda |= cheio & ~viz(cheio, dy, dx, False)
        i[borda] = paleta.tinta
    fora = cheio
    for _ in range(cfg["externo_px"]):
        cresce = np.zeros(i.shape, bool)
        for dy, dx in QUATRO:
            cresce |= viz(fora, dy, dx, False)
        i[cresce & ~fora] = paleta.tinta
        fora = fora | cresce
    return i


def hachurar(i, g, grupos, paleta, subindo):
    """Sulcos da água de telhado vista de lado, desenhados direto na grade de pixels."""
    y, x = np.mgrid[0:i.shape[0], 0:i.shape[1]]
    i = i.copy()
    for k, grupo in enumerate(grupos):
        h = grupo.get("hachura")
        if not h:
            continue
        base, sulco, eixo = ("telha_media", "telha_funda", "x") if h is True else h
        sobe = subindo[eixo] if isinstance(subindo, dict) else subindo
        fase = (x + y) if sobe else (x - y)
        i[(g == k) & (i == paleta.nomes.index(base)) & (fase % 4 == 0)] = paleta.nomes.index(sulco)
    return i


def orfaos(i, paleta):
    """Pixels sem nenhum vizinho (8) da mesma cor, fora o contorno."""
    oito = np.stack([viz(i, dy, dx, SEM) for dy, dx in QUATRO + ((1, 1), (1, -1), (-1, 1), (-1, -1))])
    return (i != SEM) & (i != paleta.tinta) & ~(oito == i).any(0), oito


def limpar(i, paleta):
    """Troca cada pixel órfão pela cor vizinha mais comum. Devolve quantos sobraram."""
    r = i.copy()
    for _ in range(3):
        soltos, oito = orfaos(r, paleta)
        if not soltos.any():
            break
        novo = r.copy()
        for y, x in zip(*np.nonzero(soltos)):
            v = oito[:, y, x]
            cores, n = np.unique(v[v != SEM], return_counts=True)
            if len(cores):
                novo[y, x] = cores[n.argmax()]
        r = novo
    return r, int(orfaos(r, paleta)[0].sum())


def herdar_profundidade(opaco, medido, p):
    """O contorno externo não tem geometria: herda a profundidade do vizinho medido mais próximo."""
    p, medido = p.copy(), medido & opaco
    while True:
        falta = opaco & ~medido
        if not falta.any():
            return p
        achou = np.full(p.shape, np.inf)
        for dy, dx in QUATRO + ((1, 1), (1, -1), (-1, 1), (-1, -1)):
            valido = viz(medido, dy, dx, False)
            achou = np.minimum(achou, np.where(valido, viz(p, dy, dx, 0.0), np.inf))
        novos = falta & np.isfinite(achou)
        if not novos.any():
            return p
        p[novos] = achou[novos]
        medido |= novos


def imagem(i, paleta):
    rgba = np.zeros(i.shape + (4,), np.uint8)
    cheio = i != SEM
    rgba[cheio, :3] = paleta.rgb[i[cheio]]
    rgba[cheio, 3] = 255
    return Image.fromarray(rgba, "RGBA")


def processar(brutos, nome, grupos, paleta, cfg, modo=None, contorno=None, subindo=True):
    cor, gid, prof = ler_passes(brutos, nome)
    idx = paleta.indices(cor[..., :3])
    idx[cor[..., 3] < 128] = SEM
    ss = cfg["superamostragem"]
    i, g, p = reduzir(idx, gid, prof, ss, modo or cfg["reducao"])
    i = hachurar(i, g, grupos, paleta, subindo)
    i = contornar(i, g, p, grupos, paleta, contorno or cfg["contorno"])
    i, soltos = limpar(i, paleta)
    p = herdar_profundidade(i != SEM, g >= 0, np.where(g >= 0, p, 0))
    return imagem(i, paleta), i, p, soltos


def fechado(brutos, nome, aberto, paleta, cfg):
    """Mesma silhueta, contorno e profundidade do aberto; só as cores onde há veneziana mudam."""
    cor, gid, prof = ler_passes(brutos, nome)
    outra = np.array(Image.open(Path(brutos) / f"{nome}_fechada.png").convert("RGBA"))
    ss, reduzidas = cfg["superamostragem"], []
    for c in (cor, outra):
        idx = paleta.indices(c[..., :3])
        idx[c[..., 3] < 128] = SEM
        reduzidas.append(reduzir(idx, gid, prof, ss, cfg["reducao"])[0])
    antes, depois = reduzidas
    muda = (antes != depois) & (depois != SEM) & (aberto != SEM) & (aberto != paleta.tinta)
    r = np.where(muda, depois, aberto)
    r = np.where(muda, limpar(r, paleta)[0], aberto)
    return imagem(r, paleta)


def sombra(tela, ancora, ppu, cfg_cam, meia_w, meia_d, deslocamento, cor=(30, 24, 40)):
    """Sombra de contato: o retângulo do corpo, deslocado, em máscara de alfa binário (camada à parte)."""
    import math
    gui, inc = math.radians(cfg_cam["guinada_graus"]), math.radians(cfg_cam["inclinacao_graus"])
    dr, dc = deslocamento  # direita e cima na tela, em células
    pts = []
    for x, z in ((-meia_w, -meia_d), (meia_w, -meia_d), (meia_w, meia_d), (-meia_w, meia_d)):
        right = x * math.cos(gui) - z * math.sin(gui) + dr
        up = (-x * math.sin(gui) - z * math.cos(gui) + dc) * math.sin(inc)
        pts.append((ancora[0] + right * ppu, ancora[1] - up * ppu))
    im = Image.new("RGBA", tuple(tela), (0, 0, 0, 0))
    ImageDraw.Draw(im).polygon(pts, fill=cor + (255,))
    return im
