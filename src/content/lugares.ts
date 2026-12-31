/**
 * Os lugares distantes por dentro: ruas, prédios, serviços e gente. Cada mapa sai
 * da semente e do que se sabe do lugar, então nada disto precisa ser salvo.
 */
import { createGrid, setBlocked, type Grid, type Point } from "../sim/grid";
import { MAP_SIZE, seeded, type Ground, type Village } from "./vila";

export type PlaceKind = "cidade" | "porto" | "ruina" | "ilha";

/** O que se faz em cada ponto do mapa. */
export type Service =
  | "saida" | "mercado" | "sede" | "cartografo" | "guilda" | "estaleiro" | "taberna"
  | "cais" | "ruina" | "carga" | "marco"
  /** Porta para outro mapa (`to`), saída para o mapa-múndi, artesão que troca, descanso e loja comum. */
  | "passagem" | "mundi" | "troca" | "descanso" | "loja"
  /** Pedra da prova de uma ruína. */
  | "prova";

export interface Area { x: number; z: number; w: number; d: number }

export interface Spot {
  id: string;
  service: Service;
  name: string;
  /** Onde se para para usar. */
  access: Point;
  /** Volume clicável. */
  area: Area;
  height: number;
  /** O que se lê ali. */
  text?: string;
  /** Passagem: mapa de destino e onde se chega. */
  to?: { map: string; at: Point };
  /** Id do artesão ou da loja. */
  ref?: string;
}

export type HouseStyle = "casa" | "sede" | "loja" | "taberna" | "guilda" | "templo" | "cabana";
export interface House extends Area { floors: 1 | 2; style: HouseStyle; door: "east" | "south" }

export type ThingKind =
  | "poco" | "banca" | "caixote" | "barril" | "muro" | "coluna" | "entulho" | "altar"
  | "palmeira" | "navio" | "pier" | "portico" | "estandarte" | "lampiao" | "marco" | "prova";
export interface Thing extends Area { kind: ThingKind }

export interface Person {
  /** Id da figura; precisa ter aparência em `src/view/appearance.ts`. */
  id: string;
  name: string;
  at: Point;
  line: string;
  /** O que faz: "ferreira", "guarda da ponte". */
  role?: string;
  /** Outras falas, em rodízio depois de `line`. */
  lines?: string[];
  /** Onde fica a partir de cada hora; antes da primeira, vale a última. */
  routine?: { from: number; at: Point }[];
}

export interface PlaceMap {
  grid: Grid;
  ground: Ground[];
  houses: House[];
  things: Thing[];
  trees: Village["trees"];
  /** Terreno em volta do mapa jogável; "costa" é mar a leste e mata no resto. */
  around: "grass" | "water" | "costa" | "sand" | "snow" | "rock" | "swamp";
  spawn: Point;
  spots: Spot[];
  folk: Person[];
}

export interface PlaceInfo {
  id: string;
  name: string;
  kind: PlaceKind;
  seed: number;
  history: string;
  /** Ilha achada pelo mar: não há estrada para sair. */
  isle?: boolean;
  sells?: string;
  wants?: string;
  pop?: number;
  food?: number;
  /** Nome do lugar com quem se está em guerra. */
  war?: string;
  faith?: string;
  ruler?: string;
}

/** Figuras disponíveis para a gente de fora. */
export const FOLK = Array.from({ length: 8 }, (_, i) => `povo${i}`);
const NAMES = ["Ana", "Belmiro", "Cida", "Damião", "Elza", "Firmino", "Glória", "Honório", "Inês", "Jacinto", "Lurdes", "Marçal", "Nair", "Otávio", "Perpétua", "Quim"];
const HOUSE_LOTS: Area[] = [
  { x: 6, z: 7, w: 3, d: 3 }, { x: 23, z: 19, w: 3, d: 3 }, { x: 6, z: 20, w: 3, d: 3 }, { x: 10, z: 24, w: 3, d: 3 },
  { x: 18, z: 24, w: 3, d: 3 }, { x: 23, z: 5, w: 3, d: 3 }, { x: 4, z: 26, w: 3, d: 3 }, { x: 24, z: 25, w: 3, d: 3 },
];

const hash = (text: string) => [...text].reduce((n, c) => (Math.imul(n, 31) + c.charCodeAt(0)) >>> 0, 7);

