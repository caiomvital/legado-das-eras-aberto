import { createGrid, inBounds, setBlocked, type Grid, type Point } from "../sim/grid";

/** Lado dos mapas pequenos: Vau, Salões de Pedra, campos, cidades e bairros. */
export const MAP_SIZE = 32;
/** Lado do mapa da Vila do Cedro. */
export const TOWN_SIZE = 144;
/** Arredores já abertos, com lado e canto; em volta deles a mata é fechada, à espera da cidade. */
const OPEN = { x: 36, z: 24, size: 96 };
/** Canto do núcleo da vila dentro do mapa dela. */
export const TOWN_AT: Point = { x: OPEN.x + 32, z: OPEN.z + 32 };
/** Ponto do núcleo da vila, contado a partir do canto dele. */
export const town = (x: number, z: number): Point => ({ x: x + TOWN_AT.x, z: z + TOWN_AT.z });
/** O mesmo, contado do canto dos arredores. */
const around = <T extends Point>(o: T): T => ({ ...o, x: o.x + OPEN.x, z: o.z + OPEN.z });
const settled = <T extends { x: number; z: number }>(list: T[]): T[] => list.map((o) => ({ ...o, ...town(o.x, o.z) }));

export type Ground = "grass" | "road" | "plaza" | "water" | "bridge" | "clearing" | "field" | "sand" | "stone" | "snow" | "ice" | "mud" | "rock" | "dune" | "carpet";

export type BuildingArt = "estalagem" | "padaria" | "ferraria" | "casa" | "pesqueiro" | "restaurante" | "marcenaria" | "acougue" | "curtume" | "fundicao" | "estabulo" | "adega";

