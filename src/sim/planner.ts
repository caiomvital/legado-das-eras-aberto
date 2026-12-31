/**
 * O prefeito que planeja: vê o que falta ao povoado, acha o elo mais fraco e
 * decide a próxima obra. Raciocínio inspirado no prefeito do KaM Remake, sobre
 * os quarteirões, as casas e as oficinas que já existem.
 */
import { funds, type Economy, type EconomyContext } from "./economy";
import { sideOf } from "./grid";
import { houseCost, houseError, openError, orderHouse, orderShop, markQuarter, quarterCost, shopCost, shopError, useError } from "./quarters";
import type { World } from "./world";

export interface Advice { kind: "terreno" | "casa" | "oficina"; what: string; name: string; why: string }

/** Dias de comida guardada por pessoa abaixo dos quais comida vem antes de tudo. */
const FOOD_DAYS = 3;
const WHEAT_LOW = 8, WOOD_LOW = 6;
/** Gente que um quarteirão de roça ou de bosque sustenta: até lá, espera-se o que já foi aberto dar fruto. */
const FED = { roca: 6, bosque: 8 };

/** O que o povoado mais precisa, do mais urgente ao menos. */
export function advise(ctx: EconomyContext, state: Economy, world: World): Advice[] {
  const { data } = ctx, land = data.land!;
  const here = data.places.filter((p) => !p.own && !p.trade && sideOf(ctx.grid, p.access) === 1);
  const stock = (item: string) => here.reduce((n, p) => n + (state.stock[p.id]?.[item] ?? 0), 0);
  const people = Math.max(1, world.villagers.filter((v) => !v.away && sideOf(ctx.grid, v) === 1).length);
  const meals = [data.money.meal!, ...(data.money.mealAlso ?? [])].reduce((n, i) => n + stock(i), 0);

  const list: Advice[] = [];
  const have = (use: string) => (state.quarters ?? []).filter((q) => q.use === use).length;
  const short = (use: keyof typeof FED) => have(use) * FED[use] < people;
  const plot = (use: string, why: string) => list.push({ kind: "terreno", what: use, name: land.uses.find((u) => u.id === use)!.name.toLowerCase(), why });
  const shop = (id: string, why: string) => list.push({ kind: "oficina", what: id, name: data.blueprints.find((b) => b.id === id)!.name.toLowerCase(), why });

  if (meals / people < FOOD_DAYS) {
    // A cadeia vale o seu elo mais fraco: falta trigo, ou falta quem o asse?
    if (stock("trigo") < WHEAT_LOW && short("roca")) plot("roca", "falta trigo para o pão");
    else shop("moinho", "há trigo, mas pouco pão");
  }
  // A lenha das derrubadas que ainda está no chão também conta.
  const fallen = state.sites.reduce((n, s) => n + (s.quarter && s.state === "cancelada" ? s.delivered["tora"] ?? 0 : 0), 0);
  if (stock("tora") + fallen < WOOD_LOW && short("bosque")) plot("bosque", "a lenha está acabando");
  list.push({ kind: "casa", what: land.house, name: "casa", why: "há terreno pronto e falta gente" });
  shop("serra", "a madeira pode virar tábua aqui");
  shop("moinho", "o trigo pode virar pão aqui");
  shop("caca", "a mata tem caça");
  // Sem urgência, cresce o destino que está mais para trás.
  for (const use of [...land.uses].sort((a, b) => have(a.id) / a.max - have(b.id) / b.max)) plot(use.id, "para o povoado crescer por igual");
  return list;
}

/** Só uma obra por vez, e só a que cabe no tesouro com a reserva. Diz o que decidiu. */
export function plan(ctx: EconomyContext, state: Economy, world: World, payer: string, reserve: number): string {
  const land = ctx.data.land!;
  const building = state.sites.some((s) => s.state === "obra" && s.payer === payer && (s.quarter || s.blueprint === land.house || land.shops.includes(s.blueprint)));
  if (building || state.quarters?.some((q) => q.phase !== "pronto")) return state.mayor?.next ?? "Terminando a obra em andamento";
  const spare = funds(ctx.data, state, payer) - reserve;
  const people = [...world.villagers.filter((v) => !v.away), ...(state.heroAt ? [state.heroAt] : [])];
  // A falta de moedas não é impedimento: ele espera juntar em vez de gastar no que importa menos.
  const blocked = (error: string | null) => error !== null && !error.startsWith("Faltam moedas");
  for (const advice of advise(ctx, state, world)) {
    let cost = 0, act: () => string | null;
    if (advice.kind === "terreno") {
      const spot = land.quarters
        .filter((q) => !openError(ctx, state, q.id) && !blocked(useError(ctx, state, q.id, advice.what, payer)))
        .sort((a, b) => quarterCost(ctx, a.id, advice.what) - quarterCost(ctx, b.id, advice.what))[0];
      if (!spot) continue;
      cost = quarterCost(ctx, spot.id, advice.what);
      act = () => markQuarter(ctx, state, world, spot.id, advice.what, payer);
    } else {
      const house = advice.kind === "casa";
      const error = (id: string) => (house ? houseError(ctx, state, id, payer) : shopError(ctx, state, id, advice.what, payer));
      const spot = state.quarters?.find((q) => !blocked(error(q.id)));
      if (!spot) continue;
      cost = house ? houseCost(ctx) : shopCost(ctx, advice.what);
      act = () => (house ? orderHouse(ctx, state, people, spot.id, payer) : orderShop(ctx, state, people, spot.id, advice.what, payer));
    }
    if (spare < cost) return `Juntando ${cost} moedas para ${advice.name}: ${advice.why}`;
    if (act() === null) return `Abrindo ${advice.name}: ${advice.why}`;
  }
  return "O plano do Vau está completo";
}
