/** O herói governante: impostos, serviços, salário, festas e a opinião do povo. */
import { RULE } from "../content/governo";
import { timeOfDay } from "./clock";
import { formOf, passCrown } from "./crown";
import { orderOf } from "./orders";
import { funds, HERO_ACCOUNT, priceOf, type Economy, type EconomyContext } from "./economy";
import { totalsOf } from "./finance";
import { note } from "./knowledge";
import { pay } from "./money";
import { nameIn } from "./names";
import { isStrong, shape } from "./nature";
import { relationOf, spouseOf } from "./social";
import type { World } from "./world";

export interface Rule {
  since: number;
  tax: number;
  stipend: number;
  services: string[];
  approval: number;
  /** Próxima avaliação. */
  review: number;
  feastDay?: number;
  /** O que entrou e saiu do cofre no último fechamento. */
  last?: { taxes: number; spent: number; short: boolean };
  laws?: string[];
  /** Caso esperando julgamento. */
  case?: { kind: string; who: string };
  /** Dia do próximo caso. */
  docket?: number;
  rival?: { id: string; appeal: number; campaigned?: boolean };
  /** Quem governa em nome do herói. */
  steward?: import("./steward").Steward;
}

export function supportOf(ctx: EconomyContext, state: Economy, world: World, questDone: boolean): number {
  const friend = ctx.data.social!.friend;
  const spouse = spouseOf(state);
  const friends = world.villagers.filter((v) => !v.away && ((state.person?.relations?.[v.id]?.trust ?? 0) >= friend || v.id === spouse)).length;
  // Quem lidera uma organização leva os sócios consigo.
  const led = orderOf(state, HERO_ACCOUNT);
  return friends + (questDone ? RULE.questSupport : 0) + (led?.leader === HERO_ACCOUNT ? Math.floor(led.members.length / 3) : 0);
}

export function run(ctx: EconomyContext, state: Economy, world: World, questDone: boolean): string | null {
  if (state.rule) return "Você já governa a vila";
  const support = supportOf(ctx, state, world, questDone);
  // Quem quer muito o cargo convence com um apoio a menos.
  const needed = RULE.support - (isStrong(state.person, "ambicao") ? 1 : 0);
  if (support < needed) return `Faltam apoios: ${support} de ${needed}. Faça amizades e ajude a vila.`;
  const { day } = timeOfDay(world.tick);
  state.rule = { since: day, tax: 1, stipend: 0, services: [], approval: RULE.approval, review: day + RULE.term };
  shape(state.person, "ambicao", 10);
  note(state, world.tick, "Eleição", "A vila escolheu você. O cofre agora responde às suas ordens.");
  return null;
}

/** Sorte repetível: a mesma partida no mesmo dia dá o mesmo resultado. */
const roll = (day: number, salt: number) => ((Math.imul(day + salt, 2654435761) >>> 0) / 4294967296);

export function toggleLaw(state: Economy, id: string): void {
  const rule = state.rule;
  if (!rule || !RULE.laws[id]) return;
  const laws = rule.laws ?? [];
  rule.laws = laws.includes(id) ? laws.filter((l) => l !== id) : [...laws, id];
}

/** Encomenda uma obra; o material é comprado nos fechamentos seguintes. */
export function orderWork(state: Economy, id: string): string | null {
  if (!state.rule) return "Você não governa";
  if (!RULE.works[id]) return "Obra desconhecida";
  if (state.works?.[id]) return "Essa obra já foi encomendada";
  (state.works ??= {})[id] = { bought: {}, done: false };
  return null;
}

export function judge(ctx: EconomyContext, state: Economy, world: World, choice: string): string | null {
  const rule = state.rule;
  const open = rule?.case;
  const chosen = open && RULE.cases[open.kind]?.choices[choice];
  if (!rule || !open || !chosen) return "Não há o que julgar";
  const { day } = timeOfDay(world.tick);
  const treasury = ctx.data.money.treasury;
  const fine = Math.min(chosen.fine, funds(ctx.data, state, open.who));
  if (fine > 0) pay(state.money, day, open.who, treasury, fine, "multa");
  if (state.person) {
    const relation = relationOf(state, open.who);
    relation.trust = Math.max(0, Math.min(100, relation.trust + chosen.trust));
  }
  rule.approval = Math.max(0, Math.min(100, rule.approval + chosen.mood));
  delete rule.case;
  note(state, world.tick, "Justiça", `${nameIn(ctx, state, open.who)}: ${chosen.label.toLowerCase()}.`);
  return null;
}

