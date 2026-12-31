/**
 * A vida da vila sem o herói: laços, dívidas, sonhos, negócios que mudam de
 * mãos, doença, furto, festa e seca. Tudo nasce do que aconteceu na simulação,
 * e o herói só fica sabendo do que viu ou do que alguém lhe contou.
 */
import { TICKS_PER_DAY, timeOfDay } from "./clock";
import { funds, HERO_ACCOUNT, orderRepair, recipesOf, tradesOf, type Economy, type EconomyContext } from "./economy";
import { INVESTMENT, totalsOf } from "./finance";
import { related, yearsOf } from "./family";
import { isFree, sideOf, type Point } from "./grid";
import { calendar } from "./life";
import { balanceOf, pay, spend } from "./money";
import { nameIn } from "./names";
import { nextRandom, type Rng } from "./rng";
import { ORDERS } from "../content/ordens";
import { guards, moveMember, orderMood } from "./orders";
import { restart, VILLAGER_RADIUS, type Villager, type World } from "./world";

export interface SocietyRules {
  /** Distância em que duas pessoas puxam conversa. */
  reach: number;
  friend: number; rival: number;
  /** Onde se faz festa. */
  square: Point;
  loan: { need: number; amount: number; spare: number; trust: number; spareToPay: number; due: number; forget: number };
  business: {
    /** O que nunca fecha: sem isso ninguém come nem constrói. Pode mudar de dono. */
    essential: string[];
    broke: number; saleAfter: number; closeAfter: number; reopenDays: number; reopenCoins: number; reopenPut: number;
    minPrice: number; years: number; discount: number; keep: number; gap: number; rest: number;
    /** Até este dia ninguém vende: ainda não se sabe quanto um negócio rende. */
    opening: number;
  };
  sick: { chance: number; hungry: number; days: [number, number] };
  theft: { mood: number; coins: number; crooked: number; chance: number; caught: number; amount: [number, number]; till: number };
  festival: { dayOfSeason: number; from: number; until: number; names: string[] };
  drought: { chance: number; days: number; seasons: string[] };
  goals: { save: [number, number]; lesson: number; lessonDays: number; giveUp: number; startCoins: number; furniture: string };
  fire: { chance: number; places: string[]; help: number };
  leave: { mood: number; days: number };
}

export type GoalKind = "negocio" | "juntar" | "oficio" | "par" | "casa";
export interface Goal { kind: GoalKind; since: number; target?: number; trade?: string }
/** Um negócio que mudou de mãos, enquanto quem vendeu ainda pode se arrepender. */
export interface Deal { place: string; seller: string; buyer: string; price: number; day: number }
export interface Loan { from: string; to: string; amount: number; day: number }
export interface Happening {
  day: number; text: string; who: string[];
  /** O herói sabe; `from`: quem contou (sem isso, ele viu). */
  known?: boolean; from?: string;
}

/** Estado serializável. */
export interface Society {
  seed: number;
  rng: Rng;
  /** Último dia fechado. */
  day: number;
  bonds: Record<string, number>;
  ties: Record<string, "amizade" | "rixa">;
  /** Último dia em que cada par conversou. */
  met: Record<string, number>;
  loans: Loan[];
  deals: Deal[];
  goals: Record<string, Goal>;
  /** Dia da última alegria: um sonho realizado. */
  joy: Record<string, number>;
  low: Record<string, number>;
  /** Doentes, e até que dia. */
  ill: Record<string, number>;
  /** Almoços perdidos por falta de comida, até ontem. */
  missed: Record<string, number>;
  bad: Record<string, number>;
  sale: Record<string, number>;
  closed: Record<string, number>;
  traded: Record<string, number>;
  /** Último dia de seca. */
  drought: number;
  feast: boolean;
  /** Quem se mudou: não morreu. */
  moved: string[];
  chronicle: Happening[];
}

const KEPT = 120;

export const createSociety = (seed: number): Society => ({
  seed: seed >>> 0, rng: { state: (seed ^ 0x2f6b1c9) >>> 0 }, day: 0, bonds: {}, ties: {}, met: {}, loans: [], deals: [], goals: {}, joy: {}, low: {},
  ill: {}, missed: {}, bad: {}, sale: {}, closed: {}, traded: {}, drought: 0, feast: false, moved: [], chronicle: [],
});

const pairKey = (a: string, b: string) => (a < b ? `${a}|${b}` : `${b}|${a}`);
export const bondOf = (state: Economy, a: string, b: string) => state.society?.bonds[pairKey(a, b)] ?? 0;
export const isIll = (state: Economy, id: string) => state.society?.ill[id] !== undefined;
export const isClosed = (state: Economy, place: string) => state.society?.closed[place] !== undefined;

