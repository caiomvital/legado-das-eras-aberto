import { createGrid, inBounds, setBlocked, type Grid, type Point } from "../sim/grid";

/** Lado dos mapas pequenos: Vau, Salões de Pedra, campos, cidades e bairros. */
export const MAP_SIZE = 32;
/** Lado do mapa da Vila do Cedro. */
export const TOWN_SIZE = 96;
/** Canto do núcleo da vila dentro do mapa dela. */
export const TOWN_AT = 32;
/** Ponto do núcleo da vila, contado a partir do canto dele. */
export const town = (x: number, z: number): Point => ({ x: x + TOWN_AT, z: z + TOWN_AT });
const settled = <T extends { x: number; z: number }>(list: T[]): T[] => list.map((o) => ({ ...o, ...town(o.x, o.z) }));

export type Ground = "grass" | "road" | "plaza" | "water" | "bridge" | "clearing" | "field" | "sand" | "stone" | "snow" | "ice" | "mud" | "rock" | "dune" | "carpet";

export interface Building {
  id: "estalagem" | "padaria" | "ferraria" | "casa" | "pesqueiro" | "restaurante" | "marcenaria" | "acougue" | "curtume" | "fundicao" | "estabulo" | "adega";
  name: string;
  x: number;
  z: number;
  w: number;
  d: number;
  /** Face da porta. Só +x e +z ficam visíveis na câmera inicial. */
  door: "east" | "south";
  /** Altura do volume clicável. Modelos novos devem caber nele e na base w × d. */
  height: number;
}

export type PropKind = "well" | "stall" | "barrel" | "crate" | "fence" | "bench" | "lamp" | "rock" | "logs" | "serraria" | "mine" | "wall" | "gate" | "coop" | "sty" | "vines";

export interface Prop {
  kind: PropKind;
  x: number;
  z: number;
  w: number;
  d: number;
}

export interface Village {
  grid: Grid;
  ground: Ground[];
  buildings: Building[];
  props: Prop[];
  trees: { x: number; z: number; variant: number }[];
  /** Lugares onde uma muda pode vir a crescer. */
  groves?: { x: number; z: number; variant: number }[];
  spawn: Point;
  clearing: { x: number; z: number; w: number; d: number };
  /** Pontes: retângulos de chão "bridge". */
  bridges?: { x: number; z: number; w: number; d: number }[];
  /** Interior escuro, sem mata em volta. */
  dark?: boolean;
}

/** O rio em cada linha: primeira coluna de água e largura. Junto à vila ele é estreito. */
export function riverAt(z: number): { x: number; w: number } {
  const core = z - TOWN_AT;
  if (core >= 0 && core < 32) return { x: TOWN_AT + (core < 20 ? 23 : 24), w: 2 };
  if (core < 0) return { x: Math.round(55 + Math.sin((z - 31) / 6) * 3.4), w: z < 27 ? 3 : 2 };
  return { x: Math.round(52 + Math.max(0, 1 - (z - 64) / 8) * 4 + Math.sin((z - 64) / 7) * 2.6), w: z > 67 ? 3 : 2 };
}

/** O lago ao sul, atravessado pelo rio. */
export const LAKE = { x: 62, z: 80, rx: 11, rz: 8 };
/** O morro de pedra, a nordeste, e a pedreira aberta na encosta. */
export const HILL = { x: 81, z: 15, rx: 14, rz: 12 };
export const QUARRY = { x: 74, z: 20, w: 7, d: 5 };
/** Matas: no miolo são fechadas e rareiam para a borda. */
const WOODS = [
  { x: 21, z: 57, rx: 14, rz: 13 }, { x: 15, z: 18, rx: 15, rz: 14 }, { x: 37, z: 10, rx: 7, rz: 8 },
  { x: 74, z: 40, rx: 11, rz: 9 }, { x: 86, z: 62, rx: 11, rz: 15 }, { x: 12, z: 86, rx: 12, rz: 8 }, { x: 34, z: 90, rx: 8, rz: 5 },
];
/** De 0, fora, a 1, no centro. */
export const within = (o: { x: number; z: number; rx: number; rz: number }, x: number, z: number) =>
  Math.max(0, 1 - Math.hypot((x - o.x) / o.rx, (z - o.z) / o.rz));

