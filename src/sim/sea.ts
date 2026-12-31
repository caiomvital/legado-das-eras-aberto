/** O mar: navio, tripulação, ilhas a descobrir e rotas entregues a um capitão. */
import { SEA } from "../content/mar";
import { MARKET } from "../content/mercado";
import { afterGlut, sold } from "./market";
import { TICKS_PER_DAY, timeOfDay } from "./clock";
import { HERO_ACCOUNT, type Economy } from "./economy";
import type { Atlas } from "./expedition";
import { note } from "./knowledge";
import { emit, spend } from "./money";
import { nextRandom } from "./rng";
import { planMeet } from "./road";
import type { World } from "./world";

export interface Sailor { name: string; skill: number; trait: string }
export interface Ship {
  kind: string;
  hull: number;
  food: number;
  crew: Sailor[];
  hold: Record<string, number>;
  /** Ilhas já achadas e as cartas já vendidas. */
  found: string[];
  sold: string[];
  /** Com um capitão numa rota: o navio não está à disposição. */
  route?: { isle: string; back: number };
}

export interface Isle { id: string; name: string; days: number; good: string }

export function isles(seed: number): Isle[] {
  const rng = { state: (seed ^ 0x5eaf00d) >>> 0 };
  const names = [...SEA.isleNames];
  const goods = Object.keys(SEA.goods);
  return Array.from({ length: SEA.isles }, (_, i) => ({
    id: `m${i}`,
    name: names.splice(Math.floor(nextRandom(rng) * names.length), 1)[0]!,
    days: 2 + i,
    good: goods[(i + Math.floor(nextRandom(rng) * 2)) % goods.length]!,
  }));
}

export const isleOf = (atlas: Atlas, id: string | null) => isles(atlas.seed).find((i) => i.id === id) ?? null;
export const spec = (ship: Ship) => SEA.ships[ship.kind as keyof typeof SEA.ships];
export const holdUsed = (ship: Ship) => Object.values(ship.hold).reduce((n, v) => n + v, 0);
export const skillOf = (ship: Ship) => Math.max(0, ...ship.crew.map((s) => s.skill));
export const has = (ship: Ship, trait: string) => ship.crew.some((s) => s.trait === trait);
export const sailDays = (ship: Ship, days: number) => Math.max(1, Math.ceil(days * spec(ship).speed) - (skillOf(ship) >= 3 ? 1 : 0));
const dayOf = (world: World) => timeOfDay(world.tick).day;

/** Quem está no cais hoje procurando embarcar. */
export function candidates(atlas: Atlas, day: number): Sailor[] {
  const rng = { state: (atlas.seed ^ (day * 2654435761)) >>> 0 };
  const pick = <T>(list: T[]) => list[Math.floor(nextRandom(rng) * list.length)]!;
  const taken = new Set(atlas.ship?.crew.map((s) => s.name));
  return [1, 2, 3]
    .map(() => ({ name: pick(SEA.sailors), skill: 1 + Math.floor(nextRandom(rng) * 3), trait: pick(SEA.traits) }))
    .filter((s, i, all) => !taken.has(s.name) && all.findIndex((o) => o.name === s.name) === i);
}

export function buyShip(state: Economy, world: World, kind: string): string | null {
  const atlas = state.atlas!;
  const ship = SEA.ships[kind as keyof typeof SEA.ships];
  if (!ship || atlas.ship?.kind === kind) return "Você já tem";
  if (atlas.ship && ship.price < spec(atlas.ship).price) return "Não vale trocar por menor";
  if (atlas.ship?.route) return "O navio está no mar com o capitão";
  if (!spend(state.money, dayOf(world), HERO_ACCOUNT, ship.price, `navio: ${ship.name}`)) return "Faltam moedas";
  atlas.ship = { kind, hull: 100, food: atlas.ship?.food ?? 0, crew: atlas.ship?.crew ?? [], hold: atlas.ship?.hold ?? {}, found: atlas.ship?.found ?? [], sold: atlas.ship?.sold ?? [] };
  return null;
}

export function hire(state: Economy, world: World, name: string): string | null {
  const atlas = state.atlas!;
  const ship = atlas.ship;
  const sailor = candidates(atlas, dayOf(world)).find((s) => s.name === name);
  if (!ship || !sailor) return "Ninguém com esse nome no cais";
  if (ship.crew.length >= spec(ship).crew + 1) return "Não há mais beliche";
  ship.crew.push(sailor);
  return null;
}