/** Traço fixo entre 0 e 1, diferente a cada partida. */
function trait(seed: number, text: string): number {
  let h = seed ^ 0x811c9dc5;
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 0x01000193);
  return nextRandom({ state: h >>> 0 });
}

/** Moradores da vila, presentes e deste lado da estrada. */
function folkOf(ctx: EconomyContext, world: World): Villager[] {
  return world.villagers.filter((v) => !v.away && !v.travel && !ctx.data.workers.find((w) => w.id === v.id)?.side && sideOf(ctx.grid, v) === 0);
}

const heroHere = (ctx: EconomyContext, state: Economy) => !!state.heroAt && sideOf(ctx.grid, state.heroAt) === 0;

/** Anota na crônica. O que é público, quem está na vila fica sabendo na hora. */
export function chronicle(ctx: EconomyContext, state: Economy, world: World, text: string, who: string[], open = true): void {
  const { society } = state;
  if (!society) return;
  const entry: Happening = { day: timeOfDay(world.tick).day, text, who };
  if (open && heroHere(ctx, state)) entry.known = true;
  society.chronicle = [entry, ...society.chronicle].slice(0, KEPT);
}

const partnerOf = (state: Economy, id: string) => {
  const c = state.couples?.find((p) => p.a === id || p.b === id);
  return c ? (c.a === id ? c.b : c.a) : null;
};

/** Muda um laço; ao cruzar um limite, vira amizade ou rixa, com a causa. */
function shift(ctx: EconomyContext, state: Economy, world: World, a: string, b: string, by: number, cause: string): void {
  const society = state.society!;
  const rules = ctx.data.society!;
  const key = pairKey(a, b);
  const now = (society.bonds[key] = Math.max(-100, Math.min(100, (society.bonds[key] ?? 0) + by)));
  const tie = society.ties[key];
  const names = `${nameIn(ctx, state, a)} e ${nameIn(ctx, state, b)}`;
  if (now <= rules.rival && tie !== "rixa") {
    society.ties[key] = "rixa";
    chronicle(ctx, state, world, `${names} ${tie === "amizade" ? "eram amigos e romperam" : "brigaram"} por causa ${cause}.`, [a, b]);
  } else if (now >= rules.friend && tie !== "amizade") {
    society.ties[key] = "amizade";
    chronicle(ctx, state, world, `${names} fizeram amizade depois ${cause}.`, [a, b], false);
  } else if (tie === "rixa" && now > -8) {
    delete society.ties[key];
    chronicle(ctx, state, world, `${names} fizeram as pazes depois ${cause}.`, [a, b]);
  } else if (tie === "amizade" && now < 15) delete society.ties[key];
}

export const tiesOf = (state: Economy, id: string, kind: "amizade" | "rixa"): string[] =>
  Object.entries(state.society?.ties ?? {}).filter(([k, t]) => t === kind && k.split("|").includes(id)).map(([k]) => k.split("|").find((p) => p !== id)!);

/** De 0 a 100: o que a pessoa viveu, e não um sorteio. */
export function moodOf(state: Economy, id: string, day: number): number {
  const { society } = state;
  if (!society) return 50;
  const coins = balanceOf(state.money, id);
  const meals = state.meals[id];
  const hungry = meals ? day - Math.max(1, meals.last) : 0;
  const value = 50 + Math.min(20, tiesOf(state, id, "amizade").length * 6) - Math.min(25, tiesOf(state, id, "rixa").length * 9)
    - Math.min(30, hungry * 10) + (coins >= 40 ? 8 : coins < 8 ? -12 : 0) - (isIll(state, id) ? 15 : 0)
    + (society.joy[id] !== undefined && day - society.joy[id]! <= 10 ? 15 : 0) + (partnerOf(state, id) ? 8 : 0)
    + (meals?.varied !== undefined && day - meals.varied <= 2 ? 6 : 0);
  return Math.max(0, Math.min(100, value + orderMood(state, id)));
}
export const moodName = (mood: number) => mood >= 75 ? "radiante" : mood >= 55 ? "bem" : mood >= 40 ? "na média" : mood >= 25 ? "abatido" : "no limite";

export function goalText(ctx: EconomyContext, goal: Goal): string {
  if (goal.kind === "negocio") return "ter um negócio próprio";
  if (goal.kind === "juntar") return `juntar ${goal.target} moedas`;
  if (goal.kind === "oficio") return `aprender o ofício de ${goal.trade}`;
  if (goal.kind === "par") return "encontrar um par";
  return `ter ${ctx.data.items[ctx.data.society!.goals.furniture]!.name} nova em casa`;
}

// ---------- conversa ----------

