/**
 * A vila e o terreno novo dividem uma grade só, longe um do outro e sem
 * ligação a pé. A simulação da vila é a mesma de uma grade isolada.
 */
import { createGrid, setBlocked, type Grid, type Point } from "../sim/grid";
import { TRAVEL_TICKS } from "../sim/travel";
import { ARCHIVE_DOOR, ARCHIVE_X } from "./arquivo";
import { MAP_SIZE, seeded, TOWN_SIZE, WEST_ROAD, within, type Ground, type Village } from "./vila";

export type RegionId = "cedro" | "vau" | "arquivo" | "fora";

export interface Region {
  id: RegionId;
  name: string;
  /** Primeira coluna da região na grade comum. */
  x0: number;
  /** Lado do mapa dela. */
  size: number;
  /** Onde a estrada sai da região, e onde quem viaja para ela chega. */
  exit: Point;
}

const VAU_X = 148;
/** O Vau tem lugar para crescer; à volta do plano há mata, riacho, lago, campina e morro. */
export const VAU_SIZE = 96;
/** Canto do miolo do Vau, onde fica o plano, dentro do mapa dele. */
export const VAU_AT = 24;
/** Ponto do miolo, contado a partir do canto dele. */
const core = (x: number, z: number): Point => ({ x: x + VAU_AT, z: z + VAU_AT });
/** Os lugares distantes são desenhados aqui, fora da grade comum. */
export const FAR_X = 300;
/** Duas horas de jogo de estrada. */
const ROAD_TICKS = TRAVEL_TICKS;

export const REGIONS: Record<RegionId, Region> = {
  cedro: { id: "cedro", name: "Vila do Cedro", x0: 0, size: TOWN_SIZE, exit: { x: 0.5, z: WEST_ROAD } },
  arquivo: { id: "arquivo", name: "Salões de Pedra", x0: ARCHIVE_X, size: MAP_SIZE, exit: ARCHIVE_DOOR },
  vau: { id: "vau", name: "Vau das Pedras", x0: VAU_X, size: VAU_SIZE, exit: { x: VAU_X + VAU_SIZE - 0.5, z: VAU_AT + 16 } },
  fora: { id: "fora", name: "Longe de casa", x0: FAR_X, size: MAP_SIZE, exit: { x: -100, z: -100 } },
};

export const regionOf = (p: Point): Region => (p.x >= FAR_X ? REGIONS.fora : p.x >= ARCHIVE_X ? REGIONS.arquivo : p.x >= VAU_X ? REGIONS.vau : REGIONS.cedro);
/** A porta do Arquivo, no alto da clareira do Vau, e onde se para diante dela. */
export const ARCHIVE_GATE = { ...core(11, 7), w: 3, d: 1 };
export const GATE_ACCESS: Point = { x: VAU_X + VAU_AT + 12.5, z: VAU_AT + 8.5 };
export const otherRegion = (id: RegionId): Region => REGIONS[id === "cedro" ? "vau" : "cedro"];
/** Distância da saída em que a viagem pode começar. */
export const EXIT_REACH = 1.6;

export const FIELD_VAU = { ...core(9, 18), w: 3, d: 2 };
/** A horta de quem vive sozinho ali. */
export const GARDEN_VAU = { ...core(13, 18), w: 3, d: 2 };
/** Onde o herói guarda o que junta. */
export const RANCH_AT = { ...core(9, 14), w: 1, d: 1 };
/** Colunas dos trechos da estrada, da clareira para oeste. */
export const ROAD_SPOTS = [6, 4, 2, 0].map((x) => core(x, 15));
/** Onde a caravana encosta, ao lado da estrada. */
export const CARAVAN = { ...core(17, 17), w: 2, d: 1 };
/** A boca da mina, na mata ao sul da clareira. */
export const MINE_VAU = { ...core(12, 22), w: 3, d: 1 };
/** Onde um prefeito ergueria a própria casa. */
export const HOUSE_LOT = { ...core(20, 18), w: 3, d: 2 };
/** Lotes que o jogador não ocupa. */
export const RESERVED = [{ ...core(0, 15), w: 8, d: 3 }, { x: HOUSE_LOT.x - 1, z: HOUSE_LOT.z - 1, w: HOUSE_LOT.w + 2, d: HOUSE_LOT.d + 2 }, GARDEN_VAU];

/** O riacho a oeste: primeira coluna de água em cada linha. Deságua no lago. */
export const streamAt = (z: number) => Math.round(13 + Math.sin(z / 7) * 3);
export const LAKE_VAU = { x: 17, z: 77, rx: 11, rz: 9 };
/** O vau que dá nome ao lugar: pedras rasas por onde se atravessa a pé. */
export const FORD = { z: 39, d: 2 };
/** Campina aberta, onde os bichos pastam. */
export const MEADOW = { x: 77, z: 70, rx: 15, rz: 13 };
const HILL_VAU = { x: 79, z: 13, rx: 13, rz: 10 };
/** Matas fechadas em volta do miolo. */
const DEEP = [{ x: 42, z: 9, rx: 26, rz: 12 }, { x: 48, z: 84, rx: 18, rz: 12 }, { x: 84, z: 50, rx: 11, rz: 8 }, { x: 5, z: 22, rx: 9, rz: 20 }, { x: 4, z: 58, rx: 8, rz: 14 }];

