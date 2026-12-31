/**
 * O protagonista como pessoa: atributos, ofícios que melhoram com o uso,
 * fome e trabalho feito com as próprias mãos.
 */
import { tillPlot } from "./crops";
import { TICKS_PER_DAY, TICKS_PER_SECOND, timeOfDay } from "./clock";
import {
  tendWood,
  canStart, HERO_ACCOUNT, isActive, priceOf, recipesOf, sellersNear,
  type Economy, type EconomyContext, type Recipe, takeFish,
} from "./economy";
import type { Point } from "./grid";
import { eatAtHome } from "./homestead";
import { balanceOf, emit, pay } from "./money";
import { shape, type Trait } from "./nature";
import type { Relation } from "./social";
import type { World } from "./world";

export interface PersonRules {
  attributes: Record<string, string>;
  base: number; points: number; step: number;
  names: string[];
  origins: { id: string; name: string; bonus: Record<string, number>; skills: Record<string, number>; coins: number; friend: string; heirloom: string }[];
  /** Lembranças de infância: um pouco de corpo e um traço. */
  childhoods: { id: string; name: string; note: string; bonus: Record<string, number>; trait: Trait }[];
  skills: Record<string, string>;
  work: Record<string, string>;
  startAge: number; daysPerYear: number;
}

export interface Person {
  name: string;
  origin: string | null;
  attributes: Record<string, number>;
  /** Pontos ainda por distribuir. */
  points: number;
  /** 0 a 100, com casas decimais. */
  skills: Record<string, number>;
  /** Dia em que nasceu; negativo para quem já começa adulto. */
  born: number;
  lastMeal: number;
  /** Dias seguidos sem comer. */
  hunger: number;
  fedDay: number;
  work: { place: string; recipe: string; progress: number } | null;
  relations?: Record<string, Relation>;
  /** Traços que as ações foram formando, de -100 a 100. */
  nature?: Partial<Record<Trait, number>>;
  /** Biomas em que caiu e ainda não venceu. */
  fears?: string[];
  /** Lembrança de infância escolhida. */
  childhood?: string;
  /** Dia da morte: é preciso passar a vez. */
  dead?: number;
}

export function createPerson(rules: PersonRules): Person {
  return {
    name: "Viajante", origin: null,
    attributes: Object.fromEntries(Object.keys(rules.attributes).map((a) => [a, rules.base])),
    points: rules.points, skills: {},
    born: 1 - rules.startAge * rules.daysPerYear,
    lastMeal: 1, hunger: 0, fedDay: 1, work: null,
  };
}

export const ageOf = (rules: PersonRules, born: number, day: number) => Math.floor((day - born) / rules.daysPerYear);
export const attribute = (person: Person, id: string) => person.attributes[id] ?? 40;

/** A origem só se escolhe uma vez; traz o que a família deixou. */
export function chooseOrigin(rules: PersonRules, state: Economy, world: World, id: string): boolean {
  const person = state.person;
  const origin = rules.origins.find((o) => o.id === id);
  if (!person || person.origin || !origin) return false;
  person.origin = id;
  for (const [a, n] of Object.entries(origin.bonus)) person.attributes[a] = attribute(person, a) + n;
  for (const [s, n] of Object.entries(origin.skills)) person.skills[s] = (person.skills[s] ?? 0) + n;
  emit(state.money, timeOfDay(world.tick).day, HERO_ACCOUNT, origin.coins, "herança de família");
  return true;
}

/** A infância também se escolhe uma vez. */
export function chooseChildhood(rules: PersonRules, person: Person, id: string): boolean {
  const found = rules.childhoods.find((c) => c.id === id);
  if (!found || person.childhood) return false;
  person.childhood = id;
  for (const [a, n] of Object.entries(found.bonus)) person.attributes[a] = attribute(person, a) + n;
  shape(person, found.trait, 20);
  return true;
}

export function spendPoint(rules: PersonRules, person: Person, id: string): boolean {
  if (person.points < rules.step || !(id in rules.attributes) || attribute(person, id) >= 100) return false;
  person.attributes[id] = attribute(person, id) + rules.step;
  person.points -= rules.step;
  return true;
}

/** O que o corpo do herói consegue hoje. A fome tira vida aos poucos. */
export function bodyOf(person: Person, baseHp: number) {
  return {
    maxHp: Math.max(10, baseHp + Math.round((attribute(person, "vitalidade") - 40) / 2) - 4 * Math.min(person.hunger, 5)),
    damage: Math.round((attribute(person, "forca") - 40) / 10 + (person.skills["espada"] ?? 0) / 10),
    speed: 1 + (attribute(person, "agilidade") - 40) / 200,
  };
}

/** Praticar ensina; quanto mais se sabe, menos cada prática acrescenta. */
export function practice(person: Person, skill: string, amount = 2): void {
  const now = person.skills[skill] ?? 0;
  const learn = amount * (1 + (attribute(person, "inteligencia") - 40) / 100);
  person.skills[skill] = Math.min(100, Math.round((now + learn * (1 - now / 120)) * 10) / 10);
}

const WORK_REACH = 1.6;

