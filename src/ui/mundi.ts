/** Mapa-múndi em tela cheia: um desenho em pixel feito por código, em que se escolhe para onde ir. */
import { dangerOf } from "../sim/battle";
import "./mundi.css";
import { NODES, PLANE, TRAILS, type MapNode, type Terrain } from "../content/mundi";
import { seeded } from "../content/vila";
import { conquered, groundAt, height, hoursText, landNodes, statusOf, trailBetween, trailPoints, tripTo, type MapState, type NodeStatus } from "../sim/mundi";

export interface WorldMapActions {
  /** O mapa já se fechou quando isto é chamado. */
  onTravel(id: string): void;
  /** Fechado sem viajar. */
  onClose(): void;
}

/** Pixels de desenho por unidade do plano, e a faixa de mar em volta. */
const UNIT = 4;
const SEA_RIM = 60;
const W = PLANE.w * UNIT + SEA_RIM * 2;
const H = PLANE.d * UNIT + SEA_RIM * 2;
const artX = (x: number) => Math.round(x * UNIT) + SEA_RIM;

const INK = "#2b1b22";
/** Base, claro e escuro de cada chão. */
const GROUND: Record<Exclude<Terrain, "mar">, [string, string, string]> = {
  planicie: ["#8fd055", "#a3de68", "#7cc048"],
  floresta: ["#66b549", "#76c354", "#549f3e"],
  montanha: ["#bfae80", "#cfc093", "#a8966a"],
  pantano: ["#86a35c", "#95b16a", "#6f8c4c"],
  deserto: ["#f2d58a", "#f9e3a2", "#e4c070"],
  neve: ["#eaf3fa", "#ffffff", "#d3e2ef"],
};
const SEA = { deep: "#2f87c8", mid: "#3c98d6", shallow: "#66bfe6", foam: "#d8f3f8", wave: "#59ade2" };

type Ctx = CanvasRenderingContext2D;
type Painter = (x: number, y: number, w: number, h: number, color: string) => void;
const painter = (ctx: Ctx, ox = 0, oy = 0): Painter => (x, y, w, h, color) => {
  ctx.fillStyle = color;
  ctx.fillRect(Math.round(ox + x), Math.round(oy + y), w, h);
};
function sheet(w: number, h: number): [HTMLCanvasElement, Ctx] {
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  return [canvas, canvas.getContext("2d")!];
}

// ---------- terreno e enfeites ----------

/** Disco em pixels, linha a linha. */
function disc(p: Painter, cx: number, cy: number, rx: number, ry: number, color: string): void {
  for (let y = -ry; y <= ry; y++) {
    const half = Math.round(rx * Math.sqrt(1 - (y / (ry + 0.5)) ** 2));
    p(cx - half, cy + y, half * 2 + 1, 1, color);
  }
}

function tree(p: Painter, [dark, base, light]: [string, string, string]): void {
  disc(p, 1, 0, 4, 1, "rgb(20 40 20 / 25%)");
  p(-1, -3, 2, 3, "#7a4f2c");
  disc(p, 0, -6, 4, 4, INK);
  disc(p, 0, -6, 3, 3, dark);
  disc(p, 0, -7, 2, 2, base);
  p(-2, -8, 2, 1, light);
}
function pine(p: Painter, dark: string, light: string, snow = false): void {
  disc(p, 1, 0, 4, 1, "rgb(20 40 20 / 25%)");
  p(-1, -2, 2, 2, "#6d4526");
  const halves = [0, 1, 1, 2, 1, 2, 3, 2, 3, 4];
  p(0, -13, 1, 1, INK);
  for (const [i, half] of halves.entries()) p(-half - 1, -12 + i, half * 2 + 3, 1, INK);
  for (const [i, half] of halves.entries()) {
    p(-half, -12 + i, half * 2 + 1, 1, dark);
    p(-half, -12 + i, Math.max(1, half), 1, snow ? "#ffffff" : light);
  }
}
function mountain(p: Painter, w: number, h: number, capped: boolean): void {
  disc(p, 2, 0, w / 2 + 1, 2, "rgb(40 30 20 / 25%)");
  p(0, -h - 1, 1, 1, INK);
  for (let i = 0; i <= h; i++) {
    const half = Math.round((i / h) * (w / 2));
    const y = -h + i;
    p(-half - 1, y, half * 2 + 3, 1, INK);
    const cap = capped && i < h * 0.4 + ((i * 3) % 4);
    p(-half, y, half + 1, 1, cap ? "#ffffff" : "#b89f7a");
    p(1, y, half, 1, cap ? "#cfdcec" : "#8b7355");
    if (!cap && i % 4 === 1 && half > 3) p(-half + 2, y, 2, 1, "#d2bc97");
  }
}
function cactus(p: Painter): void {
  disc(p, 1, 0, 3, 1, "rgb(90 60 20 / 25%)");
  p(-1, -9, 4, 9, INK);
  p(-4, -7, 3, 4, INK);
  p(3, -6, 3, 4, INK);
  p(0, -8, 2, 8, "#4ea04a");
  p(-3, -6, 1, 2, "#4ea04a");
  p(-3, -5, 3, 1, "#4ea04a");
  p(4, -5, 1, 2, "#4ea04a");
  p(2, -4, 3, 1, "#4ea04a");
  p(0, -8, 1, 6, "#7cc465");
}
function reeds(p: Painter): void {
  disc(p, 0, 0, 6, 2, "#5c8f94");
  disc(p, 0, 0, 5, 1, "#7db5b3");
  for (const [x, h] of [[-4, 6], [-2, 9], [1, 7], [3, 10]] as const) {
    p(x, -h, 1, h, "#4a6b33");
    p(x, -h - 2, 1, 3, "#7b4a26");
  }
}
function dune(p: Painter): void {
  for (const [i, half] of [2, 4, 6, 8].entries()) {
    p(-half, i - 4, half * 2, 1, "#fbe9b0");
    p(1, i - 4, half, 1, "#dcb465");
  }
}
function tuft(p: Painter, color: string): void {
  p(-2, -2, 1, 2, color);
  p(0, -3, 1, 3, color);
  p(2, -2, 1, 2, color);
}

