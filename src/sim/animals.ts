/**
 * Bichos soltos da vila. Têm sorteio próprio e não mexem na economia nem nos moradores,
 * por isso não entram no salvamento: ao abrir a partida, estão em casa.
 */
import { TICK, TICKS_PER_DAY, TICKS_PER_SECOND, timeOfDay } from "./clock";
import { isFree, type Grid, type Point } from "./grid";
import { advanceAlong, findPath } from "./path";
import { nextRandom, type Rng } from "./rng";

export type BeastKind = "gato" | "galinha" | "porco" | "cavalo";
export type BeastMood = "anda" | "foge" | "cisca" | "parado" | "senta" | "dorme";

export interface BeastRules {
  walk: number;
  run: number;
  /** Distância a que se assusta com gente, e com o gato. */
  shy: number;
  /** O que faz ao parar, com o peso de cada coisa, e por quantos segundos. */
  rest: [BeastMood, number, [number, number]][];
  /** Horas em que dorme no abrigo. */
  night: [number, number];
  /** Chance de ir atrás de alguém que passa, em vez de a um dos lugares. */
  follow: number;
}
export interface BeastDef { id: string; kind: BeastKind; home: Point; spots: Point[] }
export interface HerdData { rules: Record<BeastKind, BeastRules>; beasts: BeastDef[] }

export interface Beast extends Point {
  id: string; kind: BeastKind;
  prevX: number; prevZ: number;
  path: Point[];
  dirX: number; dirZ: number; travelled: number;
  mood: BeastMood;
  /** Passos do mundo até escolher outra coisa. */
  left: number;
}
export interface Herd { rng: Rng; beasts: Beast[] }

const RADIUS = 0.2;

export function createHerd(data: HerdData, seed: number): Herd {
  return {
    rng: { state: seed >>> 0 },
    beasts: data.beasts.map(({ id, kind, home }, n) => ({
      id, kind, x: home.x, z: home.z, prevX: home.x, prevZ: home.z, path: [], dirX: -1, dirZ: 1, travelled: 0, mood: "parado", left: 10 + n * 15,
    })),
  };
}

const gap = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.z - b.z);

/** Um passo do mundo. `people` são os que estão à vista, com o herói. */
export function stepHerd(grid: Grid, data: HerdData, herd: Herd, people: Point[], tick: number): void {
  const { hour } = timeOfDay(tick);
  const { rng } = herd;
  for (const b of herd.beasts) {
    const def = data.beasts.find((d) => d.id === b.id)!, rules = data.rules[b.kind];
    b.prevX = b.x;
    b.prevZ = b.z;
    // Algo foi erguido em cima dele: volta para casa.
    if (!isFree(grid, b.x, b.z, 0.05)) Object.assign(b, { x: def.home.x, z: def.home.z, prevX: def.home.x, prevZ: def.home.z, path: [] });
    const go = (to: Point, mood: BeastMood): boolean => {
      const path = findPath(grid, b, to, RADIUS);
      if (!path.length) return false;
      b.path = path;
      b.mood = mood;
      return true;
    };
    const scare = [...people, ...(b.kind === "galinha" ? herd.beasts.filter((o) => o.kind === "gato" && o.mood === "anda") : [])]
      .filter((p) => gap(p, b) < rules.shy).sort((p, q) => gap(p, b) - gap(q, b))[0];
    if (scare && b.mood !== "foge") {
      // Corre para o lado contrário, com um desvio, até onde houver chão livre.
      const away = Math.atan2(b.z - scare.z, b.x - scare.x);
      for (const turn of [nextRandom(rng) - 0.5, 0.9, -0.9, 1.6, -1.6]) {
        const to = { x: b.x + Math.cos(away + turn) * 1.8, z: b.z + Math.sin(away + turn) * 1.8 };
        if (isFree(grid, to.x, to.z, RADIUS) && go(to, "foge")) break;
      }
    }
    if (b.path.length) {
      const pace = b.mood === "foge" ? rules.run : rules.walk, { x, z } = b;
      advanceAlong(b, pace * TICK);
      if (b.x !== x || b.z !== z) {
        b.dirX = b.x - x;
        b.dirZ = b.z - z;
      }
      if (b.path.length) continue;
      b.left = 0;
    }
    if (--b.left > 0) continue;
    const [from, until] = rules.night, late = hour >= from || hour < until;
    if (late) {
      if (gap(b, def.home) > 0.6 && go(def.home, "anda")) continue;
      b.mood = "dorme";
      b.left = TICKS_PER_DAY / 48;
      continue;
    }
    if (b.mood === "anda" || b.mood === "foge") {
      // Chegou: escolhe o que fazer ali.
      let pick = nextRandom(rng) * rules.rest.reduce((n, [, weight]) => n + weight, 0);
      const [mood, , [least, most]] = rules.rest.find(([, weight]) => (pick -= weight) < 0) ?? rules.rest[0]!;
      b.mood = mood;
      b.left = Math.round((least + nextRandom(rng) * (most - least)) * TICKS_PER_SECOND);
      continue;
    }
    const near = people.filter((p) => gap(p, b) < 6);
    const friend = near.length && nextRandom(rng) < rules.follow ? near[Math.floor(nextRandom(rng) * near.length)]! : null;
    const spot = friend ?? def.spots[Math.floor(nextRandom(rng) * def.spots.length)]!;
    const to = { x: spot.x + (nextRandom(rng) - 0.5) * 1.6, z: spot.z + (nextRandom(rng) - 0.5) * 1.6 };
    if (!isFree(grid, to.x, to.z, RADIUS) || !go(to, "anda")) b.left = 10;
  }
}