export function campaign(ctx: EconomyContext, state: Economy, world: World): string | null {
  const rule = state.rule;
  if (!rule?.rival) return "Não há quem disputar com você";
  if (rule.rival.campaigned) return "Você já fez campanha neste mandato";
  const inn = ctx.data.places.find((p) => p.id === "estalagem")!;
  if (funds(ctx.data, state, HERO_ACCOUNT) < RULE.rival.campaign) return "Faltam moedas";
  pay(state.money, timeOfDay(world.tick).day, HERO_ACCOUNT, inn.id, RULE.rival.campaign, "campanha");
  rule.rival.appeal -= RULE.rival.cut;
  rule.rival.campaigned = true;
  return null;
}

/** O morador com mais dinheiro, fora o cônjuge, resolve disputar o cargo. */
function challenger(ctx: EconomyContext, state: Economy, world: World, day: number): Rule["rival"] {
  const spouse = spouseOf(state);
  const richest = world.villagers
    .filter((v) => !v.away && v.id !== spouse)
    .sort((a, b) => funds(ctx.data, state, b.id) - funds(ctx.data, state, a.id))[0];
  return richest && { id: richest.id, appeal: RULE.rival.from + Math.floor(roll(day, 7) * RULE.rival.spread) };
}

/** Os casos aparecem de tempos em tempos; deixar um sem julgar custa aprovação. */
function docket(ctx: EconomyContext, state: Economy, world: World, rule: Rule, day: number): void {
  const calm = state.works?.["torre"]?.done || rule.laws?.includes("toque");
  const every = RULE.docket * (calm ? 2 : 1);
  if (day < (rule.docket ??= rule.since + every)) return;
  const people = world.villagers.filter((v) => !v.away);
  if (!people.length) return;
  if (rule.case) rule.approval = Math.max(0, rule.approval + RULE.ignored);
  const kinds = Object.keys(RULE.cases);
  rule.case = { kind: kinds[Math.floor(roll(day, 1) * kinds.length)]!, who: people[Math.floor(roll(day, 2) * people.length)]!.id };
  rule.docket = day + every;
  note(state, world.tick, "Justiça", `${nameIn(ctx, state, rule.case.who)} ${RULE.cases[rule.case.kind]!.text} Cabe a você julgar.`);
}

export function toggleService(state: Economy, id: string): void {
  const rule = state.rule;
  if (!rule || !RULE.services[id]) return;
  rule.services = rule.services.includes(id) ? rule.services.filter((s) => s !== id) : [...rule.services, id];
}

export function feast(ctx: EconomyContext, state: Economy, world: World): string | null {
  const rule = state.rule;
  if (!rule) return "Você não governa";
  const { day } = timeOfDay(world.tick);
  if (rule.feastDay !== undefined && day - rule.feastDay < RULE.feast.every) return "O povo ainda lembra da última festa";
  const inn = ctx.data.places.find((p) => p.id === "estalagem")!;
  if (funds(ctx.data, state, ctx.data.money.treasury) < RULE.feast.cost) return "O cofre não alcança";
  pay(state.money, day, ctx.data.money.treasury, inn.id, RULE.feast.cost, "festa na estalagem");
  rule.feastDay = day;
  rule.approval = Math.min(100, rule.approval + RULE.feast.mood);
  return null;
}

/**
 * Compra uma unidade onde houver, e ela é usada na hora. Devolve o vendedor,
 * `null` se ninguém tem e `false` se faltou dinheiro.
 */
export function purchase(ctx: EconomyContext, state: Economy, world: World, payer: string, item: string, reason: string): string | null | false {
  const { data } = ctx;
  const seller = data.places.find((p) => !p.own && (state.stock[p.id]?.[item] ?? 0) > 0 && state.owners[p.id] !== payer && data.recipes.some((r) => r.placeType === p.type && item in r.outputs));
  if (!seller) return null;
  const price = priceOf(data, item);
  if (funds(data, state, payer) < price || !pay(state.money, timeOfDay(world.tick).day, payer, seller.id, price, reason)) return false;
  state.stock[seller.id]![item]!--;
  state.ledger.push({ tick: world.tick, item, amount: -1, reason: `consumo: ${reason}` });
  return seller.id;
}

