/**
 * Os campos de batalha: oito biomas, dois mapas cada um. O desenho é fixo e sai
 * destas receitas, então nada do mapa é salvo; só o que foi achado fica em `realm.flags`.
 */
import { createGrid, inBounds, isWalkable, setBlocked, type Point } from "../sim/grid";
import { reachableCells } from "../sim/path";
import type { Biome } from "./criaturas";
import type { Area, PlaceMap, ThingKind } from "./lugares";
import { RUIN_RECIPES } from "./ruinas-receitas";
import { MAP_SIZE, seeded, type Ground } from "./vila";

/** Números provisórios dos campos. */
export const FIELD_RULES = {
  /** Vitórias até o chefe aparecer. */
  wins: { planicie: 4, floresta: 4, costa: 5, caverna: 5, pantano: 6, montanha: 7, deserto: 7, neve: 8 } as Record<Biome, number>,
  /** Células andadas sem risco depois de cada encontro. */
  grace: 6,
  /** Quanto a chance cresce a cada célula depois disso. */
  growth: 0.013,
  /** Quanto cada célula de caminho seguro conta para o próximo encontro. */
  road: 0.15,
  conquered: 1 / 3,
  /** O segundo mapa é mais fundo: soma ao nível do campo. */
  deeper: 1,
  /** Dias até a planta colhida voltar. */
  regrow: 3,
};

/** Chãos de caminho, onde quase não há encontros. */
export const SAFE: ReadonlySet<Ground> = new Set<Ground>(["road", "bridge", "plaza"]);

/** Baú ou planta: o que dá, quanto e onde está (centro da célula). */
export interface Find { id: string; map: string; at: Point; item: string; n: number }

/** Obstáculo em bloco (parede de gruta, degrau de serra); as outras variantes são do bioma. */
export const WALL = 4;

export interface FieldMap extends PlaceMap {
  id: string;
  field: string;
  biome: Biome;
  deep: boolean;
  chests: Find[];
  plants: Find[];
  /** Onde o chefe espera; só no segundo mapa. */
  boss: Point | null;
  /** Id da ruína, quando não é um campo comum. */
  ruin?: string;
  /** Por dentro de paredes: escuro em volta. */
  closed?: true;
}

type Side = "n" | "s" | "w" | "e";
type Edge = [Side, number];
type XZ = [number, number];

/** Ponto a tantas células para dentro de uma borda. */
const inside = ([side, p]: Edge, depth: number): Point =>
  side === "w" ? { x: depth, z: p } : side === "e" ? { x: MAP_SIZE - depth, z: p } : side === "n" ? { x: p, z: depth } : { x: p, z: MAP_SIZE - depth };

const at = (x: number, z: number) => z * MAP_SIZE + x;

/** Curva suave que passa por todos os pontos. */
function curve(points: XZ[]): XZ[] {
  const out: XZ[] = [];
  for (let n = 0; n < points.length - 1; n++) {
    const a = points[Math.max(0, n - 1)]!, b = points[n]!, c = points[n + 1]!, d = points[Math.min(points.length - 1, n + 2)]!;
    for (let s = 0; s <= 40; s++) {
      const t = s / 40;
      const mix = (k: 0 | 1) => 0.5 * (2 * b[k] + (c[k] - a[k]) * t + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * t * t + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * t ** 3);
      out.push([mix(0), mix(1)]);
    }
  }
  return out;
}

