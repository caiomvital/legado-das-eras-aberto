/**
 * A casa do herói no bairro: comprar o terreno, erguer, morar, alugar, vender e deixar de
 * herança. Toda moeda sai de alguém e chega a alguém; o vizinho que muda leva a rotina junto.
 */
import type { Adventure } from "./adventure";
import { timeOfDay } from "./clock";
import { funds, HERO_ACCOUNT, occupy, type Economy, type EconomyContext, type Site } from "./economy";
import { related } from "./family";
import { sideOf, type Point } from "./grid";
import { note } from "./knowledge";
import { balanceOf, pay, type Account } from "./money";
import { nameIn } from "./names";
import { planCost } from "./quarters";
import { spouseOf } from "./social";
import { restart, type Villager, type World } from "./world";

export interface HomeLotRules {
  blueprint: string;
  lot: Point; door: Point;
  /** Preço do terreno, parte do custo que a venda devolve e quanto um vizinho pede acima dele. */
  land: number; resale: number; asking: number;
  /** Aluguel, de quantos em quantos dias, e quantas vezes se perdoa o atraso. */
  rent: number; every: number; patience: number;
  /** Folga que o vizinho guarda depois de comprar ou alugar. */
  spare: number;
}
export interface Deed {
  owner: Account;
  /** Posta para alugar; `tenant`, quem alugou. */
  rent?: boolean;
  tenant?: string;
  /** Dia da última cobrança e quantas falharam seguidas. */
  paid?: number;
  missed?: number;
  /** Quem dorme ali por causa desta casa, e onde dormia antes. */
  moved: Record<string, Point | null>;
}
export type HomeSite = Site & { deed: Deed };

const rulesOf = (ctx: EconomyContext): HomeLotRules => ctx.data.homeLot!;
export const lotHouse = (state: Economy): HomeSite | undefined => state.sites.find((s): s is HomeSite => !!s.deed && s.state !== "cancelada");
/** A casa pronta do herói. */
export const heroHouse = (state: Economy): HomeSite | undefined => {
  const house = lotHouse(state);
  return house?.state === "pronta" && house.deed.owner === HERO_ACCOUNT ? house : undefined;
};
/** Pronta e livre: dá para entrar e dormir. */
export const livesIn = (state: Economy) => {
  const house = heroHouse(state);
  return !!house && !house.deed.tenant;
};
export const homePrice = (ctx: EconomyContext) => rulesOf(ctx).land + planCost(ctx, rulesOf(ctx).blueprint);
export const salePrice = (ctx: EconomyContext) => Math.floor(homePrice(ctx) * rulesOf(ctx).resale);
export const askingPrice = (ctx: EconomyContext, state: Economy) =>
  lotHouse(state)?.deed.owner === ctx.data.money.treasury ? homePrice(ctx) : Math.ceil(homePrice(ctx) * rulesOf(ctx).asking);

export function homeError(ctx: EconomyContext, state: Economy, people: Point[] = []): string | null {
  const { lot, blueprint } = rulesOf(ctx), plan = ctx.data.blueprints.find((b) => b.id === blueprint)!;
  if (lotHouse(state)) return "O terreno já tem dono";
  if (state.sites.some((s) => s.deed)) return "Ainda há material da obra desfeita no terreno";
  if (funds(ctx.data, state, HERO_ACCOUNT) < homePrice(ctx)) return `Faltam moedas: terreno e casa custam ${homePrice(ctx)}`;
  return people.some((p) => p.x > lot.x - 0.35 && p.x < lot.x + plan.w + 0.35 && p.z > lot.z - 0.35 && p.z < lot.z + plan.d + 0.35) ? "Há alguém no terreno" : null;
}

/** Paga o terreno à vila e encomenda a casa: o material e o pedreiro são pagos conforme a obra anda. */
export function orderHome(ctx: EconomyContext, state: Economy, world: World, people: Point[]): string | null {
  const error = homeError(ctx, state, people);
  if (error) return error;
  const { lot, door, blueprint, land } = rulesOf(ctx);
  pay(state.money, timeOfDay(world.tick).day, HERO_ACCOUNT, ctx.data.money.treasury, land, "compra do terreno");
  const site: Site = {
    id: `obra-${state.nextId++}`, blueprint, x: lot.x, z: lot.z, at: { ...door }, delivered: {}, progress: 0, state: "obra",
    payer: HERO_ACCOUNT, deed: { owner: HERO_ACCOUNT, moved: {} },
  };
  state.sites.push(site);
  occupy(ctx, site, true);
  return null;
}

/** O pedreiro entrega a chave. */
export function finishHome(ctx: EconomyContext, state: Economy, world: World): void {
  note(state, world.tick, "Sua casa", "A casa ficou pronta. A chave é sua.");
  tickHome(ctx, state, world, true);
}

/** Desistir da obra devolve o terreno, com o que o cofre puder pagar. */
export function dropHome(ctx: EconomyContext, state: Economy, site: Site, day: number): void {
  const { treasury } = ctx.data.money;
  if (site.deed) pay(state.money, day, treasury, site.deed.owner, Math.min(rulesOf(ctx).land, Math.max(0, funds(ctx.data, state, treasury))), "devolução do terreno");
}