/** Ao fim do expediente: recolhe, gasta, paga o salário e ouve o povo. */
export function governDay(ctx: EconomyContext, state: Economy, world: World): void {
  const rule = state.rule;
  if (!rule) return;
  const { data } = ctx;
  const { day } = timeOfDay(world.tick);
  const treasury = data.money.treasury;
  let taxes = 0;
  let spent = 0;
  let short = false;

  const laws = (rule.laws ?? []).map((id) => RULE.laws[id]!);
  const covered = state.works?.["mercado"]?.done ? 1.25 : 1;
  const form = formOf(state);
  const share = RULE.taxes[rule.tax]!.share * (form?.tax ?? 1) * covered * laws.reduce((n, l) => n * l.tax, 1);
  for (const place of data.places) {
    if (!state.owners[place.id] || state.owners[place.id] === treasury) continue;
    const due = Math.min(Math.round(totalsOf(state.money, place.id, day).revenue * share), funds(data, state, place.id));
    if (due > 0 && pay(state.money, day, place.id, treasury, due, "imposto")) taxes += due;
  }

  /** Compra uma unidade onde houver e ela é usada. */
  const buy = (item: string, reason: string): string | null => {
    const seller = purchase(ctx, state, world, treasury, item, reason);
    if (seller === false) short = true;
    if (!seller) return null;
    spent += priceOf(data, item);
    return seller;
  };
  for (const id of rule.services) {
    for (const [item, amount] of Object.entries(RULE.services[id]!.buys)) {
      for (let i = 0; i < amount; i++) if (!buy(item, RULE.services[id]!.name.toLowerCase())) break;
    }
  }
  for (const [id, work] of Object.entries(state.works ?? {})) {
    if (work.done) continue;
    const plan = RULE.works[id]!;
    let left = RULE.pace;
    for (const [item, amount] of Object.entries(plan.cost)) {
      while (left > 0 && (work.bought[item] ?? 0) < amount && buy(item, plan.name.toLowerCase())) {
        work.bought[item] = (work.bought[item] ?? 0) + 1;
        left--;
      }
    }
    if (Object.entries(plan.cost).every(([item, amount]) => (work.bought[item] ?? 0) >= amount)) {
      work.done = true;
      note(state, world.tick, "Obra pronta", `${plan.name}: ${plan.effect}.`);
    }
  }
  const meal = data.money.meal;
  const hungry = () => world.villagers.filter((v) => !v.away && state.meals[v.id] && state.meals[v.id]!.last < day);
  if (meal && rule.services.includes("sopa")) {
    for (const v of hungry()) {
      if (!buy(meal, "sopa dos pobres")) break;
      state.meals[v.id]!.last = day;
      state.meals[v.id]!.eaten++;
    }
  }

  const stipend = RULE.stipends[rule.stipend]!.coins;
  if (stipend) {
    if (funds(data, state, treasury) >= stipend && pay(state.money, day, treasury, HERO_ACCOUNT, stipend, "salário do governante")) spent += stipend;
    else short = true;
  }

  const mood = RULE.taxes[rule.tax]!.mood + RULE.stipends[rule.stipend]!.mood
    + rule.services.reduce((n, id) => n + (short ? 0 : RULE.services[id]!.mood), 0)
    - Math.min(3, hungry().length) - (short ? 2 : 0)
    + laws.reduce((n, l) => n + l.mood, 0) + (state.works?.["praca"]?.done ? 1 : 0) + (form?.mood ?? 0);
  // Sem motivo para mais, a opinião volta devagar ao meio.
  rule.approval = Math.max(0, Math.min(100, rule.approval + mood + Math.sign(50 - rule.approval)));
  rule.last = { taxes, spent, short };
  docket(ctx, state, world, rule, day);

  if (day < rule.review) return;
  // Numa coroa ninguém disputa o cargo; numa assembleia, sim.
  const rival = form && !form.rival ? undefined : rule.rival, keep = form?.keep ?? RULE.keep;
  if (rule.approval < keep || (rival && rule.approval < rival.appeal)) {
    delete state.rule;
    passCrown(ctx, state, world, rival?.id);
    note(state, world.tick, "Eleição", rival && rule.approval >= keep ? `${nameIn(ctx, state, rival.id)} venceu a disputa pelo cargo.` : "A vila não quis você por mais um mandato.");
  } else {
    rule.review = day + RULE.term;
    if (form && !form.rival) delete rule.rival;
    else rule.rival = challenger(ctx, state, world, day);
    note(state, world.tick, "Eleição", `Seu mandato foi renovado, com ${rule.approval}% de aprovação.${rule.rival ? ` ${nameIn(ctx, state, rule.rival.id)} já fala em disputar o próximo.` : ""}`);
  }
}
