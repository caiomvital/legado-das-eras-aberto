/**
 * O prefeito do Vau. O que ele é fica guardado aqui; o livro-caixa registra o
 * dinheiro como ele o declararia, sem dizer de onde veio de verdade.
 */
import { TICKS_PER_DAY, timeOfDay } from "./clock";
import { isFounded } from "./colony";
import { funds, occupy, priceOf, type Economy, type EconomyContext, type Site } from "./economy";
import { note } from "./knowledge";
import { balanceOf, emit, pay, type Account } from "./money";
import { plan } from "./planner";
import { nextRandom } from "./rng";
import { restart, type World } from "./world";

export interface Candidate { id: string; name: string; reputation: string; honest: number; inherit: number }

export interface Government {
  candidates: Candidate[];
  treasury: Account;
  salary: number;
  /** Economias com que o prefeito chega. */
  arrival: number;
  inheritance: number;
  /** Quanto um desonesto tira por dia. */
  skim: [number, number];
  deposit: number;
  road: { blueprint: string; spots: { x: number; z: number }[] };
  house: { blueprint: string; x: number; z: number; savings: number };
}

export interface Mayor {
  id: string;
  honest: boolean;
  skim: number;
  /** Dia em que uma herança chega; 0 se não há. */
  inheritance: number;
  order: "estrada" | null;
  /** Crescer por conta própria, com a verba do tesouro. */
  plan?: boolean;
  /** O que decidiu por último, e por quê. */
  next?: string;
  /** Último dia em que as contas da manhã foram feitas. */
  day: number;
  since?: number;
  /** Quanto já saiu do tesouro sem ser declarado, e se uma herança de fato chegou. */
  diverted?: number;
  inherited?: boolean;
  /** Cartas a caminho. */
  letters?: { written: number; arrives: number; text: string }[];
}

/** Salários guardados antes de qualquer obra do plano. */
const RESERVE_DAYS = 5;

const hash = (text: string) => [...text].reduce((h, c) => Math.imul(h ^ c.charCodeAt(0), 0x01000193) >>> 0, 0x811c9dc5);

/** Nomeia, ou troca, o prefeito. Os traços são sorteados agora e não mudam. */
export function appoint(ctx: EconomyContext, state: Economy, world: World, id: string): boolean {
  const gov = ctx.data.government;
  const road = ctx.grid.road;
  const candidate = gov?.candidates.find((c) => c.id === id);
  const person = world.villagers.find((v) => v.id === id);
  if (!gov || !road || !candidate || !person || state.mayor?.id === id || !isFounded(state)) return false;
  const former = world.villagers.find((v) => v.id === state.mayor?.id);
  if (former) former.away = true;

  const day = timeOfDay(world.tick).day;
  // Depende da partida e da hora da nomeação, mas não muda ao recarregar.
  const rng = { state: (state.chance.state ^ Math.imul(world.tick + 1, 2654435761) ^ hash(id)) >>> 0 };
  const honest = nextRandom(rng) < candidate.honest;
  const [low, high] = gov.skim;
  const skim = low + Math.floor(nextRandom(rng) * (high - low + 1));
  const inheritance = nextRandom(rng) < candidate.inherit ? day + 2 : 0;
  state.mayor = { id, honest, skim, inheritance, order: state.mayor?.order ?? null, ...(state.mayor?.plan && { plan: true }), day: day - 1, since: day };

  delete person.away;
  const [, end] = road.ends;
  Object.assign(person, { x: end.x, z: end.z, prevX: end.x, prevZ: end.z });
  restart(person);
  if (!state.money.ledger.some((t) => t.to === id)) emit(state.money, day, id, gov.arrival, "chegada ao povoado");
  return true;
}

export function orderRoad(state: Economy): boolean {
  if (!state.mayor || state.mayor.order) return false;
  state.mayor.order = "estrada";
  return true;
}

/** Passa o crescimento do povoado ao prefeito, ou o toma de volta. */
export function delegate(state: Economy): boolean {
  if (!state.mayor) return false;
  state.mayor.plan = !state.mayor.plan;
  delete state.mayor.next;
  return true;
}

export function deposit(ctx: EconomyContext, state: Economy, world: World, from: Account, amount = ctx.data.government?.deposit ?? 0): boolean {
  const gov = ctx.data.government;
  if (!gov || !isFounded(state) || funds(ctx.data, state, from) < 1) return false;
  pay(state.money, timeOfDay(world.tick).day, from, gov.treasury, Math.min(amount, funds(ctx.data, state, from)), "depósito");
  return true;
}

const siteAt = (state: Economy, x: number, z: number) => state.sites.find((s) => !s.repair && s.x === x && s.z === z);

/** Com a estrada toda calçada, a viagem leva a metade do tempo. */
export function paveRoad(ctx: EconomyContext, state: Economy, world: World): void {
  const { road } = ctx.grid;
  const total = ctx.data.government?.road.spots.length;
  const done = roadDone(ctx, state);
  if (road && total && done) world.roadTicks = Math.round(road.ticks * (1 - (0.5 * done) / total));
}

export const roadDone = (ctx: EconomyContext, state: Economy) =>
  ctx.data.government?.road.spots.filter((p) => siteAt(state, p.x, p.z)?.state === "pronta").length ?? 0;

