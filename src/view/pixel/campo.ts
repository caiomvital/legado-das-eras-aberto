/**
 * Os campos de batalha em pixel: parte do desenho dos outros lugares e acrescenta
 * a cara de cada bioma. Tudo é recorte instanciado: uma chamada de desenho por tipo de peça.
 */
import * as THREE from "three";
import { isField, WALL, type FieldMap, type Find } from "../../content/campos";
import type { Biome } from "../../content/criaturas";
import type { PlaceMap } from "../../content/lugares";
import { MAP_SIZE, seeded, type Ground } from "../../content/vila";
import type { Environment } from "../assets";
import { canvasTexture, MARGIN, pixelTexture } from "../canvas";
import { placeScene } from "./lugar";

const INK = "#2a1620";
/** Pixels de arte por unidade do mundo, como nas árvores da vila. */
const PX = 19;
type Tones = [dark: string, base: string, light: string];

interface Pen {
  rect(x: number, y: number, w: number, h: number, color: string): void;
  /** Bola com luz no alto à esquerda e sombra embaixo. */
  ball(x: number, y: number, rx: number, ry: number, tones: Tones): void;
  /** Triângulo de pé: ponta em cima, base embaixo. */
  cone(x: number, top: number, bottom: number, half: number, tones: Tones): void;
  /** Risco de um ponto a outro. */
  line(x0: number, y0: number, x1: number, y1: number, width: number, color: string): void;
}

interface Art { w: number; h: number; ink?: string; draw(p: Pen): void }

const WOOD: Tones = ["#7a4422", "#a8682f", "#c88a48"];
const GREY: Tones = ["#77708a", "#a8a0b4", "#d0cadc"];
const SNOW: Tones = ["#a8c4e4", "#e4eefa", "#ffffff"];
const LEAF: Tones = ["#1f7a33", "#35a83c", "#7ad850"];
const PINE: Tones = ["#14603f", "#1f8a52", "#45b86a"];
const DEAD: Tones = ["#4a3a3c", "#6e5a54", "#94806e"];
const CACTUS: Tones = ["#1f7a4a", "#38a860", "#86d870"];
const TAN: Tones = ["#a86a40", "#d0925a", "#eebc80"];
const CAVE: Tones = ["#4c4468", "#6e6490", "#9c92c0"];

const pine = (p: Pen, tones: Tones, snow: boolean) => {
  p.rect(14, 38, 5, 7, WOOD[0]);
  p.rect(14, 38, 2, 7, WOOD[1]);
  for (const [top, bottom, half] of [[20, 40, 13], [11, 30, 10.5], [2, 19, 7.5]] as const) {
    p.cone(16, top, bottom, half, tones);
    if (!snow) continue;
    p.cone(16, top, top + (bottom - top) * 0.55, half * 0.55, SNOW);
    for (const s of [-1, 1]) p.ball(16 + s * half * 0.62, bottom - 2, 2.8, 1.6, SNOW);
  }
};
const rock = (p: Pen, tones: Tones, cap?: Tones) => {
  p.ball(10, 14, 8, 7, tones);
  p.ball(18, 16, 6.5, 5, tones);
  p.ball(12, 17, 9, 4.5, tones);
  p.line(8, 12, 12, 16, 1, tones[0]);
  p.line(17, 14, 19, 17, 1, tones[0]);
  if (cap) { p.ball(10, 9, 6.5, 2.8, cap); p.ball(18, 12.5, 4.4, 1.8, cap); }
};
const bare = (p: Pen, tones: Tones, cap?: string) => {
  p.rect(13, 22, 5, 20, tones[1]);
  p.rect(16, 22, 2, 20, tones[0]);
  p.rect(11, 40, 9, 2, tones[0]);
  for (const [x0, y0, x1, y1, w] of [[15, 24, 6, 13, 3], [6, 13, 3, 6, 2], [8, 16, 2, 15, 2], [16, 24, 25, 12, 3], [25, 12, 27, 5, 2], [23, 15, 30, 16, 2], [15, 22, 15, 8, 3], [15, 10, 11, 3, 2], [16, 11, 20, 4, 2]] as const) {
    p.line(x0, y0, x1, y1, w, tones[1]);
    if (cap) p.line(x0, y0 - 1, x1, y1 - 1, 1, cap);
  }
};