/** Quem está perto puxa assunto, no máximo uma vez por dia com cada um. */
function encounters(ctx: EconomyContext, state: Economy, world: World, day: number): void {
  const society = state.society!;
  const folk = folkOf(ctx, world).filter((v) => !isIll(state, v.id));
  for (let i = 0; i < folk.length; i++) {
    for (let j = i + 1; j < folk.length; j++) {
      const [a, b] = [folk[i]!, folk[j]!];
      const key = pairKey(a.id, b.id);
      if (society.met[key] === day || Math.hypot(a.x - b.x, a.z - b.z) > ctx.data.society!.reach) continue;
      society.met[key] = day;
      // Com dívida vencida no meio, conversa nenhuma aproxima.
      if (society.loans.some((l) => pairKey(l.from, l.to) === key && day - l.day > ctx.data.society!.loan.due)) continue;
      // Cada par tem até onde a simpatia chega sozinha; o resto depende do que um faz pelo outro.
      const limit = -45 + trait(society.seed, key) * 120;
      const now = society.bonds[key] ?? 0;
      if (now < limit) shift(ctx, state, world, a.id, b.id, now < limit / 2 ? 2 : 1, "de muitas conversas");
      else if (limit < 0 && now > limit) shift(ctx, state, world, a.id, b.id, -2, "de uma implicância antiga");
    }
  }
}

/** Uma novidade que o herói ainda não ouviu, contada por quem estava lá ou soube. */
export function gossip(ctx: EconomyContext, state: Economy, world: World, id: string): string | null {
  const { society } = state;
  if (!society || !folkOf(ctx, world).some((v) => v.id === id)) return null;
  const { day } = timeOfDay(world.tick);
  const fresh = society.chronicle.filter((h) => !h.known && day - h.day <= 56);
  const friends = tiesOf(state, id, "amizade");
  const news = fresh.find((h) => h.who.includes(id)) ?? fresh.find((h) => h.who.some((w) => friends.includes(w))) ?? fresh[0];
  if (!news) return null;
  news.known = true;
  news.from = nameIn(ctx, state, id);
  const ago = day - news.day;
  const when = ago <= 0 ? "Hoje mesmo" : ago === 1 ? "Ontem" : `Faz ${ago} dias`;
  const aside = news.who.some((w) => tiesOf(state, id, "rixa").includes(w)) ? " Não me surpreende." : "";
  return `${when}: ${news.text}${aside}`;
}

export const unheard = (state: Economy) => state.society?.chronicle.filter((h) => !h.known).length ?? 0;

// ---------- dívidas ----------

/** Quem emprestaria: o amigo mais próximo com folga. */
function lenderFor(ctx: EconomyContext, state: Economy, folk: Villager[], id: string, amount: number): string | null {
  const { loan } = ctx.data.society!;
  const partner = partnerOf(state, id);
  return folk
    .filter((v) => v.id !== id && balanceOf(state.money, v.id) - amount >= loan.spare - loan.amount && (v.id === partner || bondOf(state, id, v.id) >= loan.trust))
    .sort((a, b) => bondOf(state, id, b.id) - bondOf(state, id, a.id))[0]?.id ?? null;
}

function lend(ctx: EconomyContext, state: Economy, world: World, from: string, to: string, amount: number, why: string): void {
  const { day } = timeOfDay(world.tick);
  if (!pay(state.money, day, from, to, amount, "empréstimo")) return;
  state.society!.loans.push({ from, to, amount, day });
  chronicle(ctx, state, world, `${nameIn(ctx, state, from)} emprestou ${amount} moedas a ${nameIn(ctx, state, to)} ${why}.`, [from, to], false);
  shift(ctx, state, world, from, to, 6, "de um empréstimo na hora certa");
}

function loans(ctx: EconomyContext, state: Economy, world: World, folk: Villager[], day: number): void {
  const society = state.society!;
  const { loan } = ctx.data.society!;
  const here = new Set(folk.map((v) => v.id));
  society.loans = society.loans.filter((l) => {
    const known = (id: string) => here.has(id) || world.villagers.some((v) => v.id === id && !v.away);
    if (!known(l.from) || !known(l.to)) return false;
    if (balanceOf(state.money, l.to) >= l.amount + loan.spareToPay) {
      pay(state.money, day, l.to, l.from, l.amount, "pagamento de dívida");
      chronicle(ctx, state, world, `${nameIn(ctx, state, l.to)} pagou as ${l.amount} moedas que devia a ${nameIn(ctx, state, l.from)}.`, [l.to, l.from], false);
      shift(ctx, state, world, l.from, l.to, 5, "de uma dívida paga");
      return false;
    }
    if (day - l.day > loan.forget) return false;
    if (day - l.day > loan.due) shift(ctx, state, world, l.from, l.to, -4, `de uma dívida de ${l.amount} moedas que não foi paga`);
    return true;
  });
  for (const v of folk) {
    if (balanceOf(state.money, v.id) >= loan.need || society.loans.some((l) => l.to === v.id)) continue;
    const from = lenderFor(ctx, state, folk, v.id, loan.amount);
    if (from) lend(ctx, state, world, from, v.id, loan.amount, "para pagar a comida");
  }
}

