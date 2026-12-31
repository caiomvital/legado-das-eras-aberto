/** Parentesco, crescimento dos filhos, velhice e sucessão dos moradores. */
import { nextRandom, type Rng } from "./rng";
import { timeOfDay } from "./clock";
import { HERO_ACCOUNT, tradesOf, type Economy, type EconomyContext } from "./economy";
import { leaveHome } from "./homes";
import { note } from "./knowledge";
import type { Child } from "./life";
import { balanceOf, emit, pay, spend } from "./money";
import { freshName, nameIn } from "./names";
import type { Gear } from "./realm";
import { chronicle, forget } from "./society";
import type { Point } from "./grid";
import { restart, type Villager, type World } from "./world";

/** O que se sabe de quem não tem rotina escrita: quando nasceu e de quem veio. */
export interface Kin {
  born: number;
  /** Atributos que vieram dos pais, quando um deles era o protagonista. */
  attributes?: Record<string, number>;
  /** Sacola e equipamento de quem já foi protagonista, guardados com ele. */
  kept?: { bag: Record<string, number>; gear: Gear };
}

export const childOf = (state: Economy, id: string): Child | undefined => state.children?.find((c) => c.slot === id);

/** Pais, filhos e irmãos. */
export function related(state: Economy, a: string, b: string): boolean {
  const [x, y] = [childOf(state, a), childOf(state, b)];
  return !!x?.parents.includes(b) || !!y?.parents.includes(a) || !!x?.parents.some((p) => y?.parents.includes(p));
}

export function bornOf(ctx: EconomyContext, state: Economy, id: string): number {
  const { life, person } = ctx.data;
  return state.kin?.[id]?.born ?? 1 - (life!.ages[id] ?? 30) * person!.daysPerYear;
}
export const yearsOf = (ctx: EconomyContext, state: Economy, id: string, day: number) =>
  Math.floor((day - bornOf(ctx, state, id)) / ctx.data.person!.daysPerYear);

const freeSlot = (ctx: EconomyContext, state: Economy, world: World) =>
  ctx.data.life!.youths.map((id) => world.villagers.find((v) => v.id === id)).find((v) => v?.away && !Object.keys(state.cargo[v.id] ?? {}).length) ?? null;

/** Ofícios da vila que ninguém mais exerce. */
const vacant = (ctx: EconomyContext, state: Economy, world: World) =>
  ctx.data.life!.trades.filter((t) => !world.villagers.some((v) => !v.away && !ctx.data.workers.find((w) => w.id === v.id)?.side && tradesOf(ctx.data, state, v.id).includes(t)));

function settle(ctx: EconomyContext, state: Economy, v: Villager, name: string, trades: string[], born: number): void {
  const { x, z } = ctx.data.life!.birthplace;
  delete v.away;
  delete v.travel;
  Object.assign(v, { x, z, prevX: x, prevZ: z, errand: null });
  restart(v);
  (state.names ??= {})[v.id] = name;
  if (state.gone) state.gone = state.gone.filter((id) => id !== v.id);
  (state.trades ??= {})[v.id] = trades;
  (state.kin ??= {})[v.id] = { born };
  // A vaga pode ter sido de outra pessoa.
  delete state.hair?.[v.id];
  delete state.wears?.[v.id];
  delete v.stay;
  forget(state, v.id);
  if (state.person?.relations) delete state.person.relations[v.id];
}

/** O que a família do herói precisa saber na hora: interrompe o descanso. */
export function tellFamily(state: Economy, world: World, title: string, text: string): void {
  note(state, world.tick, title, text);
  state.alert = text;
}

const sideOfPerson = (ctx: EconomyContext, id: string) => ctx.data.workers.find((w) => w.id === id)?.side ?? 0;

/** No Vau, uma vaga vira outra pessoa: um filho dali ou alguém que chega pela estrada. */
export function renew(state: Economy, v: Villager, name: string, born: number, at: Point): void {
  delete v.away;
  delete v.travel;
  delete v.stay;
  Object.assign(v, { x: at.x, z: at.z, prevX: at.x, prevZ: at.z, errand: null });
  restart(v);
  (state.names ??= {})[v.id] = name;
  state.gone = state.gone?.filter((id) => id !== v.id);
  (state.kin ??= {})[v.id] = { born };
  delete state.trades?.[v.id];
  delete state.hair?.[v.id];
  delete state.wears?.[v.id];
  forget(state, v.id);
  if (state.person?.relations) delete state.person.relations[v.id];
}