const ART = {
  // --- obstáculos ---
  musgo: { w: 40, h: 50, draw(p) {
    p.rect(15, 26, 11, 22, WOOD[0]);
    p.rect(15, 26, 6, 22, "#8a5a30");
    p.rect(12, 44, 17, 4, WOOD[0]);
    for (const [x, y, w, h] of [[15, 30, 4, 7], [20, 36, 5, 5], [13, 43, 6, 3], [23, 42, 5, 4]] as const) p.rect(x, y, w, h, "#6cb848");
    const t: Tones = ["#1a5a34", "#2a8040", "#58ac4c"];
    for (const [x, y, r] of [[9, 20, 8], [31, 20, 8], [20, 24, 10], [13, 11, 9], [27, 11, 9], [20, 7, 7]] as const) p.ball(x, y, r, r, t);
    for (const [x, y, l] of [[8, 27, 5], [14, 30, 4], [27, 31, 5], [33, 27, 6]] as const) p.rect(x, y, 2, l, "#78b84c");
  } },
  arbusto: { w: 26, h: 20, draw(p) {
    for (const [x, y, r] of [[7, 13, 6], [19, 13, 6], [13, 10, 8]] as const) p.ball(x, y, r, r * 0.9, LEAF);
    for (const [x, y] of [[8, 10], [14, 6], [18, 12], [12, 14]] as const) p.rect(x, y, 2, 2, "#ff6a5a");
  } },
  rocha: { w: 28, h: 23, draw: (p) => rock(p, GREY) },
  rochaserra: { w: 28, h: 23, draw: (p) => rock(p, ["#6c5a54", "#978478", "#c4b2a2"]) },
  rochaareia: { w: 28, h: 23, draw: (p) => rock(p, TAN) },
  rochaneve: { w: 28, h: 23, draw: (p) => rock(p, GREY, SNOW) },
  penhasco: { w: 32, h: 42, draw(p) {
    const t: Tones = ["#6c5a54", "#978478", "#c8b8a8"];
    p.cone(12, 3, 39, 11, t);
    p.cone(22, 13, 40, 9, t);
    p.line(12, 10, 15, 22, 1, t[0]);
    p.line(9, 22, 7, 34, 1, t[0]);
    p.line(22, 20, 25, 32, 1, t[0]);
    p.ball(6, 37, 5, 3, t);
  } },
  toco: { w: 24, h: 20, draw(p) {
    p.rect(5, 8, 14, 10, WOOD[1]);
    p.rect(14, 8, 5, 10, WOOD[0]);
    p.rect(3, 15, 18, 3, WOOD[0]);
    p.ball(12, 7, 7, 3.4, ["#c88a48", "#e0b070", "#f2d098"]);
    p.ball(12, 7, 3, 1.4, WOOD);
    p.rect(5, 11, 4, 4, "#6cb848");
  } },
  pinheiro: { w: 32, h: 46, draw: (p) => pine(p, PINE, false) },
  pinheironeve: { w: 32, h: 46, draw: (p) => pine(p, PINE, true) },
  seca: { w: 32, h: 44, draw: (p) => bare(p, DEAD) },
  secaneve: { w: 32, h: 44, draw: (p) => bare(p, DEAD, "#f4f8ff") },
  chorao: { w: 38, h: 46, draw(p) {
    p.rect(16, 22, 6, 22, DEAD[1]);
    p.rect(20, 22, 2, 22, DEAD[0]);
    p.rect(13, 41, 12, 3, DEAD[0]);
    const t: Tones = ["#4c6434", "#6c8842", "#9cb458"];
    for (const [x, y, r] of [[10, 13, 8], [28, 13, 8], [19, 10, 9]] as const) p.ball(x, y, r, r * 0.9, t);
    for (let n = 0; n < 12; n++) p.rect(3 + n * 2.8, 15 + (n % 3), 2, 9 + ((n * 7) % 9), t[n % 2]!);
  } },
  palmeira: { w: 40, h: 46, draw(p) {
    for (let y = 14; y < 44; y++) {
      const x = 18 + Math.round(Math.sin((y - 14) / 14) * 3);
      p.rect(x, y, 4, 1, y % 4 ? "#b4702e" : "#7a4422");
    }
    for (const [x, y, dip] of [[2, 18, 5], [38, 18, 5], [5, 5, 1], [35, 5, 1], [11, 24, 7], [29, 24, 7]] as const) {
      const mx = (20 + x) / 2, my = Math.min(12, y) - dip;
      p.line(20, 13, mx, my + 3, 4, "#35a83c");
      p.line(mx, my + 3, x, y, 3, "#35a83c");
      p.line(20, 12, mx, my + 2, 1, "#8ade4c");
    }
    p.ball(17, 15, 2.4, 2.4, WOOD);
    p.ball(23, 15, 2.4, 2.4, WOOD);
  } },
  cacto: { w: 26, h: 38, draw(p) {
    p.ball(13, 8, 4.5, 5, CACTUS);
    p.rect(9, 8, 9, 28, CACTUS[1]);
    p.rect(15, 8, 3, 28, CACTUS[0]);
    p.rect(10, 8, 2, 27, CACTUS[2]);
    p.rect(3, 13, 4, 10, CACTUS[1]); p.rect(3, 20, 7, 4, CACTUS[1]); p.rect(3, 13, 1, 9, CACTUS[2]);
    p.rect(20, 9, 4, 11, CACTUS[1]); p.rect(17, 17, 7, 4, CACTUS[0]); p.rect(20, 9, 1, 9, CACTUS[2]);
    for (const y of [12, 18, 24, 30]) p.rect(13, y, 1, 2, "#f4f0c0");
    p.rect(11, 2, 5, 3, "#ff6a9a");
  } },
  figueira: { w: 28, h: 26, draw(p) {
    for (const [x, y, rx, ry] of [[14, 18, 7, 7], [6, 12, 5, 6], [21, 11, 5, 6], [14, 7, 5, 5.5]] as const) p.ball(x, y, rx, ry, CACTUS);
    for (const [x, y] of [[4, 5], [21, 4], [13, 1], [24, 7]] as const) p.rect(x, y, 3, 3, "#e8483c");
    for (const [x, y] of [[13, 15], [17, 19], [6, 11], [21, 12], [14, 7]] as const) p.rect(x, y, 1, 2, "#f4f0c0");
  } },
  estalagmite: { w: 28, h: 38, draw(p) {
    p.cone(12, 3, 36, 8, CAVE);
    p.cone(21, 16, 36, 6, CAVE);
    p.cone(5, 22, 36, 4.5, CAVE);
  } },
  cristais: { w: 26, h: 28, draw(p) {
    const t: Tones = ["#2c8cb4", "#5cd0e4", "#d4fbff"];
    p.cone(13, 2, 26, 5.5, t);
    p.cone(6, 11, 26, 4.5, t);
    p.cone(20, 9, 26, 4.5, t);
  } },
  // --- rasteiros, sem colisão ---
  trigo: { w: 18, h: 18, ink: "#a06818", draw(p) {
    for (const [x, top] of [[3, 5], [7, 2], [11, 4], [15, 6]] as const) { p.line(x, 16, x, top + 3, 1, "#b88820"); p.rect(x - 1, top, 3, 5, "#f8d048"); p.rect(x - 1, top, 1, 4, "#fff0a0"); }
  } },
  capim: { w: 16, h: 12, ink: "#1f6a30", draw(p) {
    for (const [x, y] of [[2, 4], [5, 2], [8, 1], [11, 3], [13, 5]] as const) p.line(x, y, 8 + (x - 8) * 0.4, 10, 2, x % 2 ? "#6fd04a" : "#35a83c");
  } },
  samambaia: { w: 22, h: 14, ink: "#164a28", draw(p) {
    for (const [x, y] of [[2, 6], [5, 2], [11, 1], [17, 2], [20, 6]] as const) p.line(11, 12, x, y, 2, x % 3 ? "#2a8a3a" : "#58b848");
  } },
  cogumelinho: { w: 14, h: 12, draw(p) {
    p.rect(4, 6, 3, 5, "#f4e8d0"); p.ball(5, 5, 4, 3, ["#a82c3c", "#e8483c", "#ff9a80"]);
    p.rect(10, 8, 2, 3, "#f4e8d0"); p.ball(11, 7, 2.4, 1.8, ["#a82c3c", "#e8483c", "#ff9a80"]);
  } },
  concha: { w: 14, h: 10, draw(p) {
    p.ball(7, 6, 5, 3.6, ["#d8788a", "#ffb0b8", "#fff0ec"]);
    for (const x of [4, 7, 10]) p.rect(x, 4, 1, 5, "#d8788a");
  } },
  junco: { w: 18, h: 26, ink: "#3a3420", draw(p) {
    for (const [x, y] of [[3, 7], [8, 2], [13, 5]] as const) { p.line(x, 24, x, y, 1, "#5c7c34"); p.rect(x - 1, y, 3, 7, "#8a5028"); }
    p.line(6, 24, 2, 14, 1, "#84a048"); p.line(11, 24, 16, 13, 1, "#84a048");
  } },
  ossos: { w: 20, h: 12, draw(p) {
    p.ball(6, 6, 4.5, 4, ["#c8b898", "#f0e6cc", "#ffffff"]);
    p.rect(3, 6, 2, 2, INK); p.rect(7, 6, 2, 2, INK);
    p.line(11, 9, 18, 6, 2, "#f0e6cc"); p.line(11, 6, 18, 9, 2, "#e0d4b4");
  } },
  seixos: { w: 18, h: 9, draw(p) { p.ball(5, 5, 3.6, 2.6, GREY); p.ball(12, 6, 3, 2, GREY); } },
  monte: { w: 24, h: 9, draw(p) { p.ball(9, 6, 7.5, 3.4, SNOW); p.ball(17, 7, 5, 2, SNOW); } },
  // --- placas e achados ---
  placa: { w: 22, h: 26, draw(p) {
    p.rect(10, 12, 3, 13, WOOD[0]);
    p.rect(2, 3, 18, 11, WOOD[1]);
    p.rect(2, 3, 18, 2, WOOD[2]);
    for (const [y, w] of [[7, 13], [10, 9]] as const) p.rect(4, y, w, 1, "#4a2818");
  } },
  seta: { w: 24, h: 28, draw(p) {
    p.rect(10, 12, 3, 15, WOOD[0]);
    p.rect(2, 4, 15, 8, "#e0b070");
    p.cone(12, 1, 6, 5, ["#e8483c", "#ff6a5a", "#ffb0a0"]);
    p.rect(17, 5, 2, 6, "#e0b070"); p.rect(19, 7, 2, 2, "#e0b070");
    p.rect(4, 7, 11, 2, "#8a4e28");
  } },
  bau: { w: 24, h: 20, draw(p) {
    p.rect(2, 9, 20, 10, "#b4702e");
    p.rect(2, 3, 20, 7, "#d08a3c");
    p.rect(4, 2, 16, 2, "#e8a858");
    p.rect(2, 9, 20, 1, INK);
    for (const x of [4, 18]) p.rect(x, 2, 2, 17, "#ffd83a");
    p.rect(10, 7, 4, 6, "#ffd83a"); p.rect(11, 9, 2, 2, INK);
  } },
  bauaberto: { w: 24, h: 24, draw(p) {
    p.rect(3, 1, 18, 8, "#8a4e28");
    p.rect(3, 1, 18, 2, "#d08a3c");
    p.rect(2, 9, 20, 4, "#3a1c18");
    p.rect(2, 13, 20, 10, "#b4702e");
    for (const x of [4, 18]) { p.rect(x, 13, 2, 10, "#ffd83a"); p.rect(x, 1, 2, 8, "#c89a28"); }
  } },
  colhido: { w: 14, h: 8, draw(p) { p.ball(7, 5, 5, 2, ["#5a4028", "#7c5a38", "#94704a"]); p.rect(6, 2, 1, 3, "#7ab848"); } },
} satisfies Record<string, Art>;
type ArtId = keyof typeof ART;