// ---------- negócios ----------

const shopsOf = (ctx: EconomyContext) => ctx.data.places.filter((p) => !p.trade && sideOf(ctx.grid, p.access) === 0 && recipesOf(ctx.data, p).length);

export function placePrice(ctx: EconomyContext, state: Economy, place: string, day: number): number {
  const { business } = ctx.data.society!;
  const { result } = totalsOf(state.money, place, Math.max(1, day - 7));
  const full = Math.max(business.minPrice, Math.round(result * business.years));
  return state.society!.sale[place] !== undefined ? Math.max(12, Math.round(full * business.discount)) : full;
}

/** Passa o negócio adiante. O caixa, o estoque e quem trabalha ali continuam. */
export function buyPlace(ctx: EconomyContext, state: Economy, world: World, place: string, buyer: string): string | null {
  const society = state.society!;
  const { day } = timeOfDay(world.tick);
  const seller = state.owners[place];
  if (!seller || seller === buyer) return "Este negócio não está à venda.";
  const price = placePrice(ctx, state, place, day);
  const name = ctx.data.places.find((p) => p.id === place)!.name.toLowerCase();
  if (!pay(state.money, day, buyer, seller, price, `compra de negócio: ${name}`)) return `Faltam moedas: custa ${price}.`;
  state.owners[place] = buyer;
  const reopened = isClosed(state, place);
  delete society.sale[place];
  delete society.closed[place];
  delete society.bad[place];
  society.traded[place] = day;
  const who = [buyer, seller].filter((id) => id !== HERO_ACCOUNT);
  chronicle(ctx, state, world, `${buyer === HERO_ACCOUNT ? "Você" : nameIn(ctx, state, buyer)} comprou de ${nameIn(ctx, state, seller)} o negócio “${name}” por ${price} moedas${reopened ? " e reabriu as portas" : ""}.`, who);
  if (who.length === 2) society.deals.push({ place, seller, buyer, price, day });
  if (who.length === 2) shift(ctx, state, world, buyer, seller, 3, "de um bom negócio");
  return null;
}

function businesses(ctx: EconomyContext, state: Economy, world: World, folk: Villager[], day: number): void {
  const society = state.society!;
  const rules = ctx.data.society!.business;
  const here = new Set(folk.map((v) => v.id));
  for (const { id, name } of shopsOf(ctx)) {
    const owner = state.owners[id]!;
    if (!here.has(owner)) continue;
    const what = name.toLowerCase();
    if (isClosed(state, id)) {
      if (day - society.closed[id]! < rules.reopenDays || balanceOf(state.money, owner) < rules.reopenCoins) continue;
      pay(state.money, day, owner, id, rules.reopenPut, INVESTMENT);
      delete society.closed[id];
      delete society.sale[id];
      delete society.bad[id];
      chronicle(ctx, state, world, `${nameIn(ctx, state, owner)} juntou moedas e reabriu o negócio “${what}”.`, [owner]);
      continue;
    }
    const broke = funds(ctx.data, state, id) < rules.broke && balanceOf(state.money, owner) < ctx.data.business.investKeep + 6;
    const bad = (society.bad[id] = Math.max(0, (society.bad[id] ?? 0) + (broke ? 1 : -1)));
    if (!bad) {
      delete society.bad[id];
      delete society.sale[id];
    } else if (bad >= rules.saleAfter && society.sale[id] === undefined) {
      society.sale[id] = day;
      chronicle(ctx, state, world, `${nameIn(ctx, state, owner)} está sem caixa e pôs à venda o negócio “${what}”.`, [owner]);
    } else if (bad >= rules.closeAfter && !rules.essential.includes(id)) {
      society.closed[id] = day;
      chronicle(ctx, state, world, `O negócio “${what}” fechou as portas. ${nameIn(ctx, state, owner)} não conseguiu mais manter.`, [owner]);
    }
  }
  // Quem vendeu barato um negócio que deu certo se arrepende.
  society.deals = society.deals.filter((d) => {
    if (day - d.day < rules.rest) return true;
    if (state.owners[d.place] === d.buyer && here.has(d.seller) && here.has(d.buyer) && totalsOf(state.money, d.place, day - 7).result * 2 > d.price) {
      shift(ctx, state, world, d.seller, d.buyer, -15, "do arrependimento por uma venda barata");
    }
    return false;
  });
  if (day < rules.opening) return;
  // Quem sonha com um negócio procura um: primeiro o que está à venda, depois o de quem tem mais de um.
  const owned = (id: string) => shopsOf(ctx).filter((p) => state.owners[p.id] === id);
  const seekers = folk.filter((v) => society.goals[v.id]?.kind === "negocio" && !isIll(state, v.id)).sort((a, b) => balanceOf(state.money, b.id) - balanceOf(state.money, a.id));
  for (const { id } of seekers) {
    const offers = shopsOf(ctx).filter((p) => {
      const owner = state.owners[p.id]!;
      if (owner === id || !here.has(owner) || day - (society.traded[p.id] ?? -99) < rules.rest || bondOf(state, id, owner) <= ctx.data.society!.rival) return false;
      return society.sale[p.id] !== undefined || owned(owner).length > 1;
    }).map((p) => ({ id: p.id, price: placePrice(ctx, state, p.id, day), sale: society.sale[p.id] !== undefined ? 0 : 1 })).sort((a, b) => a.sale - b.sale || a.price - b.price);
    for (const offer of offers) {
      const gap = offer.price + rules.keep - balanceOf(state.money, id);
      if (gap > rules.gap) continue;
      if (gap > 0) {
        const friend = society.loans.some((l) => l.to === id) ? null : lenderFor(ctx, state, folk, id, gap);
        if (!friend || friend === state.owners[offer.id]) continue;
        lend(ctx, state, world, friend, id, gap, "para comprar um negócio");
      }
      if (buyPlace(ctx, state, world, offer.id, id) !== null) continue;
      const what = ctx.data.places.find((p) => p.id === offer.id)!.name.toLowerCase();
      for (const other of seekers) if (other.id !== id && balanceOf(state.money, other.id) >= offer.price) shift(ctx, state, world, id, other.id, -10, `da disputa pelo negócio “${what}”`);
      return;
    }
  }
}