function draft(id: string, biome: Biome, seed: number, fill: Ground, around: PlaceMap["around"]) {
  const random = seeded(seed);
  const grid = createGrid(MAP_SIZE, MAP_SIZE);
  const map: FieldMap = {
    id, field: id.replace(/_2$/, ""), biome, deep: id.endsWith("_2"), grid, ground: new Array<Ground>(MAP_SIZE * MAP_SIZE).fill(fill),
    houses: [], things: [], trees: [], around, spawn: { x: 3.5, z: 16 }, spots: [], folk: [], chests: [], plants: [], boss: null,
  };
  /** Células que nada pode tapar. */
  const keep = new Uint8Array(MAP_SIZE * MAP_SIZE);
  const lattice = Array.from({ length: 100 }, () => random());
  /** Ruído suave de 0 a 1: faz moitas e clareiras em vez de pontos soltos. */
  const noise = (x: number, z: number) => {
    const a = x / 4.5, b = z / 4.5, i = Math.floor(a), j = Math.floor(b), u = a - i, v = b - j;
    const l = (p: number, q: number) => lattice[(q % 10) * 10 + (p % 10)]!;
    return (l(i, j) * (1 - u) + l(i + 1, j) * u) * (1 - v) + (l(i, j + 1) * (1 - u) + l(i + 1, j + 1) * u) * v;
  };
  const disc = (x: number, z: number, r: number, visit: (i: number, j: number) => void, rough = 1.6) => {
    for (let j = 0; j < MAP_SIZE; j++) for (let i = 0; i < MAP_SIZE; i++) {
      if (Math.hypot(i + 0.5 - x, j + 0.5 - z) + (noise(i * 2, j * 2) - 0.5) * rough < r) visit(i, j);
    }
  };
  const mark = (i: number, j: number) => { if (inBounds(grid, i, j)) keep[at(i, j)] = 1; };
  const area = (a: Area, visit: (i: number, j: number) => void) => {
    for (let j = a.z; j < a.z + a.d; j++) for (let i = a.x; i < a.x + a.w; i++) if (inBounds(grid, i, j)) visit(i, j);
  };
  const plant = (i: number, j: number, variant: number) => {
    map.trees.push({ x: i, z: j, variant });
    setBlocked(grid, i, j, true);
  };
  const find = (kind: "bau" | "planta", list: Find[], x: number, z: number, item: string, n: number) => {
    list.push({ id: `${kind}:${id}:${list.length}`, map: id, at: { x: x + 0.5, z: z + 0.5 }, item, n });
    area({ x: x - 1, z: z - 1, w: 3, d: 3 }, mark);
  };

  const b = {
    map, random,
    /** Mancha de chão; `solid` não deixa passar. */
    blob(kind: Ground, x: number, z: number, r: number, solid = kind === "water") {
      disc(x, z, r, (i, j) => {
        map.ground[at(i, j)] = kind;
        setBlocked(grid, i, j, solid);
      });
    },
    /** Pinta e bloqueia tudo o que a regra escolher. */
    fill(kind: Ground, test: (i: number, j: number) => boolean, solid = kind === "water") {
      area({ x: 0, z: 0, w: MAP_SIZE, d: MAP_SIZE }, (i, j) => {
        if (!test(i, j)) return;
        map.ground[at(i, j)] = kind;
        setBlocked(grid, i, j, solid);
      });
    },
    /** Estrada de duas células; sobre a água vira ponte. */
    road(...points: XZ[]) {
      // Entra e sai do mapa em linha reta.
      const stub = ([x, z]: XZ): XZ[] => Array.from({ length: 5 }, (_, n) => [x === 0 ? n : x === MAP_SIZE ? x - n : x, z === 0 ? n : z === MAP_SIZE ? z - n : z]);
      for (const [x, z] of [...stub(points[0]!), ...curve(points), ...stub(points.at(-1)!)]) {
        const i = Math.round(x) - 1, j = Math.round(z) - 1;
        area({ x: i, z: j, w: 2, d: 2 }, (a, c) => {
          const wet = map.ground[at(a, c)] === "water" || map.ground[at(a, c)] === "bridge";
          map.ground[at(a, c)] = wet ? "bridge" : "road";
          setBlocked(grid, a, c, false);
        });
        area({ x: i - 1, z: j - 1, w: 4, d: 4 }, mark);
      }
    },
    /** Trilha estreita fora da estrada: só fica livre, sem mudar o risco. */
    trail(kind: Ground | null, ...points: XZ[]) {
      for (const [x, z] of curve(points)) {
        const i = Math.floor(x), j = Math.floor(z);
        area({ x: i, z: j, w: 2, d: 2 }, (a, c) => {
          mark(a, c);
          if (SAFE.has(map.ground[at(a, c)]!)) return;
          if (map.ground[at(a, c)] === "water") map.ground[at(a, c)] = "bridge";
          else if (kind) map.ground[at(a, c)] = kind;
          setBlocked(grid, a, c, false);
        });
      }
    },
    /** Recanto aberto. */
    pocket(x: number, z: number, r: number, kind: Ground | null = null) {
      disc(x, z, r, (i, j) => {
        mark(i, j);
        if (SAFE.has(map.ground[at(i, j)]!)) return;
        if (kind) map.ground[at(i, j)] = kind;
        setBlocked(grid, i, j, false);
      });
    },
    /** Fileira de obstáculos de duas células de grossura, com as passagens respeitadas. */
    ridge(...points: XZ[]) {
      const seen = new Set<number>();
      for (const [x, z] of curve(points)) area({ x: Math.floor(x), z: Math.floor(z), w: 2, d: 2 }, (i, j) => {
        if (keep[at(i, j)] || seen.has(at(i, j)) || !isWalkable(grid, i, j)) return;
        seen.add(at(i, j));
        plant(i, j, WALL);
      });
    },
    thing(kind: ThingKind, x: number, z: number, w = 1, d = 1) {
      map.things.push({ kind, x, z, w, d });
      area({ x, z, w, d }, (i, j) => { mark(i, j); setBlocked(grid, i, j, true); });
    },
    chest(x: number, z: number, item: string, n = 1) {
      find("bau", map.chests, x, z, item, n);
      setBlocked(grid, x, z, true);
    },
    herb: (x: number, z: number, item: string, n = 1) => find("planta", map.plants, x, z, item, n),
    sign(x: number, z: number, text: string) {
      b.thing("marco", x, z);
      area({ x: x - 1, z, w: 3, d: 2 }, mark);
      map.spots.push({ id: `marco${map.spots.length}`, service: "marco", name: "Placa", access: { x: x + 0.5, z: z + 1.5 }, area: { x, z, w: 1, d: 1 }, height: 1.4, text });
    },
    person(id: string, name: string, role: string, x: number, z: number, line: string, ...lines: string[]) {
      map.folk.push({ id, name, role, at: { x: x + 0.5, z: z + 0.5 }, line, lines });
      area({ x: x - 1, z: z - 1, w: 3, d: 3 }, mark);
    },
    /** Pedra da prova de uma ruína; `n` diz qual. */
    trial(n: number, name: string, x: number, z: number) {
      b.pocket(x + 0.5, z + 1, 2);
      b.thing("prova", x, z);
      area({ x: x - 1, z, w: 3, d: 3 }, mark);
      map.spots.push({ id: `prova${n}`, service: "prova", ref: String(n), name, access: { x: x + 0.5, z: z + 1.5 }, area: { x, z, w: 1, d: 1 }, height: 1.4 });
    },
    boss(x: number, z: number) {
      map.boss = { x: x + 0.5, z: z + 0.5 };
      area({ x: x - 1, z: z - 1, w: 3, d: 3 }, mark);
    },
    /** Ponto na borda; os dois batentes ficam ao lado da estrada. */
    exit(service: "mundi" | "passagem", edge: Edge, to?: { map: string; edge: Edge }) {
      const [side, p] = edge, access = inside(edge, 1.5), post = inside(edge, 1);
      const upright = side === "w" || side === "e";
      const far = side === "e" || side === "s" ? MAP_SIZE - 1 : 0;
      if (service === "mundi") for (const q of [p - 2, p + 1]) b.thing("portico", ...(upright ? [Math.floor(post.x - (far ? 1 : 0)), q] as const : [q, Math.floor(post.z - (far ? 1 : 0))] as const));
      map.spots.push({
        id: `${service}${map.spots.length}`, service, access, height: 2.4,
        name: service === "mundi" ? "Estrada para fora" : map.deep ? "Volta para a entrada" : id.startsWith("ruina") ? "Passagem para o fundo" : "Caminho para o fundo do campo",
        area: upright ? { x: far, z: p - 1, w: 1, d: 2 } : { x: p - 1, z: far, w: 2, d: 1 },
        ...(to && { to: { map: to.map, at: inside(to.edge, 3.5) } }),
      });
      if (service === "mundi" ? !map.deep : map.deep) map.spawn = inside(edge, 3.5);
    },
    /** Espalha obstáculos: fechados na borda, em moitas no meio. `mix` são as variantes, por chão. */
    grow(sparse: number, thick: number, mix: Partial<Record<Ground, number[]>>, edge = 0.85) {
      area({ x: 0, z: 0, w: MAP_SIZE, d: MAP_SIZE }, (i, j) => {
        const roll = random(), pick = random();
        const kinds = mix[map.ground[at(i, j)]!];
        if (!kinds || keep[at(i, j)] || !isWalkable(grid, i, j)) return;
        const rim = Math.min(i, j, MAP_SIZE - 1 - i, MAP_SIZE - 1 - j);
        if (roll < (rim < 2 ? edge : noise(i, j) > 0.58 ? thick : sparse)) plant(i, j, kinds[Math.floor(pick * kinds.length)]!);
      });
      b.seal((i, j) => mix[map.ground[at(i, j)]!]?.[0] ?? 3);
    },
    /** Gruta: tudo o que não foi aberto é parede. */
    enclose() {
      area({ x: 0, z: 0, w: MAP_SIZE, d: MAP_SIZE }, (i, j) => {
        if (!keep[at(i, j)] && isWalkable(grid, i, j)) plant(i, j, WALL);
      });
      b.seal(() => WALL);
    },
    /** Canto livre a que ninguém chega vira obstáculo. */
    seal(variant: (i: number, j: number) => number) {
      const open = reachableCells(grid, map.spawn);
      area({ x: 0, z: 0, w: MAP_SIZE, d: MAP_SIZE }, (i, j) => {
        if (!isWalkable(grid, i, j) || open.has(at(i, j))) return;
        if (map.ground[at(i, j)] === "bridge") setBlocked(grid, i, j, true);
        else plant(i, j, variant(i, j));
      });
    },
  };
  return b;
}