/** Plantas e materiais de colher, pelo que rendem. */
const FIND_ART: Record<string, (p: Pen) => void> = {
  erva: (p) => { for (const [x, y] of [[3, 7], [7, 2], [13, 2], [17, 7]] as const) { p.line(10, 18, x, y, 2, "#35a83c"); p.ball(x, y, 2.6, 2.6, ["#1f7a33", "#6fd04a", "#c4f48a"]); } p.ball(10, 4, 2.4, 2.4, ["#c85890", "#ff8ab8", "#ffe0ee"]); },
  fibra: (p) => { for (const x of [2, 6, 10, 14, 18]) p.line(10, 18, x, 3 + Math.abs(x - 10) * 0.5, 2, x % 4 ? "#c8b050" : "#98a840"); p.rect(5, 13, 10, 2, "#8a4e28"); },
  cogumelo: (p) => { p.rect(8, 9, 5, 9, "#f4e8d0"); p.ball(10, 7, 8, 5.4, ["#8c4c24", "#d0803c", "#f4bc78"]); for (const [x, y] of [[6, 6], [11, 4], [14, 8]] as const) p.rect(x, y, 2, 2, "#fff4dc"); },
  mel: (p) => { p.rect(9, 1, 2, 4, "#8a4e28"); p.ball(10, 11, 7, 7, ["#c88420", "#f4b830", "#ffe480"]); for (const y of [8, 12, 15]) p.rect(5, y, 11, 1, "#a86818"); p.rect(8, 10, 4, 3, INK); },
  argila: (p) => { p.ball(8, 13, 7, 5, ["#3a64a0", "#5c8cd0", "#a4c8f4"]); p.ball(14, 14, 5, 4, ["#3a64a0", "#5c8cd0", "#a4c8f4"]); },
  sal_bruto: (p) => { const t: Tones = ["#b8a8c4", "#f4ecf8", "#ffffff"]; p.cone(7, 4, 18, 5, t); p.cone(14, 8, 18, 5, t); },
  cristal: (p) => { const t: Tones = ["#2c8cb4", "#5cd0e4", "#d4fbff"]; p.cone(10, 1, 18, 5, t); p.cone(5, 9, 18, 3.5, t); p.cone(16, 8, 18, 3.5, t); },
  casca: (p) => { p.ball(10, 12, 8, 6, ["#a84c34", "#e07c4c", "#ffc498"]); for (const x of [6, 10, 14]) p.rect(x, 8, 1, 9, "#a84c34"); },
  ferro_velho: (p) => { p.line(4, 17, 14, 4, 3, "#8c8498"); p.line(13, 3, 17, 7, 2, "#c4bcd0"); p.line(6, 8, 16, 16, 3, "#b46a3c"); p.ball(6, 15, 3, 3, GREY); },
  osso: (p) => { const c = "#f0e6cc"; p.line(5, 15, 15, 5, 3, c); for (const [x, y] of [[4, 13], [7, 16], [13, 4], [16, 7]] as const) p.ball(x, y, 2.4, 2.4, ["#c8b898", c, "#ffffff"]); },
};