// ---------- sonhos ----------

function dreams(ctx: EconomyContext, state: Economy, world: World, folk: Villager[], day: number): void {
  const society = state.society!;
  const rules = ctx.data.society!.goals;
  const owns = (id: string) => Object.values(state.owners).filter((o) => o === id).length;
  const alone = (id: string) => !partnerOf(state, id) && !state.person?.relations?.[id]?.married;
  for (const { id } of folk) {
    const name = nameIn(ctx, state, id);
    const goal = society.goals[id];
    if (goal) {
      let done = false;
      if (goal.kind === "negocio") done = owns(id) > goal.target!;
      else if (goal.kind === "juntar") done = balanceOf(state.money, id) >= goal.target!;
      else if (goal.kind === "par") done = !alone(id);
      else if (goal.kind === "casa") done = (state.bought?.[id]?.[rules.furniture] ?? 0) >= goal.since;
      else if (day - goal.since >= rules.lessonDays && balanceOf(state.money, id) >= rules.lesson + 10) {
        const master = folk.find((v) => v.id !== id && tradesOf(ctx.data, state, v.id).includes(goal.trade!) && bondOf(state, id, v.id) > ctx.data.society!.rival);
        if (master && pay(state.money, day, id, master.id, rules.lesson, "aulas de ofício")) {
          (state.trades ??= {})[id] = [...tradesOf(ctx.data, state, id), goal.trade!];
          chronicle(ctx, state, world, `${name} aprendeu o ofício de ${goal.trade} com ${nameIn(ctx, state, master.id)}.`, [id, master.id]);
          shift(ctx, state, world, id, master.id, 4, "das aulas de ofício");
          done = true;
        }
      }
      if (!done && day - goal.since < rules.giveUp) continue;
      if (done) {
        society.joy[id] = day;
        if (goal.kind === "juntar" || goal.kind === "casa") chronicle(ctx, state, world, `${name} realizou um sonho: ${goalText(ctx, goal)}.`, [id], false);
      } else chronicle(ctx, state, world, `${name} desistiu de um sonho: ${goalText(ctx, goal)}.`, [id], false);
      delete society.goals[id];
    }
    const coins = balanceOf(state.money, id);
    const trades = tradesOf(ctx.data, state, id);
    const lessons = ctx.data.life!.trades.filter((t) => !trades.includes(t) && t !== ctx.data.carrier && (ctx.data.recipes.some((r) => r.profession === t) || ctx.data.blueprints.some((b) => b.profession === t)) && folk.some((v) => v.id !== id && tradesOf(ctx.data, state, v.id).includes(t)));
    const options: [Goal, number][] = [[{ kind: "juntar", since: day, target: coins + rules.save[0] + Math.round(nextRandom(society.rng) * (rules.save[1] - rules.save[0])) }, 2]];
    if (!owns(id)) options.push([{ kind: "negocio", since: day, target: 0 }, 5]);
    else if (coins >= rules.startCoins * 2) options.push([{ kind: "negocio", since: day, target: owns(id) }, 1.5]);
    if (trades.length < 2 && lessons.length) options.push([{ kind: "oficio", since: day, trade: lessons[Math.floor(nextRandom(society.rng) * lessons.length)]! }, 2]);
    if (alone(id) && ctx.data.social?.tastes[id]?.open && yearsOf(ctx, state, id, day) < ctx.data.life!.oldAge) options.push([{ kind: "par", since: day }, 2]);
    if (!state.bought?.[id]?.[rules.furniture]) options.push([{ kind: "casa", since: day }, 1.5]);
    let pick = nextRandom(society.rng) * options.reduce((n, [, w]) => n + w, 0);
    society.goals[id] = (options.find(([, w]) => (pick -= w) <= 0) ?? options[0]!)[0];
  }
}

