/** Dormir: o mundo anda até de manhã, como se o herói esperasse acordado. */
import { START_HOUR, TICKS_PER_DAY } from "./clock";
import { stepWorld, type Game } from "./game";
import type { Grid } from "./grid";
import type { Routine } from "./world";

export const WAKE_HOUR = 8;

export function ticksUntilMorning(tick: number): number {
  const hour = TICKS_PER_DAY / 24;
  const now = (tick + START_HOUR * hour) % TICKS_PER_DAY;
  const wake = WAKE_HOUR * hour;
  return now < wake ? wake - now : TICKS_PER_DAY - now + wake;
}

/** Acorda de manhã, ou antes, se chegar uma carta. */
export function sleep(grid: Grid, game: Game, routines: Routine[]): "manha" | "carta" {
  const state = game.economy?.state;
  const unread = state?.unread ?? 0;
  for (let left = ticksUntilMorning(game.world.tick); left > 0; left--) {
    stepWorld(grid, game, routines);
    if ((state?.unread ?? 0) > unread) return "carta";
  }
  return "manha";
}