/** Desenha numa grade de pixels e contorna de escuro o que ficou pronto. */
function texture({ w, h, ink = INK, draw }: Art): THREE.CanvasTexture {
  const W = w + 2, H = h + 2;
  const grid = new Array<string | undefined>(W * H);
  const dot = (x: number, y: number, color: string) => {
    const i = Math.round(x) + 1, j = Math.round(y) + 1;
    if (i > 0 && j > 0 && i < W - 1 && j < H - 1) grid[j * W + i] = color;
  };
  const pen: Pen = {
    rect(x, y, rw, rh, color) { for (let b = 0; b < rh; b++) for (let a = 0; a < rw; a++) dot(Math.floor(x) + a, Math.floor(y) + b, color); },
    ball(x, y, rx, ry, [dark, base, light]) {
      for (let b = Math.floor(y - ry); b <= y + ry; b++) for (let a = Math.floor(x - rx); a <= x + rx; a++) {
        const u = (a - x) / rx, v = (b - y) / ry;
        if (u * u + v * v > 1) continue;
        dot(a, b, (u + 0.35) ** 2 + (v + 0.4) ** 2 < 0.2 ? light : (u + 0.25) ** 2 + (v + 0.35) ** 2 > 1 ? dark : base);
      }
    },
    cone(x, top, bottom, half, [dark, base, light]) {
      for (let b = top; b < bottom; b++) {
        const reach = 0.5 + (half * (b - top)) / (bottom - top);
        for (let a = Math.ceil(x - reach); a <= x + reach; a++) {
          const u = (a - x) / reach;
          dot(a, b, u > 0.35 || b > bottom - 2.5 ? dark : u < -0.25 && u > -0.75 ? light : base);
        }
      }
    },
    line(x0, y0, x1, y1, width, color) {
      const steps = Math.ceil(Math.hypot(x1 - x0, y1 - y0) * 1.5) + 1;
      for (let n = 0; n <= steps; n++) {
        const x = x0 + ((x1 - x0) * n) / steps, y = y0 + ((y1 - y0) * n) / steps;
        for (let b = 0; b < width; b++) for (let a = 0; a < width; a++) dot(x + a - (width - 1) / 2, y + b - (width - 1) / 2, color);
      }
    },
  };
  draw(pen);
  return pixelTexture(W * 4, H * 4, (ctx) => {
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const near = grid[y * W + x] ?? ((x > 0 && grid[y * W + x - 1]) || (x < W - 1 && grid[y * W + x + 1]) || grid[(y - 1) * W + x] || grid[(y + 1) * W + x] ? ink : undefined);
      if (!near) continue;
      ctx.fillStyle = near;
      ctx.fillRect(x * 4, y * 4, 4, 4);
    }
  });
}

