/**
 * Construções em pixel. Todas saem do mesmo desenho: paredes pintadas, telhado de
 * telhas e contorno escuro. O que muda de uma para outra são as cores e as peças.
 */
import * as THREE from "three";
import { seeded, type Building, type Prop } from "../../content/vila";
import { BUILDING_STYLES } from "../appearance";
import { pixelTexture } from "../canvas";

/** Pixels de parede por unidade do mundo, na horizontal e na vertical. */
const ACROSS = 18;
const UP = 21;
const INK = "#2a1620";

interface Walls {
  base: string;
  beam: string;
  /** Paredes de pedra trocam o reboco por blocos. */
  blocks?: string;
}

export interface Look {
  roof: string;
  walls: Walls;
  sign?: "pao" | "bigorna" | "cama";
  chimney?: boolean;
  /** Toldo listrado sobre a porta. */
  awning?: string;
  forge?: boolean;
}

const PLASTER: Walls = { base: "#fff0c8", beam: "#8a4e28" };
const LOOKS: Record<Building["art"], Look> = {
  casa: { roof: "#e8483c", walls: PLASTER },
  marcenaria: { roof: "#d8a030", walls: { base: "#d8a868", beam: "#6a4028" } },
  acougue: { roof: "#c83c3c", walls: PLASTER, chimney: true, awning: "#e8483c" },
  curtume: { roof: "#9a6a40", walls: PLASTER, chimney: true },
  fundicao: { roof: "#5a5a6c", walls: PLASTER, chimney: true, forge: true },
  estabulo: { roof: "#d0a848", walls: PLASTER },
  adega: { roof: "#7a2c50", walls: PLASTER },
  restaurante: { roof: "#8a5ab8", walls: PLASTER, sign: "cama", chimney: true, awning: "#48a838" },
  pesqueiro: { roof: "#5a9a90", walls: { base: "#c89058", beam: "#6a4028" }, chimney: true },
  estalagem: { roof: "#22a8a0", walls: PLASTER, sign: "cama", chimney: true },
  padaria: { roof: "#f08a2c", walls: { base: "#ffe4c0", beam: "#a0582c" }, sign: "pao", chimney: true, awning: "#e8483c" },
  ferraria: { roof: "#4474d8", walls: { base: "#c8c4d0", beam: "#5a4a58", blocks: "#9c96a8" }, sign: "bigorna", chimney: true, forge: true },
};

type Painter = (x: number, y: number, w: number, h: number, color: string) => void;

/** Textura medida em pixels de arte, cada um gravado como um quadrado de 4. */
function painted(width: number, height: number, draw: (r: Painter) => void): THREE.CanvasTexture {
  return pixelTexture(width * 4, height * 4, (ctx) => {
    draw((x, y, w, h, color) => {
      ctx.fillStyle = color;
      ctx.fillRect(x * 4, y * 4, w * 4, h * 4);
    });
  });
}

function pane(r: Painter, x: number, y: number, beam: string, shut = false) {
  r(x, y, 12, 11, INK);
  if (shut) {
    // Venezianas fechadas.
    for (const side of [1, 6]) {
      r(x + side, y + 1, 5, 9, "#a8622c");
      for (let n = 2; n < 9; n += 2) r(x + side, y + n, 5, 1, "#7a4422");
    }
    r(x, y + 11, 12, 2, "#48a838");
    return;
  }
  r(x + 1, y + 1, 10, 9, "#7ad0ff");
  r(x + 2, y + 2, 3, 2, "#e0f6ff");
  r(x + 5, y + 1, 2, 9, beam);
  r(x, y + 11, 12, 2, "#48a838");
  for (const f of [1, 5, 9]) r(x + f, y + 10, 2, 2, "#ff5a5a");
}

