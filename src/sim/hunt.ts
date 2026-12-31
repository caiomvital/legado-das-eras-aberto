/**
 * A caça do Vau: bichos de verdade, contados um a um. Pastam, percebem quem chega,
 * fogem, têm cria e podem rarear. Só andam enquanto o herói está por lá; longe dele,
 * o que continua é a conta: quantos são e quantos nascem.
 */
import { TICK, TICKS_PER_SECOND } from "./clock";
import { isFree, type Grid, type Point } from "./grid";
import { nextRandom, type Rng } from "./rng";

export type GameKind = "coelho" | "veado" | "javali" | "perdiz" | "lobo";
export type WildMood = "anda" | "foge" | "cisca" | "parado";

export interface GameRules {
  name: string;
  walk: number; run: number;
  /** A que distância percebe quem anda; quem corre é percebido de mais longe. */
  hears: number;
  meat: number; hide: number;
  /** Foge voando, por cima do que houver. */
  flies?: boolean;
  start: number; cap: number;
  /** Crias por adulto e por dia, e as estações em que nascem. */
  births: number; breeds: string[];
  /** Estação do defeso, em que não se deve caçar. */
  closed: string | null;
}
export interface HuntRules {
  kinds: Record<GameKind, GameRules>;
  /** Alcance do arco, e quanto a corrida aumenta o que os bichos ouvem. */
  range: number; loud: number;
  /** Chance de acerto: a de quem nunca caçou, o que a prática soma e o que a proximidade soma. */
  aim: { base: number; skill: number; close: number };
  /** Dias sem cria depois de um abate no defeso, e o que isso custa com quem viu. */
  quiet: number; seen: number; shame: number;
  /** Chance por dia de um bicho de fora chegar, quando restam menos de dois. */
  wanders: number;
  /** O lobo: em quantos dias volta a ter fome, quando some de fome, de que distância persegue e o que prefere. */
  wolf: { hungry: number; gone: number; sees: number; catches: number; odds: number; raid: number };
  /** Multa do defeso, em moedas ou em lenha, e o que recusar custa com cada um. */
  fine: { coins: number; wood: number; refuse: number; approval: number };
  /** Dias até a cria virar adulta. */
  grows: number;
  /** Onde podem aparecer: longe da clareira. */
  land: Point[];
}

export interface Wild extends Point {
  id: string; kind: GameKind;
  prevX: number; prevZ: number;
  dirX: number; dirZ: number; travelled: number;
  mood: WildMood; left: number;
  to: Point | null;
  /** Dia em que nasceu; os primeiros já eram adultos. */
  born: number;
  /** Lobo: último dia em que comeu. */
  ate?: number;
}
export interface Hunt {
  rng: Rng; wild: Wild[]; next: number;
  /** Onde o herói estava no passo anterior, para saber se corre. */
  last: Point | null;
  /** Até que dia cada espécie fica sem dar cria. */
  quiet: Partial<Record<GameKind, number>>;
  /** Abates no defeso. */
  broke: number;
  /** O que a Vila do Cedro soube e ainda não cobrou. */
  charge?: { what: string; day: number };
  /** O que aconteceu no último tiro. */
  news: { tick: number; text: string } | null;
}

const KINDS: GameKind[] = ["coelho", "veado", "javali", "perdiz", "lobo"];
/** O que se caça para comer. */
export const PREY: GameKind[] = ["coelho", "veado", "javali", "perdiz"];
const RADIUS = 0.25;
const gap = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.z - b.z);
const pick = <T>(rng: Rng, list: T[]): T => list[Math.floor(nextRandom(rng) * list.length)]!;

function add(hunt: Hunt, kind: GameKind, at: Point, born: number): void {
  hunt.wild.push({
    id: `caca-${hunt.next++}`, kind, x: at.x, z: at.z, prevX: at.x, prevZ: at.z, dirX: -1, dirZ: 1, travelled: 0,
    mood: "parado", left: 5 + Math.floor(nextRandom(hunt.rng) * 40), to: null, born, ...(kind === "lobo" && { ate: Math.max(0, born) }),
  });
}