interface Stand { x: number; z: number; size: number }

/** Recortes de um mesmo desenho, sempre de frente para a câmera. */
function cutouts(art: Art, stands: Stand[], tint: string): THREE.InstancedMesh {
  const w = (art.w + 2) / PX, h = (art.h + 2) / PX;
  const plane = new THREE.PlaneGeometry(w, h);
  plane.translate(0, h / 2 - 0.05, 0);
  const mesh = new THREE.InstancedMesh(plane, new THREE.MeshBasicMaterial({ map: texture(art), alphaTest: 0.5, color: tint }), stands.length);
  mesh.frustumCulled = false;
  const dummy = new THREE.Object3D();
  const turn = (yaw: number) => {
    stands.forEach((s, i) => {
      dummy.position.set(s.x, 0, s.z);
      dummy.rotation.set(0, yaw, 0);
      dummy.scale.setScalar(s.size);
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
    });
    mesh.instanceMatrix.needsUpdate = true;
  };
  turn(Math.PI / 4);
  const facing = new THREE.Quaternion(Number.NaN);
  const euler = new THREE.Euler(0, 0, 0, "YXZ");
  mesh.onBeforeRender = (_r, _s, camera) => {
    if (facing.equals(camera.quaternion)) return;
    facing.copy(camera.quaternion);
    turn(euler.setFromQuaternion(camera.quaternion, "YXZ").y);
  };
  return mesh;
}

/** Peças iguais deitadas ou em bloco, cada uma com sua escala. */
function copies(geometry: THREE.BufferGeometry, material: THREE.Material | THREE.Material[], list: { x: number; y: number; z: number; sx: number; sy: number; sz: number }[]): THREE.InstancedMesh {
  const mesh = new THREE.InstancedMesh(geometry, material, list.length);
  const dummy = new THREE.Object3D();
  list.forEach((c, i) => {
    dummy.position.set(c.x, c.y, c.z);
    dummy.scale.set(c.sx, c.sy, c.sz);
    dummy.updateMatrix();
    mesh.setMatrixAt(i, dummy.matrix);
  });
  mesh.frustumCulled = false;
  return mesh;
}

interface Mood {
  /** Desenho de cada variante de obstáculo; null usa a árvore comum da vila. */
  trees: (ArtId | null)[];
  /** Rasteiros: desenho, chão em que nascem e chance por célula. */
  low: [ArtId, Ground, number][];
  /** Densidade dos obstáculos em volta do mapa. */
  margin: number;
  /** Chão com que se pinta a estrada, quando a cor comum some no terreno. */
  road?: Ground;
  floor?: string;
  /** Clareia o chão além da cor original. */
  bright?: number;
  tint?: string;
  wall?: { side: string; line: string; top: string; speck: string; low: number; high: number };
}

