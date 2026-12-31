"""Monta o comparativo (HTML aberto direto do disco) e a simulação na tela do celular."""
import json
from pathlib import Path

from PIL import Image

RAIZ = Path(__file__).resolve().parents[1]

PAGINA = r"""<!doctype html>
<html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>Padaria de Rosa | comparativo</title>
<style>
body{margin:0;padding:16px;font:15px/1.45 system-ui,sans-serif;background:#2a1f1a;color:#fbeedb}
h1{font-size:20px;margin:0 0 4px}h2{font-size:15px;margin:22px 0 8px;color:#ffc93a}
p{margin:4px 0;max-width:70ch}
.barra{position:sticky;top:0;background:#2a1f1a;padding:8px 0;z-index:2;display:flex;gap:8px;flex-wrap:wrap;align-items:center}
button{font:inherit;padding:6px 12px;border-radius:6px;border:2px solid #9c5529;background:#46200f;color:#fbeedb;cursor:pointer}
button[aria-pressed=true]{background:#f77312;border-color:#ffa85c;color:#2a1000;font-weight:600}
.linha{display:flex;gap:16px;flex-wrap:wrap;align-items:flex-start}
figure{margin:0;max-width:100%;overflow:auto}figcaption{font-size:13px;opacity:.85;margin-top:4px}
canvas,img.px{image-rendering:pixelated;display:block}
.xadrez{background:repeating-conic-gradient(#8a8a8a 0 25%,#b4b4b4 0 50%) 0 0/16px 16px}
.ref{max-width:min(420px,100%);height:auto;background:#5cc84a}
</style></head><body>
<h1>Padaria de Rosa: prova de conceito</h1>
<p>Visual aprovado em 29/12/2026. Esta versão traz as correções pedidas (pães, cesto, porta, segunda placa), ainda por conferir.</p>
<div class="barra">
  <button id="girar">Girar construção ⟳</button>
  <span id="dir"></span>
  <span>Zoom:</span>
  <button data-z="1">1x</button><button data-z="2">2x</button><button data-z="4">4x</button>
</div>

<h2>Referência e resultado do Blender</h2>
<div class="linha">
  <figure><img class="ref" src="../../references/padaria/principal.png" alt="referência principal"><figcaption>Referência original (principal)</figcaption></figure>
  <figure class="xadrez"><canvas id="sprite"></canvas></figure>
</div>
<p>Fundo quadriculado simula a transparência. 1x = um pixel do sprite por pixel de tela.</p>

<h2>As quatro direções</h2>
<div class="linha" id="quatro"></div>
<figure><img class="ref" src="../../references/padaria/quatro-vistas.png" alt="referência das quatro vistas"><figcaption>Referência em quatro vistas (as vistas dela não são coerentes entre si)</figcaption></figure>

<h2>No terreno do jogo: nova × atual (mesma câmera e escala)</h2>
<div class="linha">
  <figure><canvas id="nova"></canvas><figcaption>Sprite novo sobre o terreno do jogo, com um personagem na célula da porta</figcaption></figure>
  <figure><canvas id="atual"></canvas><figcaption>Construção atual do jogo</figcaption></figure>
</div>

<h2>Escala com um personagem existente</h2>
<figure><canvas id="escala"></canvas><figcaption>Personagem desenhado pelo código do jogo (1,73 célula de altura, como na cena)</figcaption></figure>

<h2>Tela do celular (simulação, Samsung M55 em pé, zoom 1 do jogo)</h2>
<div class="linha">
  <figure><img src="m55_novo.png" width="412" alt="simulação com o sprite novo"><figcaption>Com o sprite (reamostrado sem suavizar, 2,55×)</figcaption></figure>
  <figure><img src="jogo/m55_atual.png" width="412" alt="jogo atual no celular"><figcaption>Jogo atual</figcaption></figure>
</div>

<h2>Prévia de rotação (modelo 3D, 24 passos)</h2>
<img class="px" src="padaria_rotacao.gif" alt="prévia de rotação" style="max-width:100%">

<h2>Técnicas comparadas</h2>
<img src="experimentos.png" alt="comparação de técnicas" style="max-width:100%">

<script>
const META = __META__;
const PERSONAGEM = __PERSONAGEM__;
const NOMES = ["se","ne","no","so"];
const ROTULO = {se:"SE: frente (porta) e empena da placa",ne:"NE: empena da placa e fundos",no:"NO: fundos",so:"SO: empena oeste e frente"};
const [L,A] = META.tela_px, [AX,AY] = META.ancora_px, PPU = META.ppu;
let vez = 0, zoom = 2;
const carregar = src => new Promise(ok => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => ok(null); i.src = src; });
const IMG = {};
async function tudo() {
  const lista = [["personagem","jogo/personagem.png"]];
  for (const n of NOMES) lista.push([n,`padaria_${n}.png`],["s_"+n,`padaria_${n}_sombra.png`],["t_"+n,`jogo/terreno_${n}.png`],["a_"+n,`jogo/atual_${n}.png`]);
  await Promise.all(lista.map(async ([k,v]) => IMG[k] = await carregar(v)));
}
function tela(id, w, h) {
  const c = document.getElementById(id);
  c.width = w; c.height = h; c.style.width = w*zoom+"px"; c.style.height = h*zoom+"px";
  const g = c.getContext("2d"); g.imageSmoothingEnabled = false; return g;
}
/* personagem: célula 32x35, 1,73 célula de altura, pés 2 linhas acima da borda */
function personagem(g, x, y) {
  const h = 1.73*PPU, w = h*32/35;
  g.fillStyle = "rgba(26,20,32,.34)"; g.beginPath(); g.ellipse(x, y, .36*PPU, .24*PPU*0.67, 0, 0, 7); g.fill();
  g.drawImage(IMG.personagem, Math.round(x-w/2), Math.round(y-h*(1-2/35)), Math.round(w), Math.round(h));
}
function cena(n) {
  const g = tela("nova", 640, 480);
  g.drawImage(IMG["t_"+n], 0, 0);
  const ox = 320 - AX, oy = 240 - AY;
  g.globalAlpha = .3; g.drawImage(IMG["s_"+n], ox, oy); g.globalAlpha = 1;
  const yaw = (45 + 90*META.direcoes[n].rotacoes_da_camera)*Math.PI/180, x = .5, z = 2.0;
  const px = 320 + PPU*(x*Math.cos(yaw) - z*Math.sin(yaw));
  const py = 240 + PPU*(x*Math.sin(yaw) + z*Math.cos(yaw))*Math.sin(42*Math.PI/180);
  const atras = x*Math.sin(yaw) + z*Math.cos(yaw) < 0;
  if (atras) personagem(g, px, py);
  g.drawImage(IMG[n], ox, oy);
  if (!atras) personagem(g, px, py);
}
function desenhar() {
  const n = NOMES[vez];
  document.getElementById("dir").textContent = ROTULO[n];
  const s = tela("sprite", L, A); s.drawImage(IMG[n], 0, 0);
  cena(n);
  const a = tela("atual", 640, 480); a.drawImage(IMG["a_"+n], 0, 0);
  const e = tela("escala", L+60, A); e.fillStyle = "#5cc84a"; e.fillRect(0,0,L+60,A);
  e.drawImage(IMG[n], 0, 0); personagem(e, L+24, AY+34);
  const q = document.getElementById("quatro");
  q.textContent = "";
  for (const k of NOMES) {
    const f = document.createElement("figure"), c = document.createElement("canvas"), t = document.createElement("figcaption");
    f.className = "xadrez"; c.width = L; c.height = A; c.style.width = L*zoom+"px";
    c.getContext("2d").drawImage(IMG[k], 0, 0); t.textContent = k.toUpperCase(); t.style.cssText = "background:#2a1f1a;padding:2px 0";
    f.append(c,t); q.append(f);
  }
  document.querySelectorAll("[data-z]").forEach(b => b.setAttribute("aria-pressed", +b.dataset.z === zoom));
}
document.getElementById("girar").onclick = () => { vez = (vez+1)%4; desenhar(); };
document.querySelectorAll("[data-z]").forEach(b => b.onclick = () => { zoom = +b.dataset.z; desenhar(); });
tudo().then(() => { desenhar(); document.body.dataset.pronto = "1"; });
</script></body></html>
"""