/** Alguém de fora ocupa a vaga de quem se foi. */
export function newcomer(ctx: EconomyContext, state: Economy, world: World, v: Villager, at: Point): void {
  const rules = ctx.data.life!, { day } = timeOfDay(world.tick);
  renew(state, v, freshName(ctx, state, world, rules.newcomers, day), day - 24 * ctx.data.person!.daysPerYear, at);
}

/** Quem nasceu no Vau fica por lá, na casa dos pais, se houver vaga. */
function stayHome(ctx: EconomyContext, state: Economy, world: World, child: Child, rng: Rng): boolean {
  const parent = child.parents.map((id) => world.villagers.find((v) => v.id === id && !v.away && sideOfPerson(ctx, id) === 1)).find((v) => v);
  if (!parent || child.parents.includes(HERO_ACCOUNT)) return false;
  const slot = ctx.data.families?.map((id) => world.villagers.find((v) => v.id === id)!).find((v) => v.away && !state.sites.some((s) => s.resident === v.id) && !Object.keys(state.cargo[v.id] ?? {}).length);
  if (!slot) return false;
  const learned = child.parents.flatMap((p) => tradesOf(ctx.data, state, p));
  renew(state, slot, child.name, child.born, parent);
  if (parent.home) slot.home = { ...parent.home };
  if (learned.length) (state.trades ??= {})[slot.id] = [learned[Math.floor(nextRandom(rng) * learned.length)]!];
  child.slot = slot.id;
  (state.hair ??= {})[slot.id] = state.hair?.[parent.id] ?? state.wears?.[parent.id] ?? parent.id;
  const { day } = timeOfDay(world.tick);
  pay(state.money, day, parent.id, slot.id, Math.min(ctx.data.life!.dowry, Math.floor(balanceOf(state.money, parent.id) / 3)), "começo de vida");
  note(state, world.tick, "Vau das Pedras", `${child.name} cresceu e ficou no povoado.`);
  return true;
}

/** Quem completa a idade passa a morar e trabalhar na vila. */
export function growUp(ctx: EconomyContext, state: Economy, world: World, rng: Rng): void {
  const rules = ctx.data.life!;
  const { day } = timeOfDay(world.tick);
  for (const child of state.children ?? []) {
    if (child.slot || child.left || Math.floor((day - child.born) / ctx.data.person!.daysPerYear) < rules.adult) continue;
    if (stayHome(ctx, state, world, child, rng)) continue;
    const slot = freeSlot(ctx, state, world);
    const ours = child.parents.includes(HERO_ACCOUNT);
    if (!slot) {
      child.left = true;
      if (ours) tellFamily(state, world, "Família", `${child.name} cresceu e foi tentar a vida em outra cidade.`);
      continue;
    }
    const learned = child.parents.flatMap((p) => (p === HERO_ACCOUNT ? [] : tradesOf(ctx.data, state, p)));
    const options = vacant(ctx, state, world).concat(learned.length ? [learned[Math.floor(nextRandom(rng) * learned.length)]!] : ["carregador"]);
    settle(ctx, state, slot, child.name, [options[0]!], child.born);
    child.slot = slot.id;
    const like = child.parents.find((p) => p === HERO_ACCOUNT || world.villagers.some((v) => v.id === p));
    if (like) (state.hair ??= {})[slot.id] = state.hair?.[like] ?? state.wears?.[like] ?? like;
    if (child.attributes) state.kin![slot.id]!.attributes = child.attributes;
    if (ours && state.person) (state.person.relations ??= {})[slot.id] = { trust: rules.childTrust, talked: 0, gifted: 0, memory: ["Cresceu ao seu lado"] };
    // Quem pode ajuda no começo.
    const giver = child.parents.filter((p) => p in state.money.balances).sort((a, b) => balanceOf(state.money, b) - balanceOf(state.money, a))[0];
    if (giver) pay(state.money, day, giver, slot.id, Math.min(rules.dowry, Math.floor(balanceOf(state.money, giver) / 3)), "começo de vida");
    if (ours) tellFamily(state, world, "Família", `${child.name} cresceu e agora vive por conta própria: ${options[0]}.`);
  }
}

/** O nome fica na memória da família depois que a pessoa se vai. */
export function remember(state: Economy, id: string, name: string): void {
  for (const c of state.children ?? []) c.parents = c.parents.map((p) => (p === id ? name : p)) as [string, string];
}

/** Par, filhos e depois a vila: quem recebe o que alguém deixou. */
function heirOf(state: Economy, world: World, id: string): string | null {
  const here = (who: string) => who === HERO_ACCOUNT ? !state.person?.dead : world.villagers.some((v) => v.id === who && !v.away);
  const couple = state.couples?.find((c) => c.a === id || c.b === id);
  const spouse = couple ? (couple.a === id ? couple.b : couple.a) : state.person?.relations?.[id]?.married ? HERO_ACCOUNT : null;
  const children = (state.children ?? []).filter((c) => c.parents.includes(id) && c.slot).map((c) => c.slot!);
  return [spouse, ...children].find((who) => who && here(who)) ?? null;
}