const MOODS: Record<Biome, Mood> = {
  planicie: { trees: [null, null, "arbusto", "rocha"], margin: 0, low: [["trigo", "field", 0.75], ["capim", "grass", 0.16]] },
  floresta: { trees: ["musgo", null, null, "toco"], margin: 0, low: [["samambaia", "grass", 0.3], ["cogumelinho", "clearing", 0.12], ["cogumelinho", "mud", 0.2], ["samambaia", "clearing", 0.1]], floor: "#d4ead0" },
  costa: { trees: ["palmeira", "rocha", null, "rocha"], margin: 0, road: "clearing", low: [["concha", "sand", 0.08], ["seixos", "sand", 0.05], ["capim", "grass", 0.16]] },
  pantano: { trees: ["seca", "chorao", "junco", "toco"], margin: 0.2, low: [["junco", "mud", 0.13], ["capim", "grass", 0.25], ["cogumelinho", "grass", 0.12]], floor: "#cfdcae" },
  caverna: {
    trees: ["estalagmite", "estalagmite", "cristais", "rocha"], margin: 0, low: [["seixos", "rock", 0.1], ["estalagmite", "rock", 0.05], ["cristais", "rock", 0.02]], floor: "#8a80b4", tint: "#c8c0e8",
    wall: { side: "#5e5480", line: "#3a3258", top: "#443c62", speck: "#544a76", low: 0.7, high: 1 },
  },
  montanha: {
    trees: ["pinheiro", "rochaserra", "pinheironeve", "penhasco"], margin: 0.2, low: [["seixos", "rock", 0.12], ["capim", "grass", 0.25], ["monte", "snow", 0.12]],
    wall: { side: "#8c7668", line: "#5c4840", top: "#c0ae9c", speck: "#a89484", low: 0.9, high: 1.5 },
  },
  deserto: { trees: ["cacto", "figueira", "palmeira", "rochaareia"], margin: 0.05, road: "clearing", low: [["ossos", "dune", 0.015], ["seixos", "rock", 0.12], ["capim", "grass", 0.3]] },
  neve: { trees: ["pinheironeve", "secaneve", "pinheironeve", "rochaneve"], margin: 0.24, road: "clearing", floor: "#dce8ff", bright: 1.3, low: [["monte", "snow", 0.09], ["seixos", "rock", 0.12]] },
};

/** Paredes e degraus: blocos pintados, sem linha de topo para se juntarem numa massa só. */
function walls(map: FieldMap, look: NonNullable<Mood["wall"]>): THREE.InstancedMesh {
  const paint = (top: boolean) => canvasTexture(32, 32, (ctx) => {
    const random = seeded(top ? 3 : 4);
    ctx.fillStyle = top ? look.top : look.side;
    ctx.fillRect(0, 0, 32, 32);
    ctx.fillStyle = top ? look.speck : look.line;
    for (let n = 0; n < (top ? 9 : 5); n++) ctx.fillRect(Math.floor(random() * 14) * 2, 6 + Math.floor(random() * 11) * 2, top ? 4 : 2 + Math.floor(random() * 3) * 4, 2);
    if (top) return;
    ctx.fillStyle = look.top;
    ctx.fillRect(0, 0, 32, 4);
    ctx.fillStyle = look.line;
    ctx.fillRect(0, 4, 32, 2);
    ctx.fillRect(0, 28, 32, 4);
  });
  const side = new THREE.MeshLambertMaterial({ map: paint(false) }), top = new THREE.MeshLambertMaterial({ map: paint(true) });
  const list = map.trees.filter((t) => t.variant === WALL).map((t) => {
    const h = look.low + (look.high - look.low) * (((t.x * 7 + t.z * 13) % 5) / 4);
    return { x: t.x + 0.5, y: h / 2, z: t.z + 0.5, sx: 1, sy: h, sz: 1 };
  });
  const mesh = copies(new THREE.BoxGeometry(1, 1, 1), [side, side, top, top, side, side], list);
  mesh.castShadow = mesh.receiveShadow = true;
  return mesh;
}

/** Tábuas sobre a água. */
function planks(map: FieldMap): THREE.InstancedMesh | null {
  const list = map.ground.flatMap((g, n) => (g === "bridge" ? [{ x: (n % MAP_SIZE) + 0.5, y: 0.01, z: Math.floor(n / MAP_SIZE) + 0.5, sx: 1, sy: 0.12, sz: 1 }] : []));
  if (!list.length) return null;
  const wood = canvasTexture(32, 32, (ctx) => {
    for (let n = 0; n < 4; n++) {
      ctx.fillStyle = n % 2 ? "#c8843c" : "#b8742f";
      ctx.fillRect(n * 8, 0, 8, 32);
      ctx.fillStyle = "#6a3a20";
      ctx.fillRect(n * 8, 0, 1, 32);
      ctx.fillRect(n * 8 + 4, 3, 1, 2);
      ctx.fillRect(n * 8 + 4, 27, 1, 2);
    }
  });
  const mesh = copies(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshLambertMaterial({ map: wood }), list);
  mesh.receiveShadow = true;
  return mesh;
}

