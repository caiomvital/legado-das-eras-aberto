/** O que a exploração cobra: feridas que duram dias e comida levada na mochila. */
import { timeOfDay } from "./clock";
import { HERO_ACCOUNT, priceOf, type Economy, type EconomyContext } from "./economy";
import type { Adventure } from "./adventure";
import { pay } from "./money";
import { foodRoom } from "./expedition";
import type { World } from "./world";

export const INJURY = { defeatDays: 3, badlyDays: 2, badly: 0.25, hpLoss: 0.25, damageLoss: 2 };
export const PROVISION = { max: 3, heal: 12 };

export const injuredDays = (state: Adventure, day: number) => Math.max(0, (state.hurt ?? 0) - day);

/** Perder, ou sair por um fio, deixa ferida. A pior vale. */
export function injure(state: Adventure, day: number, defeated: boolean, maxHp: number): number {
  const days = defeated ? INJURY.defeatDays : state.hp < maxHp * INJURY.badly ? INJURY.badlyDays : 0;
  if (days) state.hurt = Math.max(state.hurt ?? 0, day + days);
  return days;
}

/** Em partida de vida única, cair já ferido é o fim. Devolve se foi. */
export function perish(state: Economy, adventure: Adventure, day: number): boolean {
  const { person } = state;
  if (!state.mortal || !person || person.dead || injuredDays(adventure, day) <= 0) return false;
  person.dead = day;
  person.work = null;
  return true;
}

export const provisionPrice = (ctx: EconomyContext, place: string) =>
  priceOf(ctx.data, ctx.data.money.meal!) + (ctx.data.places.find((p) => p.id === place)?.markup ?? 0);

/** Compra um pão para levar. Devolve o motivo de não dar. */
export function takeProvision(ctx: EconomyContext, state: Economy, adventure: Adventure, world: World, place: string): string | null {
  const item = ctx.data.money.meal!;
  if ((adventure.provisions ?? 0) >= foodRoom(state.atlas)) return "A mochila não leva mais que isso";
  if (!(state.stock[place]?.[item]! > 0)) return "Não há pão aqui agora";
  if (!pay(state.money, timeOfDay(world.tick).day, HERO_ACCOUNT, place, provisionPrice(ctx, place), "provisão")) return "Faltam moedas";
  state.stock[place]![item]!--;
  state.ledger.push({ tick: world.tick, item, amount: -1, reason: "consumo: provisão" });
  adventure.provisions = (adventure.provisions ?? 0) + 1;
  return null;
}

/** Comer cura um pouco e conta como a refeição do dia. */
export function eatProvision(state: Economy, adventure: Adventure, world: World, maxHp: number): string | null {
  if (!adventure.provisions) return "A mochila está vazia";
  if (adventure.encounter) return "Não no meio de uma luta";
  const person = state.person;
  const { day } = timeOfDay(world.tick);
  if (adventure.hp >= maxHp && (!person || person.lastMeal === day)) return "Você não precisa comer agora";
  adventure.provisions--;
  adventure.hp = Math.min(maxHp, adventure.hp + PROVISION.heal);
  if (person) {
    person.lastMeal = day;
    person.hunger = 0;
  }
  return null;
}