/** Um morador morre de velhice, ou se muda levando o que é seu; o ofício fica para quem chega. */
export function passAway(ctx: EconomyContext, state: Economy, world: World, v: Villager, rng: Rng, leaving = false): void {
  const rules = ctx.data.life!;
  const { day } = timeOfDay(world.tick);
  const { id } = v;
  const name = nameIn(ctx, state, id);
  const heir = heirOf(state, world, id);
  const trades = [...tradesOf(ctx.data, state, id)];
  const relation = state.person?.relations?.[id];
  const close = !!relation?.married || !!childOf(state, id)?.parents.includes(HERO_ACCOUNT) || (relation?.trust ?? 0) >= ctx.data.social!.friend;
  if (leaving) spend(state.money, day, id, balanceOf(state.money, id), "mudança");
  const inVau = sideOfPerson(ctx, id) === 1, purse = inVau ? ctx.data.government?.treasury ?? ctx.data.money.treasury : ctx.data.money.treasury;
  if (!leaving) pay(state.money, day, id, heir ?? purse, balanceOf(state.money, id), "herança");
  if (leaving) state.society?.moved.push(id);
  delete v.stay;
  v.away = true;
  v.errand = null;
  leaveHome(ctx, state, world, id);
  (state.gone ??= []).push(id);
  let next: string | null = heir;
  // Sem ninguém no ofício, a notícia corre e alguém vem ocupar a vaga.
  const missing = inVau ? [] : trades.filter((t) => vacant(ctx, state, world).includes(t));
  if (missing.length) {
    const slot = freeSlot(ctx, state, world);
    if (slot) {
      const newcomer = freshName(ctx, state, world, rules.newcomers, Math.floor(nextRandom(rng) * rules.newcomers.length));
      settle(ctx, state, slot, newcomer, missing, day - 24 * ctx.data.person!.daysPerYear);
      emit(state.money, day, slot.id, rules.newcomerCoins, "chegada à vila");
      note(state, world.tick, "Vila", `${newcomer} chegou para ocupar o lugar de ${name}: ${missing.join(" e ")}.`);
      next ??= slot.id;
    } else {
      // Sem casa livre, quem fica aprende o ofício que falta.
      const pupil = world.villagers.find((o) => !o.away && ctx.data.life!.ages[o.id] !== undefined && !ctx.data.settlers?.includes(o.id));
      if (pupil) (state.trades ??= {})[pupil.id] = [...tradesOf(ctx.data, state, pupil.id), ...missing];
    }
  }
  for (const [place, owner] of Object.entries(state.owners)) {
    if (owner === id) state.owners[place] = next ?? purse;
  }
  // A casa do Vau fica com o filho que morava nela; vazia, traz outra pessoa.
  const house = state.sites.find((s) => s.resident === id);
  if (house) {
    const home = v.home, child = state.children?.find((c) => c.parents.includes(id) && c.slot && c.slot !== HERO_ACCOUNT && !state.sites.some((s) => s.resident === c.slot) && ctx.data.families?.includes(c.slot))?.slot;
    delete house.resident;
    delete v.home;
    if (child && home) {
      house.resident = child;
      world.villagers.find((o) => o.id === child)!.home = home;
    }
  }
  state.couples = (state.couples ?? []).filter((c) => c.a !== id && c.b !== id);
  if (state.rule?.case?.who === id) delete state.rule.case;
  if (state.rule?.rival?.id === id) delete state.rule.rival;
  if (state.rule?.steward?.id === id) delete state.rule.steward;
  const child = childOf(state, id);
  if (child) {
    delete child.slot;
    child.left = true;
  }
  remember(state, id, name);
  if (relation) {
    relation.married = false;
    delete relation.dating;
  }
  if (leaving) {
    const why = `${name} não aguentou mais e foi embora da vila.`;
    chronicle(ctx, state, world, why, []);
    if (close) tellFamily(state, world, "Despedida", why);
    return;
  }
  const text = `${name} morreu de velhice${heir ? `. ${heir === HERO_ACCOUNT ? "Você herdou" : `${nameIn(ctx, state, heir)} herdou`} o que era dessa vida` : ""}.`;
  chronicle(ctx, state, world, text, []);
  if (close) tellFamily(state, world, "Despedida", text);
  else note(state, world.tick, "Vila", text);
}
