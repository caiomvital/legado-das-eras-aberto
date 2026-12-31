/** O interior que aparece quando o telhado se abre. Desenho provisório, feito por código com peças da folha. */
import * as THREE from "three";
import { atlas, PIECES, PX, R, SHEET_H, SHEET_W, UP } from "./folha";

/** Altura em que as paredes da frente são cortadas. */
export const CUT = 0.62;
const TALL = 1.55;

const canvas = (w: number, h: number, paint: (ctx: CanvasRenderingContext2D) => void) => {
  const c = Object.assign(document.createElement("canvas"), { width: w, height: h });
  paint(c.getContext("2d")!);
  const t = new THREE.CanvasTexture(c);
  t.magFilter = THREE.NearestFilter;
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
};
let skins: { planks: THREE.Texture; plaster: THREE.Texture } | null = null;
export const skin = () => (skins ??= {
  planks: canvas(32, 32, (c) => {
    for (let n = 0; n < 4; n++) {
      c.fillStyle = ["#b87c46", "#c48a50", "#ad7340", "#be834a"][n]!;
      c.fillRect(0, n * 8, 32, 8);
      c.fillStyle = "#7c4a28";
      c.fillRect(0, n * 8 + 7, 32, 1);
      c.fillRect((n * 11 + 5) % 32, n * 8, 1, 7);
      c.fillStyle = "#d59d62";
      c.fillRect((n * 7) % 24, n * 8 + 2, 7, 1);
    }
  }),
  plaster: canvas(32, 48, (c) => {
    c.fillStyle = "#ead6ac";
    c.fillRect(0, 0, 32, 48);
    c.fillStyle = "#dcc494";
    for (const [x, y] of [[8, 12], [20, 26], [14, 36], [24, 9], [9, 25]]) c.fillRect(x!, y!, 4, 1);
    c.fillStyle = "#7a4a24";
    c.fillRect(0, 0, 4, 48);
    c.fillRect(0, 0, 32, 4);
    c.fillStyle = "#9c6434";
    c.fillRect(1, 4, 1, 44);
    c.fillStyle = "#6b5a55";
    c.fillRect(0, 42, 32, 6);
    c.fillStyle = "#8b7a72";
    for (let n = 0; n < 4; n++) c.fillRect(n * 8 + 1, 43, 6, 4);
  }),
});

export type Item = (group: THREE.Group, x: number, z: number) => void;
export const box = (group: THREE.Group, x: number, y: number, z: number, w: number, h: number, d: number, color: number) => {
  // Três tons, como se o sol viesse de cima.
  const c = new THREE.Color(color), shade = (k: number) => new THREE.MeshBasicMaterial({ color: c.clone().multiplyScalar(k) });
  const side = shade(0.82), front = shade(0.68), top = shade(1.08);
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), [side, side, top, top, front, front]);
  mesh.position.set(x, y + h / 2, z);
  group.add(mesh);
};
const piece = (name: string, scale = 1, foot = 6): Item => (group, x, z) => {
  const p = PIECES[name]!, s = scale / PX, at: number[] = [], uv: number[] = [];
  for (const [px, py] of [[0, 0], [p.w, 0], [0, p.h], [p.w, p.h]] as const) {
    at.push(x + (px - p.w / 2) * s * R, ((p.h - foot - py) * s) / UP, z - (px - p.w / 2) * s * R);
    uv.push((p.u + px) / SHEET_W, 1 - (p.v + py) / SHEET_H);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(at, 3));
  g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex([0, 2, 1, 1, 2, 3]);
  group.add(new THREE.Mesh(g, new THREE.MeshBasicMaterial({ map: atlas, alphaTest: 0.5, side: THREE.DoubleSide })));
};
export const oven: Item = (g, x, z) => {
  box(g, x, 0, z, 1, 0.8, 0.8, 0x9a8a84);
  box(g, x, 0.8, z, 0.7, 0.45, 0.55, 0x85766f);
  box(g, x, 0.15, z + 0.4, 0.5, 0.4, 0.04, 0x2a1620);
  box(g, x, 0.17, z + 0.42, 0.36, 0.2, 0.04, 0xffb03a);
};
export const table = (top: number, ware?: number): Item => (g, x, z) => {
  for (const [a, b] of [[-0.4, -0.2], [0.4, -0.2], [-0.4, 0.2], [0.4, 0.2]]) box(g, x + a!, 0, z + b!, 0.08, 0.4, 0.08, 0x7a4a24);
  box(g, x, 0.4, z, 1, 0.08, 0.6, top);
  if (ware) for (const k of [-0.28, 0, 0.28]) box(g, x + k, 0.48, z, 0.18, 0.12, 0.18, ware);
};
const bed = (cloth: number): Item => (g, x, z) => {
  box(g, x, 0, z, 0.7, 0.25, 1.15, 0x8a5228);
  box(g, x, 0.25, z + 0.12, 0.64, 0.12, 0.88, cloth);
  box(g, x, 0.25, z - 0.42, 0.5, 0.14, 0.22, 0xf6efe0);
};
export const shelf = (ware: number): Item => (g, x, z) => {
  for (const y of [0.35, 0.8]) {
    box(g, x, y, z, 1, 0.06, 0.28, 0x8a5228);
    for (const k of [-0.32, 0, 0.32]) box(g, x + k, y + 0.06, z, 0.2, 0.2, 0.18, ware);
  }
};
export const anvil: Item = (g, x, z) => {
  box(g, x, 0, z, 0.4, 0.3, 0.4, 0x7a4a24);
  box(g, x, 0.3, z, 0.6, 0.18, 0.26, 0x5a5f70);
};
export const rack = (ware: number): Item => (g, x, z) => {
  box(g, x, 1.05, z, 1.1, 0.06, 0.06, 0x7a4a24);
  for (const k of [-0.36, 0, 0.36]) box(g, x + k, 0.6, z, 0.2, 0.45, 0.06, ware);
};
const vat = (inside: number): Item => (g, x, z) => {
  box(g, x, 0, z, 0.7, 0.5, 0.7, 0x8a5228);
  box(g, x, 0.44, z, 0.56, 0.08, 0.56, inside);
};
export const barrel = piece("barril", 0.8);
export const logs = piece("tora", 0.8);