/** A receita que o herói poderia fazer agora neste lugar, ou o motivo de não poder. */
export function workOffer(ctx: EconomyContext, state: Economy, world: World, hero: Point, placeId: string): Recipe | string {
  const { data } = ctx;
  const place = data.places.find((p) => p.id === placeId)!;
  if (!recipesOf(data, place).length) return "Aqui não há o que produzir";
  if (Math.hypot(hero.x - place.access.x, hero.z - place.access.z) > WORK_REACH) return "Chegue mais perto para trabalhar";
  if (state.jobs.some((j) => j.kind === "produce" && j.place === placeId)) return "Já há alguém trabalhando aqui";
  // Serviço que alguém largou pela metade: o herói pode continuar.
  const halfDone = state.production[placeId];
  if (halfDone) return data.recipes.find((r) => r.id === halfDone.recipe)!;
  const end = { kind: "place" as const, id: placeId };
  const recipe = recipesOf(data, place).find((r) => isActive(data, state, world, r) && canStart(data, state, end, r));
  if (!recipe) return "Falta material ou o estoque está cheio";
  return recipe;
}

export function startWork(ctx: EconomyContext, state: Economy, world: World, hero: Point, placeId: string): string | null {
  const offer = workOffer(ctx, state, world, hero, placeId);
  if (typeof offer === "string") return offer;
  state.person!.work = { place: placeId, recipe: offer.id, progress: state.production[placeId]?.progress ?? 0 };
  delete state.production[placeId];
  return null;
}

export const stopWork = (state: Economy) => {
  if (state.person) state.person.work = null;
  if (state.home) state.home.work = null;
};

function tickWork(rules: PersonRules, ctx: EconomyContext, state: Economy, world: World): void {
  const person = state.person!;
  const running = person.work;
  if (!running) return;
  const { data } = ctx;
  const recipe = data.recipes.find((r) => r.id === running.recipe)!;
  const place = data.places.find((p) => p.id === running.place)!;
  const skill = rules.work[place.type]!;
  const pace = 1 + (person.skills[skill] ?? 0) / 100 + (attribute(person, "destreza") - 40) / 200;
  running.progress += pace;
  if (running.progress < recipe.seconds * TICKS_PER_SECOND) return;
  person.work = null;
  const stock = state.stock[place.id]!;
  // Alguém pode ter levado o insumo enquanto se trabalhava.
  if (Object.entries(recipe.inputs).some(([item, n]) => (stock[item] ?? 0) < n)) return;
  const record = (item: string, amount: number, reason: string) => state.ledger.push({ tick: world.tick, item, amount, reason });
  for (const [item, n] of Object.entries(recipe.inputs)) {
    stock[item]! -= n;
    record(item, -n, `consumo: ${recipe.name}`);
  }
  takeFish(state, recipe);
  tendWood(ctx, state, place.id, recipe, timeOfDay(world.tick).day);
  if (recipe.plot) tillPlot(state, place.id, recipe);
  for (const [item, n] of Object.entries(recipe.outputs)) {
    stock[item] = (stock[item] ?? 0) + n;
    record(item, n, `produção: ${recipe.name}`);
  }
  if (place.id in state.wear) state.wear[place.id]!++;
  // Sem caixa, o trabalho fica feito e o salário não vem.
  const wage = Math.min(recipe.wage ?? 0, balanceOf(state.money, place.id));
  pay(state.money, timeOfDay(world.tick).day, place.id, HERO_ACCOUNT, wage, "salário");
  practice(person, skill, 3);
  if (wage) shape(person, "ambicao", 1);
}

/** O herói come sozinho uma vez por dia, se tiver moedas e houver pão por perto. */
function tickMeals(ctx: EconomyContext, state: Economy, world: World, hero: Point): void {
  const person = state.person!;
  const { day, hour } = timeOfDay(world.tick);
  const item = ctx.data.money.meal;
  if (day > person.fedDay) {
    person.hunger = person.lastMeal >= person.fedDay ? 0 : person.hunger + 1;
    person.fedDay = day;
  }
  if (!item || person.lastMeal === day || hour < 12 || world.tick % (TICKS_PER_DAY / 24) !== 0) return;
  // No rancho come-se do que se tem, sem pagar.
  if (eatAtHome(ctx, state, world, hero)) {
    person.lastMeal = day;
    person.hunger = 0;
    return;
  }
  const seller = sellersNear(ctx, state, item, hero)[0];
  if (!seller) return;
  const price = priceOf(ctx.data, item) + (ctx.data.places.find((p) => p.id === seller.id)?.markup ?? 0);
  if (!pay(state.money, day, HERO_ACCOUNT, seller.id, price, "refeição")) return;
  state.stock[seller.id]![item]!--;
  state.ledger.push({ tick: world.tick, item, amount: -1, reason: "consumo: refeição" });
  person.lastMeal = day;
  person.hunger = 0;
}

export function tickPerson(ctx: EconomyContext, state: Economy, world: World): void {
  const { data } = ctx;
  if (!state.person || !data.person) return;
  tickWork(data.person, ctx, state, world);
  if (state.heroAt) tickMeals(ctx, state, world, state.heroAt);
}