/** Uma face de parede. `door` é o centro da porta, de 0 a 1, quando ela fica nesta face. */
function wallTexture(length: number, height: number, floors: 1 | 2, walls: Walls, door: number | null, shut = false): THREE.CanvasTexture {
  const W = Math.round(length * ACROSS), H = Math.round(height * UP);
  return painted(W, H, (r) => {
    r(0, 0, W, H, walls.base);
    if (walls.blocks) {
      for (let y = 0; y < H - 6; y += 5) {
        r(0, y, W, 1, walls.blocks);
        for (let x = (y / 5) % 2 ? 4 : 9; x < W; x += 10) r(x, y, 1, 5, walls.blocks);
      }
    }
    // Sinais de idade: manchas no reboco e hera subindo do chão.
    const random = seeded(W * 31 + H);
    if (!walls.blocks) {
      for (let n = 0; n < W / 5; n++) {
        const x = 3 + Math.floor(random() * (W - 9)), y = 3 + Math.floor(random() * (H - 14));
        r(x, y, 2 + Math.floor(random() * 3), 1, "#e4c894");
        if (random() < 0.3) r(x + 1, y + 1, 3, 1, "#c89868");
      }
    }
    r(0, H - 6, W, 6, "#b0a8b8");
    for (let x = 2; x < W - 4; x += 7) r(x, H - 4, 4, 1, "#8a8296");
    for (const x of [0, W - 2]) r(x, 0, 2, H - 6, walls.beam);
    r(0, 0, W, 2, walls.beam);
    r(0, H - 7, W, 1, INK);

    const storey = Math.floor(H / floors);
    for (let floor = 0; floor < floors; floor++) {
      const ground = floor === floors - 1;
      const y = floor * storey + 7;
      if (floor) r(0, floor * storey, W, 2, walls.beam);
      if (ground && door !== null) {
        // Nas faces com porta, as janelas vão para o espaço que sobra de cada lado.
        const left = Math.round(door * W - 6);
        for (const [from, to] of [[2, left - 1], [left + 12, W - 2]] as const) {
          if (to - from >= 13) pane(r, from + Math.floor((to - from - 12) / 2), H - 25, walls.beam, shut);
        }
        r(left, H - 23, 12, 17, INK);
        r(left + 1, H - 22, 10, 16, shut ? "#a8622c" : "#c87a38");
        r(left + 6, H - 22, 1, 16, "#8a4e28");
        if (shut) r(left + 1, H - 15, 10, 2, "#5a3420");
        r(left + 9, H - 14, 1, 2, "#ffe070");
      } else {
        const count = Math.max(1, Math.floor(W / 24));
        for (let i = 0; i < count; i++) pane(r, Math.round(((i + 0.5) * W) / count - 6), ground ? H - 25 : y, walls.beam, shut);
      }
    }
    for (const [from, side] of [[2, 1], [W - 3, -1]] as const) {
      const tall = 5 + Math.floor(random() * 12);
      for (let n = 0; n < tall; n++) r(from + side * Math.floor(random() * Math.max(1, 5 - n / 4)), H - 6 - n, 2, 1, n % 3 ? "#3f9a3a" : "#6fc84a");
    }
  });
}

function roofTiles(color: string): THREE.CanvasTexture {
  const base = new THREE.Color(color);
  const light = `#${base.clone().lerp(new THREE.Color(0xffffff), 0.25).getHexString()}`;
  const dark = `#${base.clone().multiplyScalar(0.45).getHexString()}`;
  const soft = `#${base.clone().lerp(new THREE.Color(0xffffff), 0.1).getHexString()}`;
  const worn = `#${base.clone().multiplyScalar(0.78).getHexString()}`;
  const random = seeded(base.getHex());
  // Telhas de tons diferentes, com um pouco de musgo.
  const texture = painted(48, 48, (r) => {
    r(0, 0, 48, 48, color);
    for (let row = 0; row < 12; row++) {
      for (let col = 0; col < 12; col++) {
        const roll = random();
        if (roll < 0.3) r(col * 4 + (row % 2) * 2, row * 4, 4, 4, roll < 0.03 ? "#7aa848" : roll < 0.15 ? worn : soft);
      }
      for (let col = -1; col < 13; col++) {
        const x = col * 4 + (row % 2) * 2, y = row * 4;
        r(x + 1, y, 2, 1, light);
        r(x, y + 3, 4, 1, dark);
        r(x, y, 1, 3, dark);
      }
    }
  });
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  return texture;
}

