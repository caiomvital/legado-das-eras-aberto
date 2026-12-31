/** Abertura: tela inicial, criação do personagem e chegada. Paisagens em pixel feitas por código. */
import "./opening.css";
import {
  arrivalFrames, cleanName, DEFAULT_NAME, LOOK_PARTS, NAME_IDEAS, NAME_MAX, ORIGINS, CHILDHOODS, childhoodNote, originNote, PART_IDS, readOptions, STARTS,
  type Frame, type LookPart, type OpeningOptions, type SceneId, type StartId,
} from "../content/abertura";
import { seeded } from "../content/vila";
import { LOOKS, type Look } from "../view/appearance";
import { DEFAULT_LOOK, swatch, toLook, type HeroLook } from "../view/hero-look";
import { paletteOf } from "../view/pixel/morador";
import { CELL_H, CELL_W, drawFigure } from "../view/pixel/morador/desenho";

export interface OpeningChoice {
  name: string;
  look: HeroLook;
  origin: string;
  start: StartId;
  invincible: boolean;
  childhood: string;
  /** Vida única: o protagonista pode morrer. */
  mortal: boolean;
}

/** A abertura já se fechou quando onContinue, onLoad e onStart são chamados. */
export interface OpeningHost {
  /** Jogo que "Continuar" retoma: dia e lugar para mostrar, ou null. */
  saved(): Promise<{ label: string } | null>;
  onContinue(): void;
  onLoad(): void;
  onStart(choice: OpeningChoice): void;
  onOptions?(options: OpeningOptions): void;
}

type Ctx = CanvasRenderingContext2D;
type Painter = (x: number, y: number, w: number, h: number, color: string) => void;

const INK = "#2b1b22";
const BEAT_MS = 130;
const STORE = "legado:opcoes";

const painter = (ctx: Ctx, ox = 0, oy = 0): Painter => (x, y, w, h, color) => {
  ctx.fillStyle = color;
  ctx.fillRect(Math.round(ox + x), Math.round(oy + y), w, h);
};
function sheet(width: number, height: number): [HTMLCanvasElement, Ctx] {
  const canvas = Object.assign(document.createElement("canvas"), { width, height });
  return [canvas, canvas.getContext("2d")!];
}

// ---------- peças do desenho ----------

function disc(p: Painter, cx: number, cy: number, rx: number, ry: number, color: string): void {
  for (let y = -ry; y <= ry; y++) {
    const half = Math.round(rx * Math.sqrt(1 - (y / (ry + 0.5)) ** 2));
    p(cx - half, cy + y, half * 2 + 1, 1, color);
  }
}

const DAY = ["#5fb2ea", "#74bfee", "#8bcbf1", "#a3d7f3", "#bce2f4", "#d6edf4", "#f3f2dc"];
const DUSK = ["#2c3468", "#454580", "#6b5490", "#9c6490", "#d07c80", "#f0a070", "#fbcc84"];

function sky(p: Painter, W: number, depth: number, colors: string[]): void {
  const band = Math.ceil(depth / colors.length);
  colors.forEach((color, n) => {
    p(0, n * band, W, band + 1, color);
    // Pontilhado na emenda das faixas.
    if (n) for (let x = 0; x < W; x += 2) p(x + (n % 2), n * band - 1, 1, 1, color);
  });
}

function cloud(p: Painter, x: number, y: number, size: number): void {
  const puffs = [[0, 0, 9, 4], [9, -4, 8, 6], [18, -1, 9, 5], [27, 1, 6, 3]] as const;
  for (const [dx, dy, rx, ry] of puffs) disc(p, x + dx * size, y + dy * size + 1, Math.round(rx * size), Math.round(ry * size), "#cfe6f4");
  for (const [dx, dy, rx, ry] of puffs) disc(p, x + dx * size, y + dy * size - 1, Math.round(rx * size), Math.round(ry * size), "#ffffff");
}

/** Morro: uma crista e tudo o que há abaixo dela. */
function ridge(p: Painter, W: number, H: number, top: (x: number) => number, body: string, edge: string): void {
  for (let x = 0; x < W; x++) {
    const y = Math.round(top(x));
    p(x, y, 1, H - y, body);
    p(x, y, 1, 2, edge);
  }
}

function tree(p: Painter, x: number, y: number, r: number, [dark, base, light]: readonly [string, string, string]): void {
  p(x - Math.ceil(r / 5), y - r, Math.ceil(r / 2.5) + 1, r, "#7a4f2c");
  disc(p, x, y - r * 2, r, r, INK);
  disc(p, x, y - r * 2, r - 1, r - 1, dark);
  disc(p, x - 1, y - r * 2 - 1, Math.round(r * 0.75), Math.round(r * 0.75), base);
  disc(p, x - Math.round(r / 3), y - r * 2 - Math.round(r / 3), Math.round(r / 3), Math.round(r / 3), light);
}
const LEAVES = ["#3f8a40", "#5cab4c", "#86c95e"] as const;
const FAR_LEAVES = ["#5a9f62", "#74b670", "#94cb84"] as const;

/** O cedro antigo da vila: copa em andares. */
function cedar(p: Painter, x: number, y: number, h: number): void {
  p(x - 3, y - h * 0.4, 7, Math.round(h * 0.4), INK);
  p(x - 2, y - h * 0.4, 5, Math.round(h * 0.4), "#8a5530");
  const tiers = 5;
  for (let n = 0; n < tiers; n++) {
    const wide = Math.round(h * (0.36 - n * 0.06));
    const top = Math.round(y - h * 0.3 - n * h * 0.15);
    disc(p, x, top, wide, Math.round(h * 0.09), INK);
    disc(p, x, top, wide - 1, Math.round(h * 0.09) - 1, "#2f7048");
    disc(p, x - 2, top - 2, Math.round(wide * 0.75), Math.max(1, Math.round(h * 0.09) - 4), "#4a9458");
    disc(p, x - Math.round(wide / 2.5), top - 3, Math.round(wide / 5), 1, "#7cbc6c");
  }
}

interface HouseKind {
  wall: string;
  roof: string;
  dark: string;
}
const HOUSES: HouseKind[] = [
  { wall: "#f4e3bd", roof: "#d9682f", dark: "#a8461f" },
  { wall: "#f0ead8", roof: "#3a78c0", dark: "#28548c" },
  { wall: "#f3d9b0", roof: "#2a9c94", dark: "#1b6e6a" },
  { wall: "#f6e8cc", roof: "#c03c4c", dark: "#8a2636" },
  { wall: "#ecdcc0", roof: "#e0a82e", dark: "#ac7818" },
];