// ---------- acontecimentos ----------

function illness(ctx: EconomyContext, state: Economy, world: World, folk: Villager[], day: number): void {
  const society = state.society!;
  const { sick } = ctx.data.society!;
  for (const [id, until] of Object.entries(society.ill)) {
    const v = world.villagers.find((p) => p.id === id);
    if (v && !v.away && until > day) continue;
    delete society.ill[id];
    if (!v) continue;
    delete v.stay;
    if (!v.away) chronicle(ctx, state, world, `${nameIn(ctx, state, id)} sarou e voltou à rotina.`, [id]);
  }
  for (const v of folk) {
    if (isIll(state, v.id) || state.jobs.some((j) => j.worker === v.id)) continue;
    if (nextRandom(society.rng) >= (state.meals[v.id]!.last === day ? sick.chance : sick.hungry)) continue;
    const home = ctx.data.leisure.homes[v.id];
    if (!home) continue;
    let days = sick.days[0] + Math.floor(nextRandom(society.rng) * (sick.days[1] - sick.days[0] + 1));
    const carer = [partnerOf(state, v.id), ...tiesOf(state, v.id, "amizade")].find((id) => id && folk.some((f) => f.id === id) && !isIll(state, id));
    if (!carer) days++;
    society.ill[v.id] = day + days;
    v.stay = { spot: home, seconds: 0, going: "Indo para casa, doente", doing: "De cama, doente" };
    restart(v);
    const name = nameIn(ctx, state, v.id);
    chronicle(ctx, state, world, carer ? `${name} adoeceu, e ${nameIn(ctx, state, carer)} cuidou de tudo.` : `${name} adoeceu e ficou sem ninguém para ajudar.`, carer ? [v.id, carer] : [v.id]);
    if (carer) shift(ctx, state, world, v.id, carer, 8, "dos cuidados na doença");
  }
}

function theft(ctx: EconomyContext, state: Economy, world: World, folk: Villager[], day: number): void {
  const society = state.society!;
  const { theft: rules } = ctx.data.society!;
  for (const { id } of folk) {
    if (isIll(state, id) || balanceOf(state.money, id) >= rules.coins || moodOf(state, id, day) >= rules.mood || trait(society.seed, `honra:${id}`) >= rules.crooked) continue;
    if (nextRandom(society.rng) >= rules.chance * (guards(state) ? ORDERS.guard.theft : 1)) continue;
    const tills = shopsOf(ctx).filter((p) => state.owners[p.id] !== id && funds(ctx.data, state, p.id) >= rules.till);
    if (!tills.length) return;
    const shop = tills[Math.floor(nextRandom(society.rng) * tills.length)]!;
    const amount = rules.amount[0] + Math.floor(nextRandom(society.rng) * (rules.amount[1] - rules.amount[0] + 1));
    const owner = state.owners[shop.id]!;
    const what = shop.name.toLowerCase();
    if (nextRandom(society.rng) < rules.caught) {
      chronicle(ctx, state, world, `${nameIn(ctx, state, id)} tentou furtar ${amount} moedas do negócio “${what}” e foi visto. Devolveu tudo.`, [id, owner].filter((w) => w !== HERO_ACCOUNT));
      for (const v of folk) if (v.id !== id) shift(ctx, state, world, id, v.id, v.id === owner ? -45 : -5, `de um furto no negócio “${what}”`);
    } else {
      // Ninguém viu: nem as contas da pessoa entregam.
      pay(state.money, day, shop.id, id, amount, "sem explicação");
      chronicle(ctx, state, world, `Sumiram ${amount} moedas do caixa do negócio “${what}”. Ninguém sabe quem foi.`, owner === HERO_ACCOUNT ? [] : [owner]);
    }
    return;
  }
}

