/** O herói compra nas lojas da vila o que elas fazem: armas, roupa e cavalo. */
import { WARES } from "../content/compras";
import { ITEMS } from "../content/itens";
import { equip } from "./battle";
import { timeOfDay } from "./clock";
import { available, HERO_ACCOUNT, priceOf, type Economy, type EconomyContext } from "./economy";
import { atlasOf } from "./expedition";
import type { Point } from "./grid";
import { pay } from "./money";
import { gain, newRealm } from "./realm";
import type { World } from "./world";

export const SHOP_REACH = 3;
export const hasHorse = (state: Economy) => !!state.atlas?.mounts.includes("cavalo");

/** O que esta loja tem para o herói agora. */
export function waresAt(ctx: EconomyContext, state: Economy, place: string): { item: string; price: number }[] {
  if (ctx.data.places.find((p) => p.id === place)?.own) return [];
  return Object.entries(WARES).flatMap(([item, ware]) =>
    available(ctx.data, state, { kind: "place", id: place }, item) > 0 && !("mount" in ware && hasHorse(state)) ? [{ item, price: priceOf(ctx.data, item) }] : []);
}

/** Compra e já veste, se for melhor do que o que está em uso. Devolve o motivo da recusa. */
export function buyWare(ctx: EconomyContext, state: Economy, world: World, hero: Point, place: string, item: string): string | null {
  const ware = WARES[item], found = waresAt(ctx, state, place).find((w) => w.item === item);
  if (!ware || !found) return "Acabou, ou já está prometido a outro";
  const { access } = ctx.data.places.find((p) => p.id === place)!;
  if (Math.hypot(hero.x - access.x, hero.z - access.z) > SHOP_REACH) return "Chegue mais perto da loja";
  if (!pay(state.money, timeOfDay(world.tick).day, HERO_ACCOUNT, place, found.price, `compra: ${ctx.data.items[item]!.name}`)) return "Faltam moedas";
  state.stock[place]![item]!--;
  state.ledger.push({ tick: world.tick, item, amount: -1, reason: "consumo: comprado pelo herói" });
  if ("mount" in ware) {
    atlasOf(state).mounts.push(ware.mount);
    return null;
  }
  const realm = (state.realm ??= newRealm(world.rng.state)), next = ITEMS[ware.gear]!;
  gain(realm, ware.gear);
  const worn = realm.gear[next.kind as "arma" | "armadura"];
  if ((next.power ?? 0) > ((worn && ITEMS[worn]?.power) || 0)) equip(realm, ware.gear);
  return null;
}