/** `y` é o chão; `w` e `h` são da parede. */
function house(p: Painter, x: number, y: number, w: number, h: number, kind: HouseKind): void {
  const rise = Math.round(h * 0.8);
  const big = w > 30;
  p(x + w - Math.round(w / 4), y - h - rise - (big ? 5 : 2), big ? 6 : 3, rise, INK);
  p(x + w - Math.round(w / 4) + 1, y - h - rise - (big ? 4 : 1), big ? 4 : 1, rise, "#b08068");
  p(x, y - h, w, h, INK);
  p(x + 1, y - h, w - 2, h - 1, kind.wall);
  p(x + 1, y - h, w - 2, big ? 3 : 1, "#cbb088");
  for (let n = 0; n <= rise; n++) {
    const inset = Math.round(((rise - n) / rise) * w * 0.22) - 3;
    p(x + inset, y - h - rise + n, w - inset * 2, 1, n === 0 || n === rise ? INK : big && n % 5 === 4 ? kind.dark : kind.roof);
    p(x + inset, y - h - rise + n, 1, 1, INK);
    p(x + w - inset - 1, y - h - rise + n, 1, 1, INK);
  }
  const door = big ? 11 : 4;
  const dh = Math.round(h * 0.62);
  p(x + Math.round(w * 0.2), y - dh, door, dh, INK);
  p(x + Math.round(w * 0.2) + 1, y - dh + 1, door - 2, dh - 1, "#96603a");
  if (big) p(x + Math.round(w * 0.2) + door - 4, y - Math.round(dh / 2), 1, 2, "#f0c23c");
  const win = big ? 10 : 4;
  const wx = x + Math.round(w * 0.6);
  const wy = y - Math.round(h * 0.68);
  p(wx, wy, win, big ? 9 : 4, INK);
  p(wx + 1, wy + 1, win - 2, big ? 7 : 2, "#ffe08a");
  if (big) {
    p(wx + 4, wy + 1, 1, 7, INK);
    p(wx - 1, wy + 9, win + 2, 3, "#5cab4c");
    for (const n of [0, 4, 8]) p(wx + n, wy + 9, 2, 1, "#e8556c");
  }
}

function tower(p: Painter, x: number, y: number, w: number, h: number, cone: number): void {
  p(x, y - h, w, h, INK);
  p(x + 1, y - h, w - 2, h, "#f2e6ca");
  p(x + Math.ceil(w * 0.62), y - h, Math.floor(w * 0.38) - 1, h, "#d3bf98");
  p(x + Math.floor(w / 2) - 1, y - h + 5, 2, 4, "#4a3a55");
  for (let n = 0; n <= cone; n++) {
    const half = Math.round((n / cone) * (w / 2 + 1));
    const mid = x + w / 2;
    p(mid - half - 1, y - h - cone + n, half * 2 + 2, 1, INK);
    if (half) {
      p(mid - half, y - h - cone + n, half * 2, 1, "#f2bd3c");
      p(mid + Math.floor(half * 0.3), y - h - cone + n, Math.ceil(half * 0.7), 1, "#cf8e24");
    }
  }
}

/** Pontas dos mastros, para as bandeiras que balançam. */
const CASTLE_FLAGS = [[0, -71], [-31, -47], [31, -47]] as const;

function castle(p: Painter, cx: number, y: number): void {
  tower(p, cx - 20, y, 11, 34, 12);
  tower(p, cx + 9, y, 11, 34, 12);
  tower(p, cx - 9, y, 18, 48, 16);
  p(cx - 34, y - 19, 68, 19, INK);
  p(cx - 33, y - 18, 66, 18, "#eadbb8");
  p(cx - 33, y - 5, 66, 5, "#d3bf98");
  for (let x = -34; x < 34; x += 6) {
    p(cx + x, y - 22, 4, 4, INK);
    p(cx + x + 1, y - 21, 2, 4, "#eadbb8");
  }
  for (const [x, dy] of [[-22, 12], [-14, 7], [14, 10], [22, 6]] as const) p(cx + x, y - dy, 4, 1, "#c4ad84");
  tower(p, cx - 37, y, 12, 26, 11);
  tower(p, cx + 25, y, 12, 26, 11);
  disc(p, cx, y - 9, 6, 4, INK);
  p(cx - 6, y - 9, 13, 9, INK);
  p(cx - 4, y - 9, 9, 9, "#7a4f2c");
  for (const [x, top] of CASTLE_FLAGS) p(cx + x, y + top, 1, 9, INK);
}

function flag(p: Painter, x: number, y: number, t: number, color: string): void {
  for (let n = 0; n < 9; n++) {
    const dip = Math.round(Math.sin(t * 0.6 - n * 0.7) * (n / 6));
    p(x + 1 + n, y + dip, 1, 5 - Math.floor(n / 4), color);
  }
}

/** Capim e flores espalhados do chão até a borda de baixo. */
function meadow(p: Painter, W: number, H: number, from: number, seed: number): void {
  const random = seeded(seed);
  for (let n = 0; n < (W * Math.max(0, H - from)) / 90; n++) {
    const x = Math.floor(random() * W);
    const y = Math.floor(from + 3 + random() * (H - from));
    const kind = random();
    if (kind < 0.72) {
      p(x, y, 1, 2, "#4d9a40");
      p(x + 2, y - 1, 1, 3, "#8fd05c");
    } else {
      p(x, y, 3, 1, ["#ffffff", "#ffd84a", "#f08aa8"][n % 3]!);
      p(x + 1, y - 1, 1, 3, ["#ffffff", "#ffd84a", "#f08aa8"][n % 3]!);
      p(x + 1, y, 1, 1, "#e08a2c");
    }
  }
}

function road(p: Painter, H: number, from: number, x0: number, x1: number, ground: number): void {
  for (let y = from; y < H; y++) {
    const f = (y - from) / Math.max(1, ground - from);
    const near = Math.min(1, f);
    const half = Math.round(2 + 9 * near ** 1.5 + Math.max(0, f - 1) * 6);
    const cx = Math.round(x0 + (x1 - x0) * near ** 1.4 + Math.sin(near * 5) * 9 * (1 - near));
    p(cx - half - 1, y, half * 2 + 3, 1, "#c79f62");
    p(cx - half, y, half * 2 + 1, 1, "#ecd19a");
    if (y % 7 === 3) p(cx - Math.round(half / 3), y, 2, 1, "#d8b87c");
  }
}

/** A lembrança de família, em 20 por 20. */
function heirloom(p: Painter, origin: string): void {
  if (origin === "ferreiro") {
    p(8, 6, 4, 13, INK);
    p(9, 7, 2, 11, "#b0743c");
    p(3, 1, 14, 8, INK);
    p(4, 2, 12, 6, "#97a3b8");
    p(4, 2, 12, 2, "#d3dcea");
    p(13, 2, 3, 6, "#74809a");
  } else if (origin === "mercador") {
    disc(p, 10, 12, 8, 6, INK);
    disc(p, 10, 12, 7, 5, "#a8623a");
    disc(p, 8, 11, 4, 3, "#c8844c");
    p(6, 2, 8, 5, INK);
    p(7, 3, 6, 3, "#c8844c");
    p(6, 5, 8, 2, "#f0c23c");
    disc(p, 16, 16, 3, 3, INK);
    disc(p, 16, 16, 2, 2, "#ffd84a");
  } else {
    disc(p, 10, 13, 9, 4, INK);
    disc(p, 10, 13, 8, 3, "#ecc868");
    disc(p, 10, 8, 6, 5, INK);
    disc(p, 10, 8, 5, 4, "#f4d984");
    p(5, 10, 11, 2, "#c4473a");
  }
}

// ---------- bonecos ----------

const FALLBACK: Look = LOOKS["povo0"]!;
const folk = (id: string) => LOOKS[id] ?? FALLBACK;

function createCast() {
  const made = new Map<string, HTMLCanvasElement>();
  /** `y` é a linha do chão. */
  return (ctx: Ctx, look: Look, x: number, y: number, view: { front?: boolean; left?: boolean; frame?: number } = {}) => {
    const spec = { front: view.front ?? true, left: view.left ?? false, frame: view.frame ?? 0, hat: look.hat, apron: !!look.apron, scarf: !!look.scarf };
    const key = JSON.stringify([look, spec]);
    let image = made.get(key);
    if (!image) {
      if (made.size > 120) made.clear();
      const [canvas, c] = sheet(CELL_W, CELL_H);
      drawFigure(c, spec, paletteOf(look), 1);
      made.set(key, image = canvas);
    }
    const p = painter(ctx);
    disc(p, Math.round(x), y, 8, 2, "rgb(30 30 20 / 28%)");
    ctx.drawImage(image, Math.round(x) - CELL_W / 2, y - CELL_H + 2);
  };
}
const STEP = [1, 0, 2, 0];