const ICONS: Record<NonNullable<Look["sign"]>, [number, number, number, number][]> = {
  pao: [[4, 7, 8, 5], [5, 6, 6, 1]],
  bigorna: [[3, 5, 10, 3], [6, 8, 4, 2], [5, 10, 6, 2]],
  cama: [[3, 9, 10, 2], [3, 6, 2, 6], [6, 7, 3, 2], [12, 9, 1, 3]],
};

function signTexture(kind: NonNullable<Look["sign"]>): THREE.CanvasTexture {
  return painted(16, 16, (r) => {
    r(0, 0, 16, 16, INK);
    r(1, 1, 14, 14, "#ffd860");
    r(2, 2, 12, 12, "#6a3a20");
    for (const [x, y, w, h] of ICONS[kind]) r(x, y, w, h, "#ffefc0");
  });
}

const line = new THREE.LineBasicMaterial({ color: 0x2a1620 });
export const flat = (color: THREE.ColorRepresentation) => new THREE.MeshBasicMaterial({ color });

/** Malha de cor chapada, com as arestas riscadas e sombra no chão. */
export function part(
  parent: THREE.Object3D,
  geometry: THREE.BufferGeometry,
  material: THREE.Material | THREE.Material[],
  x = 0,
  y = 0,
  z = 0,
): THREE.Mesh {
  const mesh = new THREE.Mesh(geometry, material);
  mesh.position.set(x, y, z);
  mesh.castShadow = true;
  mesh.add(new THREE.LineSegments(new THREE.EdgesGeometry(geometry), line));
  parent.add(mesh);
  return mesh;
}

export const block = (parent: THREE.Object3D, w: number, h: number, d: number, color: THREE.ColorRepresentation, x: number, y: number, z: number) =>
  part(parent, new THREE.BoxGeometry(w, h, d), flat(color), x, y, z);

/** Telhado de duas águas com a cumeeira ao longo de x. */
function gableRoof(group: THREE.Group, w: number, d: number, h: number, rise: number, roof: string, gable: THREE.ColorRepresentation) {
  const hw = w / 2 + 0.28, hd = d / 2 + 0.3;
  const tiles = roofTiles(roof);
  for (const sign of [1, -1]) {
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute([-hw, h - 0.08, sign * hd, hw, h - 0.08, sign * hd, hw, h + rise, 0, -hw, h + rise, 0], 3));
    g.setAttribute("uv", new THREE.Float32BufferAttribute([0, 0, w / 3, 0, w / 3, 2 / 3, 0, 2 / 3], 2));
    g.setIndex([0, 1, 2, 0, 2, 3]);
    part(group, g, new THREE.MeshBasicMaterial({ map: tiles, side: THREE.DoubleSide, color: sign > 0 ? 0xffffff : 0xdcc0c0 }));
  }
  for (const sx of [-w / 2, w / 2]) {
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute([sx, h, d / 2, sx, h, -d / 2, sx, h + rise - 0.1, 0], 3));
    part(group, g, new THREE.MeshBasicMaterial({ color: gable, side: THREE.DoubleSide }));
  }
}