interface Decor { x: number; y: number; draw(p: Painter): void }

/** O chão e o que cresce nele. Não depende da partida: desenha-se uma vez só. */
function paintLand(): HTMLCanvasElement {
  const [canvas, ctx] = sheet(W, H);
  const p = painter(ctx);
  p(0, 0, W, H, SEA.deep);
  const random = seeded(77);
  const inner = { w: PLANE.w * UNIT, h: PLANE.d * UNIT };
  const at = new Float32Array(W * H);
  // O chão vai ponto a ponto, direto na memória da imagem.
  const image = ctx.getImageData(0, 0, W, H);
  const cells = new Uint32Array(image.data.buffer);
  const colors = new Map<string, number>();
  const dot = (x: number, y: number, color: string) => {
    let value = colors.get(color);
    if (value === undefined) {
      const n = parseInt(color.slice(1), 16);
      colors.set(color, (value = (0xff << 24) | ((n & 255) << 16) | (n & 0xff00) | (n >> 16)));
    }
    cells[y * W + x] = value;
  };
  // A altura muda devagar: calcula um ponto em quatro e tira a média nos outros.
  for (let y = 0; y < H; y += 2) for (let x = 0; x < W; x += 2) at[y * W + x] = height((x - SEA_RIM) / UNIT, (y - SEA_RIM) / UNIT);
  for (let y = 0; y < H; y += 2) for (let x = 1; x < W; x += 2) at[y * W + x] = (at[y * W + x - 1]! + (at[y * W + Math.min(W - 2, x + 1)] ?? 0)) / 2;
  for (let y = 1; y < H; y += 2) for (let x = 0; x < W; x++) at[y * W + x] = (at[(y - 1) * W + x]! + at[Math.min(H - 2, y + 1) * W + x]!) / 2;
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const h = at[y * W + x]!;
      const grain = random();
      if (h <= 0) {
        // Barranco sob a costa sul, depois espuma e água rasa.
        const above = (n: number) => y >= n && at[(y - n) * W + x]! > 0;
        if (above(1) || above(2)) dot(x, y, "#b98a50");
        else if (above(3)) dot(x, y, "#8a5f38");
        else if (h > -0.022) dot(x, y, SEA.foam);
        else if (h > -0.09) dot(x, y, SEA.shallow);
        else if (h > -0.17 + grain * 0.02) dot(x, y, SEA.mid);
        continue;
      }
      const kind = groundAt((x - SEA_RIM + grain * 3 - 1.5) / UNIT, (y - SEA_RIM) / UNIT);
      const beach = h < 0.03 && kind !== "neve" && kind !== "montanha";
      const [base, light, dark] = GROUND[kind];
      dot(x, y, beach ? "#f6e6ad" : grain < 0.05 ? light : grain > 0.96 ? dark : base);
    }
  }
  ctx.putImageData(image, 0, 0);
  // Ondas no mar aberto.
  for (let n = 0; n < 420; n++) {
    const x = Math.floor(random() * W);
    const y = Math.floor(random() * H);
    if ([-1, 0, 7].some((d) => (at[y * W + x + d] ?? -1) > -0.19)) continue;
    p(x, y, 4, 1, SEA.wave);
    p(x + 4, y - 1, 3, 1, SEA.wave);
  }

  const roads = TRAILS.flatMap(trailPoints).map((q) => ({ x: artX(q.x), y: artX(q.z) }));
  const decor: Decor[] = [];
  const free = (x: number, y: number, half: number, tall: number) =>
    !roads.some((r) => Math.abs(r.x - x) < half + 3 && r.y > y - tall - 2 && r.y < y + 4) &&
    !NODES.some((n) => Math.abs(artX(n.x) - x) < 19 + half && y - tall < artX(n.z) + 14 && y > artX(n.z) - 24);
  const step = 9;
  for (let j = 0; j < inner.h; j += step) {
    for (let i = 0; i < inner.w; i += step) {
      const [a, b, roll, pick] = [random(), random(), random(), random()];
      const u = i + a * step;
      const v = j + b * step;
      if (height(u / UNIT, v / UNIT) < 0.045) continue;
      const kind = groundAt(u / UNIT, v / UNIT);
      const x = Math.round(u) + SEA_RIM;
      const y = Math.round(v) + SEA_RIM;
      const add = (half: number, tall: number, draw: (p: Painter) => void) => {
        if (free(x, y, half, tall)) decor.push({ x, y, draw });
      };
      const oak: [string, string, string] = pick < 0.5 ? ["#2f8f3c", "#46ab48", "#8bd663"] : ["#3a9a35", "#5cb944", "#a4e06a"];
      if (kind === "planicie") {
        if (roll < 0.09) add(4, 11, (q) => tree(q, oak));
        else if (roll < 0.3) add(2, 3, (q) => tuft(q, pick < 0.5 ? "#e8c84c" : "#5da83a"));
        else if (roll < 0.38) add(1, 1, (q) => (q(-1, 0, 3, 1, pick < 0.5 ? "#ff8fb0" : "#ffffff"), q(0, -1, 1, 3, pick < 0.5 ? "#ff8fb0" : "#ffffff"), q(0, 0, 1, 1, "#ffd45a")));
      } else if (kind === "floresta") {
        if (roll < 0.72) add(4, 12, (q) => (pick < 0.35 ? pine(q, "#1f6f45", "#3c9a58") : tree(q, oak)));
      } else if (kind === "montanha") {
        if (roll < 0.34) add(9, 18, (q) => mountain(q, 16 + Math.floor(pick * 8), 13 + Math.floor(pick * 8), pick > 0.45));
        else if (roll < 0.5) add(4, 12, (q) => pine(q, "#2c7349", "#4d9c5d"));
      } else if (kind === "pantano") {
        if (roll < 0.25) add(6, 11, reeds);
        else if (roll < 0.4) add(4, 11, (q) => tree(q, ["#4a6b3a", "#5f8246", "#87a65a"]));
        else if (roll < 0.6) add(2, 3, (q) => tuft(q, "#55753a"));
      } else if (kind === "deserto") {
        if (roll < 0.1) add(4, 9, cactus);
        else if (roll < 0.3) add(8, 4, dune);
      } else if (roll < 0.3) add(4, 12, (q) => pine(q, "#3f7f78", "", true));
      else if (roll < 0.4) add(8, 16, (q) => mountain(q, 16, 14, true));
    }
  }
  for (const d of decor.sort((a, b) => a.y - b.y)) d.draw(painter(ctx, d.x, d.y));
  return canvas;
}

