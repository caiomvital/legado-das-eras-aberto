import { isFree, type Grid, type Point } from "./grid";
import { advanceAlong, findPath } from "./path";

export const HERO_RADIUS = 0.3;
/** Células por segundo. Valor provisório. */
export const HERO_SPEED = 4.5;
export const STEP = 1 / 60;
/** Quem segue andando sem parar começa a correr: anda por `after` segundos e acelera em `ramp`. */
export const RUN = { after: 0.6, ramp: 0.5, boost: 1.9 };

/** Quem tem cavalo monta depois de correr um pouco, e desmonta ao parar. */
export const RIDE = { after: 1.7, ramp: 0.5, boost: 3.1 };

/** Estado serializável do herói. */
export interface Hero {
  x: number;
  z: number;
  /** Direção do olhar no plano xz. */
  dirX: number;
  dirZ: number;
  moving: boolean;
  path: Point[];
  /** Distância total andada, usada pela animação. */
  travelled: number;
  /** Multiplicador de passo, do corpo do herói. */
  speed?: number;
  /** Só o herói corre: há quantos segundos anda sem parar. */
  pace?: number;
  /** Tem um cavalo à mão: ao ar livre, segue montado. */
  horse?: boolean;
}

const ramp = (pace: number, from: { after: number; ramp: number }) => Math.min(1, Math.max(0, (pace - from.after) / from.ramp));
export const isRiding = (hero: Hero) => !!hero.horse && (hero.pace ?? 0) > RIDE.after;

/** Quanto a corrida multiplica o passo agora. */
export const runBoost = (hero: Hero) => 1 + (RUN.boost - 1) * ramp(hero.pace ?? 0, RUN) + (hero.horse ? (RIDE.boost - RUN.boost) * ramp(hero.pace ?? 0, RIDE) : 0);

export function createHero(spawn: Point): Hero {
  return { x: spawn.x, z: spawn.z, dirX: 0.707, dirZ: 0.707, moving: false, path: [], travelled: 0 };
}

export function commandMoveTo(grid: Grid, hero: Hero, target: Point): void {
  hero.path = findPath(grid, hero, target, HERO_RADIUS);
}

/**
 * Avança um passo. `manual` é a direção do teclado no plano do mundo
 * (ou null); quando presente, cancela o caminho do clique.
 */
export function stepHero(grid: Grid, hero: Hero, manual: Point | null, dt = STEP): void {
  const startX = hero.x;
  const startZ = hero.z;
  const boost = runBoost(hero), before = hero.travelled;
  const budget = HERO_SPEED * (hero.speed ?? 1) * boost * dt;

  if (manual && (manual.x || manual.z)) {
    hero.path = [];
    const len = Math.hypot(manual.x, manual.z);
    const mx = (manual.x / len) * budget;
    const mz = (manual.z / len) * budget;
    // Eixos separados permitem deslizar junto às paredes.
    if (isFree(grid, hero.x + mx, hero.z, HERO_RADIUS)) hero.x += mx;
    if (isFree(grid, hero.x, hero.z + mz, HERO_RADIUS)) hero.z += mz;
    hero.dirX = manual.x / len;
    hero.dirZ = manual.z / len;
    hero.travelled += Math.hypot(hero.x - startX, hero.z - startZ);
  } else {
    advanceAlong(hero, budget);
  }

  const moved = Math.hypot(hero.x - startX, hero.z - startZ);
  hero.moving = moved > 1e-6;
  // Correndo, a passada é mais larga: as pernas não aceleram tanto quanto o corpo.
  if (hero.moving) hero.travelled = before + moved / Math.sqrt(boost);
  if (hero.pace !== undefined) hero.pace = hero.moving ? Math.min(hero.horse ? RIDE.after + RIDE.ramp : RUN.after + RUN.ramp, hero.pace + dt) : 0;
}