/** Símbolo grande sobre a cumeeira, para reconhecer a loja de qualquer lado. */
function emblem(group: THREE.Group, kind: NonNullable<Look["sign"]>, x: number, y: number) {
  const top = new THREE.Group();
  top.position.set(x, y, 0);
  block(top, 1.1, 0.12, 0.5, "#8a4e28", 0, 0.02, 0);
  if (kind === "pao") {
    const loaf = part(top, new THREE.CylinderGeometry(0.3, 0.3, 0.95, 8), flat("#e0953c"), 0, 0.36, 0);
    loaf.rotation.z = Math.PI / 2;
    for (const dx of [-0.26, 0, 0.26]) block(top, 0.08, 0.1, 0.36, "#ffe0a0", dx, 0.63, 0).rotation.y = 0.5;
  } else if (kind === "bigorna") {
    block(top, 0.5, 0.16, 0.36, "#5a5668", 0, 0.16, 0);
    block(top, 0.26, 0.2, 0.26, "#6f6880", 0, 0.34, 0);
    block(top, 0.95, 0.24, 0.36, "#8a8698", 0.05, 0.56, 0);
  } else {
    block(top, 0.5, 0.6, 0.44, "#ffc840", 0, 0.38, 0);
    block(top, 0.58, 0.16, 0.52, "#ffffff", 0, 0.74, 0);
    block(top, 0.14, 0.34, 0.14, "#e0a030", 0.34, 0.4, 0);
  }
  group.add(top);
}

/** Construção da vila; `setOpen` abre e fecha portas e venezianas. */
export function pixelBuilding(b: Building): { object: THREE.Group; setOpen(open: boolean): void } {
  const look = LOOKS[b.art], floors = BUILDING_STYLES[b.art].floors;
  const object = buildHouse(b, floors, look);
  object.name = `${b.id}-pixel`;
  const { h, rise } = heights(floors);
  if (look.sign) emblem(object, look.sign, (b.w - 0.3) / 4, h + rise);
  const walls = object.getObjectByName("paredes") as THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial[]>;
  const opened = walls.material;
  let closed: THREE.MeshBasicMaterial[] | null = null;
  return { object, setOpen: (open) => (walls.material = open ? opened : (closed ??= wallFaces(b, floors, look, true))) };
}

/** Onde sai a fumaça e onde cabe um aviso, no mundo. */
export function buildingTop(b: Building) {
  const { h, rise } = heights(BUILDING_STYLES[b.art].floors);
  const cx = b.x + b.w / 2, cz = b.z + b.d / 2;
  return {
    top: { x: cx, y: h + rise + 0.9, z: cz },
    ...(LOOKS[b.art].chimney ? { chimney: { x: cx - (b.w - 0.3) / 4, y: h + rise * 0.75 + 0.7, z: cz - (b.d - 0.3) / 5 } } : {}),
  };
}

const heights = (floors: 1 | 2) => ({ h: floors === 2 ? 2.5 : 1.5, rise: floors === 2 ? 1.55 : 1.3 });
type Plot = { x: number; z: number; w: number; d: number; door: "east" | "south" };
/** Centro da porta a partir do meio da face: a mesma célula em que as pessoas param. */
const doorOffset = (b: Plot) => (b.door === "south" ? Math.floor(b.w / 2) + 0.5 - b.w / 2 : Math.floor(b.d / 2) + 0.5 - b.d / 2);

function wallFaces(b: Plot, floors: 1 | 2, look: Look, shut: boolean): THREE.MeshBasicMaterial[] {
  const w = b.w - 0.3, d = b.d - 0.3, { h } = heights(floors), south = b.door === "south", offset = doorOffset(b);
  const face = (length: number, door: number | null, shade: number) =>
    new THREE.MeshBasicMaterial({ map: wallTexture(length, h, floors, look.walls, door, shut), color: shade });
  const plain = flat(look.walls.beam);
  // Ordem das faces do cubo: +x, -x, topo, base, +z, -z. Na face +x, a textura corre de sul a norte.
  return [
    face(d, south ? null : 0.5 - offset / d, 0xffffff), face(d, null, 0xd8c8c8), plain, plain,
    face(w, south ? 0.5 + offset / w : null, 0xffffff), face(w, null, 0xd8c8c8),
  ];
}