// ---------- cenas ----------

interface Stage {
  W: number;
  H: number;
  /** Linha do chão onde os bonecos pisam. */
  G: number;
  /** Onde fica o assunto da cena. */
  fx: number;
  hero: Look;
  origin: string;
}
type Cast = ReturnType<typeof createCast>;
interface Scene {
  sky: string[];
  /** Cenário parado, sobre o céu. */
  land(p: Painter, s: Stage): void;
  /** O que se mexe. */
  live(ctx: Ctx, s: Stage, t: number, cast: Cast, still: boolean): void;
}

const hills = (s: Stage) => ({
  far: (x: number) => s.G - 58 + Math.sin(x * 0.045) * 9 + Math.sin(x * 0.11 + 1) * 4,
  mid: (x: number) => s.G - 36 - 8 * Math.exp(-(((x - s.fx) / 48) ** 2)) + Math.sin(x * 0.03 + 2) * 5,
  near: (x: number) => s.G - 14 + Math.sin(x * 0.024 + 0.6) * 4,
});

function backdrop(p: Painter, s: Stage): void {
  const h = hills(s);
  ridge(p, s.W, s.H, h.far, "#8fc6c4", "#a9d8d2");
  ridge(p, s.W, s.H, h.mid, "#86cb74", "#a4dd86");
  const random = seeded(5);
  for (let x = 4; x < s.W; x += 7 + Math.floor(random() * 12)) if (Math.abs(x - s.fx) > 46) tree(p, x, h.mid(x) + 5, 4, FAR_LEAVES);
}

/** Casinhas ao longe, sobre o morro da frente. */
function hamlet(p: Painter, s: Stage, spots: number[]): void {
  const { near } = hills(s);
  spots.forEach((dx, n) => {
    const x = Math.round(s.fx + dx);
    house(p, x, Math.round(near(x + 8)) + 3 + (n % 2) * 3, 17, 9, HOUSES[n % HOUSES.length]!);
  });
}
const smoke = (p: Painter, x: number, y: number, t: number) => {
  for (let n = 0; n < 4; n++) {
    const up = (t * 0.6 + n * 5) % 20;
    disc(p, x + Math.round(Math.sin(up * 0.4) * 2), y - Math.round(up), up > 10 ? 2 : 1, up > 10 ? 2 : 1, "rgb(255 255 255 / 60%)");
  }
};

const CAPITAL_VILLAGE = [-58, -40, 24, 43];

function capitalLand(p: Painter, s: Stage): void {
  backdrop(p, s);
  const h = hills(s);
  castle(p, s.fx, Math.round(h.mid(s.fx)) + 3);
  ridge(p, s.W, s.H, h.near, "#6fbe50", "#92d765");
  road(p, s.H, Math.round(h.near(s.fx)), s.fx, s.W * 0.5, s.G);
  hamlet(p, s, CAPITAL_VILLAGE);
  for (const dx of [-74, -66, 66, 80, 92]) tree(p, s.fx + dx, h.near(s.fx + dx) + 6, 6, LEAVES);
  meadow(p, s.W, s.H, s.G - 4, 11);
}
function capitalFlags(ctx: Ctx, s: Stage, t: number): void {
  const p = painter(ctx);
  const y = Math.round(hills(s).mid(s.fx)) + 3;
  CASTLE_FLAGS.forEach(([x, top], n) => flag(p, s.fx + x, y + top, t + n * 3, "#d6362f"));
  const chimney = s.fx + CAPITAL_VILLAGE[1]! + 14;
  smoke(p, chimney, hills(s).near(chimney) - 14, t);
}

/** Chega andando e para no lugar. */
function arrive(ctx: Ctx, s: Stage, t: number, cast: Cast, still: boolean, to: number, y: number, view: { front?: boolean; left?: boolean } = {}): void {
  const steps = still ? 0 : Math.max(0, 40 - t);
  const x = to - steps * (view.left ? -1 : 1);
  cast(ctx, s.hero, x, y, { ...view, frame: steps ? STEP[Math.floor(t / 2) % 4]! : 0 });
}

function stall(p: Painter, x: number, y: number, a: string, goods: string[]): void {
  p(x, y - 30, 2, 30, INK);
  p(x + 32, y - 30, 2, 30, INK);
  p(x, y - 12, 34, 12, INK);
  p(x + 1, y - 11, 32, 10, "#b07a44");
  p(x + 1, y - 6, 32, 1, "#8a5a30");
  goods.forEach((color, n) => {
    disc(p, x + 6 + n * 7, y - 13, 3, 2, INK);
    disc(p, x + 6 + n * 7, y - 14, 2, 2, color);
  });
  p(x - 3, y - 38, 40, 12, INK);
  for (let n = 0; n < 6; n++) p(x - 2 + n * 6 + (n > 3 ? 1 : 0), y - 37, 6, 9 + (n % 2), n % 2 ? "#fff4dc" : a);
}

/** Casas grandes, lado a lado, cobrindo a largura. */
function street(p: Painter, s: Stage, y: number, gap: number, skip?: (x: number) => boolean): void {
  let n = 0;
  for (let x = Math.round(s.fx) - 24 - 58 * 6; x < s.W; x += 48 + gap, n++) if (x > -60 && !skip?.(x + 24)) house(p, x, y, 48, 28 + (n % 3) * 3, HOUSES[n % HOUSES.length]!);
}
function paving(p: Painter, s: Stage, from: number): void {
  p(0, from, s.W, s.H - from, "#dcc79c");
  p(0, from, s.W, 1, "#b49a6c");
  const random = seeded(3);
  for (let y = from + 4; y < s.H; y += 5) for (let x = -Math.floor(random() * 8); x < s.W; x += 9 + Math.floor(random() * 6)) p(x, y, 6, 2, random() < 0.5 ? "#cdb585" : "#e8d8b2");
}

/** Quem passeia na tela inicial: aparência, saída, sentido e linha. */
const WALKERS = [["r_benta", 0.15, 1, 1], ["davi", 0.55, -1, 8], ["r_zeca", 0.8, 1, 5]] as const;