const bedOf = (ctx: EconomyContext, v: Villager): Point | undefined => v.home ?? ctx.data.leisure?.homes[v.id];
/** Quem divide a casa com outros e pode pagar: o de mais folga vem primeiro. */
function seeker(ctx: EconomyContext, state: Economy, world: World, price: number): Villager | undefined {
  const here = world.villagers.filter((v) => !v.away && !v.travel && sideOf(ctx.grid, v) === 0 && bedOf(ctx, v) && sideOf(ctx.grid, bedOf(ctx, v)!) === 0);
  const paired = (id: string) => id === spouseOf(state) || state.couples?.some((c) => c.a === id || c.b === id);
  const shares = (v: Villager) => here.some((o) => o !== v && Math.hypot(bedOf(ctx, o)!.x - bedOf(ctx, v)!.x, bedOf(ctx, o)!.z - bedOf(ctx, v)!.z) < 2);
  return here
    .filter((v) => !paired(v.id) && shares(v) && funds(ctx.data, state, v.id) >= price + rulesOf(ctx).spare)
    .sort((a, b) => balanceOf(state.money, b.id) - balanceOf(state.money, a.id))[0];
}

/** Quem compraria hoje: um vizinho apertado em casa ou, na falta dele, a vila. */
export function buyerFor(ctx: EconomyContext, state: Economy, world: World): Account | null {
  const price = salePrice(ctx), { treasury } = ctx.data.money;
  return seeker(ctx, state, world, price)?.id ?? (funds(ctx.data, state, treasury) >= price ? treasury : null);
}

export function sellHome(ctx: EconomyContext, state: Economy, world: World): string | null {
  const house = heroHouse(state);
  if (!house) return "A casa não é sua";
  const buyer = buyerFor(ctx, state, world);
  if (!buyer || !pay(state.money, timeOfDay(world.tick).day, buyer, HERO_ACCOUNT, salePrice(ctx), "venda da casa")) return "Ninguém tem como comprar agora";
  evict(house);
  house.deed.owner = buyer;
  settleHome(ctx, state, world);
  return null;
}

/** Comprar de volta, da vila ou de quem mora nela. */
export function buyHome(ctx: EconomyContext, state: Economy, world: World): string | null {
  const house = lotHouse(state), price = askingPrice(ctx, state);
  if (!house || house.state !== "pronta" || house.deed.owner === HERO_ACCOUNT) return "Não está à venda";
  if (funds(ctx.data, state, HERO_ACCOUNT) < price) return `Faltam moedas: custa ${price}`;
  pay(state.money, timeOfDay(world.tick).day, HERO_ACCOUNT, house.deed.owner, price, "compra da casa");
  house.deed.owner = HERO_ACCOUNT;
  settleHome(ctx, state, world);
  return null;
}

const evict = (house: HomeSite) => {
  for (const key of ["rent", "tenant", "paid", "missed"] as const) delete house.deed[key];
};
/** Põe para alugar, ou pede a casa de volta. */
export function setRent(ctx: EconomyContext, state: Economy, world: World, on: boolean): string | null {
  const house = heroHouse(state);
  if (!house) return "A casa não é sua";
  evict(house);
  if (on) house.deed.rent = true;
  tickHome(ctx, state, world, true);
  return null;
}

/** Quem deve dormir ali agora. */
function household(state: Economy, { deed }: HomeSite): string[] {
  if (deed.tenant) return [deed.tenant];
  if (deed.owner !== HERO_ACCOUNT) return [deed.owner];
  const spouse = spouseOf(state);
  return spouse && !deed.rent ? [spouse] : [];
}

/** Acerta quem dorme na casa; quem sai volta para onde dormia. */
export function settleHome(ctx: EconomyContext, state: Economy, world: World): void {
  const house = lotHouse(state);
  if (house?.state !== "pronta") return;
  const { deed } = house, move = (v: Villager, to: Point | null) => {
    if (to) v.home = { ...to };
    else delete v.home;
    if (v.period === "descanso" && !v.stay) restart(v);
  };
  // Quem trabalha no Vau não atravessa a estrada toda noite.
  const wanted = household(state, house).filter((id) => {
    const v = world.villagers.find((o) => o.id === id), bed = v && (id in deed.moved ? deed.moved[id] ?? ctx.data.leisure?.homes[id] : bedOf(ctx, v));
    return v && !v.away && (!bed || sideOf(ctx.grid, bed) === 0);
  });
  for (const [id, before] of Object.entries(deed.moved)) {
    if (wanted.includes(id)) continue;
    delete deed.moved[id];
    const v = world.villagers.find((o) => o.id === id);
    if (v) move(v, v.away ? null : before);
  }
  for (const id of wanted) {
    if (id in deed.moved) continue;
    const v = world.villagers.find((o) => o.id === id)!;
    deed.moved[id] = v.home ? { ...v.home } : null;
    move(v, house.at!);
  }
}