export function fire(ship: Ship, name: string): void {
  ship.crew = ship.crew.filter((s) => s.name !== name);
}

export function stock(state: Economy, world: World): string | null {
  const ship = state.atlas!.ship!;
  if (ship.food >= SEA.maxFood) return "O porão de comida está cheio";
  const amount = Math.min(5, SEA.maxFood - ship.food);
  if (!spend(state.money, dayOf(world), HERO_ACCOUNT, amount * SEA.food, "mantimentos")) return "Faltam moedas";
  ship.food += amount;
  return null;
}

export function repair(state: Economy, world: World): string | null {
  const ship = state.atlas!.ship!;
  const points = 100 - ship.hull;
  if (!points) return "O casco está inteiro";
  if (!spend(state.money, dayOf(world), HERO_ACCOUNT, Math.ceil(points / 10) * SEA.repair, "reparo do casco")) return "Faltam moedas";
  ship.hull = 100;
  return null;
}

/** Motivo de não poder zarpar para uma travessia de `days`, ou null. */
export function sailError(ship: Ship | undefined, days: number): string | null {
  if (!ship) return "Você não tem navio";
  if (ship.route) return "O navio está no mar com o capitão";
  if (ship.crew.length < spec(ship).crew) return `Faltam marinheiros: são precisos ${spec(ship).crew}`;
  if (ship.hull < SEA.seaworthy) return "O casco não aguenta: conserte antes";
  if (ship.food < days) return `Faltam mantimentos: ${days} dia(s) de mar`;
  return null;
}

/** Zarpar para uma ilha achada, para o porto (`port`), ou à procura (`to` = "mar"). */
export function sail(state: Economy, world: World, to: string, port: string): string | null {
  const atlas = state.atlas!;
  const ship = atlas.ship;
  if (atlas.trip) return "Já está a caminho";
  const from = isleOf(atlas, atlas.at);
  if (!from && atlas.at !== port) return "O navio sai do porto";
  if (to === atlas.at) return "Você já está aqui";
  const isle = isleOf(atlas, to);
  if (to !== "mar" && to !== port && (!isle || !ship?.found.includes(to))) return "Você não sabe onde fica";
  const raw = to === "mar" ? SEA.explore : to === port ? from!.days : from ? Math.abs(isle!.days - from.days) + 1 : isle!.days;
  const days = ship ? sailDays(ship, raw) : raw;
  // Voltar da ilha é sempre possível, para ninguém ficar preso nela.
  const homeward = to === port && !!from;
  const error = homeward ? null : sailError(ship, days);
  if (error) return error;
  const wages = days * SEA.wage * ship!.crew.length;
  const short = ship!.food < days || (state.money.balances[HERO_ACCOUNT] ?? 0) < wages;
  if (!homeward && short) return `Faltam ${wages} moedas de soldo`;
  spend(state.money, dayOf(world), HERO_ACCOUNT, Math.min(wages, state.money.balances[HERO_ACCOUNT] ?? 0), "soldo da tripulação");
  ship!.food = Math.max(0, ship!.food - days);
  // Fome ou calote custam um homem.
  if (short) ship!.crew.pop();
  atlas.trip = { to, left: days * TICKS_PER_DAY, sea: true };
  atlas.at = null;
  planMeet(atlas, days);
  return null;
}

/** Fim de uma travessia: chega, ou descobre (ou não) uma ilha nova. */
export function landfall(state: Economy, world: World, port: string): string {
  const atlas = state.atlas!;
  const ship = atlas.ship!;
  const to = atlas.trip!.to!;
  atlas.trip = null;
  if (to !== "mar") {
    atlas.at = to;
    return to === port ? "Você atraca no porto." : `Você lança âncora em ${isleOf(atlas, to)!.name}.`;
  }
  const unknown = isles(atlas.seed).find((i) => !ship.found.includes(i.id));
  const rng = { state: (atlas.seed ^ world.tick) >>> 0 };
  if (!unknown || nextRandom(rng) > 0.35 + 0.2 * skillOf(ship)) {
    atlas.at = port;
    return "Só água até onde a vista alcança. Vocês voltam ao porto.";
  }
  ship.found.push(unknown.id);
  atlas.at = unknown.id;
  note(state, world.tick, "Diário de bordo", `${unknown.name}, a ${unknown.days} dia(s) do porto. Há ${SEA.goods[unknown.good]}.`);
  return `Terra à vista: ${unknown.name}. Você a desenha na carta.`;
}

