/**
 * Viajantes: chegam por uma estrada com moedas de fora, comem, dormem, compram
 * e vão embora. Não são moradores: não trabalham nem têm casa. Tudo que os
 * define vem de TravelRules.
 */
import { TICK, TICKS_PER_SECOND, timeOfDay } from "./clock";
import { available, counterAt, placeDef, priceOf, sellersNear, type Economy, type EconomyContext, type ItemId } from "./economy";
import type { Point } from "./grid";
import { balanceOf, emit, pay, spend } from "./money";
import { advanceAlong, findPath, segmentClear, type Walker } from "./path";
import { nextRandom, type Rng } from "./rng";
import { VILLAGER_RADIUS, VILLAGER_SPEED, type World } from "./world";

export interface TravelerKind {
  id: string;
  role: string;
  /** Lugares no elenco: no máximo estes, ao mesmo tempo. */
  slots: string[];
  /** Vem com esta chance por dia, que cresce com a fama; ou a cada tantos dias. */
  chance?: number;
  every?: number;
  purse: [number, number];
  /** O que procura nas lojas, com a chance de querer cada coisa. */
  buys: { item: ItemId; chance: number }[];
  strolls: { spot: Point; look?: Point; doing: string }[];
  /** Quem traz mercadoria a expõe num lugar da vila. */
  stall?: { place: string; goods: Record<ItemId, number> };
}
export interface TravelRules {
  gates: Point[];
  names: string[];
  kinds: TravelerKind[];
  inn: { place: string; supper: ItemId; bed: number; price: number };
  /** Mesa melhor: quem ainda fica com esta folga costuma preferi-la. */
  dinner?: { item: ItemId; spare: number; chance: number; lunch: { from: number; until: number } };
  /** Horas em que chegam e em que as lojas os atendem. */
  arrive: { from: number; until: number };
  shops: { from: number; until: number };
  supper: { from: number; until: number };
  sleep: { from: number; until: number };
  /** O pão só depois do almoço, para não faltar a quem mora aqui. */
  mealFrom: number;
}

type Goal = "passear" | "comprar" | "almocar" | "cear" | "dormir" | "vender" | "partir";
interface Step { goal: Goal; spot: Point; look?: Point; going: string; doing: string; item?: ItemId; place?: string; left: number }

export interface Traveler extends Walker {
  id: string;
  kind: string;
  name: string;
  prevX: number;
  prevZ: number;
  since: number;
  list: ItemId[];
  bought: ItemId[];
  /** Último dia em que ceou, dormiu numa cama ou desistiu da ceia. */
  supped: number;
  lunched?: number;
  slept: number;
  inside: boolean;
  /** O que achou da vila: sobe quando é bem atendido. */
  content: number;
  step: Step | null;
  arrived: boolean;
  retry: number;
}
export interface Travelers {
  rng: Rng;
  /** De 0 a 10: quanto se fala bem da vila lá fora. */
  fame: number;
  day: number;
  due: { hour: number; kind: string; slot: string }[];
  here: Traveler[];
  /** Quantos já passaram e quantos saíram satisfeitos. */
  passed: number;
  pleased: number;
}

export const OUTSIDE_IN = "moedas de viajantes";
export const OUTSIDE_OUT = "moedas levadas";
export const createTravelers = (seed: number): Travelers => ({ rng: { state: (seed ^ 5369127) >>> 0 }, fame: 3, day: 0, due: [], here: [], passed: 0, pleased: 0 });

const kindOf = (rules: TravelRules, id: string) => rules.kinds.find((k) => k.id === id)!;
export const travelerRole = (rules: TravelRules, t: Traveler) => kindOf(rules, t.kind).role;
export const travelerText = (t: Traveler): string => (!t.step ? "Olhando em volta" : t.arrived ? t.step.doing : t.step.going);
/** O mercador está com a mercadoria exposta neste lugar. */
export const isTrading = (rules: TravelRules | undefined, state: Economy, place: string): boolean =>
  !!rules && !!state.travelers?.here.some((t) => kindOf(rules, t.kind).stall?.place === place && t.step?.goal !== "partir");