// ---------- lugares ----------

function cone(p: Painter, cx: number, base: number, half: number, tall: number, color: string, shade: string): void {
  for (let i = 0; i < tall; i++) {
    const w = Math.round(((i + 1) / tall) * half);
    p(cx - w - 1, base - tall + i, w * 2 + 3, 1, INK);
    p(cx - w, base - tall + i, w + 1, 1, color);
    p(cx + 1, base - tall + i, w, 1, shade);
  }
  p(cx, base - tall - 1, 1, 1, INK);
}
function dome(p: Painter, cx: number, base: number, r: number, color: string, light: string): void {
  const wide = (i: number) => Math.round(Math.sqrt(r * r - (r - i) ** 2));
  for (let i = 0; i <= r; i++) p(cx - wide(i) - 1, base - r + i - 1, wide(i) * 2 + 3, 2, INK);
  for (let i = 1; i <= r; i++) {
    const w = wide(i);
    p(cx - w, base - r + i, w * 2 + 1, 1, color);
    if (w > 2) p(cx - w + 1, base - r + i, 2, 1, light);
  }
  p(cx, base - r - 4, 1, 3, INK);
}
function tower(p: Painter, cx: number, w: number, h: number, wall: string, shade: string): void {
  const x = cx - (w >> 1);
  p(x - 1, -h - 1, w + 2, h + 1, INK);
  p(x, -h, w, h, wall);
  p(x + w - 2, -h, 2, h, shade);
  p(cx, -h + 4, 1, 3, INK);
}
function flag(p: Painter, x: number, y: number, color: string): void {
  p(x, y, 1, 7, INK);
  p(x + 1, y, 5, 3, color);
  p(x + 1, y + 3, 3, 1, color);
}
function house(p: Painter, x: number, y: number, w: number, roof: string, light: string): void {
  p(x - 1, y - 6, w + 2, 7, INK);
  p(x, y - 5, w, 5, "#fbeecb");
  p(x + 2, y - 3, 2, 3, "#7a4f2c");
  if (w > 7) p(x + w - 3, y - 4, 2, 2, "#5aa7d8");
  for (let i = 0; i < 5; i++) {
    p(x - 2 + i - 1, y - 6 - i, w + 6 - i * 2, 1, INK);
    p(x - 2 + i, y - 6 - i, w + 4 - i * 2, 1, i > 2 ? light : roof);
  }
  p(x + 2, y - 11, w - 4, 1, INK);
}

function castle(p: Painter): void {
  disc(p, 0, 0, 20, 4, "rgb(30 40 20 / 28%)");
  tower(p, 0, 11, 23, "#f3ead6", "#cdbfa6");
  cone(p, 0, -23, 8, 11, "#e2574c", "#b83c3c");
  flag(p, 0, -41, "#ffd45a");
  for (const x of [-13, 13]) {
    tower(p, x, 7, 15, "#f3ead6", "#cdbfa6");
    cone(p, x, -15, 5, 8, "#e2574c", "#b83c3c");
  }
  p(-18, -8, 37, 10, INK);
  p(-17, -7, 35, 8, "#e6dac0");
  for (let x = -17; x < 18; x += 4) p(x, -9, 2, 2, "#e6dac0");
  p(-17, -1, 35, 2, "#c6b698");
  p(-3, -5, 7, 7, INK);
  p(-2, -4, 5, 6, "#8a5a30");
  p(0, -4, 1, 6, "#6b4424");
}
/** O reino distante: cúpulas verdes e terraços, para não parecer com a capital das moedas. */
function terraces(p: Painter): void {
  disc(p, 0, 0, 20, 4, "rgb(30 40 20 / 28%)");
  tower(p, 0, 13, 19, "#fff4e2", "#dcc7ab");
  dome(p, 0, -19, 8, "#35a79c", "#7fdccb");
  for (const x of [-12, 12]) {
    tower(p, x, 9, 11, "#fff4e2", "#dcc7ab");
    dome(p, x, -11, 5, "#35a79c", "#7fdccb");
  }
  p(-19, -5, 39, 7, INK);
  p(-18, -4, 37, 5, "#e9b978");
  for (let x = -17; x < 18; x += 5) disc(p, x + 1, -5, 2, 1, "#58b04c");
  p(-3, -4, 7, 6, INK);
  p(-2, -3, 5, 5, "#b3563f");
}