const SCENES: Record<SceneId | "inicio", Scene> = {
  inicio: {
    sky: DAY,
    land: capitalLand,
    live(ctx, s, t, cast) {
      capitalFlags(ctx, s, t);
      const span = s.W + 60;
      WALKERS.forEach(([id, at, way, dy], n) => {
        const x = ((((at * span + way * t * 0.5) % span) + span) % span) - 30;
        cast(ctx, folk(id), x, s.G + dy, { left: way < 0, frame: STEP[(Math.floor(t / 2) + n) % 4]! });
      });
    },
  },
  estrada: {
    sky: DAY,
    land(p, s) {
      capitalLand(p, s);
      const x = Math.round(s.W * 0.12);
      p(x, s.G - 22, 3, 24, INK);
      p(x + 1, s.G - 21, 1, 22, "#a8703c");
      p(x - 7, s.G - 26, 22, 10, INK);
      p(x - 6, s.G - 25, 20, 8, "#d8a860");
      p(x - 3, s.G - 22, 11, 2, "#7a4f2c");
      p(x + 8, s.G - 23, 2, 4, "#7a4f2c");
    },
    live(ctx, s, t, cast, still) {
      capitalFlags(ctx, s, t);
      arrive(ctx, s, t, cast, still, s.W * 0.36, s.G + 3, { front: false });
    },
  },
  pouso: {
    sky: DUSK,
    land(p, s) {
      const random = seeded(9);
      for (let n = 0; n < 30; n++) p(Math.floor(random() * s.W), Math.floor(random() * s.G * 0.45), 1, 1, "#fff2c8");
      const h = hills(s);
      ridge(p, s.W, s.H, h.far, "#6a4c80", "#8a6094");
      ridge(p, s.W, s.H, h.mid, "#4a4468", "#5e5478");
      ridge(p, s.W, s.H, h.near, "#3c5a50", "#54765c");
      tree(p, s.fx - 58, s.G + 1, 15, ["#28483c", "#355c48", "#4a7454"]);
      p(s.fx + 34, s.G - 6, 20, 7, INK);
      p(s.fx + 35, s.G - 5, 18, 5, "#7a5638");
      p(s.fx + 35, s.G - 5, 18, 1, "#a87848");
      for (const dx of [-7, 0, 6]) p(s.fx + 6 + dx, s.G, 5, 3, "#8a8294");
    },
    live(ctx, s, t, cast) {
      const p = painter(ctx);
      const glow = 20 + (Math.floor(t / 2) % 2) * 2;
      disc(p, s.fx + 8, s.G + 1, glow + 8, 7, "rgb(255 170 70 / 22%)");
      cast(ctx, s.hero, s.fx - 20, s.G + 3);
      const tall = [11, 13, 10, 12][Math.floor(t / 2) % 4]!;
      p(s.fx + 1, s.G - 1, 15, 3, "#6a4028");
      for (let n = 0; n < tall; n++) {
        const half = Math.round(5 * Math.sin(((n + 2) / (tall + 2)) * Math.PI));
        p(s.fx + 8 - half, s.G - n - 2, half * 2 + 1, 1, "#f08a2c");
        if (n < tall * 0.6 && half > 1) p(s.fx + 8 - half + 2, s.G - n - 2, half * 2 - 3, 1, "#ffe07a");
      }
      // O balão mostra o que veio de casa.
      const bx = Math.round(s.fx) + 2;
      const by = s.G - 68;
      disc(p, bx + 18, by + 14, 21, 17, INK);
      disc(p, bx + 18, by + 14, 20, 16, "#fff8e6");
      for (const [x, y, r] of [[-3, 30, 3], [-9, 35, 2]] as const) {
        disc(p, bx + x, by + y, r, r, INK);
        disc(p, bx + x, by + y, r - 1, r - 1, "#fff8e6");
      }
      heirloom(painter(ctx, bx + 8, by + 4 + (Math.floor(t / 5) % 2)), s.origin);
    },
  },
  portao: {
    sky: DAY,
    land(p, s) {
      const y = s.G - 6;
      const c = Math.round(s.fx);
      ridge(p, s.W, s.H, () => y, "#7cc458", "#9adb6a");
      p(0, y - 62, s.W, 62, "#e2d2ae");
      p(0, y - 62, s.W, 1, INK);
      for (let x = (c % 14) - 14; x < s.W; x += 14) {
        p(x, y - 70, 9, 9, INK);
        p(x + 1, y - 69, 7, 9, "#e2d2ae");
      }
      const random = seeded(4);
      for (let row = 0; row < 7; row++) for (let x = -(row % 2) * 9; x < s.W; x += 18) if (random() < 0.55) p(x, y - 54 + row * 8, 12, 1, "#c4af84");
      p(0, y - 4, s.W, 4, "#b8a278");
      tower(p, c - 58, y, 30, 86, 24);
      tower(p, c + 28, y, 30, 86, 24);
      // O arco, com a cidade clara lá dentro.
      disc(p, c, y - 34, 22, 18, INK);
      p(c - 22, y - 34, 45, 34, INK);
      disc(p, c, y - 34, 18, 14, "#f7e6b4");
      p(c - 18, y - 34, 37, 34, "#f7e6b4");
      house(p, c - 13, y - 6, 17, 10, HOUSES[3]!);
      house(p, c + 5, y - 7, 15, 9, HOUSES[1]!);
      p(c - 18, y - 6, 37, 6, "#e6cd94");
      for (let x = -14; x <= 14; x += 7) p(c + x, y - 50, 2, 8, "#5a4434");
      road(p, s.H, y, c, c, s.G + 14);
      for (let row = y; row < s.H; row++) p(c - 19, row, 39, 1, row % 6 === 2 ? "#d9bb80" : "#ecd19a");
      meadow(p, c - 22, s.H, s.G, 8);
    },
    live(ctx, s, t, cast, still) {
      const p = painter(ctx);
      const c = Math.round(s.fx);
      for (const x of [c - 47, c + 39]) {
        const sway = Math.round(Math.sin(t * 0.3 + x) * 0.6);
        p(x - 1, s.G - 74, 11, 1, INK);
        p(x, s.G - 73, 9, 22, "#2f56a8");
        p(x + sway, s.G - 51, 9, 3, "#2f56a8");
        disc(p, x + 4, s.G - 63, 2, 2, "#f2bd3c");
      }
      cast(ctx, folk("r_tadeu"), c + 30, s.G + 3, { left: true });
      p(c + 43, s.G - 38, 3, 41, INK);
      p(c + 44, s.G - 37, 1, 39, "#b0743c");
      p(c + 42, s.G - 44, 5, 7, INK);
      p(c + 43, s.G - 43, 3, 5, "#d3dcea");
      cast(ctx, folk("r_benta"), c - 68, s.G + 2);
      arrive(ctx, s, t, cast, still, c - 14, s.G + 6);
    },
  },
  feira: {
    sky: DAY,
    land(p, s) {
      castle(p, Math.round(s.fx + s.W * 0.2), s.G - 48);
      street(p, s, s.G - 12, 4);
      paving(p, s, s.G - 12);
      stall(p, Math.round(s.fx) - 82, s.G - 4, "#d6362f", ["#e8453c", "#f0a030", "#8cc84c", "#e8453c"]);
      stall(p, Math.round(s.fx) + 48, s.G - 4, "#2a9c94", ["#e0a860", "#c88444", "#e0a860", "#c88444"]);
      const c = Math.round(s.fx) + 8;
      disc(p, c, s.G - 6, 20, 6, INK);
      disc(p, c, s.G - 7, 19, 5, "#c9c0b4");
      disc(p, c, s.G - 8, 16, 3, "#58b8e8");
      p(c - 3, s.G - 24, 7, 17, INK);
      p(c - 2, s.G - 23, 5, 15, "#d8d0c4");
      disc(p, c, s.G - 24, 8, 2, INK);
      disc(p, c, s.G - 25, 7, 1, "#8cd4f0");
    },
    live(ctx, s, t, cast, still) {
      const p = painter(ctx);
      const c = Math.round(s.fx);
      const keep = Math.round(s.fx + s.W * 0.2);
      CASTLE_FLAGS.forEach(([x, top], n) => flag(p, keep + x, s.G - 48 + top, t + n * 3, "#d6362f"));
      const drop = Math.floor(t / 2) % 3;
      for (const x of [-7, 7]) for (let n = 0; n < 5; n++) p(c + 8 + x, s.G - 23 + n * 3 + drop, 1, 2, "#c8ecf8");
      cast(ctx, folk("r_benta"), c - 65, s.G - 5 + 9);
      cast(ctx, folk("r_fausto"), c + 65, s.G - 5 + 9, { left: true });
      const run = still ? 20 : (t * 1.2) % (s.W + 60);
      cast(ctx, folk("r_pipa"), s.W + 30 - run, s.G + 12, { left: true, frame: STEP[t % 4]! });
      arrive(ctx, s, t, cast, still, c - 28, s.G + 6);
    },
  },
  trilha: {
    sky: ["#a8dc9c", "#b8e4a4", "#c8ecac", "#d8f2b8", "#e6f6c4", "#f0f8d0", "#f8fadc"],
    land(p, s) {
      const random = seeded(21);
      for (let x = 0; x < s.W; x += 13) {
        p(x + 3, s.G - 90, 3, 84, "#8cc088");
        disc(p, x + 4, s.G - 84 + Math.floor(random() * 26), 11, 13, "#94cc8c");
      }
      ridge(p, s.W, s.H, (x) => s.G - 16 + Math.sin(x * 0.05) * 3, "#6db452", "#8cd065");
      for (let y = s.G - 5; y < Math.min(s.H, s.G + 12); y++) p(0, y, s.W, 1, y === s.G - 5 || y === s.G + 11 ? "#c79f62" : "#e4c78e");
      meadow(p, s.W, s.H, s.G + 14, 6);
      const trunks = [-0.42, -0.2, 0.24, 0.46];
      trunks.forEach((f, n) => {
        const x = Math.round(s.fx + f * s.W);
        const y = s.G - 6 - (n % 2) * 4;
        p(x - 6, 0, 13, y, INK);
        p(x - 5, 0, 11, y, "#8a5c38");
        p(x - 5, 0, 4, y, "#aa7648");
        for (let row = 6; row < y; row += 11) p(x + (row % 3), row, 2, 5, "#6a4228");
        p(x - 9, y - 2, 19, 3, INK);
        p(x - 8, y - 3, 17, 3, "#8a5c38");
      });
      // Copas por cima, fechando o alto da tela.
      for (let row = 0; row < 3; row++) for (let x = -6; x < s.W + 12; x += 17) {
        const y = Math.max(4, s.G - 118) - row * 9 + Math.floor(random() * 8);
        disc(p, x + row * 5, y, 14, 10, [LEAVES[1], LEAVES[0], "#2f7038"][row]!);
        if (!row) disc(p, x - 3, y + 3, 5, 3, LEAVES[2]);
      }
      if (s.G > 130) p(0, 0, s.W, s.G - 138, "#2f7038");
    },
    live(ctx, s, t, cast, still) {
      const p = painter(ctx);
      arrive(ctx, s, t, cast, still, s.fx, s.G + 5);
      const hop = still ? 0 : t % 14 < 2 ? 2 : 0;
      const x = Math.round(s.fx) + 22;
      const y = s.G + 2 - hop;
      disc(p, x, y, 4, 3, INK);
      disc(p, x, y, 3, 2, "#e8553c");
      p(x - 3, y - 4, 4, 4, INK);
      p(x - 2, y - 3, 2, 2, "#e8553c");
      p(x - 5, y - 2, 2, 1, "#f0b030");
      p(x + 3, y - 2, 4, 2, INK);
      if (still || t % 14 < 7) {
        p(x - 3, y - 14, 1, 5, INK);
        p(x - 3, y - 14, 3, 1, INK);
        p(x - 5, y - 10, 3, 2, INK);
      }
    },
  },
  vista: {
    sky: DAY,
    land(p, s) {
      backdrop(p, s);
      const h = hills(s);
      ridge(p, s.W, s.H, h.near, "#6fbe50", "#92d765");
      road(p, s.H, Math.round(h.near(s.fx)), s.fx + 4, s.W * 0.36, s.G);
      cedar(p, Math.round(s.fx) + 6, Math.round(h.near(s.fx)) + 2, 58);
      hamlet(p, s, [-50, -30, 20, 40, -12]);
      for (const dx of [-72, -62, 64, 76, 90]) tree(p, s.fx + dx, h.near(s.fx + dx) + 6, 6, LEAVES);
      meadow(p, s.W, s.H, s.G - 4, 14);
    },
    live(ctx, s, t, cast, still) {
      const chimney = Math.round(s.fx) - 50 + 14;
      smoke(painter(ctx), chimney, hills(s).near(chimney) - 14, t);
      arrive(ctx, s, t, cast, still, s.W * 0.3, s.G + 4, { front: false });
    },
  },
  largo: {
    sky: DAY,
    land(p, s) {
      const c = Math.round(s.fx);
      ridge(p, s.W, s.H, (x) => s.G - 44 + Math.sin(x * 0.05) * 5, "#86cb74", "#a4dd86");
      cedar(p, c + 14, s.G - 12, 96);
      ridge(p, s.W, s.H, () => s.G - 14, "#7cc458", "#9adb6a");
      house(p, c - 84, s.G - 10, 56, 32, HOUSES[2]!);
      house(p, c + 44, s.G - 10, 46, 28, HOUSES[0]!);
      if (c > 130) house(p, c - 150, s.G - 11, 46, 28, HOUSES[1]!);
      if (s.W - c > 150) house(p, c + 108, s.G - 11, 48, 30, HOUSES[4]!);
      disc(p, c, s.G + 5, Math.round(s.W * 0.42), 10, "#e4c78e");
      p(c + 24, s.G - 14, 20, 12, INK);
      p(c + 25, s.G - 13, 18, 10, "#b4b0bc");
      p(c + 25, s.G - 9, 18, 1, "#8a8694");
      p(c + 25, s.G - 28, 2, 15, INK);
      p(c + 41, s.G - 28, 2, 15, INK);
      for (let n = 0; n < 7; n++) p(c + 34 - n * 2, s.G - 35 + n, n * 4 + 1, 1, n === 6 ? INK : "#c4522f");
      meadow(p, s.W, s.H, s.G + 17, 17);
    },
    live(ctx, s, t, cast, still) {
      const p = painter(ctx);
      const c = Math.round(s.fx);
      cast(ctx, folk("lia"), c - 46, s.G + 3);
      p(c - 35, s.G - 24, 3, 22, INK);
      p(c - 34, s.G - 23, 1, 20, "#b0743c");
      p(c - 37, s.G - 3, 7, 6, INK);
      p(c - 36, s.G - 2, 5, 4, "#ecc868");
      cast(ctx, folk("rosa"), c + 58, s.G + 4, { left: true });
      const steps = still ? 0 : Math.max(0, 40 - t);
      cast(ctx, s.hero, c + 2 + steps, s.G + 8, { left: true, frame: steps ? STEP[Math.floor(t / 2) % 4]! : 0 });
    },
  },
};