def celular(saida, meta, jogo):
    """Cola o sprite na captura do celular, na escala que o jogo mostraria no zoom 1."""
    m = jogo["m55"]
    dpr = m["dpr"]
    escala = (m["umX"]["x"] - m["origem"]["x"]) / 0.70710678 * dpr / meta["ppu"]
    fundo = Image.open(saida / "jogo" / "m55_terreno.png").convert("RGBA")
    ax, ay = meta["ancora_px"]
    onde = (round(m["centroLote"]["x"] * dpr - ax * escala), round(m["centroLote"]["y"] * dpr - ay * escala))
    for sufixo, alfa in (("_sombra", 0.3), ("", 1.0)):
        im = Image.open(saida / f"{meta['id']}_se{sufixo}.png").convert("RGBA")
        im = im.resize((round(im.width * escala), round(im.height * escala)), Image.NEAREST)
        if alfa < 1:
            im.putalpha(im.getchannel("A").point(lambda v: int(v * alfa)))
        fundo.alpha_composite(im, onde)
    fundo.convert("RGB").save(saida / "m55_novo.png", optimize=True)


def gerar(asset):
    saida = RAIZ / "output" / asset
    meta = json.loads((saida / f"{asset}.json").read_text(encoding="utf-8"))
    medidas = saida / "jogo" / "medidas.json"
    if not medidas.exists():
        print("sem capturas do jogo: rode node tools/art/validation/capturar_jogo.mjs e gere de novo")
        return
    jogo = json.loads(medidas.read_text(encoding="utf-8"))
    celular(saida, meta, jogo)
    html = PAGINA.replace("__META__", json.dumps(meta, ensure_ascii=False)).replace("__PERSONAGEM__", json.dumps(jogo["personagem"]))
    (saida / "comparativo.html").write_text(html, encoding="utf-8")
    print(saida / "comparativo.html")


if __name__ == "__main__":
    gerar("padaria")