/** Do fundo para a frente: dois ou três móveis de cada ofício. */
const ROOMS: Record<string, Item[]> = {
  padaria: [oven, shelf(0xd89a4a), table(0xc08a4c, 0xe0b060), barrel],
  restaurante: [oven, shelf(0xb8d0d8), table(0xc08a4c, 0xe8e0d0), table(0xc08a4c, 0xe8e0d0)],
  estalagem: [bed(0xb04a4a), bed(0x4a78b0), table(0xc08a4c, 0xd8a24a), barrel],
  casa: [bed(0x5a9a5a), shelf(0xb06a5a), table(0xc08a4c), barrel],
  pesqueiro: [rack(0x8ab0c0), shelf(0x8ab0c0), table(0xc08a4c, 0xa8c4cc), barrel],
  ferraria: [oven, rack(0x8a90a0), anvil, barrel],
  fundicao: [oven, oven, anvil, vat(0xff8a2a)],
  marcenaria: [logs, shelf(0xc89a60), table(0xd8b078, 0xb8804a), logs],
  acougue: [rack(0xb8504a), rack(0xc87058), table(0xc08a4c, 0xc05a50), barrel],
  curtume: [rack(0xb07a48), vat(0x7a5030), table(0xc08a4c, 0xa06a3c), vat(0x9a7040)],
  estabulo: [vat(0xe0b850), shelf(0x8a5a3a), vat(0x6ab0d8), barrel],
  adega: [barrel, barrel, vat(0x7a2a50), barrel],
};

/** Um cômodo no lote, com as duas paredes do fundo. */
export function room(id: string, x: number, z: number, w: number, d: number): THREE.Group {
  const group = new THREE.Group(), { planks, plaster } = skin();
  const plane = (map: THREE.Texture, a: number, b: number, tint: number) => {
    const t = map.clone();
    t.repeat.set(a, b);
    return new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: t, color: tint }));
  };
  const deck = plane(planks, w, d, 0xffffff);
  deck.scale.set(w, d, 1);
  deck.rotation.x = -Math.PI / 2;
  deck.position.set(x + w / 2, 0.02, z + d / 2);
  const back = plane(plaster, w, 1, 0xffffff);
  back.scale.set(w, TALL, 1);
  back.position.set(x + w / 2, TALL / 2, z + 0.02);
  const side = plane(plaster, d, 1, 0xd8ccc4);
  side.scale.set(d, TALL, 1);
  side.rotation.y = Math.PI / 2;
  side.position.set(x + 0.02, TALL / 2, z + d / 2);
  group.add(deck, back, side);
  // Topo cortado das paredes.
  box(group, x + w / 2, TALL, z, w + 0.12, 0.08, 0.12, 0x6a3f20);
  box(group, x, TALL, z + d / 2, 0.12, 0.08, d + 0.12, 0x6a3f20);
  const [a, b, c, e] = ROOMS[id] ?? ROOMS["casa"]!;
  a?.(group, x + w * 0.28, z + 0.62);
  b?.(group, x + w * 0.76, z + 0.42);
  c?.(group, x + w * 0.7, z + d * 0.66);
  e?.(group, x + 0.55, z + d * 0.74);
  return group;
}