export interface Building {
  id: string;
  /** Desenho usado. As casas dividem o mesmo, em cores diferentes. */
  art: BuildingArt;
  /** Cor do telhado, entre as da arte. */
  tone?: number;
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
export function riverAt(row: number): { x: number; w: number } {
  const core = row - TOWN_AT.z, z = row - OPEN.z;
  if (core >= 0 && core < 32) return { x: TOWN_AT.x + (core < 20 ? 23 : 24), w: 2 };
  if (core < 0) return { x: OPEN.x + Math.round(55 + Math.sin((z - 31) / 6) * 3.4), w: z < 27 ? 3 : 2 };
  return { x: OPEN.x + Math.round(52 + Math.max(0, 1 - (z - 64) / 8) * 4 + Math.sin((z - 64) / 7) * 2.6), w: z > 67 ? 3 : 2 };
}

/** O lago ao sul, atravessado pelo rio. */
export const LAKE = around({ x: 62, z: 80, rx: 11, rz: 8 });
/** O morro de pedra, a nordeste, e a pedreira aberta na encosta. */
export const HILL = around({ x: 81, z: 15, rx: 14, rz: 12 });
export const QUARRY = around({ x: 74, z: 20, w: 7, d: 5 });
/** Linha da estrada que cruza a vila de leste a oeste. */
export const WEST_ROAD = OPEN.z + 48;
/** Matas: no miolo são fechadas e rareiam para a borda. */
const WOODS = [
  { x: 21, z: 57, rx: 14, rz: 13 }, { x: 15, z: 18, rx: 15, rz: 14 }, { x: 37, z: 10, rx: 7, rz: 8 },
  { x: 74, z: 40, rx: 11, rz: 9 }, { x: 86, z: 62, rx: 11, rz: 15 }, { x: 12, z: 86, rx: 12, rz: 8 }, { x: 34, z: 90, rx: 8, rz: 5 },
].map(around);
/** De 0, fora, a 1, no centro. */
export const within = (o: { x: number; z: number; rx: number; rz: number }, x: number, z: number) =>
  Math.max(0, 1 - Math.hypot((x - o.x) / o.rx, (z - o.z) / o.rz));

const BRIDGES = [[47, 2], [18, 3]].map(([z, w]) => ({ x: riverAt(z! + OPEN.z).x, z: z! + OPEN.z, w: w!, d: 2 }));

/** As casas do bairro: dono, nome e canto do lote. As de leste ficam com quem trabalha mais longe ou abre mais cedo. */
const HOMES: [resident: string, name: string, x: number, z: number][] = [
  ["ivo", "Ivo", -16, 27], ["selma", "Selma", -3, 27], ["gilda", "Gilda", 10, 27],
  ["marta", "Marta", -10, 40], ["nilo", "Nilo", 3, 40], ["tome", "Tomé", 16, 40], ["olivia", "Olívia", 29, 40],
  ["dirce", "Dirce", -16, 53], ["lauro", "Lauro", -3, 53], ["lia", "Lia", 10, 53], ["rosa", "Rosa", 23, 53],
  ["braulio", "Bráulio", -10, 66], ["otilia", "Otília", 16, 66], ["zeca", "Zeca", 29, 66],
];
/** O bairro de moradia, a oeste da praça. O canto junto ao terreno do governo fica de fora. */
export const DISTRICT = [{ x: -20, z: 23, w: 41, d: 13 }, { x: -20, z: 36, w: 54, d: 37 }].map(around);
export const inDistrict = (p: Point) => DISTRICT.some((r) => p.x >= r.x && p.x < r.x + r.w && p.z >= r.z && p.z < r.z + r.d);
/** O largo no meio dele, com a árvore velha. */
const SQUARE = around({ x: 23, z: 41, w: 4, d: 3 });
/** Lote da casa do herói e os que vão à venda, na segunda leva de casas. */
export const HERO_LOT = around({ x: 3, z: 66, w: 3, d: 3 });
export const FREE_LOTS = [-10, 3, 16, 29].map((x) => around({ x, z: 14, w: 3, d: 3 }));
/** Árvores na divisa de cada terreno, à direita da casa, e a cerca da frente: dão privacidade sem tapar as portas. */
const YARDS = [...HOMES.map(([, , x, z]) => ({ x, z })), { x: 3, z: 66 }];
const HEDGES = YARDS.filter(({ x }) => x !== 29 && x !== 16).concat({ x: 16, z: 66 }).flatMap(({ x, z }) => [-2, 0, 2, 4].map((k) => around({ x: x + 7, z: z + k })));
const YARD_FENCES = YARDS.map(({ x, z }) => around({ kind: "fence" as const, x: x - 2, z: z + 4, w: 5, d: 1 }));
/** Terras guardadas para a vila crescer. Nada se constrói ali por enquanto. */
export const FUTURE = {
  governo: around({ x: 22, z: 24, w: 15, d: 12 }),
  moradia: around({ x: -12, z: 6, w: 53, d: 15 }),
  quartel: around({ x: -20, z: 78, w: 17, d: 11 }),
  mercado: around({ x: 0, z: 75, w: 20, d: 13 }),
  oficios: around({ x: 64, z: 58, w: 20, d: 14 }),
  /** Traçado da muralha: a linha externa, com os portões nas estradas. */
  muralha: around({ x: -24, z: 2, w: 111, d: 91 }),
};
/** Bosque de corte, ao sul do pátio: o lenhador só colhe aqui, e replanta. Não há cerca nem placa. */
export const WOODLOT = around({ x: 24, z: 74, w: 20, d: 14 });
/** Onde o jogador ainda não pode construir na Vila do Cedro. */
export const RESERVED_TOWN = [WOODLOT, ...DISTRICT, FUTURE.governo, FUTURE.moradia, FUTURE.quartel, FUTURE.mercado, FUTURE.oficios];
/** Casa de quem mora no bairro. */
export const homeOf = (resident: string): Building => BUILDINGS.find((b) => b.id === `morada_${resident}`)!;

const TOWN_BUILDINGS: Omit<Building, "art">[] = settled<Omit<Building, "art">>([
  { id: "estalagem", name: "Estalagem", x: 6, z: 6, w: 5, d: 3, door: "south", height: 3.35 },
  { id: "padaria", name: "Padaria", x: 16, z: 8, w: 4, d: 3, door: "south", height: 2.25 },
  { id: "ferraria", name: "Ferraria", x: 4, z: 11, w: 3, d: 3, door: "east", height: 2.25 },
  { id: "casa", name: "Casa de Bento e Dora", x: 11, z: 24, w: 3, d: 3, door: "east", height: 2.25 },
  { id: "restaurante", name: "Restaurante", x: 16, z: 2, w: 4, d: 3, door: "south", height: 2.6 },
  { id: "marcenaria", name: "Marcenaria", x: 18, z: 29, w: 3, d: 2, door: "south", height: 2.4 },
  { id: "acougue", name: "Açougue", x: 17, z: 33, w: 4, d: 3, door: "south", height: 2.4 },
  { id: "curtume", name: "Curtume", x: 18, z: 38, w: 3, d: 2, door: "south", height: 2.4 },
  { id: "fundicao", name: "Fundição", x: 29, z: 5, w: 3, d: 3, door: "south", height: 2.4 },
  { id: "estabulo", name: "Estábulo", x: 29, z: 11, w: 3, d: 3, door: "south", height: 2.4 },
  { id: "adega", name: "Adega", x: 29, z: 18, w: 3, d: 2, door: "south", height: 2.4 },
  { id: "pesqueiro", name: "Cabana do pescador", x: 17, z: 45, w: 3, d: 2, door: "south", height: 2.25 },
]);
export const BUILDINGS: Building[] = [
  ...TOWN_BUILDINGS.map((b) => ({ ...b, art: b.id as BuildingArt })),
  ...HOMES.map(([resident, name, x, z], n) => ({ id: `morada_${resident}`, name: `Casa de ${name}`, art: "casa" as const, tone: (n * 2 + Math.floor(n / 6)) % 5, ...around({ x, z }), w: 3, d: 3, door: "east" as const, height: 2.25 })),
];

/** As fileiras do vinhedo, com passagem entre elas. */
const VINES = [22, 24, 26].map((z) => ({ x: 28, z, w: 6, d: 1 }));

const PROPS: Prop[] = [...settled<Prop>([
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
  { kind: "mine", x: QUARRY.x + 2 - TOWN_AT.x, z: QUARRY.z + 1 - TOWN_AT.z, w: 3, d: 2 },
  ...VINES.map((r) => ({ kind: "vines" as const, ...r })),
  { kind: "sty", x: 9, z: 34, w: 5, d: 4 },
  { kind: "fence", x: 2, z: 28, w: 7, d: 1 },
  { kind: "fence", x: 18, z: 23, w: 1, d: 1 },
  { kind: "rock", x: 26, z: 9, w: 1, d: 1 },
  { kind: "rock", x: 27, z: 22, w: 1, d: 1 },
]), ...YARD_FENCES, ...[
  { kind: "bench" as const, x: 23, z: 43, w: 1, d: 1 },
  { kind: "bench" as const, x: 26, z: 43, w: 1, d: 1 },
  ...[-5, 9, 22].map((x) => ({ kind: "lamp" as const, x, z: 46, w: 1, d: 1 })),
  ...[-13, 0, 15].map((x) => ({ kind: "lamp" as const, x, z: 60, w: 1, d: 1 })),
  ...[-10, 5].map((x) => ({ kind: "lamp" as const, x, z: 33, w: 1, d: 1 })),
  { kind: "well" as const, x: 24, z: 62, w: 2, d: 2 },
].map(around)];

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
  /** O mesmo, contado do canto do núcleo e do canto dos arredores. */
  const core = (x: number, z: number, w: number, d: number, kind: Ground) => paint(x + TOWN_AT.x, z + TOWN_AT.z, w, d, kind);
  const near = (x: number, z: number, w: number, d: number, kind: Ground) => paint(x + OPEN.x, z + OPEN.z, w, d, kind);