type Draft = ReturnType<typeof draft>;
export interface Recipe {
  /** Ruína: id próprio, sem saída pelo fundo. */
  ruin?: string;
  closed?: boolean;
  biome: Biome;
  fill: Ground;
  around: PlaceMap["around"];
  /** Entrada do primeiro mapa, passagem de um para o outro e saída do segundo. */
  gate: Edge;
  door: Edge;
  back: Edge;
  out?: Edge;
  first(b: Draft): void;
  second(b: Draft): void;
}

const RECIPES: Recipe[] = [
  {
    biome: "planicie", fill: "grass", around: "grass", gate: ["w", 16], door: ["e", 12], back: ["w", 12], out: ["e", 22],
    first(b) {
      b.blob("field", 9, 25, 4.2);
      b.blob("field", 22, 20, 4.6);
      b.blob("field", 10, 7, 3.6);
      b.blob("water", 25, 27, 2.6);
      b.road([0, 16], [8, 17], [14, 12], [22, 13], [32, 12]);
      b.pocket(26, 5, 2.6);
      b.trail(null, [22, 11], [22, 7], [26, 5]);
      b.pocket(4, 28, 2.4);
      b.pocket(15, 22, 2.8, "clearing");
      b.sign(6, 13, "Campos do Trigo-Bravo. Pela estrada se anda em paz. No capim, não.");
      b.chest(27, 4, "infusao", 2);
      b.chest(3, 28, "couro", 3);
      b.herb(12, 27, "erva", 2);
      b.herb(20, 24, "fibra", 2);
      b.herb(8, 5, "erva", 2);
      b.thing("caixote", 14, 20);
      b.thing("barril", 16, 20);
      b.person("povo0", "Tonico", "carroceiro", 15, 22, "A roda da carroça quebrou. Fiquei para ouvir o vento.", "Vi um touro enorme lá no fundo. Ele só sai quando perde a paciência.", "Quem cansa volta para a estrada. É o que eu faço.");
      b.grow(0.05, 0.3, { grass: [0, 0, 1, 2, 2, 3] });
    },
    second(b) {
      b.fill("water", (i, j) => Math.abs(i - 14.5 - Math.sin(j / 5) * 1.6) < 1.2);
      b.blob("field", 7, 21, 4);
      b.blob("field", 22, 8, 4.6);
      b.road([0, 12], [8, 11], [13, 16], [19, 17], [24, 22], [32, 22]);
      b.pocket(22, 26, 4.2, "clearing");
      b.trail(null, [22, 21], [22, 24]);
      b.pocket(5, 27, 2.6);
      b.pocket(27, 5, 2.4);
      b.sign(4, 9, "Riacho fundo. Use a ponte.");
      b.chest(4, 28, "mel", 2);
      b.chest(28, 4, "unguento", 1);
      b.herb(9, 23, "erva", 2);
      b.herb(20, 6, "fibra", 3);
      b.herb(26, 16, "mel", 1);
      b.boss(22, 26);
      b.grow(0.05, 0.32, { grass: [0, 1, 1, 2, 3], clearing: [3] });
    },
  },
  {
    biome: "floresta", fill: "grass", around: "grass", gate: ["s", 10], door: ["n", 21], back: ["s", 21], out: ["w", 9],
    first(b) {
      b.blob("clearing", 22, 23, 4);
      b.blob("mud", 6, 11, 3);
      b.blob("water", 27, 12, 2.4);
      b.road([10, 32], [10, 25], [15, 19], [13, 12], [20, 8], [21, 0]);
      b.pocket(24, 24, 3);
      b.trail(null, [14, 20], [19, 22], [24, 24]);
      b.pocket(5, 6, 2.4);
      b.trail(null, [12, 12], [7, 10], [5, 6]);
      b.pocket(4, 21, 2.2);
      b.trail(null, [10, 24], [4, 21]);
      b.pocket(25, 15, 2);
      b.trail(null, [15, 16], [20, 16], [25, 15]);
      b.sign(12, 27, "Mata do Musgo Alto. Siga a trilha clara e não perca o norte.");
      b.chest(4, 5, "seda", 2);
      b.chest(26, 25, "infusao", 2);
      b.herb(6, 11, "cogumelo", 2);
      b.herb(3, 21, "erva", 3);
      b.herb(25, 16, "erva", 2);
      b.herb(21, 22, "cogumelo", 2);
      b.grow(0.16, 0.6, { grass: [0, 0, 0, 1, 2, 3], clearing: [3, 0], mud: [0, 3] }, 0.95);
    },
    second(b) {
      b.blob("clearing", 9, 9, 5);
      b.blob("mud", 25, 9, 3.4);
      b.blob("water", 5, 20, 2.6);
      b.road([21, 32], [21, 26], [15, 22], [18, 15], [12, 13], [6, 9], [0, 9]);
      b.pocket(9, 7, 4.2);
      b.pocket(25, 8, 2.6);
      b.trail(null, [18, 14], [22, 11], [25, 8]);
      b.pocket(27, 21, 3);
      b.trail(null, [21, 25], [25, 21]);
      b.pocket(8, 26, 2.4);
      b.trail(null, [16, 22], [8, 26]);
      b.map.houses.push({ x: 26, z: 17, w: 3, d: 3, floors: 1, style: "cabana", door: "south" });
      for (let j = 17; j < 20; j++) for (let i = 26; i < 29; i++) setBlocked(b.map.grid, i, j, true);
      b.thing("caixote", 25, 19);
      b.person("povo5", "Jandira", "lenhadora", 27, 22, "Corto só o que já caiu. A mata agradece.", "Tem um javali velho na clareira do oeste. O chão treme quando ele corre.", "Cogumelo bom é o que cresce no barro.");
      b.sign(18, 28, "Clareira do Javali a oeste. Vá descansado ou não vá.");
      b.chest(26, 7, "ambar", 1);
      b.chest(7, 27, "unguento", 1);
      b.herb(24, 9, "cogumelo", 3);
      b.herb(9, 25, "erva", 3);
      b.herb(13, 9, "mel", 1);
      b.boss(9, 6);
      b.grow(0.18, 0.62, { grass: [0, 0, 0, 1, 2, 3], clearing: [3], mud: [0, 3] }, 0.95);
    },
  },
  {
    biome: "costa", fill: "sand", around: "costa", gate: ["w", 16], door: ["s", 11], back: ["n", 11], out: ["w", 25],
    first(b) {
      b.fill("grass", (i, j) => i < 9 + Math.sin(j / 4) * 1.5);
      b.fill("water", (i, j) => i > 22.5 + Math.sin(j / 3.4) * 1.8);
      b.blob("water", 17, 22, 1.8);
      b.blob("water", 16, 6, 1.6);
      b.road([0, 16], [6, 15], [11, 18], [10, 25], [11, 32]);
      b.trail(null, [12, 16], [19, 12], [27, 11]);
      b.pocket(28, 10, 2.5, "sand");
      b.pocket(18, 27, 2.4);
      b.pocket(5, 6, 2.2);
      b.trail(null, [7, 14], [5, 6]);
      b.map.things.push({ kind: "navio", x: 25, z: 21, w: 5, d: 2 });
      b.thing("barril", 20, 17);
      b.thing("caixote", 19, 16);
      b.sign(8, 12, "Praia das Conchas Partidas. Na maré baixa, os bichos de casca saem para comer.");
      b.chest(29, 9, "perola", 1);
      b.chest(4, 5, "infusao", 2);
      b.herb(18, 28, "sal_bruto", 2);
      b.herb(15, 9, "sal_bruto", 2);
      b.herb(20, 14, "casca", 2);
      b.person("povo7", "Benedita", "catadora de conchas", 16, 13, "Concha inteira é sorte. Quebrada também serve, só corta mais.", "Um caranguejo do tamanho de um barco mora na outra enseada.", "Essa passarela aguenta. Já passei com dois cestos.");
      b.grow(0.05, 0.2, { grass: [2, 2, 0, 3], sand: [0, 0, 1, 3] }, 0.7);
    },
    second(b) {
      b.fill("grass", (i, j) => i < 7 + Math.cos(j / 4) * 1.5);
      b.fill("water", (i, j) => i > 24 - 3 * Math.sin((j / 31) * Math.PI) ** 2 * (j < 12 ? 1 : -0.6) + Math.sin(j / 2.6));
      b.blob("water", 13, 16, 2);
      b.road([11, 0], [10, 7], [8, 13], [9, 20], [6, 25], [0, 25]);
      b.pocket(18, 21, 4.4);
      b.trail(null, [10, 21], [18, 21]);
      b.trail(null, [10, 7], [17, 8], [27, 6]);
      b.pocket(28, 6, 2.4, "sand");
      b.pocket(17, 28, 2);
      b.pocket(4, 6, 2);
      b.trail(null, [9, 7], [4, 6]);
      b.thing("coluna", 14, 11);
      b.thing("entulho", 16, 11);
      b.sign(13, 4, "Cuidado com as pedras molhadas.");
      b.chest(29, 5, "unguento", 2);
      b.chest(3, 6, "escama", 2);
      b.herb(17, 28, "sal_bruto", 3);
      b.herb(18, 10, "casca", 2);
      b.herb(11, 26, "sal_bruto", 2);
      b.boss(19, 21);
      b.grow(0.05, 0.22, { grass: [2, 2, 0, 3], sand: [0, 1, 3, 3] }, 0.7);
    },
  },
  {
    biome: "pantano", fill: "mud", around: "swamp", gate: ["n", 13], door: ["e", 21], back: ["w", 21], out: ["s", 23],
    first(b) {
      b.blob("water", 8, 13, 4);
      b.blob("water", 19, 15, 4.4);
      b.blob("water", 23, 6, 3);
      b.blob("water", 9, 25, 3.4);
      b.blob("grass", 27, 14, 3);
      b.blob("grass", 4, 6, 3);
      b.blob("grass", 17, 27, 3);
      b.road([13, 0], [13, 7], [18, 13], [19, 19], [25, 21], [32, 21]);
      b.trail(null, [13, 8], [8, 13], [4, 18]);
      b.pocket(4, 19, 2.2);
      b.trail(null, [18, 19], [17, 26]);
      b.pocket(17, 27, 2.4);
      b.pocket(28, 13, 2);
      b.pocket(28, 6, 1.8);
      b.trail(null, [25, 20], [28, 13], [28, 6]);
      b.sign(16, 3, "Brejo da Lanterna. Se a luz se mexe, não é casa. Não vá atrás.");
      b.chest(3, 20, "veneno", 2);
      b.chest(28, 5, "unguento", 1);
      b.herb(18, 28, "erva", 3);
      b.herb(5, 7, "cogumelo", 2);
      b.herb(14, 22, "argila", 2);
      b.herb(28, 14, "fibra", 3);
      b.grow(0.08, 0.34, { mud: [0, 0, 1, 2, 3], grass: [1, 3] });
    },
    second(b) {
      b.fill("water", (i, j) => Math.hypot((i - 17) / 1.25, j - 14) < 9 && Math.hypot((i - 17) / 1.2, j - 13) > 4.6);
      b.blob("water", 7, 28, 2.6);
      b.blob("grass", 5, 7, 3);
      b.blob("grass", 28, 27, 2.6);
      b.road([0, 21], [7, 22], [12, 26], [19, 27], [23, 32]);
      b.pocket(17, 13, 4.3, "mud");
      b.trail(null, [16, 26], [16, 19], [16, 14]);
      b.trail(null, [6, 21], [4, 14], [5, 7]);
      b.pocket(5, 6, 2.4);
      b.trail(null, [5, 6], [13, 3], [24, 2], [28, 8]);
      b.pocket(29, 9, 2);
      b.pocket(28, 24, 2.2);
      b.trail(null, [22, 28], [28, 24]);
      b.sign(4, 18, "Tábuas novas até a ilha. Depois dela, só lama.");
      b.person("povo3", "Seu Olegário", "barqueiro sem barco", 9, 24, "Meu barco afundou bem ali. Agora vendo conselho, e de graça.", "A cobra da ilha não gosta de frio. Eu também não.", "O barro azul fica na beira, onde a bota afunda.");
      b.chest(29, 8, "ambar", 1);
      b.chest(4, 5, "elixir", 1);
      b.herb(28, 25, "argila", 3);
      b.herb(14, 3, "cogumelo", 3);
      b.herb(4, 15, "erva", 3);
      b.boss(17, 11);
      b.grow(0.08, 0.36, { mud: [0, 0, 1, 2, 3], grass: [1, 3] });
    },
  },
  {
    biome: "caverna", fill: "rock", around: "rock", gate: ["s", 16], door: ["n", 8], back: ["s", 8], out: ["e", 9],
    first(b) {
      b.pocket(16, 24, 5);
      b.pocket(8, 15, 5);
      b.pocket(23, 13, 5.4);
      b.pocket(9, 5, 3.6);
      b.pocket(27, 24, 3);
      b.pocket(26, 4, 2.6);
      b.pocket(4, 25, 2.6);
      b.blob("water", 25, 14, 2.6);
      b.blob("water", 6, 14, 1.7);
      b.road([16, 32], [16, 25], [11, 18], [10, 11], [8, 5], [8, 0]);
      b.trail(null, [16, 24], [20, 19], [21, 14]);
      b.trail(null, [22, 10], [26, 4]);
      b.trail(null, [18, 25], [27, 24]);
      b.trail(null, [12, 25], [4, 25]);
      b.trail(null, [10, 13], [18, 12]);
      for (const [x, z] of [[15, 21], [20, 27], [12, 4]] as const) b.thing("lampiao", x, z);
      b.sign(19, 22, "Grutas da Goteira. Os lampiões marcam o caminho de volta.");
      b.chest(27, 3, "ferro_velho", 2);
      b.chest(3, 25, "infusao", 3);
      b.herb(28, 24, "cogumelo", 3);
      b.herb(21, 10, "argila", 2);
      b.herb(5, 17, "cogumelo", 2);
      b.person("povo6", "Zulmira", "quebradora de pedra", 17, 22, "Escute a goteira. Se ela parar, saia.", "No salão do fundo o teto é cheio de fios. Não são cordas.", "Ferro velho ainda dá boa lâmina.");
      b.enclose();
    },
    second(b) {
      b.pocket(8, 25, 4);
      b.pocket(8, 13, 4);
      b.pocket(21, 11, 6.4);
      b.pocket(22, 25, 4.6);
      b.pocket(4, 4, 2.6);
      b.pocket(28, 28, 2);
      b.blob("water", 25, 25, 2);
      b.road([8, 32], [8, 25], [9, 18], [13, 13], [20, 14], [27, 9], [32, 9]);
      b.trail(null, [8, 13], [4, 4]);
      b.trail(null, [10, 25], [18, 25]);
      b.trail(null, [21, 23], [21, 15]);
      b.trail(null, [22, 29], [28, 28]);
      b.pocket(21, 29, 1.6);
      for (const [x, z] of [[11, 27], [11, 16], [26, 12]] as const) b.thing("lampiao", x, z);
      b.thing("entulho", 6, 11);
      b.thing("entulho", 16, 9);
      b.sign(5, 23, "Daqui para a frente, fale baixo.");
      b.chest(3, 3, "cristal", 1);
      b.chest(28, 29, "unguento", 2);
      b.herb(19, 23, "cogumelo", 3);
      b.herb(6, 14, "argila", 3);
      b.herb(5, 5, "sal_bruto", 3);
      b.boss(20, 8);
      b.enclose();
    },
  },
  {
    biome: "montanha", fill: "rock", around: "rock", gate: ["s", 6], door: ["n", 24], back: ["s", 24], out: ["n", 8],
    first(b) {
      b.blob("grass", 7, 26, 4);
      b.blob("grass", 25, 27, 3.4);
      b.blob("stone", 24, 6, 4);
      b.road([6, 32], [7, 26], [17, 26], [26, 22], [20, 17], [8, 16], [7, 10], [16, 8], [24, 6], [24, 0]);
      b.trail(null, [24, 24], [27, 28]);
      b.pocket(27, 28, 2.2);
      b.trail(null, [8, 11], [4, 5]);
      b.pocket(4, 5, 2.2);
      b.trail(null, [20, 17], [28, 13]);
      b.pocket(28, 13, 2.2);
      b.trail(null, [10, 16], [14, 12]);
      b.pocket(14, 12, 1.8);
      b.pocket(16, 21, 2);
      b.trail(null, [16, 25], [16, 21]);
      b.ridge([0, 21], [8, 21], [16, 23], [22, 20]);
      b.ridge([31, 17], [25, 16], [18, 13], [11, 13]);
      b.ridge([0, 13], [4, 13]);
      b.ridge([12, 5], [18, 4], [21, 3]);
      b.sign(10, 28, "Serra do Vento Partido. Suba em curva. Reto, só pedra que cai.");
      b.chest(28, 29, "chifre", 2);
      b.chest(3, 4, "unguento", 2);
      b.herb(28, 12, "ferro_velho", 2);
      b.herb(15, 12, "erva", 3);
      b.herb(16, 20, "sal_bruto", 3);
      b.person("povo4", "Raimundo", "guia de serra", 9, 24, "Respire a cada dez passos. A serra não tem pressa.", "Lá em cima tem uma pedra que anda. Eu desviei dela três vezes.", "Vento de lado, corpo baixo.");
      b.grow(0.07, 0.3, { rock: [1, 1, 3, 0], grass: [0, 0, 1], stone: [1, 3] });
    },
    second(b) {
      b.blob("stone", 17, 15, 5.4);
      b.blob("snow", 8, 5, 5.6);
      b.blob("snow", 27, 6, 4);
      b.blob("grass", 26, 27, 3);
      b.road([24, 32], [24, 26], [14, 26], [6, 22], [9, 16], [18, 19], [25, 14], [18, 8], [9, 7], [8, 0]);
      b.pocket(17, 14, 3.4);
      b.trail(null, [18, 18], [17, 14]);
      b.trail(null, [25, 13], [28, 6]);
      b.pocket(28, 5, 2.2);
      b.trail(null, [7, 21], [3, 27]);
      b.pocket(4, 28, 2);
      b.trail(null, [9, 15], [4, 11]);
      b.pocket(4, 11, 2);
      b.ridge([31, 21], [24, 22], [16, 23], [11, 21]);
      b.ridge([11, 11], [13, 11], [20, 11], [21, 12]);
      b.ridge([0, 17], [5, 17]);
      b.ridge([12, 3], [18, 4], [23, 9]);
      b.thing("coluna", 14, 12);
      b.thing("coluna", 20, 13);
      b.sign(21, 28, "Último abrigo antes do alto. Amarre o chapéu.");
      b.chest(29, 4, "pluma_rara", 1);
      b.chest(3, 29, "elixir", 1);
      b.herb(4, 10, "cristal", 1);
      b.herb(27, 25, "erva", 3);
      b.herb(12, 5, "ferro_velho", 2);
      b.boss(17, 14);
      b.grow(0.07, 0.3, { rock: [1, 1, 3, 0], grass: [0, 0, 1], stone: [3], snow: [2, 2, 1] });
    },
  },
  {
    biome: "deserto", fill: "dune", around: "sand", gate: ["w", 22], door: ["e", 9], back: ["w", 9], out: ["e", 23],
    first(b) {
      b.blob("grass", 22, 21, 5);
      b.blob("water", 22, 21, 3);
      b.blob("sand", 8, 8, 5);
      b.blob("rock", 27, 28, 3.4);
      b.road([0, 22], [8, 23], [13, 17], [20, 13], [25, 9], [32, 9]);
      b.pocket(7, 7, 3.4);
      b.trail(null, [13, 16], [7, 8]);
      b.pocket(21, 27, 2.4);
      b.trail(null, [12, 20], [16, 25], [21, 27]);
      b.pocket(27, 27, 2);
      b.trail(null, [21, 27], [27, 27]);
      b.pocket(17, 4, 2);
      for (const [x, z] of [[4, 5], [9, 5], [10, 9]] as const) b.thing("coluna", x, z);
      b.thing("muro", 5, 4);
      b.thing("muro", 8, 4);
      b.thing("entulho", 5, 9);
      for (const [x, z] of [[18, 18], [26, 22], [19, 24], [25, 18]] as const) b.thing("palmeira", x, z);
      b.sign(6, 19, "Areal do Meio-Dia. A água fica a leste. Beba antes de sentir sede.");
      b.chest(7, 5, "ferro_velho", 3);
      b.chest(28, 28, "elixir", 1);
      b.herb(17, 3, "osso", 3);
      b.herb(18, 21, "erva", 3);
      b.herb(13, 25, "sal_bruto", 3);
      b.person("povo2", "Samara", "mercadora de sal", 17, 25, "Ando de noite e durmo de dia. O sol que ande sozinho.", "Na segunda baixada há um ferrão que parece torre. Não chegue por trás.", "Cacto também serve de sombra, se você for magro.");
      b.grow(0.05, 0.13, { dune: [0, 0, 1, 3], sand: [0, 3], grass: [2], rock: [3] }, 0.42);
    },
    second(b) {
      b.blob("rock", 6, 24, 4.4);
      b.blob("sand", 21, 17, 6);
      b.blob("rock", 27, 5, 3.6);
      b.blob("grass", 11, 17, 2.4);
      b.blob("water", 11, 17, 1.2);
      b.road([0, 9], [8, 8], [15, 11], [16, 20], [22, 26], [32, 23]);
      b.pocket(23, 17, 4.6);
      b.trail(null, [17, 17], [23, 17]);
      b.pocket(28, 5, 2.2);
      b.trail(null, [15, 10], [22, 7], [28, 5]);
      b.pocket(5, 26, 2.4);
      b.trail(null, [15, 19], [10, 23], [5, 26]);
      b.pocket(10, 3, 2);
      for (const [x, z] of [[18, 13], [27, 13], [28, 20]] as const) b.thing("coluna", x, z);
      b.thing("entulho", 20, 12);
      b.thing("palmeira", 9, 18);
      b.thing("palmeira", 13, 15);
      b.sign(5, 6, "Sem poço até a saída.");
      b.chest(29, 4, "brasa", 1);
      b.chest(4, 27, "ambar", 2);
      b.herb(10, 2, "osso", 3);
      b.herb(26, 6, "sal_bruto", 3);
      b.herb(8, 15, "erva", 3);
      b.boss(24, 16);
      b.grow(0.05, 0.14, { dune: [0, 0, 1, 3], sand: [3], grass: [2], rock: [3] }, 0.42);
    },
  },
  {
    biome: "neve", fill: "snow", around: "snow", gate: ["s", 8], door: ["e", 13], back: ["w", 13], out: ["n", 22],
    first(b) {
      b.blob("ice", 17, 22, 4.6);
      b.blob("ice", 7, 9, 3);
      b.blob("rock", 26, 5, 3);
      b.road([8, 32], [8, 26], [10, 18], [18, 14], [25, 15], [32, 13]);
      b.pocket(18, 22, 4);
      b.pocket(26, 6, 2.4);
      b.trail(null, [22, 13], [26, 6]);
      b.pocket(5, 8, 2.4);
      b.trail(null, [10, 17], [5, 8]);
      b.pocket(27, 26, 2.4);
      b.trail(null, [20, 22], [27, 26]);
      b.pocket(15, 5, 2);
      b.trail(null, [17, 13], [15, 5]);
      b.sign(10, 28, "Planalto da Geada. O gelo do lago aguenta. O frio, só quem anda.");
      b.chest(4, 7, "cristal", 1);
      b.chest(28, 27, "unguento", 2);
      b.herb(27, 5, "ferro_velho", 3);
      b.herb(15, 4, "erva", 3);
      b.herb(18, 23, "cristal", 1);
      b.thing("caixote", 15, 18);
      b.thing("barril", 16, 18);
      b.person("povo1", "Aurora", "caçadora de peles", 13, 19, "Bata os pés. Assim. Agora você ainda tem pés.", "O lagarto do lago grande dorme em cima do gelo, não embaixo.", "Pinheiro cheio de neve despeja tudo na sua cabeça. Passe longe.");
      b.grow(0.08, 0.36, { snow: [0, 0, 0, 1, 2, 3], rock: [3] });
    },
    second(b) {
      b.blob("ice", 19, 12, 6.4);
      b.blob("ice", 6, 26, 3);
      b.blob("rock", 28, 26, 3);
      b.road([0, 13], [6, 14], [10, 20], [18, 22], [27, 17], [27, 8], [22, 4], [22, 0]);
      b.pocket(18, 12, 5);
      b.trail(null, [10, 18], [14, 14]);
      b.trail(null, [18, 21], [18, 16]);
      b.pocket(5, 26, 2.4);
      b.trail(null, [10, 20], [5, 26]);
      b.pocket(27, 26, 2.4);
      b.trail(null, [20, 22], [27, 26]);
      b.pocket(8, 4, 2.2);
      b.trail(null, [6, 13], [8, 4]);
      b.map.houses.push({ x: 13, z: 25, w: 3, d: 3, floors: 1, style: "cabana", door: "south" });
      for (let j = 25; j < 28; j++) for (let i = 13; i < 16; i++) setBlocked(b.map.grid, i, j, true);
      b.sign(4, 10, "Abrigo ao sul da estrada. Lenha é de quem precisar.");
      b.chest(4, 27, "elixir", 1);
      b.chest(8, 3, "pluma_rara", 1);
      b.chest(28, 27, "brasa", 1);
      b.herb(26, 25, "ferro_velho", 3);
      b.herb(21, 17, "cristal", 1);
      b.herb(17, 26, "erva", 3);
      b.boss(18, 11);
      b.grow(0.08, 0.36, { snow: [0, 0, 0, 1, 2, 3], rock: [3] });
    },
  },
];