/** Fogo numa loja: perde-se parte do caixa e do estoque, e os amigos ajudam como podem. */
function fire(ctx: EconomyContext, state: Economy, world: World, folk: Villager[], day: number): void {
  const { rng } = state.society!;
  const { fire: rules } = ctx.data.society!;
  if (nextRandom(rng) >= rules.chance) return;
  const id = rules.places[Math.floor(nextRandom(rng) * rules.places.length)]!;
  const place = ctx.data.places.find((p) => p.id === id)!;
  const owner = state.owners[id]!;
  if (state.person?.work?.place === id) return;
  if (isClosed(state, id) || state.jobs.some((j) => ("place" in j && j.place === id) || (j.kind === "transport" && (j.from.id === id || j.to.id === id)))) return;
  spend(state.money, day, id, Math.floor(Math.max(0, funds(ctx.data, state, id)) * 0.7), "prejuízo do incêndio");
  for (const [item, n] of Object.entries(state.stock[id]!)) {
    if (!n) continue;
    state.stock[id]![item] = 0;
    state.ledger.push({ tick: world.tick, item, amount: -n, reason: "perda: incêndio" });
  }
  // O que estava pela metade queima junto: sem isto, seria terminado sem material.
  delete state.production[id];
  orderRepair(ctx.data, state, id, id, place.access, place.name);
  const what = place.name.toLowerCase();
  const helpers = tiesOf(state, owner, "amizade").filter((f) => folk.some((v) => v.id === f) && balanceOf(state.money, f) >= rules.help * 4);
  for (const f of helpers) pay(state.money, day, f, id, rules.help, "ajuda depois do incêndio");
  chronicle(ctx, state, world, `Um incêndio atingiu o negócio “${what}”, de ${nameIn(ctx, state, owner)}. ${helpers.length ? `Ajudaram a recomeçar: ${helpers.map((f) => nameIn(ctx, state, f)).join(", ")}.` : "Ninguém apareceu para ajudar."}`, [owner, ...helpers].filter((w) => w !== HERO_ACCOUNT));
  for (const f of helpers) shift(ctx, state, world, owner, f, 8, "da ajuda no incêndio");
}

/** Um casal se forma, e quem gostava de um dos dois sente. */
export function heartbreak(ctx: EconomyContext, state: Economy, world: World, pair: [string, string]): void {
  for (const [id, goal] of Object.entries(state.society!.goals)) {
    if (goal.kind !== "par" || pair.includes(id)) continue;
    const [a, b] = bondOf(state, id, pair[0]) >= bondOf(state, id, pair[1]) ? pair : [pair[1], pair[0]];
    if (bondOf(state, id, a) >= ctx.data.society!.friend) shift(ctx, state, world, id, b, -40, `de ${nameIn(ctx, state, a)}`);
  }
}

function weather(ctx: EconomyContext, state: Economy, world: World, day: number): void {
  const society = state.society!;
  const { drought } = ctx.data.society!;
  const { season, dayOfSeason } = calendar(ctx.data.life!, day);
  if (society.drought && society.drought === day) chronicle(ctx, state, world, "Voltou a chover, e a roça se recupera.", []);
  if (dayOfSeason !== 1 || day === 1 || !drought.seasons.includes(season) || nextRandom(society.rng) >= drought.chance) return;
  society.drought = day + drought.days;
  chronicle(ctx, state, world, "A chuva parou, e o trigo quase não cresce.", []);
}

function feast(ctx: EconomyContext, state: Economy, world: World, day: number, hour: number): void {
  const society = state.society!;
  const { festival, square } = ctx.data.society!;
  const { season, dayOfSeason } = calendar(ctx.data.life!, day);
  const on = dayOfSeason === festival.dayOfSeason && hour >= festival.from && hour < festival.until;
  if (on === society.feast) return;
  society.feast = on;
  const folk = folkOf(ctx, world).filter((v) => !isIll(state, v.id));
  const name = festival.names[ctx.data.life!.seasons.indexOf(season)] ?? "festa";
  if (on) {
    folk.forEach((v, i) => {
      const angle = (i / folk.length) * Math.PI * 2;
      const ring = [2.2, 1.6, 3].map((r) => ({ x: square.x + Math.cos(angle) * r, z: square.z + Math.sin(angle) * r })).find((p) => isFree(ctx.grid, p.x, p.z, VILLAGER_RADIUS));
      v.stay = { spot: ring ?? square, seconds: 0, going: `Indo para a ${name}`, doing: `Na ${name}`, look: square };
      if (!v.errand) restart(v);
    });
    chronicle(ctx, state, world, `A vila fez a ${name} na praça.`, folk.map((v) => v.id));
    return;
  }
  const there = folk.filter((v) => v.stay && Math.hypot(v.x - square.x, v.z - square.z) < 5);
  for (let i = 0; i < there.length; i++) for (let j = i + 1; j < there.length; j++) shift(ctx, state, world, there[i]!.id, there[j]!.id, 3, `da ${name}`);
  for (const v of world.villagers) {
    if (!v.stay || isIll(state, v.id)) continue;
    delete v.stay;
    if (!v.errand) restart(v);
  }
}