export function createHunt(rules: HuntRules, seed = 41): Hunt {
  const hunt: Hunt = { rng: { state: seed }, wild: [], next: 1, last: null, quiet: {}, broke: 0, news: null };
  for (const kind of KINDS) for (let n = 0; n < rules.kinds[kind].start; n++) add(hunt, kind, pick(hunt.rng, rules.land), -99);
  return hunt;
}

export const isYoung = (rules: HuntRules, b: Wild, day: number) => day - b.born < rules.grows;
export const countOf = (hunt: Hunt, kind: GameKind) => hunt.wild.filter((b) => b.kind === kind).length;

/** Segue em linha reta até `far` células, parando antes do que estiver no caminho. */
function reach(grid: Grid, from: Point, angle: number, far: number): Point | null {
  let to: Point | null = null;
  for (let d = 0.4; d <= far; d += 0.4) {
    const p = { x: from.x + Math.cos(angle) * d, z: from.z + Math.sin(angle) * d };
    if (!isFree(grid, p.x, p.z, RADIUS)) break;
    to = p;
  }
  return to;
}

/** Um passo do mundo, com o herói por perto. */
export function stepHunt(grid: Grid, rules: HuntRules, hunt: Hunt, hero: Point, day = 1): void {
  const { rng } = hunt;
  const wolves = hunt.wild.filter((b) => b.kind === "lobo"), caught = new Set<Wild>();
  // Quem corre passa de seis células por segundo.
  const running = !!hunt.last && gap(hunt.last, hero) > 6 * TICK;
  hunt.last = { x: hero.x, z: hero.z };
  for (const b of hunt.wild) {
    const kind = rules.kinds[b.kind];
    b.prevX = b.x;
    b.prevZ = b.z;
    const flying = kind.flies && b.mood === "foge" && !!b.to;
    // Algo cresceu ou foi erguido em cima dele.
    if (!flying && !isFree(grid, b.x, b.z, 0.05)) {
      const at = pick(rng, rules.land);
      Object.assign(b, { x: at.x, z: at.z, prevX: at.x, prevZ: at.z, to: null, left: 10, mood: "parado" });
      continue;
    }
    const scared = gap(b, hero) < kind.hears * (running ? rules.loud : 1);
    if (scared && (b.mood !== "foge" || !b.to)) flee(grid, rules, hunt, b, hero);
    if (b.kind === "lobo") {
      if (!scared && day - (b.ate ?? 0) >= rules.wolf.hungry) chase(grid, rules, hunt, b, caught, day);
    } else if (b.mood !== "foge" || !b.to) {
      const wolf = wolves.find((w) => gap(w, b) < kind.hears * 0.8);
      if (wolf) flee(grid, rules, hunt, b, wolf);
    }
    if (b.to) {
      const step = (b.mood === "foge" ? kind.run : kind.walk) * TICK, far = gap(b, b.to);
      if (far > 1e-6) {
        b.dirX = (b.to.x - b.x) / far;
        b.dirZ = (b.to.z - b.z) / far;
      }
      const go = Math.min(step, far), x = b.x + b.dirX * go, z = b.z + b.dirZ * go;
      if (go > 1e-6 && (flying || isFree(grid, x, z, 0.1))) {
        b.x = x;
        b.z = z;
        b.travelled += go;
        if (far > step) continue;
      }
      b.to = null;
      // Fugindo, só para quando se sente longe.
      if (b.mood === "foge" && gap(b, hero) < kind.hears * 2.5) {
        flee(grid, rules, hunt, b, hero);
        if (b.to) continue;
      }
      b.mood = nextRandom(rng) < 0.75 ? "cisca" : "parado";
      b.left = Math.round((3 + nextRandom(rng) * 9) * TICKS_PER_SECOND);
      continue;
    }
    if (--b.left > 0) continue;
    b.to = reach(grid, b, nextRandom(rng) * Math.PI * 2, 1.5 + nextRandom(rng) * 4);
    if (b.to) b.mood = "anda";
    else b.left = 10;
  }
  if (caught.size) hunt.wild = hunt.wild.filter((b) => !caught.has(b));
}