function village(p: Painter, id: string): void {
  disc(p, 0, 0, 16, 4, "#d9bf83");
  if (id === "vau") {
    for (const [x, y] of [[8, 1], [12, -2], [5, 4]] as const) (disc(p, x, y, 3, 2, INK), disc(p, x, y, 2, 1, "#b9bcc4"));
    house(p, -11, 1, 9, "#4f86c6", "#7fb0e4");
    return;
  }
  pine(shifted(p, 1, -4), "#1f7a4d", "#46a868");
  pine(shifted(p, 1, -9), "#1f7a4d", "#46a868");
  house(p, -14, 0, 9, "#d9813a", "#f0a55a");
  house(p, 5, 0, 9, "#4f86c6", "#7fb0e4");
  house(p, -4, 4, 8, "#c2524a", "#e27d6b");
}
const shifted = (p: Painter, dx: number, dy: number): Painter => (x, y, w, h, c) => p(x + dx, y + dy, w, h, c);

/** Campos: um medalhão com o jeito do lugar. */
function medal(p: Painter, node: MapNode, status: NodeStatus): void {
  const ring = status === "conquistado" ? "#ffd45a" : status === "bloqueado" ? "#8d8f99" : "#f06a4b";
  const back = { planicie: "#a3de68", floresta: "#4b9a3e", costa: "#66bfe6", pantano: "#7d9a55", caverna: "#6b6178", montanha: "#a8d4ef", deserto: "#f9dc8e", neve: "#a9cdea" }[node.biome!];
  disc(p, 1, 3, 13, 4, "rgb(30 30 20 / 28%)");
  disc(p, 0, -9, 13, 12, INK);
  disc(p, 0, -9, 12, 11, ring);
  disc(p, 0, -9, 10, 9, INK);
  disc(p, 0, -9, 9, 8, back);
  const q = shifted(p, 0, -3);
  if (node.biome === "planicie") for (const x of [-5, -1, 3]) (q(x, -8, 1, 8, "#b98524"), q(x - 1, -10, 3, 4, "#f4cf4c"), q(x, -11, 1, 1, "#f4cf4c"));
  else if (node.biome === "floresta") (tree(shifted(p, -3, -3), ["#2f8f3c", "#46ab48", "#8bd663"]), pine(shifted(p, 4, -3), "#1f6f45", "#3c9a58"));
  else if (node.biome === "costa") {
    disc(q, 0, 0, 8, 2, "#f6e6ad");
    disc(q, 0, -4, 5, 4, INK);
    disc(q, 0, -4, 4, 3, "#ffb3a0");
    for (const x of [-2, 0, 2]) q(x, -6, 1, 5, "#e2786a");
  } else if (node.biome === "pantano") reeds(q);
  else if (node.biome === "caverna") {
    disc(q, 0, -3, 7, 5, "#a497b5");
    disc(q, 0, -2, 4, 4, INK);
    q(-4, 2, 9, 1, "#6b6178");
    for (const x of [-3, 0, 3]) q(x, -5, 1, 2, "#a497b5");
  } else if (node.biome === "montanha") mountain(q, 13, 11, true);
  else if (node.biome === "deserto") (dune(shifted(p, 0, -2)), cactus(shifted(p, 0, -4)));
  else {
    // Floco de neve.
    q(0, -11, 1, 11, "#ffffff");
    q(-5, -6, 11, 1, "#ffffff");
    for (const d of [-3, -2, -1, 1, 2, 3]) (q(d, -6 + d, 1, 1, "#ffffff"), q(d, -6 - d, 1, 1, "#ffffff"));
  }
  if (status === "conquistado") flag(p, 8, -27, "#e2574c");
}

function lock(p: Painter): void {
  p(-4, -9, 9, 5, INK);
  p(-3, -8, 7, 4, "#dfe3ea");
  p(-1, -6, 3, 2, INK);
  p(-6, -5, 13, 10, INK);
  p(-5, -4, 11, 8, "#ffc93c");
  p(-5, 2, 11, 2, "#d99a22");
  p(0, -2, 1, 4, INK);
}

function sprite(p: Painter, node: MapNode, status: NodeStatus): void {
  if (node.kind === "capital") castle(p);
  else if (node.kind === "reino") terraces(p);
  else if (node.kind === "vila") village(p, node.id);
  else if (node.kind === "campo") medal(p, node, status);
  else if (node.kind === "ilha") {
    disc(p, 0, 0, 12, 4, SEA.foam);
    disc(p, 0, -1, 10, 3, "#f6e6ad");
    for (let i = 0; i < 9; i++) p(Math.round(i / 4), -2 - i, 2, 1, "#8a5a30");
    for (const [x, y, w] of [[-5, -12, 6], [2, -12, 6], [-4, -10, 3], [5, -10, 3], [-1, -14, 5]] as const) p(x, y, w, 2, "#3fa04a");
  } else if (node.kind === "ruina") {
    disc(p, 0, 0, 12, 3, "#b7ad93");
    for (const [x, h] of [[-9, 10], [-2, 6], [6, 13]] as const) {
      p(x - 1, -h - 1, 6, h + 2, INK);
      p(x, -h, 4, h, "#d5d0c2");
      p(x + 3, -h, 1, h, "#a49d8a");
    }
    p(-10, -11, 9, 2, "#d5d0c2");
  } else {
    disc(p, 0, 0, 14, 4, "#d9bf83");
    house(p, -11, -2, 8, "#8d5bb0", "#b184d0");
    house(p, 2, -1, 9, "#d9813a", "#f0a55a");
    if (node.kind === "porto") {
      p(-9, 3, 13, 4, INK);
      p(-8, 3, 11, 3, "#8a5a30");
      p(-3, -7, 1, 10, INK);
      p(-2, -7, 6, 6, "#ffffff");
      p(-2, -2, 6, 1, "#cfdcec");
    } else house(p, -5, 3, 9, "#c2524a", "#e27d6b");
  }
}