function build(recipe: Recipe, deep: boolean, index: number): FieldMap {
  const id = recipe.ruin ?? `campo_${recipe.biome}`, second = `${id}_2`;
  const b = draft(deep ? second : id, recipe.biome, 900 + index * 2 + (deep ? 1 : 0), recipe.fill, recipe.around);
  if (deep) {
    b.exit("passagem", recipe.back, { map: id, edge: recipe.door });
    if (recipe.out) b.exit("mundi", recipe.out);
    recipe.second(b);
  } else {
    b.exit("mundi", recipe.gate);
    b.exit("passagem", recipe.door, { map: second, edge: recipe.back });
    recipe.first(b);
  }
  return { ...b.map, ...(recipe.ruin && { ruin: recipe.ruin }), ...(recipe.closed && { closed: true as const }) };
}

export const FIELD_IDS: string[] = RECIPES.map((r) => `campo_${r.biome}`);
export const FIELD_MAP_IDS: string[] = FIELD_IDS.flatMap((id) => [id, `${id}_2`]);

export const RUIN_MAP_IDS: string[] = RUIN_RECIPES.flatMap((r) => [r.ruin!, `${r.ruin}_2`]);
const ALL_RECIPES = [...RECIPES, ...RUIN_RECIPES];
const ALL_MAP_IDS = [...FIELD_MAP_IDS, ...RUIN_MAP_IDS];

const built = new Map<string, FieldMap>();
/** O mapa pronto, montado na primeira visita; undefined se o id não é de campo. */
export function fieldMap(id: string): FieldMap | undefined {
  const index = ALL_MAP_IDS.indexOf(id);
  if (index < 0) return undefined;
  let map = built.get(id);
  if (!map) built.set(id, (map = build(ALL_RECIPES[index >> 1]!, index % 2 === 1, index >> 1)));
  return map;
}

export const isField = (map: PlaceMap): map is FieldMap => "biome" in map && "chests" in map;

/** Baús e colheitas de um mapa, ou de todos. */
export const chestsOf = (mapId?: string): Find[] => (mapId ? [mapId] : ALL_MAP_IDS).flatMap((id) => fieldMap(id)?.chests ?? []);
export const plantsOf = (mapId?: string): Find[] => (mapId ? [mapId] : ALL_MAP_IDS).flatMap((id) => fieldMap(id)?.plants ?? []);