/** De hora em hora: cobra o aluguel, procura inquilino e acerta quem mora ali. */
export function tickHome(ctx: EconomyContext, state: Economy, world: World, now = false): void {
  if (!ctx.data.homeLot || (!now && world.tick % 200)) return;
  const house = lotHouse(state);
  if (house?.state !== "pronta") return;
  const { deed } = house, rules = rulesOf(ctx), { day } = timeOfDay(world.tick);
  if (deed.tenant && day - deed.paid! >= rules.every) {
    const name = nameIn(ctx, state, deed.tenant);
    deed.paid = day;
    if (pay(state.money, day, deed.tenant, deed.owner, rules.rent, "aluguel")) deed.missed = 0;
    else if ((deed.missed = (deed.missed ?? 0) + 1) > rules.patience) {
      delete deed.tenant;
      note(state, world.tick, "Sua casa", `${name} não conseguiu mais pagar o aluguel e saiu.`);
    }
  }
  if (deed.rent && !deed.tenant) {
    const v = seeker(ctx, state, world, rules.rent * 2);
    if (v && pay(state.money, day, v.id, deed.owner, rules.rent, "aluguel")) {
      Object.assign(deed, { tenant: v.id, paid: day, missed: 0 });
      note(state, world.tick, "Sua casa", `${nameIn(ctx, state, v.id)} alugou a casa por ${rules.rent} moedas a cada ${rules.every} dias.`);
    }
  }
  settleHome(ctx, state, world);
}

const kinOf = (state: Economy, a: string, b: string) =>
  related(state, a, b) || !!state.children?.some((c) => (c.slot === a && c.parents.includes(b)) || (c.slot === b && c.parents.includes(a)));

/** O dono se foi: fica para o par, um filho ou parente; sem família, para a vila. */
export function passHome(ctx: EconomyContext, state: Economy, world: World, from: Account, skip?: string): void {
  const house = lotHouse(state);
  if (house?.deed.owner !== from) return;
  const { deed } = house, couple = state.couples?.find((c) => c.a === from || c.b === from);
  const spouse = from === HERO_ACCOUNT ? spouseOf(state) : spouseOf(state) === from ? HERO_ACCOUNT : couple ? (couple.a === from ? couple.b : couple.a) : null;
  const here = world.villagers.filter((v) => !v.away && v.id !== from && v.id !== skip).map((v) => v.id);
  const alive = (id: string | null | undefined) => !!id && (here.includes(id) || (id === HERO_ACCOUNT && !state.person?.dead));
  const heir = alive(spouse) ? spouse! : kinOf(state, from, HERO_ACCOUNT) && from !== HERO_ACCOUNT ? HERO_ACCOUNT : here.find((id) => kinOf(state, from, id));
  deed.owner = heir ?? ctx.data.money.treasury;
  if (deed.owner !== HERO_ACCOUNT) evict(house);
}

/** Um morador morreu ou se mudou: a casa segue para a família, e o aluguel acaba. */
export function leaveHome(ctx: EconomyContext, state: Economy, world: World, id: string): void {
  const house = lotHouse(state);
  if (!house) return;
  passHome(ctx, state, world, id);
  if (house.deed.tenant === id) delete house.deed.tenant;
  settleHome(ctx, state, world);
}

/**
 * O protagonista passa a ser `id`. Em vida, a casa continua com quem era (`slot`). Na morte,
 * só acompanha a história se `id` for o par ou da família. Chamada antes de os laços mudarem.
 */
export function inheritHome(ctx: EconomyContext, state: Economy, world: World, id: string, slot: string | null): void {
  const house = lotHouse(state);
  if (!house) return;
  const { deed } = house;
  if (deed.tenant === id) delete deed.tenant;
  if (deed.owner === id) deed.owner = HERO_ACCOUNT;
  else if (deed.owner === HERO_ACCOUNT && slot) {
    deed.owner = slot;
    evict(house);
  } else if (deed.owner === HERO_ACCOUNT && !inheritsHome(state, id)) passHome(ctx, state, world, HERO_ACCOUNT, id);
}

/** Quem herda a casa se a história seguir com esta pessoa. */
export const inheritsHome = (state: Economy, id: string) => spouseOf(state) === id || kinOf(state, HERO_ACCOUNT, id);

/** Uma noite na própria cama devolve a vida e adianta em um dia a cura da ferida. */
export function sleepWell(adventure: Adventure, day: number): void {
  if ((adventure.hurt ?? 0) > day) adventure.hurt!--;
  adventure.hp = adventure.maxHp ?? adventure.hp;
}

export function deedError(data: EconomyContext["data"], state: Economy, point: (p: Point) => boolean): string | null {
  const held = state.sites.filter((s) => s.deed), who = (id: unknown) => typeof id === "string" && id in state.money.balances;
  if (held.length > 1) return "casa repetida";
  for (const { deed, at, blueprint } of held) {
    if (blueprint !== data.homeLot?.blueprint || !at || !point(at) || !who(deed!.owner) || (deed!.tenant !== undefined && (!who(deed!.tenant) || !Number.isInteger(deed!.paid)))) return "casa inválida";
    if (!Object.entries(deed!.moved).every(([id, p]) => data.workers.some((w) => w.id === id) && (p === null || point(p)))) return "casa inválida";
  }
  return null;
}