export const isStall = (rules: TravelRules | undefined, place: string): boolean => !!rules?.kinds.some((k) => k.stall?.place === place);
export const lodgers = (state: Economy) => (state.travelers?.here ?? []).filter((t) => t.inside).length;

function plan(rules: TravelRules, state: Travelers, day: number): void {
  const roll = () => nextRandom(state.rng);
  state.day = day;
  state.due = [];
  const add = (kind: TravelerKind) => {
    const slot = kind.slots.find((s) => !state.here.some((t) => t.id === s) && !state.due.some((d) => d.slot === s));
    if (slot) state.due.push({ hour: rules.arrive.from + roll() * (rules.arrive.until - rules.arrive.from), kind: kind.id, slot });
  };
  for (const kind of rules.kinds) {
    if (kind.every) {
      if (day % kind.every === 1 % kind.every) add(kind);
    } else for (let n = 0; n < kind.slots.length; n++) if (roll() < (kind.chance ?? 0) * (0.5 + state.fame / 10)) add(kind);
  }
  // Nenhum dia passa sem ninguém na estrada.
  if (!state.due.length) add(rules.kinds.find((k) => !k.every)!);
}

function arrive(state: Economy, rules: TravelRules, world: World, due: Travelers["due"][number]): void {
  const all = state.travelers!;
  const roll = () => nextRandom(all.rng);
  const { day } = timeOfDay(world.tick);
  const kind = kindOf(rules, due.kind);
  const gate = rules.gates[Math.floor(roll() * rules.gates.length)]!;
  const free = rules.names.filter((n) => !all.here.some((t) => t.name === n));
  all.here.push({
    id: due.slot, kind: kind.id, name: free[Math.floor(roll() * free.length)]!,
    x: gate.x, z: gate.z, prevX: gate.x, prevZ: gate.z, dirX: 0, dirZ: 1, path: [], travelled: 0,
    since: day, list: kind.buys.filter((b) => roll() < b.chance).map((b) => b.item), bought: [],
    supped: 0, slept: 0, inside: false, content: 0, step: null, arrived: false, retry: 0,
  });
  emit(state.money, day, due.slot, Math.round(kind.purse[0] + roll() * (kind.purse[1] - kind.purse[0])), OUTSIDE_IN);
  if (kind.stall) goods(state, world, kind.stall.place, kind.stall.goods, 1, "chegou com o mercador");
}

function goods(state: Economy, world: World, place: string, list: Record<ItemId, number>, sign: 1 | -1, reason: string): void {
  for (const [item, n] of Object.entries(list)) {
    if (!n) continue;
    state.stock[place]![item] = (state.stock[place]![item] ?? 0) + sign * n;
    state.ledger.push({ tick: world.tick, item, amount: sign * n, reason });
  }
}

function leave(state: Economy, rules: TravelRules, world: World, t: Traveler): void {
  const all = state.travelers!;
  const { day } = timeOfDay(world.tick);
  const { stall } = kindOf(rules, t.kind);
  spend(state.money, day, t.id, balanceOf(state.money, t.id), OUTSIDE_OUT);
  if (stall) spend(state.money, day, stall.place, balanceOf(state.money, stall.place), OUTSIDE_OUT);
  all.here = all.here.filter((o) => o !== t);
  all.passed++;
  if (t.content > 0) all.pleased++;
  all.fame = Math.min(10, Math.max(0, all.fame + (t.content > 0 ? 1 : t.content < 0 ? -1 : 0)));
}

/** Compra a unidade, se ainda houver e as moedas derem. */
function buy(ctx: EconomyContext, state: Economy, world: World, t: Traveler, item: ItemId, place: string, reason: string): boolean {
  if (available(ctx.data, state, { kind: "place", id: place }, item) < 1) return false;
  if (!pay(state.money, timeOfDay(world.tick).day, t.id, place, priceOf(ctx.data, item), reason)) return false;
  state.stock[place]![item]!--;
  state.ledger.push({ tick: world.tick, item, amount: -1, reason: `consumo: ${reason}` });
  return true;
}