/** Lobo com fome: corre atrás da presa mais próxima e, se a alcança, come. */
function chase(grid: Grid, rules: HuntRules, hunt: Hunt, wolf: Wild, caught: Set<Wild>, day: number): void {
  const prey = hunt.wild.filter((b) => b.kind !== "lobo" && !caught.has(b) && gap(b, wolf) <= rules.wolf.sees && !(b.kind === "perdiz" && b.mood === "foge"))
    .sort((a, b) => gap(a, wolf) - gap(b, wolf))[0];
  if (!prey) return;
  if (gap(prey, wolf) <= rules.wolf.catches) {
    caught.add(prey);
    Object.assign(wolf, { ate: day, mood: "cisca", to: null, left: 8 * TICKS_PER_SECOND });
    return;
  }
  const to = reach(grid, wolf, Math.atan2(prey.z - wolf.z, prey.x - wolf.x), Math.max(0.4, gap(prey, wolf)));
  if (to) Object.assign(wolf, { to, mood: "foge" });
}

/** Escolhe, para o lado contrário ao perigo, a saída mais longa. */
function flee(grid: Grid, rules: HuntRules, hunt: Hunt, b: Wild, from: Point): void {
  const away = Math.atan2(b.z - from.z, b.x - from.x) + (nextRandom(hunt.rng) - 0.5) * 0.5;
  let best: Point | null = null;
  if (rules.kinds[b.kind].flies) {
    // Levanta voo e pousa onde houver chão, passando por cima da mata.
    for (const [turn, far] of [[0, 9], [0.6, 9], [-0.6, 9], [0, 6], [1.2, 7], [-1.2, 7]] as const) {
      const to = { x: b.x + Math.cos(away + turn) * far, z: b.z + Math.sin(away + turn) * far };
      if (!isFree(grid, to.x, to.z, RADIUS)) continue;
      Object.assign(b, { mood: "foge", to });
      return;
    }
  }
  for (const turn of [0, 0.5, -0.5, 1, -1, 1.5, -1.5]) {
    const to = reach(grid, b, away + turn, 7);
    if (to && (!best || gap(to, from) > gap(best, from) + 0.5)) best = to;
  }
  b.mood = "foge";
  b.to = best;
}

/** Bicho distraído ao alcance do arco, o mais próximo. */
export const inRange = (rules: HuntRules, hunt: Hunt, hero: Point): Wild | undefined =>
  hunt.wild.filter((b) => b.mood !== "foge" && gap(b, hero) <= rules.range).sort((a, b) => gap(a, hero) - gap(b, hero))[0];

export const isClosed = (rules: HuntRules, kind: GameKind, season: string) => rules.kinds[kind].closed === season;

/** Solta a flecha. Errar espanta tudo o que está em volta. */
export function shoot(grid: Grid, rules: HuntRules, hunt: Hunt, hero: Point, id: string, skill: number, day: number): Wild | null {
  const b = hunt.wild.find((w) => w.id === id);
  const far = b ? gap(b, hero) : Infinity, { base, close } = rules.aim;
  const chance = far > rules.range * 1.2 || b!.mood === "foge" ? 0 : base + (rules.aim.skill * skill) / 100 + close * (1 - far / rules.range);
  const hit = !!b && nextRandom(hunt.rng) < Math.min(0.95, chance * (isYoung(rules, b, day) ? 0.7 : 1));
  if (hit) hunt.wild = hunt.wild.filter((w) => w !== b);
  for (const other of hunt.wild) if (gap(other, hero) < rules.range * 1.6) flee(grid, rules, hunt, other, hero);
  return hit ? b! : null;
}

export const seasonOpen = (rules: HuntRules, kind: GameKind, season: string) => rules.kinds[kind].closed !== season;

