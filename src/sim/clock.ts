/** Passos do mundo por segundo de jogo. */
export const TICKS_PER_SECOND = 10;
export const TICK = 1 / TICKS_PER_SECOND;
/** Um dia dura 8 minutos de jogo em 1x (GDD). */
export const TICKS_PER_DAY = 8 * 60 * TICKS_PER_SECOND;
export const START_HOUR = 8;

export const SPEEDS = [1, 2, 4, 8, 16] as const;
export type Speed = (typeof SPEEDS)[number];
/** Cada motivo de pausa é liberado separadamente. */
export type PauseReason = "manual" | "oculta" | "construcao" | "dialogo" | "combate" | "menu" | "viagem" | "mapa" | "legado";

export interface Clock {
  speed: Speed;
  pauses: PauseReason[];
  /** Tempo de jogo ainda não convertido em passo. */
  pending: number;
}

export function createClock(): Clock {
  return { speed: 1, pauses: [], pending: 0 };
}

export function isPaused(clock: Clock): boolean {
  return clock.pauses.length > 0;
}

export function setPause(clock: Clock, reason: PauseReason, paused: boolean): void {
  const others = clock.pauses.filter((r) => r !== reason);
  clock.pauses = paused ? [...others, reason] : others;
}

/** Consome tempo real e devolve o tempo de jogo e os passos do mundo devidos. */
export function advanceClock(clock: Clock, realSeconds: number): { gameSeconds: number; ticks: number } {
  if (isPaused(clock)) return { gameSeconds: 0, ticks: 0 };
  const gameSeconds = realSeconds * clock.speed;
  clock.pending += gameSeconds;
  let ticks = 0;
  while (clock.pending >= TICK - 1e-9) {
    clock.pending -= TICK;
    ticks++;
  }
  return { gameSeconds, ticks };
}

export function timeOfDay(tick: number): { day: number; hour: number; minute: number } {
  const total = tick + (START_HOUR * TICKS_PER_DAY) / 24;
  const minutes = Math.floor(((total % TICKS_PER_DAY) / TICKS_PER_DAY) * 24 * 60);
  return { day: Math.floor(total / TICKS_PER_DAY) + 1, hour: Math.floor(minutes / 60), minute: minutes % 60 };
}
