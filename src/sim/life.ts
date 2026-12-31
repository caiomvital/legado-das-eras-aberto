/** O tempo longo: estações, casais, filhos, velhice e a troca de protagonista. */
import { nextRandom } from "./rng";
import { passCrown } from "./crown";
import { moveMember } from "./orders";
import { timeOfDay } from "./clock";
import { HERO_ACCOUNT, siteAccess, tradesOf, type Economy, type EconomyContext } from "./economy";
import { cabinOf, hasCabin } from "./homestead";
import { inheritHome, passHome, settleHome } from "./homes";
import { closeLife, isPassing } from "./neighbor";
import type { Point } from "./grid";
import { balanceOf, pay } from "./money";
import { growUp, newcomer, passAway, related, remember, yearsOf, bornOf } from "./family";
import { ageOf, attribute, createPerson } from "./person";
import { freshName, nameIn } from "./names";
import { newRealm, noArts } from "./realm";
import { newRelation, spouseOf, taken } from "./social";
import { bestMatch, bondOf, chronicle, heartbreak } from "./society";
import { restart, type World } from "./world";

export interface LifeRules {
  seasons: string[]; daysPerSeason: number;
  /** Quem não pode passar a ser o protagonista. */
  keep: string[];
  childChance: number; maxChildren: number; coupleChance: number; childNames: string[];
  oldAge: number; deathChance: number; veterans: string[];
  /** Idade em que um filho passa a viver por conta própria. */
  adult: number;
  /** Até quando se tem filhos. */
  fertile: number;
  partChance: number;
  /** Idade de cada morador no primeiro dia. */
  ages: Record<string, number>;
  /** Vagas para filhos crescidos e recém-chegados. */
  youths: string[];
  /** Ofícios de que a vila precisa sempre. */
  trades: string[];
  newcomers: string[]; newcomerCoins: number; dowry: number; childTrust: number;
  birthplace: Point;
  /** Que habilidade cada ofício já traz, e quanto. */
  tradeSkill: Record<string, string>; tradeLevel: number;
}

export interface Couple { a: string; b: string; day: number }
export interface Child {
  name: string; parents: [string, string]; born: number;
  /** Vaga que ocupa na vila depois de crescer. */
  slot?: string;
  /** Foi viver em outro lugar, ou já morreu. */
  left?: boolean;
  attributes?: Record<string, number>;
}

export function calendar(rules: LifeRules, day: number) {
  const length = rules.daysPerSeason * rules.seasons.length;
  const inYear = (day - 1) % length;
  return {
    year: Math.floor((day - 1) / length) + 1,
    season: rules.seasons[Math.floor(inYear / rules.daysPerSeason)]!,
    dayOfSeason: (inYear % rules.daysPerSeason) + 1,
  };
}

