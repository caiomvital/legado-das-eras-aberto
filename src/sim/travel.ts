/** Viagem do herói entre regiões: o mundo segue trabalhando durante o caminho. */
import { TICKS_PER_DAY } from "./clock";
import { tickEconomy } from "./economy";
import type { Game } from "./game";
import { hasHorse } from "./ware";
import { stopWork } from "./person";
import type { Grid, Point } from "./grid";
import { noteDeparture, observe } from "./knowledge";
import { tickWorld, type Routine } from "./world";

export const TRAVEL_HOURS = 2;
export const TRAVEL_TICKS = (TICKS_PER_DAY / 24) * TRAVEL_HOURS;

export function travel(grid: Grid, game: Game, routines: Routine[], to: Point): void {
  const { economy, hero, world } = game;
  if (economy) {
    observe(economy.context, economy.state, world, routines, hero);
    noteDeparture(economy.context, economy.state, world, hero);
  }
  // A cavalo, metade do tempo.
  const ticks = Math.round((world.roadTicks ?? TRAVEL_TICKS) * (economy && hasHorse(economy.state) ? 0.5 : 1));
  if (economy) stopWork(economy.state);
  for (let i = 0; i < ticks; i++) {
    tickWorld(grid, game.world, routines);
    if (game.economy) tickEconomy(game.economy.context, game.economy.state, game.world);
  }
  Object.assign(game.hero, { x: to.x, z: to.z, path: [], moving: false });
  game.heroPrev = { x: to.x, z: to.z };
  game.heroPending = 0;
  game.clock.pending = 0;
}