const BRIDGES = [{ x: riverAt(47).x, z: 47, w: 2, d: 2 }, { x: riverAt(18).x, z: 18, w: 3, d: 2 }];

export const BUILDINGS: Building[] = settled<Building>([
  { id: "estalagem", name: "Estalagem", x: 6, z: 6, w: 5, d: 3, door: "south", height: 3.35 },
  { id: "padaria", name: "Padaria", x: 16, z: 8, w: 4, d: 3, door: "south", height: 2.25 },
  { id: "ferraria", name: "Ferraria", x: 4, z: 11, w: 3, d: 3, door: "east", height: 2.25 },
  { id: "casa", name: "Casa", x: 11, z: 24, w: 3, d: 3, door: "east", height: 2.25 },
  { id: "restaurante", name: "Restaurante", x: 16, z: 2, w: 4, d: 3, door: "south", height: 2.6 },
  { id: "marcenaria", name: "Marcenaria", x: 18, z: 29, w: 3, d: 2, door: "south", height: 2.4 },
  { id: "acougue", name: "Açougue", x: 17, z: 33, w: 4, d: 3, door: "south", height: 2.4 },
  { id: "curtume", name: "Curtume", x: 18, z: 38, w: 3, d: 2, door: "south", height: 2.4 },
  { id: "fundicao", name: "Fundição", x: 29, z: 5, w: 3, d: 3, door: "south", height: 2.4 },
  { id: "estabulo", name: "Estábulo", x: 29, z: 11, w: 3, d: 3, door: "south", height: 2.4 },
  { id: "adega", name: "Adega", x: 29, z: 18, w: 3, d: 2, door: "south", height: 2.4 },
  { id: "pesqueiro", name: "Cabana do pescador", x: 17, z: 45, w: 3, d: 2, door: "south", height: 2.25 },
]);

/** As fileiras do vinhedo, com passagem entre elas. */
const VINES = [22, 24, 26].map((z) => ({ x: 28, z, w: 6, d: 1 }));

const PROPS: Prop[] = settled<Prop>([
  { kind: "well", x: 13, z: 12, w: 2, d: 2 },
  { kind: "stall", x: 9, z: 18, w: 2, d: 1 },
  { kind: "barrel", x: 6, z: 14, w: 1, d: 1 },
  { kind: "crate", x: 20, z: 10, w: 1, d: 1 },
  { kind: "barrel", x: 11, z: 8, w: 1, d: 1 },
  { kind: "bench", x: 17, z: 19, w: 1, d: 1 },
  { kind: "lamp", x: 9, z: 12, w: 1, d: 1 },
  { kind: "lamp", x: 18, z: 12, w: 1, d: 1 },
  { kind: "lamp", x: 21, z: 19, w: 1, d: 1 },
  { kind: "logs", x: 1, z: 22, w: 1, d: 2 },
  { kind: "serraria", x: 20, z: 24, w: 3, d: 2 },
  { kind: "coop", x: 11, z: 27, w: 1, d: 1 },
  { kind: "mine", x: QUARRY.x + 2 - TOWN_AT, z: QUARRY.z + 1 - TOWN_AT, w: 3, d: 2 },
  ...VINES.map((r) => ({ kind: "vines" as const, ...r })),
  { kind: "sty", x: 9, z: 34, w: 5, d: 4 },
  { kind: "fence", x: 2, z: 28, w: 7, d: 1 },
  { kind: "fence", x: 18, z: 23, w: 1, d: 1 },
  { kind: "rock", x: 26, z: 9, w: 1, d: 1 },
  { kind: "rock", x: 27, z: 22, w: 1, d: 1 },
]);

/** Da margem, junto à cabana, e para onde se lança a linha. */
export const FISHING = [{ spot: town(19.5, 48.5), tree: town(21.5, 48.5) }, { spot: town(19.5, 49.5), tree: town(21.5, 50) }];