function draft(around: PlaceMap["around"], fill: Ground) {
  const grid = createGrid(MAP_SIZE, MAP_SIZE);
  const ground = new Array<Ground>(MAP_SIZE * MAP_SIZE).fill(fill);
  const map: PlaceMap = { grid, ground, houses: [], things: [], trees: [], around, spawn: { x: 4.5, z: 16 }, spots: [], folk: [] };
  const each = (a: Area, visit: (i: number, j: number) => void) => {
    for (let j = a.z; j < a.z + a.d; j++) for (let i = a.x; i < a.x + a.w; i++) if (i >= 0 && j >= 0 && i < MAP_SIZE && j < MAP_SIZE) visit(i, j);
  };
  return {
    map,
    paint: (x: number, z: number, w: number, d: number, kind: Ground) => each({ x, z, w, d }, (i, j) => (ground[j * MAP_SIZE + i] = kind)),
    block: (a: Area, value = true) => each(a, (i, j) => setBlocked(grid, i, j, value)),
    thing(kind: ThingKind, x: number, z: number, w = 1, d = 1, solid = true) {
      map.things.push({ kind, x, z, w, d });
      if (solid) this.block({ x, z, w, d });
    },
    /** Prédio com porta ao sul, e o ponto em frente a ela. */
    house(a: Area, style: HouseStyle, floors: 1 | 2 = 1): Point {
      map.houses.push({ ...a, style, floors, door: "south" });
      this.block(a);
      return { x: a.x + Math.floor(a.w / 2) + 0.5, z: a.z + a.d + 0.5 };
    },
    spot(service: Service, name: string, access: Point, area: Area, height = 2.3, text?: string) {
      map.spots.push({ id: `${service}${map.spots.length}`, service, name, access, area, height, text });
    },
  };
}

type Draft = ReturnType<typeof draft>;

/** Mata nas bordas e em volta, sem tapar ruas, prédios ou pontos de serviço. */
function woods(d: Draft, random: () => number, inner: number) {
  const { map } = d;
  const near = (a: Area, i: number, j: number) => i >= a.x - 1 && i <= a.x + a.w && j >= a.z - 1 && j <= a.z + a.d + 1;
  for (let j = 0; j < MAP_SIZE; j++) {
    for (let i = 0; i < MAP_SIZE; i++) {
      const roll = random(), variant = Math.floor(random() * 4);
      if (map.ground[j * MAP_SIZE + i] !== "grass" || map.grid.blocked[j * MAP_SIZE + i]) continue;
      if ([...map.houses, ...map.things, ...map.spots.map((s) => s.area)].some((a) => near(a, i, j))) continue;
      const edge = Math.min(i, j, MAP_SIZE - 1 - i, MAP_SIZE - 1 - j);
      if (roll >= (edge < 3 ? 0.6 : inner)) continue;
      map.trees.push({ x: i, z: j, variant });
      d.block({ x: i, z: j, w: 1, d: 1 });
    }
  }
}

/** O pórtico da estrada, por onde se sai do lugar. */
function gate(d: Draft) {
  d.thing("portico", 2, 14, 1, 1);
  d.thing("portico", 2, 17, 1, 1);
  d.spot("saida", "Estrada", { x: 3.5, z: 16 }, { x: 1, z: 14, w: 2, d: 4 }, 2.6);
}