/** Uma vez por dia: casais se formam, crianças nascem e a velhice chega. */
export function tickLife(ctx: EconomyContext, state: Economy, world: World): void {
  const rules = ctx.data.life;
  if (!rules) return;
  const { day } = timeOfDay(world.tick);
  if (day <= (state.lifeDay ?? 1)) return;
  state.lifeDay = day;
  const rng = (state.lifeRng ??= { state: (state.chance.state ^ 0x5bd1e995) >>> 0 });
  const couples = (state.couples ??= []);
  const children = (state.children ??= []);
  const spouse = spouseOf(state);
  // Moradores solteiros também formam família, sem depender do jogador.
  const single = world.villagers.filter(
    (v) => !v.away && ctx.data.social?.tastes[v.id]?.open && !taken(state, v.id) && v.id !== spouse && !state.person?.relations?.[v.id]?.dating,
  );
  const say = (text: string, who: string[]) => chronicle(ctx, state, world, text, who);
  const called = (id: string) => (id === HERO_ACCOUNT ? "você" : nameIn(ctx, state, id));
  if (state.society) {
    // Com laços, formam par os que se gostam; quanto maior a amizade, mais cedo.
    const match = bestMatch(ctx, state, single.map((v) => v.id));
    if (match && nextRandom(rng) < rules.coupleChance * 4) {
      couples.push({ a: match[0], b: match[1], day });
      say(`${called(match[0])} e ${called(match[1])} agora formam um casal.`, match);
      heartbreak(ctx, state, world, match);
    }
  } else if (single.length >= 2 && nextRandom(rng) < rules.coupleChance) {
    const a = single[Math.floor(nextRandom(rng) * single.length)]!;
    const rest = single.filter((v) => v !== a && !related(state, a.id, v.id));
    if (rest.length) couples.push({ a: a.id, b: rest[Math.floor(nextRandom(rng) * rest.length)]!.id, day });
  }
  // No povoado, poucos e vizinhos, quem se conhece acaba junto.
  const near = single.filter((v) => ctx.data.settlers?.includes(v.id) && !couples.some((c) => c.a === v.id || c.b === v.id));
  if (state.society && near.length > 1 && nextRandom(rng) < rules.coupleChance) {
    const a = near[Math.floor(nextRandom(rng) * near.length)]!, b = near.filter((v) => v !== a && !related(state, a.id, v.id))[0];
    if (b) {
      couples.push({ a: a.id, b: b.id, day });
      say(`${called(a.id)} e ${called(b.id)} agora formam um casal no Vau.`, [a.id, b.id]);
    }
  }
  // Nem todo par dura.
  const parted = couples.filter((c) => nextRandom(rng) < rules.partChance * (bondOf(state, c.a, c.b) < 0 ? 20 : 1));
  for (const c of parted) say(`${called(c.a)} e ${called(c.b)} se separaram.`, [c.a, c.b]);
  if (parted.length) state.couples = couples.filter((c) => !parted.includes(c));
  const families: [string, string][] = state.couples!.map((c) => [c.a, c.b]);
  if (spouse) families.push([HERO_ACCOUNT, spouse]);
  const age = (id: string) => id === HERO_ACCOUNT ? (state.person ? ageOf(ctx.data.person!, state.person.born, day) : 0) : yearsOf(ctx, state, id, day);
  for (const parents of families) {
    if (parents.some((p) => age(p) >= rules.fertile)) continue;
    const born = children.filter((c) => c.parents.join() === parents.join()).length;
    if (born < rules.maxChildren && nextRandom(rng) < rules.childChance) {
      children.push({ name: freshName(ctx, state, world, rules.childNames, children.length), parents, born: day, ...(parents.includes(HERO_ACCOUNT) && { attributes: inherit(state, rng) }) });
      say(`Nasceu ${children[children.length - 1]!.name}, de ${parents.map(called).join(" e ")}.`, parents.filter((p) => p !== HERO_ACCOUNT));
    }
  }
  if (ctx.data.person) {
    growUp(ctx, state, world, rng);
    // Quem foi dos primeiros do Vau e se foi deixa a cabana para outro.
    for (const v of world.villagers) {
      if (v.away && state.gone?.includes(v.id) && ctx.data.settlers?.includes(v.id) && !ctx.data.families?.includes(v.id)) newcomer(ctx, state, world, v, ctx.grid.road!.ends[1]);
    }
    const mortal = (id: string) => (rules.ages[id] !== undefined || rules.youths.includes(id) || rules.veterans.includes(id));
    const busy = (id: string) => state.jobs.some((j) => j.worker === id) || Object.keys(state.cargo[id] ?? {}).length > 0;
    for (const v of world.villagers) {
      if (v.away || v.travel || !mortal(v.id) || rules.keep.includes(v.id) || age(v.id) < rules.oldAge) continue;
      if (nextRandom(rng) < rules.deathChance && !busy(v.id)) passAway(ctx, state, world, v, rng);
    }
  }
  const person = state.person;
  // O protagonista só morre se a partida for de vida única.
  if (person && state.mortal && ctx.data.person && !person.dead && ageOf(ctx.data.person, person.born, day) >= rules.oldAge && nextRandom(rng) < rules.deathChance) {
    person.dead = day;
    person.work = null;
  }
}

/** Cada filho puxa um pouco do protagonista e um pouco do acaso. */
function inherit(state: Economy, rng: Economy["chance"]): Record<string, number> {
  const person = state.person!;
  return Object.fromEntries(Object.keys(person.attributes).map((a) => [a, Math.max(20, Math.min(90, Math.round((attribute(person, a) + 40) / 2 + (nextRandom(rng) - 0.5) * 20)))]));
}

/** Quem o jogador pode passar a ser. Os filhos vêm primeiro, depois o par. */
export function heirs(ctx: EconomyContext, state: Economy, world: World): string[] {
  // Quem morreu não precisa de lugar para seguir vivendo.
  if (!ctx.data.life || (!state.person?.dead && !nextSlot(ctx, world))) return [];
  const mayors = ctx.data.government?.candidates.map((c) => c.id) ?? [];
  return world.villagers.filter((v) => !v.away && !v.travel && !mayors.includes(v.id) && !isPassing(state, v.id) && !ctx.data.life!.veterans.includes(v.id) && !ctx.data.life!.keep.includes(v.id)).map((v) => v.id)
    .sort((a, b) => closeness(state, b) - closeness(state, a));
}