export const CLEARING = { ...town(2, 20), w: 6, d: 7 };
/** Roça de trigo: pode ser atravessada, mas não recebe obra nem árvore. */
export const FIELD = { ...town(10, 29), w: 4, d: 4 };
/** O pasto dos cavalos, ao lado do estábulo. */
export const PADDOCK = { ...town(33, 8), w: 5, d: 7 };
/** O terreno do vinhedo, com as fileiras dentro. */
export const VINEYARD = { ...town(27, 21), w: 8, d: 7 };

function rect(x: number, z: number, w: number, d: number, visit: (i: number, j: number) => void) {
  for (let j = z; j < z + d; j++) for (let i = x; i < x + w; i++) visit(i, j);
}

/** Célula em frente à porta. */
export function doorCell(b: Building): Point {
  return b.door === "south"
    ? { x: b.x + Math.floor(b.w / 2) + 0.5, z: b.z + b.d + 0.5 }
    : { x: b.x + b.w + 0.5, z: b.z + Math.floor(b.d / 2) + 0.5 };
}

/** Sequência determinística para decoração. */
export function seeded(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function createVillage(): Village {
  const size = TOWN_SIZE;
  const grid = createGrid(size, size);
  const ground: Ground[] = new Array<Ground>(size * size).fill("grass");
  const paint = (x: number, z: number, w: number, d: number, kind: Ground) =>
    rect(x, z, w, d, (i, j) => {
      if (inBounds(grid, i, j)) ground[j * size + i] = kind;
    });
  /** O mesmo, contado do canto do núcleo. */
  const core = (x: number, z: number, w: number, d: number, kind: Ground) => paint(x + TOWN_AT, z + TOWN_AT, w, d, kind);

  // Estradas que cruzam o mapa: por elas chega quem vem de fora.
  paint(0, 47, size, 2, "road");
  paint(46, 0, 2, 43, "road");
  paint(47, 53, 2, size - 53, "road");
  // Do norte à pedreira, pela segunda ponte, e da trilha ao morro.
  paint(48, 18, 28, 2, "road");
  paint(58, 20, 2, 27, "road");
  // Aos campos do sudoeste e ao lago.
  paint(20, 74, 27, 1, "road");
  paint(49, 80, 3, 1, "road");
  core(10, 11, 9, 10, "plaza");
  core(4, 17, 2, 3, "road"); // acesso à clareira
  core(6, 9, 10, 2, "road");
  core(10, 10, 9, 1, "road"); // frente da estalagem e padaria
  core(7, 11, 3, 5, "road"); // porta da ferraria
  core(14, 25, 1, 1, "road"); // porta da casa
  core(16, 5, 4, 1, "road"); // porta do restaurante
  core(17, 31, 4, 1, "road"); // porta da marcenaria
  core(17, 26, 6, 1, "road"); // acesso à serraria
  core(17, 36, 4, 1, "road"); // porta do açougue
  core(17, 40, 4, 1, "road"); // porta do curtume
  core(9, 34, 5, 4, "clearing"); // chiqueiro
  core(28, 8, 5, 1, "road"); // porta da fundição
  core(28, 14, 5, 1, "road"); // porta do estábulo
  core(27, 17, 1, 4, "road"); // desce à adega
  core(27, 20, 6, 1, "road"); // porta da adega
  paint(PADDOCK.x, PADDOCK.z, PADDOCK.w, PADDOCK.d, "clearing");
  paint(VINEYARD.x, VINEYARD.z, VINEYARD.w, VINEYARD.d, "clearing");
  paint(CLEARING.x, CLEARING.z, CLEARING.w, CLEARING.d, "clearing");
  paint(FIELD.x, FIELD.z, FIELD.w, FIELD.d, "field");

  // O morro bloqueia a passagem; a pedreira é o recorte aberto nele.
  rect(0, 0, size, size, (i, j) => {
    if (within(HILL, i, j) > 0 && ground[j * size + i] === "grass") {
      ground[j * size + i] = "rock";
      setBlocked(grid, i, j, true);
    }
  });
  paint(QUARRY.x, QUARRY.z, QUARRY.w, QUARRY.d, "stone");
  rect(QUARRY.x, QUARRY.z, QUARRY.w, QUARRY.d, (i, j) => setBlocked(grid, i, j, false));

  for (let z = 0; z < size; z++) {
    const { x, w } = riverAt(z);
    paint(x, z, w, 1, "water");
  }
  rect(0, 0, size, size, (i, j) => {
    if (within(LAKE, i, j) > 0) ground[j * size + i] = "water";
  });
  for (const b of BRIDGES) rect(b.x - 1, b.z, b.w + 2, b.d, (i, j) => {
    if (ground[j * size + i] === "water") ground[j * size + i] = "bridge";
  });
  ground.forEach((kind, n) => {
    if (kind === "water") grid.blocked[n] = 1;
  });

  for (const item of [...BUILDINGS, ...PROPS]) {
    // No chiqueiro só a cerca barra: os porcos andam lá dentro.
    const pen = "kind" in item && item.kind === "sty";
    rect(item.x, item.z, item.w, item.d, (i, j) => {
      if (!pen || i === item.x || j === item.z || i === item.x + item.w - 1 || j === item.z + item.d - 1) setBlocked(grid, i, j, true);
    });
  }

  const random = seeded(7);
  const trees: Village["trees"] = [];
  const spawn = town(14.5, 17.5);
  for (let j = 0; j < size; j++) {
    for (let i = 0; i < size; i++) {
      const roll = random();
      const variant = Math.floor(random() * 4);
      if (ground[j * size + i] !== "grass" || grid.blocked[j * size + i]) continue;
      // Margem de uma célula livre ao redor de ruas, água e construções.
      let crowded = false;
      rect(i - 1, j - 1, 3, 3, (a, b) => {
        if (inBounds(grid, a, b) && !["grass", "rock"].includes(ground[b * size + a]!)) crowded = true;
      });
      const nearBuilding = BUILDINGS.some(
        (b) => i >= b.x - 1 && i <= b.x + b.w + 1 && j >= b.z - 1 && j <= b.z + b.d + 1,
      );
      if (crowded || nearBuilding) continue;
      const inTown = i >= TOWN_AT + 2 && i < TOWN_AT + 30 && j >= TOWN_AT && j < TOWN_AT + 32;
      const wood = Math.max(...WOODS.map((o) => within(o, i, j)));
      const edge = Math.min(i, j, size - 1 - i, size - 1 - j);
      // Em volta da vila a mata fecha; dentro dela há poucas árvores, e nenhuma junto às pontes.
      const away = Math.hypot((i - 47) / 21, (j - 48) / 23);
      const ring = away > 1 && away < 1.45;
      if (BRIDGES.some((b) => i >= b.x - 4 && i < b.x + b.w + 4 && j >= b.z - 4 && j < b.z + b.d + 5)) continue;
      // Nem copa na frente da roça, que esconderia os canteiros.
      if (i >= FIELD.x - 1 && i < FIELD.x + FIELD.w + 5 && j >= FIELD.z - 1 && j < FIELD.z + FIELD.d + 5) continue;
      if (i >= PADDOCK.x && i < PADDOCK.x + PADDOCK.w + 4 && j >= PADDOCK.z - 1 && j < PADDOCK.z + PADDOCK.d + 4) continue;
      if (i >= VINEYARD.x - 1 && i < VINEYARD.x + VINEYARD.w + 4 && j >= VINEYARD.z - 1 && j < VINEYARD.z + VINEYARD.d + 4) continue;
      const chance = edge < 2 ? 0.6 : wood > 0 ? 0.22 + wood * 0.5 : ring ? 0.55 : away < 1 ? (inTown ? 0.035 : 0.06) : 0.08;
      if (roll < chance) {
        trees.push({ x: i, z: j, variant });
        setBlocked(grid, i, j, true);
      }
    }
  }

  return { grid, ground, buildings: BUILDINGS, props: PROPS, trees, spawn, clearing: CLEARING, bridges: BRIDGES };
}