function town(info: PlaceInfo, random: () => number): PlaceMap {
  const port = info.kind === "porto";
  const d = draft(port ? "costa" : "grass", "grass");
  const { map, paint } = d;
  paint(0, 15, port ? 24 : MAP_SIZE, 2, "road");
  paint(15, 4, 2, 25, "road");
  paint(11, 11, 10, 10, "plaza");
  gate(d);

  const hall = d.house({ x: 13, z: 6, w: 6, d: 4 }, "sede", 2);
  paint(13, 10, 6, 1, "road");
  d.spot("sede", "Sede do governo", hall, { x: 13, z: 6, w: 6, d: 4 }, 3.4);
  d.thing("banca", 11, 13, 2, 1);
  d.spot("mercado", "Mercado", { x: 12, z: 14.5 }, { x: 11, z: 13, w: 2, d: 1 }, 1.8);
  d.thing("banca", 11, 18, 2, 1);
  const shop = d.house({ x: 22, z: 11, w: 3, d: 3 }, "loja");
  paint(17, 14, 7, 1, "road");
  d.spot("cartografo", "Cartógrafo", shop, { x: 22, z: 11, w: 3, d: 3 });
  d.thing("poco", 18, 18, 2, 2);
  for (const [x, z] of [[10, 10], [21, 10], [10, 21], [21, 21]] as const) d.thing("lampiao", x, z);
  d.thing("caixote", 13, 13);
  d.thing("barril", 10, 13);

  if (port) {
    paint(24, 0, 8, MAP_SIZE, "water");
    paint(23, 0, 1, MAP_SIZE, "sand");
    d.block({ x: 24, z: 0, w: 8, d: MAP_SIZE });
    paint(23, 15, 7, 2, "bridge");
    d.block({ x: 23, z: 15, w: 7, d: 2 }, false);
    d.thing("pier", 24, 15, 6, 2, false);
    d.thing("navio", 25, 19, 5, 2, false);
    d.spot("cais", "Cais", { x: 28.5, z: 16 }, { x: 25, z: 17, w: 5, d: 4 }, 2.5);
    const yard = d.house({ x: 19, z: 21, w: 3, d: 3 }, "cabana");
    d.spot("estaleiro", "Estaleiro", yard, { x: 19, z: 21, w: 3, d: 3 });
    const inn = d.house({ x: 7, z: 11, w: 3, d: 3 }, "taberna");
    d.spot("taberna", "Taberna", inn, { x: 7, z: 11, w: 3, d: 3 });
    const guild = d.house({ x: 6, z: 19, w: 4, d: 3 }, "guilda", 2);
    d.spot("guilda", "Guilda dos mercadores", guild, { x: 6, z: 19, w: 4, d: 3 }, 3.4);
    for (const [x, z] of [[22, 12], [22, 18], [21, 19]] as const) d.thing("barril", x, z);
  }

  // Quanto mais gente, mais casas; nas cidades vazias sobram terrenos.
  const free = HOUSE_LOTS.filter((lot) => ![...map.houses, ...map.things].some((a) =>
    lot.x < a.x + a.w + 1 && lot.x + lot.w + 1 > a.x && lot.z < a.z + a.d + 1 && lot.z + lot.d + 1 > a.z) && !(port && lot.x + lot.w > 21));
  const houses = Math.min(free.length, 2 + Math.floor((info.pop ?? 80) / 30));
  for (const lot of free.slice(0, houses)) d.house(lot, "casa", random() < 0.25 ? 2 : 1);
  const temple = { x: 8, z: 3, w: 3, d: 3 };
  if (info.faith) d.house(temple, "templo", 2);
  if (info.war) for (const [x, z] of [[12, 11], [19, 11], [12, 20], [19, 20]] as const) d.thing("estandarte", x, z);
  woods(d, random, 0.1);
  return map;
}

function ruin(info: PlaceInfo, random: () => number): PlaceMap {
  const d = draft("grass", "grass");
  const { map, paint } = d;
  paint(0, 15, 12, 2, "clearing");
  paint(10, 8, 13, 16, "stone");
  paint(15, 4, 2, 4, "stone");
  gate(d);
  const stones = [{ x: 12, z: 17 }, { x: 19, z: 16 }, { x: 16, z: 20 }];
  // Paredes caídas, com falhas por onde se passa.
  for (let n = 10; n < 23; n++) {
    for (const z of [8, 23]) if (random() < 0.6 && n !== 15 && n !== 16) d.thing("muro", n, z);
  }
  for (let n = 9; n < 23; n++) {
    for (const x of [22]) if (random() < 0.55) d.thing("muro", x, n);
    if (random() < 0.4 && (n < 14 || n > 17)) d.thing("muro", 10, n);
  }
  for (const [x, z] of [[13, 11], [19, 11], [13, 19], [19, 19]] as const) d.thing("coluna", x, z);
  for (let n = 0; n < 12; n++) {
    const x = 11 + Math.floor(random() * 11), z = 9 + Math.floor(random() * 13);
    // Nada de entulho no caminho do altar nem em volta das pedras gravadas.
    if ((z >= 14 && z <= 17) || (x >= 15 && x <= 17) || stones.some((s) => Math.abs(x - s.x) <= 1 && z >= s.z - 1 && z <= s.z + 2)) continue;
    d.thing("entulho", x, z);
  }
  d.thing("altar", 15, 13, 3, 2);
  d.spot("ruina", "Altar caído", { x: 16.5, z: 15.5 }, { x: 15, z: 13, w: 3, d: 2 }, 2);
  // O passado fica gravado nas pedras, frase por frase.
  const lines = info.history.split(/(?<=\.)\s+/).filter(Boolean);
  lines.slice(0, stones.length).forEach((text, i) => {
    const { x, z } = stones[i]!;
    d.thing("marco", x, z);
    d.spot("marco", "Pedra gravada", { x: x + 0.5, z: z + 1.5 }, { x, z, w: 1, d: 1 }, 1.4, text);
  });
  woods(d, random, 0.18);
  return map;
}