/** Quanto do desenho fica acima, abaixo e para os lados do ponto do lugar. */
const SIZE: Record<MapNode["kind"], { up: number; down: number; half: number }> = {
  capital: { up: 41, down: 4, half: 20 }, reino: { up: 32, down: 4, half: 20 }, vila: { up: 22, down: 5, half: 17 }, campo: { up: 22, down: 6, half: 14 },
  cidade: { up: 14, down: 5, half: 14 }, porto: { up: 14, down: 7, half: 14 }, ruina: { up: 15, down: 4, half: 12 }, ilha: { up: 15, down: 5, half: 12 }, marco: { up: 14, down: 4, half: 12 },
};

/** Trilhas: terra batida entre lugares abertos, tracejado apagado onde ainda não se passa. */
function paintTrails(p: Painter, state: MapState): void {
  const closed = (id: string) => statusOf(state, id) === "bloqueado";
  for (const trail of TRAILS) {
    const shut = closed(trail.a) || closed(trail.b);
    const points = trailPoints(trail).map((q) => [artX(q.x), artX(q.z)] as const);
    if (!shut) for (const [x, y] of points) disc(p, x, y, 2, 2, "#a8773f");
    for (const [i, [x, y]] of points.entries()) {
      if (!shut) p(x - 1, y - 1, 3, 3, "#f3d9a0");
      else if (i % 5 < 2) (p(x - 1, y - 1, 3, 3, "#5d5a63"), p(x, y - 1, 2, 2, "#a9a7b0"));
    }
  }
}

const KIND: Record<MapNode["kind"], string> = { capital: "Capital", vila: "Vila", cidade: "Cidade", porto: "Porto", reino: "Reino distante", campo: "Campo", marco: "Marco", ruina: "Ruína", ilha: "Ilha" };
const BIOME: Record<NonNullable<MapNode["biome"]>, string> = { planicie: "planície", floresta: "floresta", montanha: "montanha", pantano: "pântano", deserto: "deserto", neve: "neve", costa: "costa", caverna: "caverna" };
const STATUS: Record<NodeStatus, string> = { aqui: "Você está aqui", conquistado: "Conquistado", visitado: "Já visitado", aberto: "Ainda não visitado", bloqueado: "Fechado" };
/** Quem fica com o nome à mostra quando falta espaço. */
const RANK: Record<MapNode["kind"], number> = { capital: 2, reino: 2, vila: 3, campo: 4, porto: 5, cidade: 5, marco: 6, ruina: 6, ilha: 6 };

// ---------- a tela ----------