/** O que quem caça por ofício pode tirar sem fazer falta: a espécie mais farta, fora do defeso e acima da metade. */
export function spare(rules: HuntRules, hunt: Hunt, season: string): GameKind | null {
  const share = (k: GameKind) => countOf(hunt, k) / rules.kinds[k].cap;
  const [best] = PREY.filter((k) => seasonOpen(rules, k, season) && share(k) > 0.5).sort((a, b) => share(b) - share(a));
  return best ?? null;
}
export function takeOne(hunt: Hunt, kind: GameKind): void {
  // Os mais velhos primeiro; as crias ficam.
  const [old] = hunt.wild.filter((b) => b.kind === kind).sort((a, b) => a.born - b.born);
  hunt.wild = hunt.wild.filter((b) => b !== old);
}

/** Lobo com fome longe dos olhos: come conforme a fartura, ronda quem guarda carne, ou vai embora. */
function wolfDay(rules: HuntRules, hunt: Hunt, wolf: Wild, day: number, meat: () => boolean): void {
  const { rng } = hunt, idle = day - (wolf.ate ?? 0);
  if (idle < rules.wolf.hungry) return;
  const prey = hunt.wild.filter((b) => b.kind !== "lobo"), full = PREY.reduce((n, k) => n + rules.kinds[k].cap, 0);
  if (nextRandom(rng) < rules.wolf.odds * Math.min(1, (2 * prey.length) / full)) {
    // Coelho e perdiz são mais fáceis; dos grandes, só as crias.
    const easy = prey.filter((b) => b.kind === "coelho" || b.kind === "perdiz" || isYoung(rules, b, day));
    if (easy.length > 2) {
      const eaten = pick(rng, easy);
      hunt.wild = hunt.wild.filter((b) => b !== eaten);
      wolf.ate = day;
      return;
    }
  }
  if (idle >= rules.wolf.raid && meat()) wolf.ate = day;
  else if (idle >= rules.wolf.gone) hunt.wild = hunt.wild.filter((b) => b !== wolf);
}

/** A virada do dia: nascem crias na estação certa, e bichos de fora repovoam o que se perdeu. */
export function huntDay(rules: HuntRules, hunt: Hunt, day: number, season: string, meat: () => boolean = () => false): void {
  const { rng } = hunt;
  for (const wolf of hunt.wild.filter((b) => b.kind === "lobo")) wolfDay(rules, hunt, wolf, day, meat);
  for (const kind of KINDS) {
    const k = rules.kinds[kind], all = hunt.wild.filter((b) => b.kind === kind);
    const adults = all.filter((b) => !isYoung(rules, b, day));
    if (all.length < 2) {
      if (nextRandom(rng) < rules.wanders) add(hunt, kind, pick(rng, rules.land), kind === "lobo" ? day : -99);
      continue;
    }
    if (adults.length < 2 || !k.breeds.includes(season) || day <= (hunt.quiet[kind] ?? 0)) continue;
    const hope = adults.length * k.births * Math.max(0, 1 - all.length / k.cap);
    const born = Math.floor(hope) + (nextRandom(rng) < hope % 1 ? 1 : 0);
    for (let n = 0; n < Math.min(born, k.cap - all.length); n++) add(hunt, kind, pick(rng, adults), day);
  }
}

export function huntError(rules: HuntRules, hunt: Hunt | undefined): string | null {
  const num = (...list: unknown[]) => list.every((n) => Number.isFinite(n));
  const fine = !!hunt && num(hunt.rng?.state, hunt.next, hunt.broke) && typeof hunt.quiet === "object" && Array.isArray(hunt.wild) &&
    new Set(hunt.wild.map((b) => b.id)).size === hunt.wild.length &&
    hunt.wild.every((b) => KINDS.includes(b.kind) && num(b.x, b.z, b.prevX, b.prevZ, b.dirX, b.dirZ, b.travelled, b.left, b.born) &&
      ["anda", "foge", "cisca", "parado"].includes(b.mood) && (b.to === null || num(b.to.x, b.to.z)) && (b.ate === undefined || num(b.ate))) &&
    (hunt.charge === undefined || (typeof hunt.charge.what === "string" && num(hunt.charge.day))) &&
    KINDS.every((kind) => countOf(hunt, kind) <= rules.kinds[kind].cap);
  return fine ? null : "caça inválida";
}