/** O par mais provável: quem se dá melhor, e não um sorteio entre desconhecidos. */
export function bestMatch(ctx: EconomyContext, state: Economy, ids: string[]): [string, string] | null {
  let best: [string, string] | null = null;
  let top = ctx.data.society!.friend - 1;
  for (const a of ids) {
    for (const b of ids) {
      if (a >= b || related(state, a, b)) continue;
      const wish = [a, b].filter((id) => state.society!.goals[id]?.kind === "par").length * 10;
      const bond = bondOf(state, a, b) >= ctx.data.society!.friend ? bondOf(state, a, b) + wish : 0;
      if (bond > top) [best, top] = [[a, b], bond];
    }
  }
  return best;
}

/** Quem está há dias no limite e pode partir. */
function unhappy(ctx: EconomyContext, state: Economy, folk: Villager[], day: number): Villager | null {
  const society = state.society!;
  const { leave } = ctx.data.society!;
  let gone: Villager | null = null;
  for (const v of folk) {
    if (moodOf(state, v.id, day) >= leave.mood) {
      delete society.low[v.id];
      continue;
    }
    const low = (society.low[v.id] = (society.low[v.id] ?? 0) + 1);
    const tied = partnerOf(state, v.id) || state.person?.relations?.[v.id]?.married || ctx.data.life!.keep.includes(v.id) || ctx.data.life!.veterans.includes(v.id);
    if (low >= leave.days && !tied && !state.jobs.some((j) => j.worker === v.id) && !Object.keys(state.cargo[v.id] ?? {}).length) gone ??= v;
  }
  return gone;
}

/** A vaga mudou de pessoa: nada do que era de uma passa à outra. */
export function forget(state: Economy, id: string): void {
  const { society } = state;
  if (!society) return;
  moveMember(state, id, null);
  for (const map of [society.bonds, society.ties, society.met]) for (const key of Object.keys(map)) if (key.split("|").includes(id)) delete map[key];
  for (const map of [society.goals, society.joy, society.low, society.ill, society.missed]) delete map[id];
  society.loans = society.loans.filter((l) => l.from !== id && l.to !== id);
  society.deals = society.deals.filter((d) => d.seller !== id && d.buyer !== id);
  society.moved = society.moved.filter((m) => m !== id);
}

/** Um passo: conversa a cada hora, festa na hora marcada e o balanço do dia à noite. `depart` faz alguém se mudar. */
export function tickSociety(ctx: EconomyContext, state: Economy, world: World, depart: (v: Villager, rng: Rng) => void): void {
  const { society } = state;
  if (!ctx.data.society || !society || world.tick % 50) return;
  const { day, hour } = timeOfDay(world.tick);
  if (world.tick % (TICKS_PER_DAY / 24) === 0) encounters(ctx, state, world, day);
  feast(ctx, state, world, day, hour);
  if (hour < 19 || society.day >= day) return;
  society.day = day;
  const folk = folkOf(ctx, world);
  const baker = state.owners[ctx.data.places.find((p) => recipesOf(ctx.data, p).some((r) => ctx.data.money.meal! in r.outputs))?.id ?? ""];
  for (const { id } of folk) {
    const missed = state.meals[id]!.missed.estoque;
    if (missed > (society.missed[id] ?? 0) && baker && baker !== id && folk.some((v) => v.id === baker)) shift(ctx, state, world, id, baker, -3, "dos almoços que faltaram");
    society.missed[id] = missed;
  }
  weather(ctx, state, world, day);
  illness(ctx, state, world, folk, day);
  loans(ctx, state, world, folk, day);
  dreams(ctx, state, world, folk, day);
  businesses(ctx, state, world, folk, day);
  theft(ctx, state, world, folk, day);
  fire(ctx, state, world, folk, day);
  // Sem convívio, a simpatia e a mágoa esfriam.
  if (day % 7 === 0) for (const [key, bond] of Object.entries(society.bonds)) if (bond && day - (society.met[key] ?? 0) >= 7) society.bonds[key] = bond - Math.sign(bond);
  const leaver = unhappy(ctx, state, folk, day);
  if (leaver) depart(leaver, society.rng);
}

export const debtsOf = (ctx: EconomyContext, state: Economy, id: string): string[] =>
  (state.society?.loans ?? []).filter((l) => l.to === id).map((l) => `${l.amount} moedas a ${nameIn(ctx, state, l.from)}`);