export function createWorldMap(root: HTMLElement, actions: WorldMapActions) {
  const panel = document.createElement("section");
  panel.className = "mundi";
  panel.hidden = true;
  panel.setAttribute("role", "dialog");
  panel.setAttribute("aria-label", "Mapa do mundo");
  panel.innerHTML = `
    <canvas aria-label="Mapa do mundo"></canvas>
    <div class="mundi-topo">Mapa do mundo</div>
    <button class="mundi-fechar" data-m="close" title="Fechar (Esc)" aria-label="Fechar o mapa">✕</button>
    <div class="mundi-zoom">
      <button data-m="in" title="Aproximar (+)" aria-label="Aproximar">+</button>
      <button data-m="out" title="Afastar (-)" aria-label="Afastar">−</button>
      <button data-m="here" title="Onde estou" aria-label="Onde estou">◎</button>
    </div>
    <div class="mundi-ficha" aria-live="polite" hidden>
      <button data-m="drop" class="mundi-largar" aria-label="Fechar a ficha">✕</button>
      <b></b><span class="mundi-tipo"></span>
      <p class="mundi-nota"></p>
      <ul></ul>
      <p class="mundi-motivo"></p>
      <button data-m="go" class="mundi-ir">Viajar</button>
    </div>`;
  root.append(panel);
  const get = <T extends HTMLElement>(selector: string) => panel.querySelector<T>(selector)!;
  const canvas = get<HTMLCanvasElement>("canvas");
  const ctx = canvas.getContext("2d")!;
  const card = get(".mundi-ficha");

  let land: HTMLCanvasElement | null = null;
  const [map, mapCtx] = sheet(W, H);
  let state: MapState | null = null;
  let nodes: MapNode[] = [];
  let statuses = new Map<string, NodeStatus>();
  let selected: string | null = null;
  let route: { x: number; y: number }[] = [];
  let painted = "";
  let timer = 0;
  let beat = 0;
  /** Pixels da tela por pixel de desenho, e o ponto do desenho no centro. */
  let scale = 2;
  let center = { x: W / 2, y: H / 2 };
  const ratio = () => window.devicePixelRatio || 1;
  const minScale = () => Math.max(1, Math.round(Math.min(canvas.width / (W - SEA_RIM), canvas.height / (H - SEA_RIM))));
  const maxScale = () => Math.max(minScale() + 1, Math.round(4 * ratio()));
  const spot = (n: MapNode) => ({ x: artX(n.x), y: artX(n.z) });
  const find = (id: string | null) => nodes.find((n) => n.id === id);

  function hold(): void {
    scale = Math.min(maxScale(), Math.max(minScale(), scale));
    const keep = (value: number, size: number, view: number) => (size * scale <= view ? size / 2 : Math.min(size - view / scale / 2, Math.max(view / scale / 2, value)));
    center = { x: keep(center.x, W, canvas.width), y: keep(center.y, H, canvas.height) };
  }
  const toScreen = (x: number, y: number) => ({ x: Math.round((x - center.x) * scale + canvas.width / 2), y: Math.round((y - center.y) * scale + canvas.height / 2) });
  const toArt = (x: number, y: number) => ({ x: (x - canvas.width / 2) / scale + center.x, y: (y - canvas.height / 2) / scale + center.y });

  function zoom(next: number, sx = canvas.width / 2, sy = canvas.height / 2): void {
    const before = toArt(sx, sy);
    scale = Math.min(maxScale(), Math.max(minScale(), next));
    const after = toArt(sx, sy);
    center = { x: center.x + before.x - after.x, y: center.y + before.y - after.y };
    draw();
  }

  /** Refaz o papel só quando muda algo que aparece nele. */
  function paint(): void {
    if (!state) return;
    nodes = [...NODES, ...(state.atlas ? landNodes(state.atlas) : [])];
    statuses = new Map(nodes.map((n) => [n.id, statusOf(state!, n.id)]));
    // Campo conquistado continua dourado com o herói dentro dele.
    const look = (id: string): NodeStatus => (conquered(state!.realm, id) ? "conquistado" : statuses.get(id)!);
    const key = JSON.stringify(nodes.map((n) => [n.id, n.kind, look(n.id)]));
    if (key === painted) return;
    painted = key;
    land ??= paintLand();
    mapCtx.drawImage(land, 0, 0);
    paintTrails(painter(mapCtx), state);
    for (const n of [...nodes].sort((a, b) => a.z - b.z)) {
      const { x, y } = spot(n);
      const status = look(n.id);
      sprite(painter(mapCtx, x, y), n, status);
      if (status === "bloqueado") lock(painter(mapCtx, x + (n.kind === "campo" ? 9 : 15), y - 1));
    }
  }

  function labels(): void {
    const px = ratio();
    const size = Math.round((canvas.width / px < 600 ? 12 : 14) * px);
    ctx.font = `bold ${size}px "Trebuchet MS", "Segoe UI", sans-serif`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    type Box = { x: number; y: number; w: number; h: number; id: string };
    const taken: Box[] = nodes.map((n) => {
      const { up, down, half } = SIZE[n.kind];
      const at = toScreen(spot(n).x - half, spot(n).y - up);
      return { x: at.x, y: at.y, w: half * 2 * scale, h: (up + down) * scale, id: n.id };
    });
    const rank = (n: MapNode) => (n.id === selected ? 0 : n.id === state!.here ? 1 : RANK[n.kind]);
    for (const n of [...nodes].sort((a, b) => rank(a) - rank(b))) {
      const w = Math.ceil(ctx.measureText(n.name).width) + 10 * px;
      const h = size + 6 * px;
      const { up, down } = SIZE[n.kind];
      const middle = toScreen(spot(n).x, spot(n).y);
      // Embaixo, em cima ou ao lado: o primeiro que não cobre nada.
      const side = SIZE[n.kind].half * scale + w / 2 + 2 * px;
      const level = middle.y - ((up - down) / 2) * scale - h / 2;
      // Lugar à vista não tem o nome cortado pela borda da tela.
      const seen = middle.x > 0 && middle.x < canvas.width;
      const left = (dx: number) => Math.round(seen ? Math.min(canvas.width - w - 2, Math.max(2, middle.x + dx - w / 2)) : middle.x + dx - w / 2);
      const tries = [[left(0), middle.y + down * scale + px], [left(0), middle.y - up * scale - h - px], [left(side), level], [left(-side), level]] as const;
      const hit = ([x, y]: readonly [number, number]) => taken.some((b) => (b.id !== n.id || x !== left(0)) && x < b.x + b.w && x + w > b.x && y < b.y + b.h && y + h > b.y);
      const place = tries.find((t) => !hit(t)) ?? (n.id === selected || n.id === state!.here ? tries[0] : null);
      if (!place) continue;
      const x = place[0];
      const y = Math.round(place[1]);
      taken.push({ x, y, w, h, id: "" });
      ctx.fillStyle = INK;
      ctx.fillRect(x, y, w, h);
      ctx.fillStyle = n.id === selected ? "#ffd45a" : statuses.get(n.id) === "bloqueado" ? "#d5d2cf" : "#fbf0d0";
      const line = Math.max(1, Math.round(1.5 * px));
      ctx.fillRect(x + line, y + line, w - line * 2, h - line * 2);
      ctx.fillStyle = "#1f2350";
      ctx.fillText(n.name, x + w / 2, y + h / 2 + px / 2);
    }
  }

  function draw(): void {
    if (!state || panel.hidden) return;
    hold();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.imageSmoothingEnabled = false;
    ctx.fillStyle = SEA.deep;
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    const corner = toScreen(0, 0);
    ctx.setTransform(scale, 0, 0, scale, corner.x, corner.y);
    ctx.drawImage(map, 0, 0);
    // A rota escolhida anda em pontos vermelhos.
    for (const [i, q] of route.entries()) if ((i + beat) % 6 < 3) painter(ctx, q.x, q.y)(-1, -1, 3, 3, "#d93b3b");
    const chosen = find(selected);
    if (chosen) {
      const { x, y } = spot(chosen);
      const { up, down, half } = SIZE[chosen.kind];
      const p = painter(ctx, x, y);
      const grow = beat % 2;
      for (const [cx, cy, dx, dy] of [[-half - 2 - grow, -up - 2 - grow, 1, 1], [half + 2 + grow, -up - 2 - grow, -1, 1], [-half - 2 - grow, down + grow, 1, -1], [half + 2 + grow, down + grow, -1, -1]] as const) {
        p(dx > 0 ? cx : cx - 5, cy, 6, 2, "#d93b3b");
        p(cx, dy > 0 ? cy : cy - 4, 2, 6, "#d93b3b");
      }
    }
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    labels();
    const here = find(state.here);
    if (here) {
      // O alfinete do herói, por cima de tudo.
      const at = toScreen(spot(here).x, spot(here).y - SIZE[here.kind].up - (beat % 2) * 2);
      ctx.setTransform(scale, 0, 0, scale, at.x, at.y);
      const p = painter(ctx);
      disc(p, 0, -10, 7, 7, INK);
      disc(p, 0, -10, 6, 6, "#ffffff");
      for (let i = 0; i < 4; i++) p(i - 3, -3 + i, 7 - i * 2, 1, INK);
      disc(p, 0, -9, 4, 3, "#ffd7ae");
      p(-4, -14, 9, 3, "#7a4326");
      p(-4, -12, 2, 3, "#7a4326");
      p(-2, -9, 1, 2, INK);
      p(2, -9, 1, 2, INK);
      ctx.setTransform(1, 0, 0, 1, 0, 0);
    }
  }

  function fillCard(): void {
    const node = find(selected);
    card.hidden = !node || !state;
    route = [];
    panel.classList.toggle("com-ficha", !card.hidden);
    if (!node || !state) return;
    const status = statuses.get(node.id)!;
    const trip = tripTo(state, node.id);
    for (const [i, id] of trip.path.slice(1).entries()) {
      const trail = trailBetween(trip.path[i]!, id);
      const points = trailPoints(trail).map((q) => ({ x: artX(q.x), y: artX(q.z) }));
      route.push(...(trail.a === id ? points.reverse() : points));
    }
    // Por cima dos desenhos dos lugares a rota não aparece.
    const stops = trip.path.map((id) => find(id)!);
    route = route.filter((q) => !stops.some((n) => Math.abs(q.x - spot(n).x) < SIZE[n.kind].half && q.y > spot(n).y - SIZE[n.kind].up && q.y < spot(n).y + 5));
    get(".mundi-ficha b").textContent = node.name;
    get(".mundi-tipo").textContent = node.biome ? `${KIND[node.kind]} de ${BIOME[node.biome]}` : KIND[node.kind];
    get(".mundi-nota").textContent = node.note;
    const rows = [STATUS[status] + (status === "aqui" && conquered(state.realm, node.id) ? " · conquistado" : "")];
    if (node.level) rows.push(`Perigo: ${dangerOf(state.realm, node.level)}`);
    if (trip.hours !== null) rows.push(`Viagem: ${hoursText(trip.hours)}`);
    if (trip.path.length > 2) rows.push(`Passa por ${trip.path.slice(1, -1).map((id) => find(id)!.name).join(", ")}`);
    get(".mundi-ficha ul").replaceChildren(
      ...rows.map((text) => {
        const item = document.createElement("li");
        item.textContent = text;
        if (/^Perigo: (perigoso|mortal)/.test(text)) item.className = "perigo";
        return item;
      }),
    );
    const reason = status === "aqui" ? "" : (trip.reason ?? "");
    get(".mundi-motivo").textContent = reason;
    get(".mundi-motivo").hidden = !reason;
    get(".mundi-ir").hidden = !!trip.reason;
  }

  function select(id: string | null): void {
    selected = id;
    fillCard();
    const node = find(id);
    if (node) {
      // Leva o lugar para a parte que a ficha não cobre.
      const box = canvas.getBoundingClientRect();
      const cover = card.getBoundingClientRect();
      const px = ratio();
      const drawer = cover.width > box.width * 0.7;
      const at = toScreen(spot(node).x, spot(node).y);
      const left = drawer ? 0 : cover.right * px;
      const low = drawer ? cover.top * px : canvas.height;
      const pad = 60 * px;
      const size = SIZE[node.kind];
      const wide = size.half * scale;
      const clamp = (v: number, a: number, b: number) => Math.min(Math.max(v, a), Math.max(a, b));
      center.x += (at.x - clamp(at.x, left + pad + wide, canvas.width - pad - wide)) / scale;
      center.y += (at.y - clamp(at.y, pad + size.up * scale, low - pad)) / scale;
    }
    draw();
  }

  function focusHere(): void {
    const here = find(state!.here);
    if (here) center = { ...spot(here) };
    draw();
  }

  function resize(): void {
    if (panel.hidden) return;
    const px = ratio();
    canvas.width = Math.round(panel.clientWidth * px);
    canvas.height = Math.round(panel.clientHeight * px);
    draw();
  }

  function shut(): void {
    if (panel.hidden) return;
    panel.hidden = true;
    selected = null;
    clearInterval(timer);
    pointers.clear();
    window.removeEventListener("keydown", onKey, true);
    window.removeEventListener("resize", resize);
  }
  const leave = () => {
    shut();
    actions.onClose();
  };
  const go = () => {
    const id = selected;
    if (!state || !id || tripTo(state, id).reason) return;
    shut();
    actions.onTravel(id);
  };

  /** Seta do teclado: o lugar mais perto naquela direção. */
  function step(dx: number, dy: number): void {
    const from = find(selected) ?? find(state!.here) ?? nodes[0]!;
    if (!selected) return select(from.id);
    let best: MapNode | null = null;
    let score = Infinity;
    for (const n of nodes) {
      const along = (n.x - from.x) * dx + (n.z - from.z) * dy;
      const aside = Math.abs((n.x - from.x) * dy) + Math.abs((n.z - from.z) * dx);
      if (along <= 0 || aside > along * 1.5) continue;
      if (along + aside * 2 < score) [score, best] = [along + aside * 2, n];
    }
    if (best) select(best.id);
  }

  const KEYS: Record<string, () => void> = {
    Escape: leave,
    Enter: go,
    ArrowLeft: () => step(-1, 0),
    ArrowRight: () => step(1, 0),
    ArrowUp: () => step(0, -1),
    ArrowDown: () => step(0, 1),
    "+": () => zoom(Math.round(scale) + 1),
    "=": () => zoom(Math.round(scale) + 1),
    "-": () => zoom(Math.round(scale) - 1),
  };
  /** Com o mapa aberto, nenhuma tecla chega ao jogo. */
  function onKey(event: KeyboardEvent): void {
    event.stopImmediatePropagation();
    // Enter num botão em foco aciona o próprio botão.
    if (event.key === "Enter" && event.target instanceof HTMLButtonElement && panel.contains(event.target)) return;
    const run = KEYS[event.key];
    if (!run || event.ctrlKey || event.altKey || event.metaKey) return;
    event.preventDefault();
    run();
  }

  panel.addEventListener("click", (event) => {
    const button = (event.target as HTMLElement).closest<HTMLButtonElement>("[data-m]");
    const what = button?.dataset["m"];
    if (what === "close") leave();
    else if (what === "in") zoom(Math.round(scale) + 1);
    else if (what === "out") zoom(Math.round(scale) - 1);
    else if (what === "here") focusHere();
    else if (what === "drop") select(null);
    else if (what === "go") go();
    button?.blur();
  });

  // Arrastar, tocar e pinçar.
  const pointers = new Map<number, { x: number; y: number }>();
  let moved = 0;
  const local = (event: { clientX: number; clientY: number }) => {
    const box = canvas.getBoundingClientRect();
    return { x: (event.clientX - box.left) * ratio(), y: (event.clientY - box.top) * ratio() };
  };
  canvas.addEventListener("pointerdown", (event) => {
    canvas.setPointerCapture(event.pointerId);
    if (!pointers.size) moved = 0;
    pointers.set(event.pointerId, local(event));
    // Segundo dedo: já não é um toque num lugar.
    if (pointers.size > 1) moved = Infinity;
  });
  canvas.addEventListener("pointermove", (event) => {
    const last = pointers.get(event.pointerId);
    if (!last) return;
    const now = local(event);
    const other = [...pointers].find(([id]) => id !== event.pointerId)?.[1];
    pointers.set(event.pointerId, now);
    moved += Math.hypot(now.x - last.x, now.y - last.y);
    if (moved < 7 * ratio()) return;
    // Com dois dedos cada um move metade do papel.
    const share = other ? 2 : 1;
    center = { x: center.x - (now.x - last.x) / scale / share, y: center.y - (now.y - last.y) / scale / share };
    if (other) {
      const spread = Math.hypot(now.x - other.x, now.y - other.y) / Math.max(1, Math.hypot(last.x - other.x, last.y - other.y));
      zoom(scale * spread, (now.x + other.x) / 2, (now.y + other.y) / 2);
    } else draw();
  });
  const release = (event: PointerEvent) => {
    const at = pointers.get(event.pointerId);
    if (!at) return;
    pointers.delete(event.pointerId);
    // Ao soltar a pinça o zoom assenta num inteiro: os pixels ficam iguais.
    if (scale % 1) zoom(Math.round(scale), at.x, at.y);
    if (event.type !== "pointerup" || moved >= 7 * ratio()) return;
    const art = toArt(at.x, at.y);
    const slack = (22 * ratio()) / scale;
    let best: MapNode | null = null;
    let score = Infinity;
    for (const n of nodes) {
      const { up, down, half } = SIZE[n.kind];
      const dx = Math.abs(art.x - spot(n).x);
      const dy = Math.abs(art.y - spot(n).y + (up - down) / 2);
      const far = Math.hypot(dx, dy);
      if (dx < Math.max(half, slack) && dy < Math.max((up + down) / 2 + 4, slack) && far < score) [score, best] = [far, n];
    }
    select(best?.id ?? null);
  };
  canvas.addEventListener("pointerup", release);
  canvas.addEventListener("pointercancel", release);
  let rolled = 0;
  canvas.addEventListener("wheel", (event) => {
    event.preventDefault();
    rolled += event.deltaY;
    if (Math.abs(rolled) < 40) return;
    const at = local(event);
    zoom(Math.round(scale) - Math.sign(rolled), at.x, at.y);
    rolled = 0;
  }, { passive: false });

  function update(next: MapState): void {
    state = next;
    if (panel.hidden) return;
    paint();
    if (selected && !find(selected)) selected = null;
    fillCard();
    draw();
  }

  return {
    get isOpen() {
      return !panel.hidden;
    },
    open(next: MapState): void {
      const fresh = panel.hidden;
      panel.hidden = false;
      if (!fresh) return update(next);
      selected = null;
      window.addEventListener("keydown", onKey, true);
      window.addEventListener("resize", resize);
      timer = window.setInterval(() => {
        beat++;
        draw();
      }, 450);
      update(next);
      resize();
      scale = Math.max(minScale(), Math.round((canvas.width > canvas.height ? 1.9 : 1.7) * ratio()));
      focusHere();
    },
    close: shut,
    update,
  };
}