function place(ctx: EconomyContext, state: Economy, blueprint: string, x: number, z: number, payer: Account): void {
  const site: Site = { id: `obra-${state.nextId++}`, blueprint, x, z, delivered: {}, progress: 0, state: "obra", payer };
  state.sites.push(site);
  // Bloqueia já, como ao reabrir a partida salva.
  occupy(ctx, site, true);
}

/** Alguém está em cima do lote? A obra espera para não prender ninguém. */
function occupied(ctx: EconomyContext, state: Economy, world: World, id: string, x: number, z: number): boolean {
  const plan = ctx.data.blueprints.find((b) => b.id === id)!;
  const people = [...world.villagers.filter((v) => !v.away), ...(state.heroAt ? [state.heroAt] : [])];
  return people.some((p) => p.x > x - 0.5 && p.x < x + plan.w + 0.5 && p.z > z - 0.5 && p.z < z + plan.d + 0.5);
}

/** O que uma obra custa a quem paga: material, transporte e trabalho. */
function costOf(ctx: EconomyContext, id: string): number {
  const plan = ctx.data.blueprints.find((b) => b.id === id)!;
  const carried = Object.entries(plan.cost).reduce((n, [item, q]) => n + q * (priceOf(ctx.data, item) + ctx.data.money.carrierWage), 0);
  return carried + (plan.wage ?? 0);
}

/** Uma vez por manhã. */
export function govern(ctx: EconomyContext, state: Economy, world: World): void {
  const gov = ctx.data.government;
  const mayor = state.mayor;
  if (!gov || !mayor) return;
  // Cartas chegam quando chegam, seja a hora que for.
  for (const letter of mayor.letters?.filter((l) => l.arrives <= world.tick) ?? []) {
    const name = gov.candidates.find((c) => c.id === mayor.id)!.name;
    note(state, letter.written, `Carta de ${name}`, letter.text);
    state.unread = (state.unread ?? 0) + 1;
    mayor.letters = mayor.letters!.filter((l) => l !== letter);
  }
  const { day, hour } = timeOfDay(world.tick);
  if (day <= mayor.day || hour < 8) return;
  // Partidas anteriores às cartas passam a receber a partir de agora.
  mayor.since ??= day;
  mayor.day = day;
  const take = (amount: number, reason: string) => {
    const paid = Math.min(amount, Math.max(0, funds(ctx.data, state, gov.treasury)));
    pay(state.money, day, gov.treasury, mayor.id, paid, reason);
    return paid;
  };
  take(gov.salary, "salário do prefeito");
  if (!mayor.honest) mayor.diverted = (mayor.diverted ?? 0) + take(mayor.skim, "outras entradas");
  if (mayor.inheritance && day >= mayor.inheritance) {
    emit(state.money, day, mayor.id, gov.inheritance, "outras entradas");
    mayor.inheritance = 0;
    mayor.inherited = true;
  }

  // Um trecho por dia, enquanto houver verba.
  const { road, house } = gov;
  const open = road.spots.some((p) => siteAt(state, p.x, p.z)?.state === "obra");
  const next = road.spots.find((p) => !siteAt(state, p.x, p.z));
  if (mayor.order && !open && next && funds(ctx.data, state, gov.treasury) >= costOf(ctx, road.blueprint)) {
    place(ctx, state, road.blueprint, next.x, next.z, gov.treasury);
  }
  // A estrada pedida vem antes de crescer.
  if (mayor.plan && !(mayor.order && next)) mayor.next = plan(ctx, state, world, gov.treasury, RESERVE_DAYS * gov.salary);
  if (!siteAt(state, house.x, house.z) && funds(ctx.data, state, mayor.id) >= house.savings && !occupied(ctx, state, world, house.blueprint, house.x, house.z)) {
    place(ctx, state, house.blueprint, house.x, house.z, mayor.id);
  }
  // Uma carta a cada dois dias, que leva um dia para chegar.
  if (day > mayor.since && (day - mayor.since) % 2 === 0) {
    (mayor.letters ??= []).push({ written: world.tick, arrives: world.tick + TICKS_PER_DAY, text: letter(ctx, state, world.tick) });
  }
}

/** O que o prefeito escreve. O honesto conta; o outro omite, arredonda ou inventa. */
function letter(ctx: EconomyContext, state: Economy, tick: number): string {
  const gov = ctx.data.government!;
  const mayor = state.mayor!;
  const rng = { state: (state.chance.state ^ Math.imul(tick + 7, 2654435761)) >>> 0 };
  const treasury = balanceOf(state.money, gov.treasury);
  const road = `Calçamos ${roadDone(ctx, state)} de ${gov.road.spots.length} trechos.`;
  const house = !!siteAt(state, gov.house.x, gov.house.z);
  const work = mayor.plan && mayor.next ? ` ${mayor.next}.` : "";
  if (mayor.honest) {
    return `${road}${work} Restam ${treasury} moedas no tesouro.` + (house && mayor.inherited ? " Recebi uma herança e vou levantar uma casa." : "");
  }
  const claim = nextRandom(rng) < 0.5
    ? `${road} Restam ${treasury + Math.round((mayor.diverted ?? 0) * 0.7)} moedas no tesouro.`
    : "A obra anda devagar, o material está caro. No mais, tudo em ordem.";
  // Da casa, ou não fala, ou fala em herança.
  return claim + (house && (mayor.inherited || nextRandom(rng) < 0.5) ? " Um parente me deixou algo, vou levantar uma casa." : "");
}