  // Estradas que cruzam o mapa: por elas chega quem vem de fora.
  paint(0, OPEN.z + 47, size, 2, "road");
  paint(OPEN.x + 46, 0, 2, OPEN.z + 43, "road");
  paint(OPEN.x + 47, OPEN.z + 53, 2, size - OPEN.z - 53, "road");
  // Do norte à pedreira, pela segunda ponte, e da trilha ao morro.
  near(48, 18, 28, 2, "road");
  near(58, 20, 2, 27, "road");
  // Aos campos do sudoeste e ao lago.
  near(20, 74, 27, 1, "road");
  near(49, 80, 3, 1, "road");
  // O bairro: a rua de trás e a travessa que a liga à estrada.
  near(-18, 61, 51, 1, "road");
  near(-18, 34, 39, 1, "road");
  near(20, 34, 1, 13, "road");
  near(20, 49, 1, 12, "road");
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
  /** O bairro e a faixa à frente dele, de onde a copa taparia a rua de trás. */
  const front = DISTRICT[1]!, lived = [...DISTRICT, { ...front, w: front.w + 5, d: front.d + 5 }];
  const inside = (r: { x: number; z: number; w: number; d: number }, i: number, j: number) => i >= r.x && i < r.x + r.w && j >= r.z && j < r.z + r.d;
  for (let v = 0; v < OPEN.size; v++) {
    for (let u = 0; u < OPEN.size; u++) {
      const i = u + OPEN.x, j = v + OPEN.z;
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
      if (inside(WOODLOT, i, j)) {
        // Plantado em fileiras desencontradas, com passagem para o lenhador.
        if ((i - WOODLOT.x) % 3 === (j % 4 ? 1 : 0) && j % 2 === 0) {
          trees.push({ x: i, z: j, variant });
          setBlocked(grid, i, j, true);
        }
        continue;
      }
      if (lived.some((r) => inside(r, i, j))) continue;
      const inTown = i >= TOWN_AT.x + 2 && i < TOWN_AT.x + 30 && j >= TOWN_AT.z && j < TOWN_AT.z + 32;
      const wood = Math.max(...WOODS.map((o) => within(o, i, j)));
      const edge = Math.min(u, v, OPEN.size - 1 - u, OPEN.size - 1 - v);
      // Em volta da vila a mata fecha; dentro dela há poucas árvores, e nenhuma junto às pontes.
      const away = Math.hypot((u - 47) / 21, (v - 48) / 23);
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
  // A árvore velha do largo, as das divisas e a mata fechada em volta dos arredores.
  const wild = seeded(31), hedges = new Set(HEDGES.map((t) => `${t.x},${t.z}`));
  for (let j = 0; j < size; j++) {
    for (let i = 0; i < size; i++) {
      const roll = wild(), variant = Math.floor(wild() * 4);
      const old = (i === SQUARE.x + 1 && j === SQUARE.z + 1) || hedges.has(`${i},${j}`);
      const far = i < OPEN.x || j < OPEN.z || i >= OPEN.x + OPEN.size || j >= OPEN.z + OPEN.size;
      if (!old && (!far || roll > 0.5 || lived.some((r) => inside(r, i, j)))) continue;
      let open = grid.blocked[j * size + i] === 1;
      rect(i - 1, j - 1, 3, 3, (a, b) => {
        if (inBounds(grid, a, b) && ground[b * size + a] !== "grass") open = true;
      });
      // A copa cresce para o fundo da tela: à frente da estrada fica uma faixa livre.
      if (!old) for (let k = 2; k <= 4; k++) if ([[0, k], [k, 0], [k, k]].some(([a, b]) => ["road", "bridge"].includes(ground[(j - b!) * size + i - a!] ?? "grass") && i >= a!)) open = true;
      if (open) continue;
      trees.push({ x: i, z: j, variant });
      setBlocked(grid, i, j, true);
    }
  }

  return { grid, ground, buildings: BUILDINGS, props: PROPS, trees, spawn, clearing: CLEARING, bridges: BRIDGES };
}