function isle(random: () => number): PlaceMap {
  const d = draft("water", "water");
  const { map, paint } = d;
  d.block({ x: 0, z: 0, w: MAP_SIZE, d: MAP_SIZE });
  for (let j = 0; j < MAP_SIZE; j++) {
    for (let i = 0; i < MAP_SIZE; i++) {
      const r = Math.hypot(i - 17, j - 16) + random() * 1.2;
      if (r > 11) continue;
      paint(i, j, 1, 1, r > 8 ? "sand" : "grass");
      d.block({ x: i, z: j, w: 1, d: 1 }, false);
    }
  }
  paint(2, 15, 9, 2, "bridge");
  d.block({ x: 2, z: 15, w: 9, d: 2 }, false);
  d.thing("pier", 2, 15, 9, 2, false);
  d.thing("navio", 2, 19, 5, 2, false);
  map.spawn = { x: 6.5, z: 16 };
  d.spot("cais", "Seu navio", { x: 3.5, z: 16 }, { x: 2, z: 17, w: 5, d: 4 }, 2.5);
  const hut = d.house({ x: 16, z: 10, w: 3, d: 3 }, "cabana");
  d.spot("carga", "Depósito da ilha", hut, { x: 16, z: 10, w: 3, d: 3 });
  for (const [x, z] of [[19, 13], [20, 13], [19, 14]] as const) d.thing("caixote", x, z);
  for (let n = 0; n < 14; n++) {
    const angle = random() * Math.PI * 2, r = 4 + random() * 6;
    const x = Math.round(17 + Math.cos(angle) * r), z = Math.round(16 + Math.sin(angle) * r);
    if ((z >= 14 && z <= 17) || (x >= 15 && x <= 21 && z >= 9 && z <= 15) || map.ground[z * MAP_SIZE + x] === "water") continue;
    d.thing("palmeira", x, z);
  }
  return map;
}

function lines(info: PlaceInfo): string[] {
  if (info.kind === "ilha") return ["Pouca gente chega até aqui. Leve o que quiser, pagando.", "O mar aqui é bom, mas muda depressa."];
  const out = ["Seja bem-vindo. A estrada é longa, não é?", `Aqui em ${info.name} cada um cuida da sua vida.`];
  if (info.sells) out.push(`O ${info.sells} daqui é barato. Leve para longe e venda bem.`);
  if (info.wants) out.push(`Quem traz ${info.wants} faz dinheiro nesta cidade.`);
  if (info.ruler) out.push(`Quem manda é ${info.ruler}. Cada venda paga imposto.`);
  if ((info.food ?? 9) <= 2) out.push("Falta comida. Um pão já ajuda uma família.");
  if (info.war) out.push(`Estamos em guerra com ${info.war}. Os preços subiram.`);
  if (info.faith) out.push(`Muita gente aqui agora segue ${info.faith}.`);
  return out;
}

export function createPlace(info: PlaceInfo): PlaceMap {
  const random = seeded((info.seed ^ hash(info.id)) >>> 0);
  const map = info.kind === "ruina" ? ruin(info, random) : info.isle ? isle(random) : info.kind === "ilha" ? ruin(info, random) : town(info, random);
  if (info.kind === "ruina" || (info.kind === "ilha" && !info.isle)) return map;

  const count = info.isle ? 2 : Math.max(3, Math.min(FOLK.length, Math.floor((info.pop ?? 80) / 25)));
  const said = lines(info);
  const first = Math.floor(random() * NAMES.length);
  for (let i = 0; i < count; i++) {
    for (let tries = 0; tries < 60; tries++) {
      const x = 8 + Math.floor(random() * 16), z = 8 + Math.floor(random() * 16);
      if (map.grid.blocked[z * MAP_SIZE + x] || map.ground[z * MAP_SIZE + x] === "water") continue;
      map.folk.push({ id: FOLK[i]!, name: NAMES[(first + i * 5) % NAMES.length]!, at: { x: x + 0.5, z: z + 0.5 }, line: said[(i + first) % said.length]! });
      break;
    }
  }
  return map;
}