/** O que fazer agora, conforme a hora e o que ainda falta. */
function decide(ctx: EconomyContext, state: Economy, rules: TravelRules, world: World, t: Traveler): Step {
  const { data, grid } = ctx;
  const roll = () => nextRandom(state.travelers!.rng);
  const { day, hour, minute } = timeOfDay(world.tick);
  const now = hour + minute / 60;
  const kind = kindOf(rules, t.kind);
  const index = Number(t.id.replace(/\D/g, "")) || 0;
  const secs = (n: number) => Math.round(n * TICKS_PER_SECOND);
  const { inn, supper, sleep, shops } = rules;
  const door = placeDef(data, inn.place).access;
  const shop = (item: ItemId, goal: Goal, going: string, doing: string, left: number): Step | null => {
    if (balanceOf(state.money, t.id) < priceOf(data, item)) return null;
    for (const seller of sellersNear(ctx, state, item, t)) {
      const place = placeDef(data, seller.id);
      // O próprio balcão não conta.
      if (place.id === kind.stall?.place) continue;
      const spot = counterAt(ctx, t, place.access, index);
      if (spot) return { goal, spot, look: { x: place.x + place.w / 2, z: place.z + place.d / 2 }, going: `${going}: ${place.name}`, doing, item, place: place.id, left: secs(left) };
    }
    return null;
  };

  const bed = (): Step => ({ goal: "dormir", spot: door, going: "Indo procurar uma cama", doing: "Falando com a estalagem", left: secs(2) });
  if (now >= sleep.from || now < sleep.until) return bed();
  const lastDay = day > t.since;
  // Depois de passar a noite: o que faltou comprar e, então, a estrada.
  if (now < shops.until && now >= shops.from) {
    const wanted = t.list.filter((item) => item !== data.money.meal || now >= rules.mealFrom);
    for (const item of wanted) {
      const step = shop(item, "comprar", `Indo comprar ${data.items[item]!.name}`, `Comprando ${data.items[item]!.name}`, 5);
      if (step) return step;
    }
  }
  // Quem pode almoça à mesa.
  const { dinner } = rules;
  if (dinner && now >= dinner.lunch.from && now < dinner.lunch.until && t.lunched !== day && balanceOf(state.money, t.id) - priceOf(data, dinner.item) >= dinner.spare) {
    const step = shop(dinner.item, "almocar", "Indo almoçar", "Almoçando", 10);
    if (step) return step;
  }
  // O mercador espera quem já vem comprar.
  const expected = !!kind.stall && state.jobs.some((j) => j.kind === "buy" && j.place === kind.stall!.place);
  if (lastDay && !expected && now >= (kind.stall ? 15 : 9)) {
    const gate = rules.gates[Math.floor(roll() * rules.gates.length)]!;
    return { goal: "partir", spot: gate, going: "Seguindo viagem", doing: "Partindo", left: 0 };
  }
  if (now >= supper.from && now < supper.until && t.supped !== day) {
    const treat = dinner && balanceOf(state.money, t.id) - priceOf(data, dinner.item) >= dinner.spare && roll() < dinner.chance;
    const step = (treat ? shop(dinner.item, "cear", "Indo jantar", "Jantando", 10) : null) ?? shop(inn.supper, "cear", "Indo cear", "Ceando", 8);
    if (step) return step;
  }
  if (kind.stall && now >= shops.from && now < 18) {
    const place = placeDef(data, kind.stall.place);
    return { goal: "vender", spot: place.access, look: { x: place.access.x, z: place.access.z + 1 }, going: "Indo cuidar da mercadoria", doing: "Oferecendo mercadoria", left: secs(15) };
  }
  const near = kind.strolls.filter((s) => findPath(grid, t, s.spot, VILLAGER_RADIUS).length);
  const walk = (near.length ? near : kind.strolls)[Math.floor(roll() * (near.length || kind.strolls.length))]!;
  return { goal: "passear", spot: walk.spot, look: walk.look, going: "Andando pela vila", doing: walk.doing, left: secs(6 + roll() * 8) };
}