/** Neve caindo ou luzes do brejo: poucos pontos, só enfeite. */
/** Cada ruína é o bioma com outra pedra em volta. */
const STONE: Record<string, { floor: string; tint: string; wall: [side: string, line: string, top: string, speck: string] }> = {
  ruina_aguas: { floor: "#a8d4d8", tint: "#d0f0f0", wall: ["#4e8a94", "#2a545e", "#386a76", "#62a0a8"] },
  ruina_ouro: { floor: "#d8c088", tint: "#ffe8b0", wall: ["#b08a3c", "#6a4e1c", "#8a6828", "#e0b850"] },
  ruina_balanca: { floor: "#b8b0c4", tint: "#d8d0e8", wall: ["#6c6478", "#3a3446", "#4c4458", "#8a8298"] },
  ruina_sol: { floor: "#f0b878", tint: "#ffe0b0", wall: ["#b8583c", "#6a2c20", "#8c3e2c", "#e08050"] },
  ruina_inverno: { floor: "#cfe2ff", tint: "#e4f0ff", wall: ["#7fa4cc", "#486890", "#5c80aa", "#b4d4f0"] },
};
function moodOf(map: FieldMap): Mood {
  const base = MOODS[map.biome], stone = STONE[map.ruin ?? ""];
  if (!stone) return base;
  const [side, line, top, speck] = stone.wall;
  return { ...base, margin: 0, floor: stone.floor, tint: stone.tint, wall: { side, line, top, speck, low: 1, high: 1.3 } };
}

function motes(biome: Biome): { points: THREE.Points; update(seconds: number): void } | null {
  if (biome !== "neve" && biome !== "pantano") return null;
  const snow = biome === "neve", count = snow ? 160 : 26;
  const random = seeded(61);
  const seeds = Array.from({ length: count }, () => [random() * MAP_SIZE, random() * 9, random() * MAP_SIZE, random() * 6.28] as const);
  const place = new THREE.BufferAttribute(new Float32Array(count * 3), 3);
  const geometry = new THREE.BufferGeometry().setAttribute("position", place);
  const points = new THREE.Points(geometry, new THREE.PointsMaterial({ color: snow ? "#ffffff" : "#e8ff8a", size: snow ? 4 : 6, sizeAttenuation: false }));
  points.frustumCulled = false;
  const update = (t: number) => {
    seeds.forEach(([x, y, z, turn], i) => {
      if (snow) place.setXYZ(i, x + Math.sin(t * 0.6 + turn) * 0.8, 9 - ((y + t * 1.1) % 9), z + Math.cos(t * 0.5 + turn) * 0.5);
      // A luz some embaixo da terra quando se apaga.
      else place.setXYZ(i, x + Math.sin(t * 0.3 + turn) * 1.4, Math.sin(t * 0.7 + turn * 3) > -0.4 ? 0.8 + Math.sin(t * 1.3 + turn) * 0.3 : -5, z + Math.cos(t * 0.25 + turn) * 1.4);
    });
    place.needsUpdate = true;
  };
  update(0);
  return { points, update };
}

export interface FieldScene extends Environment {
  /** Mostra abertos os baús e colhidas as plantas desta lista de ids. */
  sync(used: ReadonlySet<string>): void;
}
export const isFieldScene = (scene: Environment | null): scene is FieldScene => !!scene && "sync" in scene;