/** Prédio de qualquer lugar: o lote, os andares e as cores. */
export function buildHouse(b: Plot, floors: 1 | 2, look: Look): THREE.Group {
  const group = new THREE.Group();
  const w = b.w - 0.3, d = b.d - 0.3;
  const { h, rise } = heights(floors);
  const south = b.door === "south";
  const offset = doorOffset(b);
  part(group, new THREE.BoxGeometry(w, h, d), wallFaces(b, floors, look, false), 0, h / 2, 0).name = "paredes";
  gableRoof(group, w, d, h, rise, look.roof, look.walls.base);

  if (look.chimney) {
    block(group, 0.42, 1.1, 0.42, "#a8a2b4", -w / 4, h + rise * 0.75, -d / 5);
    block(group, 0.56, 0.16, 0.56, "#6f6880", -w / 4, h + rise * 0.75 + 0.6, -d / 5);
  }
  if (look.awning) {
    const stripes = 6, width = w / stripes;
    for (let n = 0; n < stripes; n++) {
      const stripe = block(group, width, 0.07, 0.62, n % 2 ? "#fff6e0" : look.awning, -w / 2 + (n + 0.5) * width, 1.3, d / 2 + 0.3);
      stripe.rotation.x = 0.35;
    }
  }
  if (look.forge) {
    block(group, 0.66, 0.8, 0.1, "#6f6880", -w / 3, 0.42, d / 2 + 0.05);
    block(group, 0.4, 0.36, 0.06, "#ff8a1f", -w / 3, 0.36, d / 2 + 0.11);
    block(group, 0.2, 0.18, 0.04, "#ffe070", -w / 3, 0.3, d / 2 + 0.14);
  }
  if (look.sign) {
    const sign = flat(0xffffff);
    sign.map = signTexture(look.sign);
    if (look.awning) part(group, new THREE.BoxGeometry(0.1, 0.62, 0.62), sign, w / 2 + 0.08, 1.15, d / 2 - 0.45);
    else if (south) part(group, new THREE.BoxGeometry(0.62, 0.62, 0.1), sign, offset + 0.78, 1.25, d / 2 + 0.18);
    else part(group, new THREE.BoxGeometry(0.1, 0.62, 0.62), sign, w / 2 + 0.18, 1.25, offset + 0.78);
  }

  group.position.set(b.x + b.w / 2, 0, b.z + b.d / 2);
  return group;
}

/** Lâmina em pé, com o eixo de norte a sul. */
export function sawBlade(radius: number): THREE.Object3D {
  const blade = part(new THREE.Group(), new THREE.CylinderGeometry(radius, radius, 0.05, 14), flat("#e4eaf4"), 0, 0, 0);
  blade.removeFromParent();
  blade.rotation.x = Math.PI / 2;
  blade.name = "serra";
  return blade;
}

/** Serraria: galpão aberto, com a parede de tábuas ao fundo e a serra na bancada. */
export function pixelSawmill(p: Prop): THREE.Group {
  const group = new THREE.Group();
  group.name = "serraria-pixel";
  block(group, 2.9, 0.2, 1.9, "#b0a8b8", 0, 0.1, 0);
  for (let n = 0; n < 9; n++) block(group, 0.3, 1.3, 0.16, n % 2 ? "#c8843c" : "#b4702e", -1.2 + n * 0.3, 0.85, -0.82);
  for (const x of [-1.32, 0, 1.32]) block(group, 0.14, 1.5, 0.14, "#8a4e28", x, 0.95, 0.78);
  block(group, 1.5, 0.16, 0.6, "#e0a050", 0, 0.75, 0.1);
  for (const x of [-0.6, 0.6]) block(group, 0.12, 0.5, 0.5, "#6a3a20", x, 0.45, 0.1);
  const blade = sawBlade(0.36);
  blade.position.set(0.1, 0.92, 0.1);
  group.add(blade);
  gableRoof(group, 2.8, 1.8, 1.75, 0.85, "#b06838", "#c8843c");
  group.position.set(p.x + p.w / 2, 0, p.z + p.d / 2);
  return group;
}