const closeness = (state: Economy, id: string) =>
  related(state, HERO_ACCOUNT, id) || state.children?.some((c) => c.slot === id && c.parents.includes(HERO_ACCOUNT)) ? 1000 : state.person?.relations?.[id]?.married ? 500 : state.person?.relations?.[id]?.trust ?? 0;

const nextSlot = (ctx: EconomyContext, world: World) =>
  ctx.data.life!.veterans.find((id) => world.villagers.some((v) => v.id === id && v.away)) ?? null;

/**
 * O jogador passa a viver como outra pessoa. Quem era segue vivendo por conta
 * própria (se ainda vive). Moedas e habilidades ficam com quem as tinha; só a
 * morte as deixa de herança. Devolve onde o novo protagonista está.
 */
export function becomeSomeone(ctx: EconomyContext, state: Economy, world: World, hero: Point, id: string): Point | null {
  const rules = ctx.data.person!;
  if (!heirs(ctx, state, world).includes(id)) return null;
  const slot = nextSlot(ctx, world) ?? "";
  const old = state.person!;
  // O cargo é de quem foi eleito; o reino fica com quem o governava, ou com quem o herdeiro deixa no lugar.
  delete state.rule;
  inheritHome(ctx, state, world, id, old.dead ? null : slot);
  moveMember(state, HERO_ACCOUNT, old.dead ? null : slot);
  moveMember(state, id, HERO_ACCOUNT);
  if (old.dead) passCrown(ctx, state, world);
  else if (state.crown?.ruler === HERO_ACCOUNT) state.crown.ruler = slot;
  const chosen = world.villagers.find((v) => v.id === id)!;
  const { day } = timeOfDay(world.tick);
  const at = { x: chosen.x, z: chosen.z };
  const coins = balanceOf(state.money, HERO_ACCOUNT);
  const theirs = balanceOf(state.money, id);
  const name = nameIn(ctx, state, id);
  const trades = tradesOf(ctx.data, state, id);
  const born = bornOf(ctx, state, id);
  const { attributes } = state.kin?.[id] ?? {};
  const partner = state.couples?.find((c) => c.a === id || c.b === id);
  if (old.dead) {
    pay(state.money, day, HERO_ACCOUNT, id, coins, "herança");
    pay(state.money, day, id, HERO_ACCOUNT, coins + theirs, "bens do novo protagonista");
  } else {
    pay(state.money, day, HERO_ACCOUNT, slot, coins, "vida própria");
    pay(state.money, day, id, HERO_ACCOUNT, theirs, "bens do novo protagonista");
    const veteran = world.villagers.find((v) => v.id === slot)!;
    delete veteran.away;
    state.gone = state.gone?.filter((g) => g !== slot);
    Object.assign(veteran, { x: hero.x, z: hero.z, prevX: hero.x, prevZ: hero.z });
    restart(veteran);
    (state.names ??= {})[slot] = old.name;
  }
  // Cada um fica com o que é seu: os negócios de quem segue vivo continuam com ele.
  const spouse = spouseOf(state);
  for (const [place, owner] of Object.entries(state.owners)) {
    if (owner === HERO_ACCOUNT && !old.dead) state.owners[place] = slot;
    else if (owner === id) state.owners[place] = HERO_ACCOUNT;
  }
  if (!old.dead) {
    if (spouse && spouse !== id) (state.couples ??= []).push({ a: slot, b: spouse, day });
    remember(state, HERO_ACCOUNT, slot);
    (state.kin ??= {})[slot] = { born: old.born };
  } else remember(state, HERO_ACCOUNT, old.name);
  // Os filhos de quem se passa a ser continuam filhos.
  remember(state, id, HERO_ACCOUNT);
  // Quem é filho de alguém continua sendo, na pele do protagonista ou fora dela.
  for (const child of state.children ?? []) {
    if (child.slot === HERO_ACCOUNT) {
      if (old.dead) {
        delete child.slot;
        child.left = true;
      } else child.slot = slot;
    } else if (child.slot === id) child.slot = HERO_ACCOUNT;
  }
  handOver(state, slot, !!old.dead);
  // Cada um continua com o seu rosto.
  const wears = (state.wears ??= {});
  if (!old.dead) wears[slot] = wears[HERO_ACCOUNT] ?? HERO_ACCOUNT;
  wears[HERO_ACCOUNT] = wears[id] ?? id;
  const hair = (state.hair ??= {});
  const [mine, hers] = [hair[HERO_ACCOUNT], hair[id]];
  delete hair[HERO_ACCOUNT];
  delete hair[id];
  if (!old.dead) {
    delete hair[slot];
    if (mine) hair[slot] = mine;
  }
  if (hers) hair[HERO_ACCOUNT] = hers;
  // O serviço em andamento é largado.
  for (const job of state.jobs.filter((j) => j.worker === id)) state.jobs.splice(state.jobs.indexOf(job), 1);
  chosen.away = true;
  chosen.errand = null;
  state.couples = (state.couples ?? []).filter((c) => c.a !== id && c.b !== id);
  closeLife(ctx.data, state, old.name, day);
  const person = createPerson(rules);
  person.name = name;
  person.born = born;
  if (attributes) person.attributes = { ...person.attributes, ...attributes };
  // Quem já trabalhava sabe o próprio ofício.
  for (const t of trades) {
    const skill = ctx.data.life!.tradeSkill[t];
    if (skill) person.skills[skill] = ctx.data.life!.tradeLevel;
  }
  const mate = partner ? (partner.a === id ? partner.b : partner.a) : !old.dead && spouse === id ? slot : null;
  if (mate) person.relations = { [mate]: { ...newRelation(85), dating: day, married: true, memory: ["Dividem a vida"] } };
  person.origin = "herdeiro";
  person.points = 0;
  person.lastMeal = day;
  person.fedDay = day;
  state.person = person;
  settleHome(ctx, state, world);
  return at;
}