/** Chegou ao lugar: o que acontece. Devolve falso quando não há mais o que esperar. */
function act(ctx: EconomyContext, state: Economy, rules: TravelRules, world: World, t: Traveler, step: Step): void {
  const { day } = timeOfDay(world.tick);
  if (step.goal === "comprar" || step.goal === "cear" || step.goal === "almocar") {
    const supper = step.goal === "cear";
    if (!buy(ctx, state, world, t, step.item!, step.place!, supper ? "ceia de viajante" : step.goal === "almocar" ? "almoço de viajante" : "compra de viajante")) return void (t.step = null);
    t.content++;
    if (supper) t.supped = day;
    else if (step.goal === "almocar") t.lunched = day;
    else {
      t.list.splice(t.list.indexOf(step.item!), 1);
      t.bought.push(step.item!);
    }
  } else if (step.goal === "dormir") {
    const { inn } = rules;
    if (t.supped !== day && !t.inside && t.slept !== day) t.content--;
    const paid = lodgers(state) < inn.bed && pay(state.money, day, t.id, inn.place, inn.price, "pouso");
    if (paid) {
      t.inside = true;
      t.content++;
    } else {
      t.content -= 2;
      step.doing = "Dormindo ao relento";
    }
    t.slept = day;
    step.left = Number.MAX_SAFE_INTEGER;
  }
}

function move(ctx: EconomyContext, t: Traveler, spot: Point): boolean {
  if (Math.hypot(t.x - spot.x, t.z - spot.z) < 0.01) return true;
  if (t.path.length && !segmentClear(ctx.grid, t, t.path[0]!, VILLAGER_RADIUS - 0.01)) t.path = [];
  if (!t.path.length) {
    if (t.retry > 0) {
      t.retry--;
      return false;
    }
    const path = findPath(ctx.grid, t, spot, VILLAGER_RADIUS);
    const end = path[path.length - 1];
    if (!end || Math.hypot(end.x - spot.x, end.z - spot.z) > 0.05) {
      t.retry = 2 * TICKS_PER_SECOND;
      // Sem caminho até lá: muda de ideia, menos quando está de partida.
      if (t.step?.goal !== "partir") t.step = null;
      return false;
    }
    t.path = path;
  }
  advanceAlong(t, VILLAGER_SPEED * TICK);
  return !t.path.length;
}

export function tickTravelers(ctx: EconomyContext, state: Economy, world: World): void {
  const rules = ctx.data.travel;
  const all = state.travelers;
  if (!rules || !all) return;
  const { day, hour, minute } = timeOfDay(world.tick);
  const now = hour + minute / 60;
  if (all.day !== day && now >= 7) plan(rules, all, day);
  for (const due of all.due.filter((d) => d.hour <= now)) {
    all.due.splice(all.due.indexOf(due), 1);
    arrive(state, rules, world, due);
  }
  const night = now >= rules.sleep.from || now < rules.sleep.until;
  for (const t of [...all.here]) {
    t.prevX = t.x;
    t.prevZ = t.z;
    const kind = kindOf(rules, t.kind);
    // A mercadoria é recolhida quando o dono se despede.
    if (t.step?.goal === "dormir" && t.arrived) {
      if (night) continue;
      t.inside = false;
      t.step = null;
    }
    // Quem está a caminho de outra coisa larga tudo na hora de dormir.
    if (night && t.step && t.step.goal !== "dormir" && t.step.goal !== "partir" && !t.arrived) t.step = null;
    if (!t.step) {
      if (t.retry > 0) {
        t.retry--;
        continue;
      }
      t.step = decide(ctx, state, rules, world, t);
      t.arrived = false;
      t.path = [];
      if (t.step.goal === "partir" && kind.stall) goods(state, world, kind.stall.place, { ...state.stock[kind.stall.place]! }, -1, "partiu com o mercador");
    }
    const step = t.step;
    if (!t.arrived) {
      if (!move(ctx, t, step.spot)) continue;
      if (step.goal === "partir") {
        leave(state, rules, world, t);
        continue;
      }
      t.arrived = true;
      if (step.look) {
        const d = Math.hypot(step.look.x - t.x, step.look.z - t.z) || 1;
        t.dirX = (step.look.x - t.x) / d;
        t.dirZ = (step.look.z - t.z) / d;
      }
      act(ctx, state, rules, world, t, step);
    } else if (--step.left <= 0) t.step = null;
  }
}