/** Desenha um campo; qualquer outro lugar segue com o desenho comum. */
export function fieldScene(map: PlaceMap): Environment {
  if (!isField(map)) return placeScene(map);
  const mood = moodOf(map), tint = mood.tint ?? "#ffffff";
  const artOf = (variant: number) => mood.trees[variant] ?? null;
  const base = placeScene({ ...map, ground: map.ground.map((g) => (g === "road" && mood.road) || g), things: map.things.filter((t) => t.kind !== "marco" && t.kind !== "palmeira"), trees: map.trees.filter((t) => t.variant !== WALL && !artOf(t.variant)) });
  const { object } = base;
  // O chão é a primeira peça de placeScene.
  if (mood.floor) (object.children[0] as THREE.Mesh<THREE.BufferGeometry, THREE.MeshLambertMaterial>).material.color.set(mood.floor).multiplyScalar(mood.bright ?? 1);

  const random = seeded(map.biome.length * 31 + (map.deep ? 7 : 0));
  const stands = new Map<ArtId, Stand[]>();
  const put = (id: ArtId, x: number, z: number, size = 1) => {
    if (!stands.has(id)) stands.set(id, []);
    stands.get(id)!.push({ x, z, size });
  };
  const shade: Parameters<typeof copies>[2] = [];
  const shadow = (x: number, z: number, r: number) => shade.push({ x, y: 0.02, z, sx: r, sy: 1, sz: r * 0.8 });

  for (const t of map.trees) {
    const art = t.variant === WALL ? null : artOf(t.variant);
    if (t.variant === WALL) continue;
    const x = t.x + 0.35 + random() * 0.3, z = t.z + 0.35 + random() * 0.3, size = 0.88 + random() * 0.28;
    if (art) put(art, x, z, size);
    shadow(art ? x : t.x + 0.5, art ? z : t.z + 0.5, art ? (ART[art].w / PX) * 0.36 * size : 0.5);
  }
  for (const t of map.things) if (t.kind === "palmeira") {
    put("palmeira", t.x + 0.5, t.z + 0.5);
    shadow(t.x + 0.5, t.z + 0.5, 0.7);
  }
  if (mood.margin) for (let j = -MARGIN; j < MAP_SIZE + MARGIN; j++) for (let i = -MARGIN; i < MAP_SIZE + MARGIN; i++) {
    if ((i >= 0 && j >= 0 && i < MAP_SIZE && j < MAP_SIZE) || random() >= mood.margin) continue;
    put(artOf([0, 0, 1, 3][Math.floor(random() * 4)]!) ?? "rocha", i + 0.3 + random() * 0.4, j + 0.3 + random() * 0.4, 0.88 + random() * 0.28);
  }
  const busy = new Set([...map.plants, ...map.chests].map((f) => Math.floor(f.at.z) * MAP_SIZE + Math.floor(f.at.x)));
  map.ground.forEach((ground, n) => {
    if (map.grid.blocked[n] || busy.has(n)) return;
    for (const [art, on, chance] of mood.low) {
      if (on === ground && random() < chance) put(art, (n % MAP_SIZE) + 0.2 + random() * 0.6, Math.floor(n / MAP_SIZE) + 0.2 + random() * 0.6, art === "estalagmite" || art === "cristais" ? 0.4 : 0.8 + random() * 0.3);
    }
  });
  for (const s of map.spots) {
    if (s.service === "marco") { put("placa", s.area.x + 0.5, s.area.z + 0.5); shadow(s.area.x + 0.5, s.area.z + 0.5, 0.4); }
    // A seta fica ao lado da estrada, sem atrapalhar o passo.
    if (s.service === "passagem") {
      const side = s.area.w === 1, x = side ? (s.area.x ? s.area.x - 0.5 : 1.5) : s.area.x + 2.5, z = side ? s.area.z + 2.5 : s.area.z ? s.area.z - 0.5 : 1.5;
      put("seta", x, z);
      shadow(x, z, 0.4);
    }
  }
  for (const [id, list] of stands) object.add(cutouts(ART[id], list, id === "cristais" ? "#ffffff" : tint));

  /** Cada achado tem dois desenhos, e só um aparece. */
  const faces = new Map<string, [THREE.Object3D, THREE.Object3D]>();
  const pair = (find: Find, full: Art, empty: Art) => {
    const stand = [{ ...find.at, size: 1 }];
    const both: [THREE.Object3D, THREE.Object3D] = [cutouts(full, stand, "#ffffff"), cutouts(empty, stand, tint)];
    both[1].visible = false;
    object.add(...both);
    faces.set(find.id, both);
    shadow(find.at.x, find.at.z, 0.45);
  };
  for (const c of map.chests) pair(c, ART.bau, ART.bauaberto);
  for (const p of map.plants) pair(p, { w: 21, h: 19, draw: FIND_ART[p.item] ?? FIND_ART.erva! }, ART.colhido);

  const disc = new THREE.CircleGeometry(1, 14).rotateX(-Math.PI / 2);
  object.add(copies(disc, new THREE.MeshBasicMaterial({ color: INK, transparent: true, opacity: 0.24, depthWrite: false }), shade));
  if (mood.wall) object.add(walls(map, mood.wall));
  const bridge = planks(map);
  if (bridge) object.add(bridge);

  if (map.biome === "caverna" || map.closed) {
    // Claridade em volta dos lampiões, e o breu da rocha em volta das galerias.
    const glow = map.things.filter((t) => t.kind === "lampiao").flatMap((t) => [3.2, 2.1, 1.1].map((r) => ({ x: t.x + 0.5, y: 0.03 + (3.2 - r) / 100, z: t.z + 0.5, sx: r, sy: 1, sz: r })));
    object.add(copies(disc.clone(), new THREE.MeshBasicMaterial({ color: "#ffc850", transparent: true, opacity: 0.13, depthWrite: false, blending: THREE.AdditiveBlending }), glow));
    const long = MAP_SIZE + MARGIN * 2, half = MAP_SIZE / 2;
    object.add(copies(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshBasicMaterial({ color: "#2a2440" }), [
      { x: half, y: 0.35, z: -MARGIN / 2, sx: long, sy: 0.7, sz: MARGIN }, { x: half, y: 0.35, z: MAP_SIZE + MARGIN / 2, sx: long, sy: 0.7, sz: MARGIN },
      { x: -MARGIN / 2, y: 0.35, z: half, sx: MARGIN, sy: 0.7, sz: MAP_SIZE }, { x: MAP_SIZE + MARGIN / 2, y: 0.35, z: half, sx: MARGIN, sy: 0.7, sz: MAP_SIZE },
    ]));
  }
  const air = motes(map.biome);
  if (air) object.add(air.points);

  const scene: FieldScene = {
    object,
    heightAt: base.heightAt,
    update: (seconds) => air?.update(seconds),
    sync(used) {
      for (const [id, [full, empty]] of faces) {
        empty.visible = used.has(id);
        full.visible = !empty.visible;
      }
    },
  };
  return scene;
}