/** O terreno ainda vazio: estrada a leste, uma clareira e mata. Coordenadas próprias. */
export function createValley(): Village {
  const grid = createGrid(VAU_SIZE, VAU_SIZE);
  const ground: Ground[] = new Array<Ground>(VAU_SIZE * VAU_SIZE).fill("grass");
  const paint = (x: number, z: number, w: number, d: number, kind: Ground) => {
    for (let j = z; j < z + d; j++) for (let i = x; i < x + w; i++) ground[j * VAU_SIZE + i] = kind;
  };
  paint(VAU_AT + 14, VAU_AT + 15, VAU_SIZE - VAU_AT - 14, 2, "road");
  const clearing = { ...core(8, 10), w: 9, d: 11 };
  paint(clearing.x, clearing.z, clearing.w, clearing.d, "clearing");
  paint(clearing.w + clearing.x - 3, VAU_AT + 15, 3, 2, "road");
  // Picada a calçar e o lote da casa, sem mata.
  for (const r of RESERVED) paint(r.x, r.z, r.w, r.d, "clearing");

  for (let z = 0; z < VAU_SIZE; z++) {
    if (z < LAKE_VAU.z) paint(streamAt(z), z, 2, 1, "water");
    for (let x = 0; x < VAU_SIZE; x++) {
      if (within(LAKE_VAU, x, z) > 0) paint(x, z, 1, 1, "water");
      if (within(HILL_VAU, x, z) > 0) paint(x, z, 1, 1, "rock");
    }
  }
  for (let z = FORD.z; z < FORD.z + FORD.d; z++) paint(streamAt(z) - 1, z, 4, 1, "sand");
  ground.forEach((kind, n) => {
    if (kind === "water" || kind === "rock") grid.blocked[n] = 1;
  });

  const random = seeded(23);
  const trees: Village["trees"] = [];
  for (let j = 0; j < VAU_SIZE; j++) {
    for (let i = 0; i < VAU_SIZE; i++) {
      const roll = random();
      const variant = Math.floor(random() * 4);
      let open = false;
      for (let b = j - 1; b <= j + 1; b++) {
        for (let a = i - 1; a <= i + 1; a++) {
          if (a >= 0 && b >= 0 && a < VAU_SIZE && b < VAU_SIZE && ground[b * VAU_SIZE + a] !== "grass") open = true;
        }
      }
      // Em volta da mina não nasce mata.
      if (i >= MINE_VAU.x - 2 && i < MINE_VAU.x + MINE_VAU.w + 2 && j >= MINE_VAU.z - 1 && j <= MINE_VAU.z + 1) open = true;
      // A porta do Arquivo fica numa clareira própria.
      if (i >= ARCHIVE_GATE.x - 1 && i < ARCHIVE_GATE.x + ARCHIVE_GATE.w + 1 && j >= ARCHIVE_GATE.z - 1 && j <= ARCHIVE_GATE.z + 3) open = true;
      if (open) continue;
      const edge = Math.min(i, j, VAU_SIZE - 1 - i, VAU_SIZE - 1 - j);
      const deep = Math.max(...DEEP.map((o) => within(o, i, j)));
      const chance = edge < 3 ? 0.65 : within(MEADOW, i, j) > 0 ? 0.025 : deep > 0 ? 0.16 + deep * 0.45 : 0.12;
      if (roll < chance) {
        trees.push({ x: i, z: j, variant });
        setBlocked(grid, i, j, true);
      }
    }
  }
  paint(FIELD_VAU.x, FIELD_VAU.z, FIELD_VAU.w, FIELD_VAU.d, "field");
  const props: Village["props"] = [
    { kind: "logs", ...core(9, 11), w: 1, d: 2 },
    { kind: "barrel", ...RANCH_AT },
    { kind: "mine", ...MINE_VAU },
    { kind: "gate", ...ARCHIVE_GATE },
  ];
  // A porta não bloqueia: uma partida salva pode ter o herói naquele chão.
  for (const p of props.filter((q) => q.kind !== "gate")) {
    for (let j = p.z; j < p.z + p.d; j++) for (let i = p.x; i < p.x + p.w; i++) setBlocked(grid, i, j, true);
  }
  return { grid, ground, buildings: [], props, trees, spawn: { x: VAU_SIZE - 0.5, z: VAU_AT + 16 }, clearing };
}

/** Junta as duas regiões numa grade; o que fica entre elas é intransponível. */
export function worldGrid(village: Grid, valley: Grid, archive?: Grid): Grid {
  const grid = createGrid(archive ? ARCHIVE_X + archive.width : VAU_X + valley.width, village.depth);
  grid.blocked.fill(1);
  const parts: [Grid, number][] = [[village, 0], [valley, VAU_X], ...(archive ? [[archive, ARCHIVE_X] as [Grid, number]] : [])];
  for (const [from, x0] of parts) {
    for (let z = 0; z < from.depth; z++) for (let i = 0; i < from.width; i++) setBlocked(grid, x0 + i, z, !!from.blocked[z * from.width + i]);
  }
  grid.road = {
    ends: [REGIONS.cedro.exit, REGIONS.vau.exit], split: VAU_X, ticks: ROAD_TICKS,
    land: [[0, village.width], [VAU_X, VAU_X + valley.width]],
  };
  return grid;
}