export function loadGood(state: Economy, world: World): string | null {
  const atlas = state.atlas!;
  const isle = isleOf(atlas, atlas.at);
  const ship = atlas.ship;
  if (!isle || !ship) return "Não há o que carregar";
  if (holdUsed(ship) >= spec(ship).hold) return "O porão está cheio";
  if (!spend(state.money, dayOf(world), HERO_ACCOUNT, SEA.buy, `compra de ${isle.good}`)) return "Faltam moedas";
  ship.hold[isle.good] = (ship.hold[isle.good] ?? 0) + 1;
  return null;
}

/** O que o porto paga hoje por uma unidade. */
export const portPrice = (atlas: Atlas, port: string, good: string, day: number) => afterGlut(SEA.portPrice, atlas, port, good, day);

function market(atlas: Atlas, port: string, good: string, day: number): number {
  const price = portPrice(atlas, port, good, day);
  sold(atlas, port, good, day);
  return price;
}

export function unload(state: Economy, world: World, good: string, port: string): string | null {
  const ship = state.atlas!.ship!;
  if (!ship.hold[good]) return "Não há isso no porão";
  if (!--ship.hold[good]!) delete ship.hold[good];
  emit(state.money, dayOf(world), HERO_ACCOUNT, market(state.atlas!, port, good, dayOf(world)), `venda de ${good}`);
  return null;
}

export const chartValue = (isle: Isle) => SEA.chart.base + SEA.chart.perDay * isle.days;

/** Os cartógrafos do porto pagam uma vez por ilha nova. */
export function sellChart(state: Economy, world: World, id: string): string | null {
  const atlas = state.atlas!;
  const ship = atlas.ship!;
  if (!ship.found.includes(id) || ship.sold.includes(id)) return "Essa carta não vale nada";
  ship.sold.push(id);
  emit(state.money, dayOf(world), HERO_ACCOUNT, chartValue(isleOf(atlas, id)!), "carta náutica");
  return null;
}

/** Entrega o navio a um capitão, que vai e volta da ilha sem o herói. */
export function delegate(state: Economy, world: World, id: string): string | null {
  const ship = state.atlas!.ship!;
  const isle = isleOf(state.atlas!, id);
  if (!isle || !ship.found.includes(id)) return "Você não sabe onde fica";
  const days = sailDays(ship, isle.days) * 2;
  const error = sailError(ship, days);
  if (error) return error;
  ship.route = { isle: id, back: dayOf(world) + days };
  ship.food -= days;
  note(state, world.tick, "Rota", `${ship.crew[0]!.name} assume o navio rumo a ${isle.name}. Volta em ${days} dia(s).`);
  return null;
}

/** Uma vez por dia: o capitão que volta presta contas, do seu jeito. */
export function tickShip(state: Economy, world: World, port: string): void {
  const atlas = state.atlas;
  const ship = atlas?.ship;
  const route = ship?.route;
  if (!atlas || !ship || !route || dayOf(world) < route.back) return;
  delete ship.route;
  const isle = isleOf(atlas, route.isle)!;
  const captain = ship.crew[0]!;
  const rng = { state: (atlas.seed ^ route.back) >>> 0 };
  const tell = (text: string) => note(state, world.tick, `Carta de ${captain.name}`, text);
  const wages = sailDays(ship, isle.days) * 2 * SEA.wage * ship.crew.length;
  // O casco sofre; o prudente o poupa.
  ship.hull = Math.max(10, ship.hull - Math.floor(nextRandom(rng) * (has(ship, "prudente") ? 15 : 35)));
  const load = spec(ship).hold - holdUsed(ship);
  let revenue = 0;
  for (let i = 0; i < load; i++) revenue += market(atlas, port, isle.good, dayOf(world));
  let gain = revenue - load * SEA.buy - wages;
  if (gain > 0) gain -= Math.round(gain * MARKET.captainShare[captain.trait]!);
  if (gain > 0) emit(state.money, dayOf(world), HERO_ACCOUNT, gain, "rota do capitão");
  else spend(state.money, dayOf(world), HERO_ACCOUNT, Math.min(-gain, state.money.balances[HERO_ACCOUNT] ?? 0), "soldo da tripulação");
  tell(`Voltamos de ${isle.name}. Vendida a carga e pagos os homens, cabem a você ${Math.max(0, gain)} moedas. O casco está em ${ship.hull} de 100.`);
}