// ---------- letreiro ----------

const LETTERS: Record<string, string[]> = {
  L: ["##.....", "##.....", "##.....", "##.....", "##.....", "##.....", "##.....", "#######", "#######"],
  E: ["#######", "#######", "##.....", "#####..", "#####..", "##.....", "##.....", "#######", "#######"],
  G: [".#####.", "#######", "##.....", "##.....", "##.####", "##.####", "##...##", "#######", ".#####."],
  A: ["..###..", ".#####.", "##...##", "##...##", "#######", "#######", "##...##", "##...##", "##...##"],
  D: ["#####..", "######.", "##..###", "##...##", "##...##", "##...##", "##..###", "######.", "#####.."],
  O: [".#####.", "#######", "##...##", "##...##", "##...##", "##...##", "##...##", "#######", ".#####."],
  S: [".######", "#######", "##.....", "######.", ".######", ".....##", ".....##", "#######", "######."],
  R: ["######.", "#######", "##...##", "##...##", "######.", "#####..", "##.###.", "##..###", "##...##"],
};
const LOGO_W = 70;
const LOGO_H = 27;

function logo(ctx: Ctx): void {
  const p = painter(ctx);
  const lines = [["LEGADO", 2], ["DAS ERAS", 15]] as const;
  const cells: [number, number, number][] = [];
  for (const [text, y] of lines) {
    const width = [...text].reduce((sum, c) => sum + (c === " " ? 4 : 8), -1);
    let x = Math.round((LOGO_W - width) / 2);
    for (const c of text) {
      LETTERS[c]?.forEach((row, j) => [...row].forEach((ink, i) => ink === "#" && cells.push([x + i, y + j, j])));
      x += c === " " ? 4 : 8;
    }
  }
  for (const [x, y] of cells) p(x - 1, y - 1, 3, 4, INK);
  for (const [x, y, j] of cells) p(x, y, 1, 1, j < 2 ? "#fff0a8" : j < 6 ? "#ffd04a" : "#f09c30");
}

