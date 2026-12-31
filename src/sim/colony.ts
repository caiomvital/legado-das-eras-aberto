/** O povoado novo: fundado quando o primeiro abrigo fica pronto. */
import { timeOfDay } from "./clock";
import type { Economy, EconomyContext } from "./economy";
import { sideOf } from "./grid";
import { emit } from "./money";
import { restart, type World } from "./world";

export const FOUNDING = "abrigo";

export const isFounded = (state: Economy) => state.sites.some((s) => s.blueprint === FOUNDING && s.state === "pronta");
/** Colonos que ainda não vieram; os candidatos a prefeito só vêm se nomeados. */
const waiting = (ctx: EconomyContext, world: World) => world.villagers.filter((v) => v.away && ctx.data.settlers?.includes(v.id) && !ctx.data.families?.includes(v.id));
export const canInvite = (ctx: EconomyContext, state: Economy, world: World) => isFounded(state) && waiting(ctx, world).length > 0;

/** Traz quem faltava, pela estrada, com o dinheiro que cada um já tinha. */
export function inviteSettlers(ctx: EconomyContext, state: Economy, world: World, coins: number, placeCoins: number): boolean {
  const road = ctx.grid.road;
  if (!road || !canInvite(ctx, state, world)) return false;
  const day = timeOfDay(world.tick).day;
  const [, end] = road.ends;
  for (const v of waiting(ctx, world)) {
    delete v.away;
    Object.assign(v, { x: end.x, z: end.z, prevX: end.x, prevZ: end.z });
    restart(v);
    emit(state.money, day, v.id, coins, "chegada ao povoado");
  }
  for (const place of ctx.data.places) {
    // O rancho é do herói, não dos colonos.
    if (place.own) continue;
    if (!place.trade && !place.quarter && sideOf(ctx.grid, place.access) === 1) emit(state.money, day, place.id, placeCoins, "chegada ao povoado");
  }
  return true;
}