/**
 * Uma vida acabou e a cabana ficou. Alguém de fora a encontra e recomeça ali, sem
 * herdar moedas, negócios nem amigos: só o rancho e a história de quem viveu nele.
 */
export function startAgain(ctx: EconomyContext, state: Economy, world: World): Point | null {
  const old = state.person, rules = ctx.data.person;
  if (!old?.dead || !rules || !hasCabin(ctx.data, state)) return null;
  const { day } = timeOfDay(world.tick), { treasury } = ctx.data.money;
  closeLife(ctx.data, state, old.name, day);
  pay(state.money, day, HERO_ACCOUNT, treasury, balanceOf(state.money, HERO_ACCOUNT), "herança");
  passHome(ctx, state, world, HERO_ACCOUNT);
  for (const [place, owner] of Object.entries(state.owners)) if (owner === HERO_ACCOUNT) state.owners[place] = treasury;
  delete state.rule;
  moveMember(state, HERO_ACCOUNT, null);
  passCrown(ctx, state, world);
  remember(state, HERO_ACCOUNT, old.name);
  for (const child of state.children ?? []) if (child.slot === HERO_ACCOUNT) {
    delete child.slot;
    child.left = true;
  }
  if (state.realm) Object.assign(state.realm, { arts: noArts(), bag: {}, gear: {} });
  delete state.wears?.[HERO_ACCOUNT];
  delete state.hair?.[HERO_ACCOUNT];
  const person = createPerson(rules);
  person.name = rules.names.find((n) => n !== old.name) ?? person.name;
  person.born = day - rules.startAge * rules.daysPerYear;
  person.lastMeal = person.fedDay = day;
  state.person = person;
  settleHome(ctx, state, world);
  return siteAccess(ctx.data, cabinOf(ctx.data, state)!);
}

/** Sacola e equipamento: em vida ficam com quem era; na morte, passam adiante. A prática nunca passa. */
function handOver(state: Economy, slot: string, dead: boolean): void {
  const { realm } = state;
  if (!realm) return;
  realm.arts = noArts();
  if (dead) return;
  state.kin![slot]!.kept = { bag: realm.bag, gear: realm.gear };
  realm.bag = {};
  realm.gear = {};
}

/** Quem já foi protagonista entrega o que guardou, se pedirem. */
export function takeKept(state: Economy, id: string): boolean {
  const kin = state.kin?.[id];
  if (!kin?.kept) return false;
  const realm = (state.realm ??= newRealm(state.chance.state));
  for (const [item, n] of [...Object.entries(kin.kept.bag), ...Object.values(kin.kept.gear).map((g): [string, number] => [g, 1])]) realm.bag[item] = (realm.bag[item] ?? 0) + n;
  delete kin.kept;
  return true;
}