// ---------- a tela ----------

type Screen = "inicio" | "opcoes" | "aviso" | "quem" | "origem" | "infancia" | "chegada";

const FOCUSABLE = 'button:not([disabled]):not([tabindex="-1"]), input, [tabindex="0"]';
/** Giro do boneco: as quatro diagonais em volta. */
const TURNS = [{ front: true, left: false }, { front: true, left: true }, { front: false, left: true }, { front: false, left: false }];
const pick = (n: number) => Math.floor(Math.random() * n);

export function createOpening(root: HTMLElement, host: OpeningHost) {
  const calm = matchMedia("(prefers-reduced-motion: reduce)");
  const stored = (): string | null => {
    try {
      return localStorage.getItem(STORE);
    } catch {
      return null;
    }
  };
  const settings = readOptions(stored(), { invincible: false, reduced: calm.matches, relief: true });

  const layer = document.createElement("section");
  layer.className = "abertura";
  layer.hidden = true;
  layer.setAttribute("role", "dialog");
  layer.setAttribute("aria-modal", "true");
  layer.setAttribute("aria-label", "Legado das Eras");
  layer.innerHTML = `<canvas class="abertura-cena" aria-hidden="true"></canvas><div class="abertura-tela"></div>`;
  root.append(layer);
  const canvas = layer.querySelector<HTMLCanvasElement>("canvas")!;
  const ctx = canvas.getContext("2d")!;
  const view = layer.querySelector<HTMLElement>(".abertura-tela")!;
  const get = <T extends HTMLElement>(selector: string) => view.querySelector<T>(selector);

  const cast = createCast();
  let screen: Screen = "inicio";
  let known: Promise<{ label: string } | null> = Promise.resolve(null);
  let timer = 0;
  let beat = 0;
  const blank = () => ({ name: "", look: { ...DEFAULT_LOOK } as HeroLook, origin: ORIGINS[0]!.id, start: STARTS[0]!.id, childhood: CHILDHOODS[0]!.id, mortal: false });
  let draft = blank();
  let ideas = NAME_IDEAS.slice(0, 3);
  let turn = 0;
  /** Quem gira o boneco à mão para o giro automático. */
  let turning = true;
  let frames: Frame[] = [];
  let page = 0;

  // ---------- desenho ----------

  let backs: { key: string; sky: HTMLCanvasElement; land: HTMLCanvasElement; stage: Stage } | null = null;

  function stageNow(): { id: SceneId | "inicio"; stage: Stage } {
    const w = layer.clientWidth || 1;
    const h = layer.clientHeight || 1;
    const px = Math.max(2, Math.round(Math.min(w, h * 1.3) / 230));
    const W = Math.ceil(w / px);
    const H = Math.ceil(h / px);
    const wide = w > h;
    const id = screen === "chegada" ? frames[page]!.scene : "inicio";
    // O chão fica logo acima do que cobre a parte de baixo da tela.
    const cover = screen === "chegada" ? get(".fala") : wide ? null : get(".menu");
    const G = cover ? Math.round((cover.getBoundingClientRect().top - layer.getBoundingClientRect().top) / px) - 14 : H - 26;
    const fx = Math.round(W * (id === "inicio" || id === "estrada" || id === "vista" ? (wide ? 0.68 : id === "inicio" ? 0.5 : 0.6) : 0.5));
    return { id, stage: { W, H, G, fx, hero: toLook(draft.look), origin: draft.origin } };
  }

  function paint(): void {
    if (layer.hidden) return;
    const { id, stage } = stageNow();
    const { W, H, G } = stage;
    const scene = SCENES[id];
    const key = [id, W, H, G, stage.fx].join();
    if (backs?.key !== key) {
      const [skyCanvas, skyCtx] = sheet(W, H);
      sky(painter(skyCtx), W, Math.max(20, G), scene.sky);
      const [land, landCtx] = sheet(W, H);
      scene.land(painter(landCtx), stage);
      backs = { key, sky: skyCanvas, land, stage };
    }
    if (canvas.width !== W || canvas.height !== H) Object.assign(canvas, { width: W, height: H });
    ctx.drawImage(backs.sky, 0, 0);
    if (scene.sky === DAY) {
      const p = painter(ctx);
      [[0.05, 0.16, 1], [0.42, 0.34, 0.7], [0.78, 0.12, 0.8], [0.6, 0.5, 0.5]].forEach(([x, y, size], n) => {
        const span = W + 80;
        cloud(p, Math.round((x! * span + beat * (0.08 + n * 0.03)) % span) - 45, Math.round(G * y!), size!);
      });
    }
    ctx.drawImage(backs.land, 0, 0);
    scene.live(ctx, stage, beat, cast, settings.reduced);
  }

  function paintHero(): void {
    const doll = get<HTMLCanvasElement>(".boneco canvas");
    if (!doll) return;
    const c = doll.getContext("2d")!;
    c.clearRect(0, 0, doll.width, doll.height);
    const spin = TURNS[turn % 4]!;
    cast(c, toLook(draft.look), CELL_W / 2, CELL_H - 1, { ...spin, frame: settings.reduced ? 0 : STEP[Math.floor(beat / 2) % 4]! });
  }

  /** O relógio só anda com a abertura à vista e as animações ligadas. */
  function clock(): void {
    const run = !layer.hidden && !document.hidden && !settings.reduced;
    if (run && !timer) {
      timer = window.setInterval(() => {
        beat++;
        if (turning && beat % 8 === 0) turn++;
        paint();
        paintHero();
      }, BEAT_MS);
    } else if (!run && timer) {
      clearInterval(timer);
      timer = 0;
    }
  }

  // ---------- telas ----------

  function go(next: Screen, focus?: string): void {
    screen = next;
    view.className = `abertura-tela em-${next}`;
    view.innerHTML = TEMPLATES[next]();
    FILL[next]?.();
    (focus ? get(focus) : (get("[data-primeiro]") ?? get("button")))?.focus({ preventScroll: true });
    paint();
    paintHero();
  }

  const button = (act: string, text: string, extra = "") => `<button type="button" data-a="${act}" ${extra}>${text}</button>`;
  const TEMPLATES: Record<Screen, () => string> = {
    inicio: () => `
      <h1 class="letreiro"><canvas width="${LOGO_W}" height="${LOGO_H}" role="img" aria-label="Legado das Eras"></canvas></h1>
      <nav class="menu">
        ${button("continuar", "Continuar<small></small>", "hidden")}
        ${button("nova", "Nova partida", "data-primeiro")}
        ${button("carregar", "Carregar")}
        ${button("opcoes", "Opções")}
      </nav>`,
    opcoes: () => `
      <div class="cartao">
        <h2>Opções</h2>
        ${button("invencivel", "<span>Invencível <small>Modo de teste: você não perde vida.</small></span><b></b>", 'class="chave" role="switch" data-primeiro')}
        ${button("animacoes", "<span>Animações <small>Reduzidas deixam as cenas paradas.</small></span><b></b>", 'class="chave"')}
        <div class="passos">${button("inicio", "Voltar", 'class="forte"')}</div>
      </div>`,
    aviso: () => `
      <div class="cartao">
        <h2>Começar outra partida?</h2>
        <p>Há um jogo salvo<span class="qual"></span>. O salvamento automático passa a ser da partida nova.</p>
        <p>A anterior não se perde: fica guardada em “Carregar”, com o nome “Partida anterior”.</p>
        <div class="passos">${button("inicio", "Voltar", "data-primeiro")}${button("criar", "Começar outra", 'class="forte"')}</div>
      </div>`,
    quem: () => `
      <div class="cartao largo">
        <h2>Quem vem lá?</h2>
        <div class="quem">
          <div class="boneco"><canvas width="${CELL_W}" height="${CELL_H + 2}" role="img" aria-label="Seu personagem"></canvas>${button("girar", "↻", 'title="Girar" aria-label="Girar o personagem"')}</div>
          <label>Nome<input type="text" maxlength="${NAME_MAX}" placeholder="${DEFAULT_NAME}" autocomplete="off" autocapitalize="words" spellcheck="false" enterkeyhint="done" data-primeiro></label>
          <div class="ideias" role="group" aria-label="Sugestões de nome"></div>
        </div>
        <div class="pecas">${PART_IDS.map((part) => `
          <div class="peca" role="spinbutton" tabindex="0" data-peca="${part}" aria-label="${LOOK_PARTS[part].name}" aria-valuemin="1" aria-valuemax="${LOOK_PARTS[part].options.length}">
            <button type="button" tabindex="-1" aria-hidden="true" data-passo="-1">◀</button>
            <span><small>${LOOK_PARTS[part].name}</small><em></em></span><i></i>
            <button type="button" tabindex="-1" aria-hidden="true" data-passo="1">▶</button>
          </div>`).join("")}
        </div>
        <div class="passos">${button("inicio", "Voltar")}${button("sortear", "Sortear")}${button("origem", "Próximo", 'class="forte"')}</div>
      </div>`,
    origem: () => `
      <div class="cartao largo">
        <h2>De onde vem?</h2>
        <div class="origens" role="group" aria-label="Origem">${ORIGINS.map((o) => `
          <button type="button" class="escolha" data-origem="${o.id}"><canvas width="20" height="20" aria-hidden="true"></canvas>
            <span><strong>${o.name}</strong><small>Da família: ${o.heirloom}</small><small>${originNote(o)}</small></span></button>`).join("")}
        </div>
        <div class="comecos" role="group" aria-label="Onde começa"><h3>Onde começa?</h3>${STARTS.map((s) => `
          <button type="button" class="escolha" data-comeco="${s.id}"><span><strong>${s.name}</strong><small>${s.note}</small></span></button>`).join("")}
        </div>
        <div class="passos">${button("quem", "Voltar")}${button("sorte", "Sortear")}${button("infancia", "Próximo", 'class="forte"')}</div>
      </div>`,
    infancia: () => `
      <div class="cartao">
        <h2>O que ficou da infância?</h2>
        <div class="lembrancas" role="group" aria-label="Lembrança">${CHILDHOODS.map((c) => `
          <button type="button" class="escolha" data-infancia="${c.id}"><span><strong>${c.name}</strong><small>${c.note}</small><small>${childhoodNote(c)}</small></span></button>`).join("")}
        </div>
        ${button("vidaunica", "<span>Vida única <small>Cair já ferido, ou a velhice, encerra a sua vida. A história segue com outra pessoa.</small></span><b></b>", 'class="chave" role="switch"')}
        <div class="passos">${button("origem", "Voltar")}${button("partir", "Partir", 'class="forte"')}</div>
      </div>`,
    chegada: () => `
      <div class="fala">
        <p aria-live="polite"></p>
        <div class="passos">${button("pular", "Pular")}<span class="pontos" aria-hidden="true">${frames.map(() => "<i></i>").join("")}</span>${button("adiante", "Continuar", 'class="forte" data-primeiro')}</div>
      </div>`,
  };

  const mark = (selector: string, key: string, value: string) =>
    view.querySelectorAll<HTMLElement>(selector).forEach((b) => b.setAttribute("aria-pressed", String(b.dataset[key] === value)));

  function fillLook(): void {
    for (const part of PART_IDS) {
      const row = get(`[data-peca="${part}"]`);
      if (!row) return;
      const n = draft.look[part];
      const label = LOOK_PARTS[part].options[n]![1];
      row.querySelector("em")!.textContent = label;
      row.setAttribute("aria-valuenow", String(n + 1));
      row.setAttribute("aria-valuetext", label);
      const chip = row.querySelector("i")!;
      const color = swatch(part, n);
      chip.classList.toggle("vazio", !color);
      chip.style.background = color ?? "";
    }
    paintHero();
  }
  function fillIdeas(): void {
    get(".ideias")?.replaceChildren(...ideas.map((name) => {
      const chip = Object.assign(document.createElement("button"), { type: "button", textContent: name });
      chip.dataset["nome"] = name;
      return chip;
    }));
  }
  const FILL: Partial<Record<Screen, () => void>> = {
    inicio() {
      logo(get<HTMLCanvasElement>(".letreiro canvas")!.getContext("2d")!);
      const mine = get('[data-a="continuar"]')!;
      void known.then((found) => {
        if (!found || !mine.isConnected) return;
        mine.querySelector("small")!.textContent = found.label;
        mine.hidden = false;
        // Só leva o foco se ninguém mexeu nele ainda.
        if (document.activeElement === get("[data-primeiro]")) mine.focus({ preventScroll: true });
        paint();
      });
    },
    opcoes() {
      const cheat = get('[data-a="invencivel"]')!;
      cheat.setAttribute("aria-checked", String(settings.invincible));
      cheat.querySelector("b")!.textContent = settings.invincible ? "Ligado" : "Desligado";
      get('[data-a="animacoes"] b')!.textContent = settings.reduced ? "Reduzidas" : "Normais";
    },
    aviso() {
      void known.then((found) => {
        const spot = get(".qual");
        if (spot && found) spot.textContent = ` (${found.label})`;
      });
    },
    quem() {
      get<HTMLInputElement>("input")!.value = draft.name;
      fillIdeas();
      fillLook();
    },
    origem() {
      view.querySelectorAll<HTMLElement>("[data-origem]").forEach((b) => heirloom(painter(b.querySelector("canvas")!.getContext("2d")!), b.dataset["origem"]!));
      mark("[data-origem]", "origem", draft.origin);
      mark("[data-comeco]", "comeco", draft.start);
      get(`[data-origem="${draft.origin}"]`)!.dataset["primeiro"] = "";
    },
    infancia() {
      mark("[data-infancia]", "infancia", draft.childhood);
      get(`[data-infancia="${draft.childhood}"]`)!.dataset["primeiro"] = "";
      showMortal();
    },
    chegada() {
      get(".fala p")!.textContent = frames[page]!.text;
      view.querySelectorAll(".pontos i").forEach((dot, n) => dot.classList.toggle("aceso", n <= page));
      if (page === frames.length - 1) {
        get('[data-a="adiante"]')!.textContent = "Começar";
        get('[data-a="pular"]')!.style.visibility = "hidden";
      }
    },
  };

  // ---------- ações ----------

  function change(set: Partial<OpeningOptions>): void {
    Object.assign(settings, set);
    try {
      localStorage.setItem(STORE, JSON.stringify(settings));
    } catch {
      // Sem armazenamento, a opção vale só até fechar o jogo.
    }
    FILL.opcoes!();
    clock();
    paint();
    host.onOptions?.({ ...settings });
  }

  function step(part: LookPart, by: number): void {
    const size = LOOK_PARTS[part].options.length;
    draft.look[part] = (draft.look[part] + by + size) % size;
    fillLook();
  }

  function setName(name: string): void {
    draft.name = name;
    get<HTMLInputElement>("input")!.value = name;
  }

  function turnPage(by: number): void {
    beat = 0;
    if (page + by >= frames.length) return begin();
    if (page + by < 0) return go("infancia");
    page += by;
    go("chegada");
  }

  function showMortal(): void {
    const toggle = get('[data-a="vidaunica"]')!;
    toggle.setAttribute("aria-checked", String(draft.mortal));
    toggle.querySelector("b")!.textContent = draft.mortal ? "Ligada" : "Desligada";
  }

  function begin(): void {
    const choice: OpeningChoice = { name: cleanName(draft.name) || DEFAULT_NAME, look: { ...draft.look }, origin: draft.origin, start: draft.start, invincible: settings.invincible, childhood: draft.childhood, mortal: draft.mortal };
    draft = blank();
    hide();
    host.onStart(choice);
  }

  const ACTIONS: Record<string, () => void> = {
    continuar() {
      hide();
      host.onContinue();
    },
    nova() {
      // Espera a leitura do banco: sem ela não se sabe se é preciso avisar.
      const from = view.firstElementChild;
      void known.then((found) => {
        if (!layer.hidden && view.firstElementChild === from) go(found ? "aviso" : "quem");
      });
    },
    carregar() {
      hide();
      host.onLoad();
    },
    opcoes: () => go("opcoes"),
    inicio: () => go("inicio"),
    criar: () => go("quem"),
    quem: () => go("quem"),
    origem: () => go("origem"),
    infancia: () => go("infancia"),
    vidaunica() {
      draft.mortal = !draft.mortal;
      showMortal();
    },
    invencivel: () => change({ invincible: !settings.invincible }),
    animacoes: () => change({ reduced: !settings.reduced }),
    girar() {
      turning = false;
      turn++;
      paintHero();
    },
    sortear() {
      for (const part of PART_IDS) draft.look[part] = pick(LOOK_PARTS[part].options.length);
      const from = pick(NAME_IDEAS.length);
      const next = [0, 1, 2, 3].map((n) => NAME_IDEAS[(from + n * 5) % NAME_IDEAS.length]!);
      setName(next[0]!);
      ideas = next.slice(1);
      fillIdeas();
      fillLook();
    },
    sorte() {
      draft.origin = ORIGINS[pick(ORIGINS.length)]!.id;
      draft.start = STARTS[pick(STARTS.length)]!.id;
      mark("[data-origem]", "origem", draft.origin);
      mark("[data-comeco]", "comeco", draft.start);
    },
    partir() {
      frames = arrivalFrames(draft.start, draft.origin, cleanName(draft.name) || DEFAULT_NAME);
      page = 0;
      beat = 0;
      go("chegada");
    },
    adiante: () => turnPage(1),
    pular: begin,
  };
  const BACK: Record<Screen, (() => void) | null> = {
    inicio: null,
    opcoes: () => go("inicio", '[data-a="opcoes"]'),
    aviso: () => go("inicio", '[data-a="nova"]'),
    quem: () => go("inicio", '[data-a="nova"]'),
    origem: () => go("quem"),
    infancia: () => go("origem"),
    chegada: () => turnPage(-1),
  };

  layer.addEventListener("click", (event) => {
    const target = event.target as HTMLElement;
    const pressed = target.closest("button");
    if (!pressed) {
      if (screen === "chegada" && !target.closest(".fala")) turnPage(1);
      return;
    }
    const { a, passo, nome, origem, comeco, infancia } = pressed.dataset;
    if (a) ACTIONS[a]!();
    else if (passo) {
      const row = pressed.closest<HTMLElement>(".peca")!;
      step(row.dataset["peca"] as LookPart, Number(passo));
      row.focus({ preventScroll: true });
    } else if (nome) setName(nome);
    else if (origem) mark("[data-origem]", "origem", draft.origin = origem);
    else if (infancia) mark("[data-infancia]", "infancia", draft.childhood = infancia);
    else if (comeco) mark("[data-comeco]", "comeco", draft.start = comeco as StartId);
  });
  layer.addEventListener("input", (event) => {
    const field = event.target as HTMLInputElement;
    // Acento em composição: espera a letra ficar pronta.
    if ((event as InputEvent).isComposing) return;
    draft.name = cleanName(field.value, true);
    if (field.value !== draft.name) field.value = draft.name;
  });
  layer.addEventListener("compositionend", (event) => {
    const field = event.target as HTMLInputElement;
    field.value = draft.name = cleanName(field.value, true);
  });

  /** Vem antes de todos os atalhos do jogo e não deixa nada passar. */
  function onKey(event: KeyboardEvent): void {
    event.stopImmediatePropagation();
    if (event.ctrlKey || event.metaKey || event.altKey || event.isComposing) return;
    const active = document.activeElement as HTMLElement | null;
    const spots = [...view.querySelectorAll<HTMLElement>(FOCUSABLE)].filter((n) => n.offsetParent && n.style.visibility !== "hidden");
    const at = active ? spots.indexOf(active) : -1;
    const move = (by: number) => {
      event.preventDefault();
      spots[at < 0 ? 0 : (at + by + spots.length) % spots.length]?.focus({ preventScroll: true });
    };
    const typing = active instanceof HTMLInputElement;
    const part = active?.dataset["peca"] as LookPart | undefined;
    const { key } = event;
    if (key === "Escape") {
      event.preventDefault();
      if (!event.repeat) BACK[screen]?.();
    } else if (key === "Tab") move(event.shiftKey ? -1 : 1);
    else if (key === "ArrowDown") move(1);
    else if (key === "ArrowUp") move(-1);
    else if (key === "ArrowLeft" || key === "ArrowRight") {
      if (typing) return;
      const by = key === "ArrowLeft" ? -1 : 1;
      if (!part) return move(by);
      event.preventDefault();
      step(part, by);
    } else if (key === "Enter") {
      // Enter segurado não atravessa várias telas.
      if (event.repeat) event.preventDefault();
      else if (!active || at < 0 || typing || part) {
        event.preventDefault();
        get(".forte")?.focus({ preventScroll: true });
      }
    }
  }

  const resize = () => paint();
  document.addEventListener("visibilitychange", clock);

  function show(): void {
    known = host.saved().catch((error) => {
      console.error(error);
      return null;
    });
    if (layer.hidden) {
      layer.hidden = false;
      window.addEventListener("keydown", onKey, true);
      window.addEventListener("resize", resize);
    }
    go("inicio");
    clock();
  }

  function hide(): void {
    if (layer.hidden) return;
    layer.hidden = true;
    window.removeEventListener("keydown", onKey, true);
    window.removeEventListener("resize", resize);
    view.replaceChildren();
    backs = null;
    clock();
  }

  return {
    show,
    hide,
    get isOpen() {
      return !layer.hidden;
    },
    /** Opções atuais, com a abertura aberta ou não. */
    options: (): OpeningOptions => ({ ...settings }),
  };
}
