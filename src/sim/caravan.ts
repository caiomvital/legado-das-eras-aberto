/**
 * A caravana: um estabelecimento que só abre de tempos em tempos. Compra o que
 * sobra e vende o que traz; é por ela que dinheiro e mercadoria vêm de fora.
 */
import { timeOfDay } from "./clock";
import type { Economy, EconomyContext, PlaceDef } from "./economy";
import { sideOf } from "./grid";
import { balanceOf, emit } from "./money";
import type { World } from "./world";

export const traderOf = (ctx: EconomyContext): PlaceDef | undefined => ctx.data.places.find((p) => p.trade);
export const isOpen = (state: Economy, place: PlaceDef) => !place.trade || !!state.caravan?.open;

/** Próximo dia de visita a partir de agora. */
export function nextVisit(place: PlaceDef, tick: number): number {
  const { every, from } = place.trade!;
  const { day, hour } = timeOfDay(tick);
  let next = hour < from ? day : day + 1;
  while (next % every !== 0) next++;
  return next;
}

export function tickCaravan(ctx: EconomyContext, state: Economy, world: World): void {
  const place = traderOf(ctx);
  if (!place) return;
  const { day, hour } = timeOfDay(world.tick);
  const trade = place.trade!;
  const stock = state.stock[place.id]!;
  const move = (item: string, amount: number, reason: string) => {
    if (!amount) return;
    stock[item] = (stock[item] ?? 0) + amount;
    state.ledger.push({ tick: world.tick, item, amount, reason });
  };
  if (!state.caravan?.open) {
    const side = sideOf(ctx.grid, place.access);
    const inhabited = world.villagers.some((v) => !v.away && ctx.data.settlers?.includes(v.id) && sideOf(ctx.grid, v) === side);
    if (!inhabited || day % trade.every !== 0 || hour < trade.from || hour >= trade.until || state.caravan?.day === day) return;
    state.caravan = { day, open: true };
    for (const [item, n] of Object.entries(trade.brings)) move(item, n - (stock[item] ?? 0), "chegou com a caravana");
    // Só repõe o que foi gasto na visita anterior: não entra dinheiro sem fim.
    emit(state.money, day, place.id, trade.budget - balanceOf(state.money, place.id), "moedas de fora");
    return;
  }
  if (hour >= trade.from && hour < trade.until && state.caravan.day === day) return;
  // Espera quem já está com mercadoria nos braços.
  const mine = state.jobs.filter((j) => j.kind === "transport" && (j.from.id === place.id || j.to.id === place.id));
  if (mine.length) return;
  for (const [item, n] of Object.entries(stock)) move(item, -n, "partiu com a caravana");
  state.caravan.open = false;
}
