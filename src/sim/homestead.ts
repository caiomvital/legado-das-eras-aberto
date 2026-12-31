/**
 * Viver do próprio trabalho: o herói derruba, ergue a cabana, planta, pesca e come
 * do que guardou no rancho. Ninguém faz nada disso por ele, e nada custa moeda.
 */
import { growthToday, newField, type Plot } from "./crops";
import { TICKS_PER_DAY, TICKS_PER_SECOND, timeOfDay } from "./clock";
import { blueprintOf, funds, HERO_ACCOUNT, siteAccess, type Amounts, type Economy, type EconomyContext, type EconomyData, type Site } from "./economy";
import { setBlocked, sideOf, type Point } from "./grid";
import { byHand, neighborError, raise, type Neighbor, type NeighborRules, type PastLife } from "./neighbor";
import { pay } from "./money";
import { createHunt, huntDay, huntError, inRange, isClosed, shoot, stepHunt, type Hunt, type HuntRules } from "./hunt";
import { calendar } from "./life";
import { practice, type Person } from "./person";
import { relationOf } from "./social";
import type { World } from "./world";

export type Chore = "derrubar" | "pescar" | "horta" | "erguer" | "cacar" | "defumar" | "costurar";

export interface HomeRules {
  /** Onde fica o que o herói junta, e a planta da cabana. */
  place: string; cabin: string;
  /** Colunas da região em que se vive assim. */
  from: number; until: number;
  /** Canteiros da horta, na grade comum. */
  garden: { x: number; z: number; w: number; d: number };
  /** Células de árvore que ele pode derrubar e de água onde pode pescar. */
  trees: Point[]; water: Point[];
  wood: string; fish: string; crop: string;
  /** Quanto rende cada árvore e cada canteiro. */
  logs: number; harvest: number;
  /** Segundos de cada serviço; a cabana usa os da planta, em etapas. */
  seconds: Record<Exclude<Chore, "erguer">, number>;
  /** Na desova, cada peixe tirado leva junto os que nasceriam. */
  lake: { full: number; grow: number; rest: number; spawn: string; harm: number };
  /** Peles do rancho, e quantas pede o manto que poupa a lenha do inverno. */
  hide: string; cloak: number;
  /** O que se come, na ordem de preferência. */
  food: string[];
  /** Estação fria, e a lenha que uma noite gasta com e sem cabana. */
  winter: string; warm: number; exposed: number;
  skills: Record<Chore, string>;
  hunt: HuntRules;
  meat: string; smoked: string;
  /** Quanta carne cabe numa defumada, e a parte da carne fresca que se perde por noite. */
  batch: number; rots: number;
  neighbor?: NeighborRules;
}

export interface Homestead {
  garden: Plot[];
  fish: number;
  /** Serviço em andamento: o que é, onde e quantos passos já foram. */
  work: { chore: Chore; at: string; progress: number } | null;
  /** Último dia já contado e noites dormidas ali. */
  day: number;
  nights: number;
  hunt: Hunt;
  cloak?: boolean;
  neighbor?: Neighbor;
  /** Dia a partir do qual alguém pode bater à porta; `alone`: não quer ninguém. */
  ask: number;
  alone?: boolean;
  /** Dia em que esta vida na cabana começou, e as que vieram antes. */
  since: number;
  past: PastLife[];
}

export interface Offer { chore: Chore; at: string; label: string; doing: string; seconds: number }

const REACH = 1.7;
/** Junto ao rancho ou à porta da cabana: onde se dorme e se defuma. */
export function atRanch(data: EconomyData, state: Economy, hero: Point): boolean {
  if (!data.home || !atHomeland(data.home, hero)) return false;
  const cabin = hasCabin(data, state) ? [siteAccess(data, cabinOf(data, state)!)] : [];
  return [data.places.find((p) => p.id === data.home!.place)!.access, ...cabin].some((p) => apart(hero, p) <= 2);
}
const key = (p: Point) => `${Math.floor(p.x)},${Math.floor(p.z)}`;
const centre = (p: Point): Point => ({ x: p.x + 0.5, z: p.z + 0.5 });
const apart = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.z - b.z);

export const createHomestead = (rules: HomeRules): Homestead => ({
  garden: newField(rules.garden.w, rules.garden.d), fish: rules.lake.full, work: null, day: 1, nights: 0, hunt: createHunt(rules.hunt), ask: 0, since: 1, past: [],
});

/** Estação do dia; sem calendário, nenhuma. */
export const seasonAt = (data: EconomyData, day: number) => (data.life ? calendar(data.life, day).season : "");
export const atHomeland = (rules: HomeRules, p: Point) => p.x >= rules.from && p.x < rules.until;
export const cabinOf = (data: EconomyData, state: Economy): Site | undefined => state.sites.find((s) => s.blueprint === data.home?.cabin && s.state !== "cancelada");
export const hasCabin = (data: EconomyData, state: Economy) => cabinOf(data, state)?.state === "pronta";
const store = (data: EconomyData, state: Economy): Amounts => state.stock[data.home!.place]!;
const room = (data: EconomyData, state: Economy, item: string) =>
  (data.places.find((p) => p.id === data.home!.place)!.capacity[item] ?? 0) - (store(data, state)[item] ?? 0);

export const gardenSpot = (rules: HomeRules, n: number): Point => ({ x: rules.garden.x + (n % rules.garden.w) + 0.5, z: rules.garden.z + Math.floor(n / rules.garden.w) + 0.5 });
const TILL: Record<Plot["stage"], { label: string; doing: string; to: Plot["stage"] } | null> = {
  maduro: { label: "Colher", doing: "Colhendo", to: "restolho" },
  restolho: { label: "Cavar o canteiro", doing: "Cavando", to: "lavrado" },
  lavrado: { label: "Semear", doing: "Semeando", to: "semeado" },
  semeado: null,
};

/** O que dá para fazer com as próprias mãos daqui; em texto, por que não dá; `null` se não há nada perto. */
export function homeOffer(ctx: EconomyContext, state: Economy, hero: Point): Offer | string | null {
  const { data } = ctx, rules = data.home, { home } = state;
  if (!rules || !home || !atHomeland(rules, hero)) return null;

  const cabin = cabinOf(data, state);
  if (cabin?.state === "obra" && apart(siteAccess(data, cabin), hero) <= REACH) {
    const plan = blueprintOf(data, cabin);
    const missing = Object.entries(plan.cost).find(([item, n]) => (cabin.delivered[item] ?? 0) + (store(data, state)[item] ?? 0) < n);
    if (missing) {
      const n = missing[1] - (cabin.delivered[missing[0]] ?? 0) - (store(data, state)[missing[0]] ?? 0);
      return `Faltam ${n} ${n === 1 ? data.items[missing[0]]!.name : data.items[missing[0]]!.plural}: derrube árvores`;
    }
    return { chore: "erguer", at: cabin.id, label: "Erguer a cabana", doing: "Erguendo a cabana", seconds: plan.seconds };
  }

  // O abrigo erguido em casa é serviço dos dois.
  const shelter = byHand(state);
  if (shelter && apart(siteAccess(data, shelter), hero) <= REACH) {
    return { chore: "erguer", at: shelter.id, label: "Ajudar a erguer o abrigo", doing: "Erguendo o abrigo", seconds: blueprintOf(data, shelter).seconds };
  }

  // A horta vem com a cabana: antes dela não há quem fique para cuidar.
  if (hasCabin(data, state)) {
    const { garden } = rules;
    if (hero.x > garden.x - 1 && hero.x < garden.x + garden.w + 1 && hero.z > garden.z - 1 && hero.z < garden.z + garden.d + 1) {
      for (const stage of ["maduro", "lavrado", "restolho"] as const) {
        const n = home.garden.findIndex((p) => p.stage === stage);
        if (n < 0) continue;
        if (stage === "maduro" && room(data, state, rules.crop) < rules.harvest) return "Não cabe mais comida no rancho";
        return { chore: "horta", at: String(n), ...TILL[stage]!, seconds: rules.seconds.horta };
      }
      return "A horta está crescendo";
    }
  }

  // Peles bastantes viram um manto, uma vez só.
  if (hasCabin(data, state) && !home.cloak && atRanch(data, state, hero) && (store(data, state)[rules.hide] ?? 0) >= rules.cloak) {
    return { chore: "costurar", at: "", label: "Costurar um manto de peles", doing: "Costurando o manto", seconds: rules.seconds.costurar };
  }

  // Com a cabana de pé, a carne fresca pode virar provisão.
  const stock = store(data, state);
  if (hasCabin(data, state) && atRanch(data, state, hero) && (stock[rules.meat] ?? 0) > 0) {
    if (room(data, state, rules.smoked) < 1) return "Não cabe mais carne defumada no rancho";
    if ((stock[rules.wood] ?? 0) < 1) return "Falta uma tora para defumar a carne";
    return { chore: "defumar", at: "", label: "Defumar a carne", doing: "Defumando a carne", seconds: rules.seconds.defumar };
  }

  const near = (list: Point[]) => list.filter((p) => apart(centre(p), hero) <= REACH).sort((a, b) => apart(centre(a), hero) - apart(centre(b), hero));
  const gone = new Set(state.cleared ?? []);
  const tree = near(rules.trees).find((p) => state.felled?.[key(p)]?.day === undefined && !gone.has(key(p)));
  const water = near(rules.water)[0];
  const prey = water || !hasCabin(data, state) ? undefined : inRange(rules.hunt, home.hunt, hero);
  if (prey) {
    const { name, meat } = rules.hunt.kinds[prey.kind];
    if (room(data, state, rules.meat) < meat) return "Não cabe mais carne no rancho";
    const closed = isClosed(rules.hunt, prey.kind, seasonAt(data, home.day));
    return { chore: "cacar", at: prey.id, label: `Caçar o ${name}${closed ? " (é defeso!)" : ""}`, doing: `Mirando no ${name}`, seconds: rules.seconds.cacar };
  }
  if (tree && (!water || apart(centre(tree), hero) <= apart(centre(water), hero))) {
    if (room(data, state, rules.wood) < rules.logs) return "Não cabe mais lenha no rancho";
    return { chore: "derrubar", at: key(tree), label: "Derrubar a árvore", doing: "Derrubando a árvore", seconds: rules.seconds.derrubar };
  }
  if (water) {
    if (room(data, state, rules.fish) < 1) return "Não cabe mais peixe no rancho";
    if (home.fish <= rules.lake.rest) return "O peixe está pouco: deixe o riacho descansar";
    return { chore: "pescar", at: key(water), label: `Pescar${spawning(data, state) ? " (é desova!)" : ""}`, doing: "Pescando", seconds: rules.seconds.pescar };
  }
  return null;
}

export const spawning = (data: EconomyData, state: Economy) => seasonAt(data, state.home!.day) === data.home!.lake.spawn;

/** Começa o serviço ao alcance. Devolve o motivo de não dar. */
export function startChore(ctx: EconomyContext, state: Economy, hero: Point): string | null {
  const offer = homeOffer(ctx, state, hero);
  if (!offer) return "Não há o que fazer aqui";
  if (typeof offer === "string") return offer;
  if (offer.chore === "erguer") {
    // A lenha sai do rancho para a obra, e o serviço já feito nela continua valendo.
    const site = state.sites.find((s) => s.id === offer.at)!, stock = store(ctx.data, state);
    for (const [item, n] of Object.entries(blueprintOf(ctx.data, site).cost)) {
      const take = n - (site.delivered[item] ?? 0);
      if (!take) continue;
      stock[item]! -= take;
      site.delivered[item] = n;
    }
  }
  if (state.person) state.person.work = null;
  state.home!.work = { chore: offer.chore, at: offer.at, progress: 0 };
  return null;
}

/** Quanto do serviço atual já foi feito, de 0 a 1. */
export function choreProgress(data: EconomyData, state: Economy): number {
  const work = state.home?.work;
  if (!work) return 0;
  if (work.chore !== "erguer") return work.progress / (data.home!.seconds[work.chore] * TICKS_PER_SECOND);
  const site = state.sites.find((s) => s.id === work.at)!;
  return site.progress / (blueprintOf(data, site).seconds * TICKS_PER_SECOND);
}

const record = (state: Economy, tick: number, item: string, amount: number, reason: string) => {
  if (amount) state.ledger.push({ tick, item, amount, reason });
};

function tickChore(ctx: EconomyContext, state: Economy, world: World, person: Person): void {
  const { data } = ctx, rules = data.home!, home = state.home!, work = home.work!;
  const pace = 1 + (person.skills[rules.skills[work.chore]] ?? 0) / 100;
  const stock = store(data, state);
  const gain = (item: string, n: number, reason: string) => {
    stock[item] = (stock[item] ?? 0) + n;
    record(state, world.tick, item, n, reason);
  };
  if (work.chore === "erguer") {
    const site = state.sites.find((s) => s.id === work.at);
    if (!site || site.state !== "obra") return void (home.work = null);
    const plan = blueprintOf(data, site);
    // O progresso da obra é salvo em passos inteiros.
    work.progress += pace;
    const steps = Math.floor(work.progress);
    work.progress %= 1;
    if (site.byHand) {
      raise(ctx, state, world, site, steps);
      if (site.state === "obra") return;
      practice(person, rules.skills.erguer, 3);
      return void (home.work = null);
    }
    site.progress += steps;
    if (site.progress < plan.seconds * TICKS_PER_SECOND) return;
    site.state = "pronta";
    home.since = timeOfDay(world.tick).day;
    for (const [item, n] of Object.entries(plan.cost)) record(state, world.tick, item, -n, `obra: ${plan.name}`);
  } else {
    work.progress += pace;
    if (work.progress < rules.seconds[work.chore] * TICKS_PER_SECOND) return;
    if (work.chore === "derrubar") {
      const [x, z] = work.at.split(",").map(Number) as [number, number];
      // Sozinho, o herói já deixa a muda no lugar.
      const { day } = timeOfDay(world.tick);
      (state.felled ??= {})[work.at] = { cuts: data.wood.cuts, day, planted: day };
      setBlocked(ctx.grid, x, z, false);
      gain(rules.wood, rules.logs, "produção: árvore derrubada pelo herói");
    } else if (work.chore === "pescar") {
      const spawn = spawning(data, state);
      home.fish = Math.max(0, home.fish - (spawn ? rules.lake.harm : 1));
      gain(rules.fish, 1, "produção: peixe do riacho");
      if (spawn) blame(ctx, state, world, "pescar na desova", "Pescou na desova");
    } else if (work.chore === "cacar") {
      hunted(ctx, state, world, person, work.at, gain);
    } else if (work.chore === "costurar") {
      if ((stock[rules.hide] ?? 0) >= rules.cloak) {
        gain(rules.hide, -rules.cloak, "consumo: manto de peles");
        home.cloak = true;
      }
    } else if (work.chore === "defumar") {
      const n = Math.min(rules.batch, stock[rules.meat] ?? 0, room(data, state, rules.smoked));
      if (n > 0 && (stock[rules.wood] ?? 0) > 0) {
        gain(rules.wood, -1, "consumo: lenha do defumador");
        gain(rules.meat, -n, "produção: carne defumada");
        gain(rules.smoked, n, "produção: carne defumada");
      }
    } else {
      const plot = home.garden[Number(work.at)]!;
      if (plot.stage === "maduro") gain(rules.crop, rules.harvest, "produção: horta do herói");
      const next = TILL[plot.stage];
      if (next) Object.assign(plot, { stage: next.to, grown: 0 });
    }
  }
  practice(person, rules.skills[work.chore], 3);
  home.work = null;
}

function hunted(ctx: EconomyContext, state: Economy, world: World, person: Person, id: string, gain: (item: string, n: number, reason: string) => void): void {
  const { data, grid } = ctx, rules = data.home!, home = state.home!, { hunt } = home, hero = state.heroAt!;
  const { day } = timeOfDay(world.tick), prey = shoot(grid, rules.hunt, hunt, hero, id, person.skills[rules.skills.cacar] ?? 0, day);
  const say = (text: string) => void (hunt.news = { tick: world.tick, text });
  if (!prey) return say("Errou, e o barulho espantou os bichos");
  const kind = rules.hunt.kinds[prey.kind];
  if (kind.meat) gain(rules.meat, kind.meat, `produção: ${kind.name} caçado pelo herói`);
  const hide = Math.min(kind.hide, room(data, state, rules.hide));
  if (hide) gain(rules.hide, hide, `produção: pele de ${kind.name}`);
  const got = [kind.meat ? `${kind.meat} de carne` : "", hide ? `${hide} de pele` : ""].filter(Boolean).join(" e ");
  if (!isClosed(rules.hunt, prey.kind, seasonAt(data, home.day))) return say(`${prey.kind === "perdiz" ? "Uma" : "Um"} ${kind.name}: ${got || "nada"} no rancho`);
  // No defeso, a mata deixa de ter cria por uns dias, e quem viu não esquece.
  hunt.broke++;
  hunt.quiet[prey.kind] = day + rules.hunt.quiet;
  blame(ctx, state, world, `caçar ${prey.kind === "perdiz" ? "uma" : "um"} ${kind.name} no defeso`, "Caçou no defeso");
}

/** Infração na estação de reserva: pesa com quem viu, e a notícia chega à Vila do Cedro. */
function blame(ctx: EconomyContext, state: Economy, world: World, what: string, told: string): void {
  const { grid, data } = ctx, rules = data.home!, { hunt } = state.home!, hero = state.heroAt!, { day } = timeOfDay(world.tick);
  const say = (text: string) => void (hunt.news = { tick: world.tick, text });
  const saw = world.villagers.filter((v) => !v.away && sideOf(grid, v) === sideOf(grid, hero) && apart(v, hero) <= rules.hunt.seen);
  for (const v of saw) {
    const relation = relationOf(state, v.id);
    relation.trust = Math.max(-100, relation.trust - rules.hunt.shame);
    relation.memory.push(`viu você ${what}, no dia ${day}`);
  }
  if (saw.length) hunt.charge ??= { what, day };
  say(saw.length ? `${told}, e alguém viu. A notícia vai chegar à vila` : `${told}: vão nascer menos crias`);
}

export type Settlement = "moedas" | "lenha" | "negar" | "perdoar";
/** A vila cobra o que soube. Devolve por que não dá, ou null. */
export function settle(ctx: EconomyContext, state: Economy, world: World, how: Settlement): string | null {
  const { data } = ctx, rules = data.home!, { hunt } = state.home!, { fine } = rules.hunt;
  if (!hunt.charge) return "Não há o que julgar";
  const { day } = timeOfDay(world.tick), stock = store(data, state);
  if (how === "moedas") {
    if (funds(data, state, HERO_ACCOUNT) < fine.coins) return `Faltam moedas: a multa é de ${fine.coins}`;
    pay(state.money, day, HERO_ACCOUNT, data.money.treasury, fine.coins, "multa do defeso");
  } else if (how === "lenha") {
    if ((stock[rules.wood] ?? 0) < fine.wood) return `Faltam toras no rancho: são ${fine.wood}`;
    stock[rules.wood]! -= fine.wood;
    record(state, world.tick, rules.wood, -fine.wood, "multa do defeso, em lenha");
  } else if (how === "perdoar") {
    if (!state.rule) return "Quem julga é a vila";
    state.rule.approval = Math.max(0, state.rule.approval - fine.approval);
  } else {
    for (const v of world.villagers) {
      if (v.away || sideOf(ctx.grid, v) !== 0) continue;
      const relation = relationOf(state, v.id);
      relation.trust = Math.max(-100, relation.trust - fine.refuse);
    }
  }
  delete hunt.charge;
  return null;
}

/** Uma refeição do rancho, sem pagar a ninguém. Devolve se havia. */
export function eatAtHome(ctx: EconomyContext, state: Economy, world: World, hero: Point): boolean {
  const rules = ctx.data.home;
  if (!rules || !state.home || !atHomeland(rules, hero)) return false;
  const stock = store(ctx.data, state), item = rules.food.find((i) => (stock[i] ?? 0) > 0);
  if (!item) return false;
  stock[item]!--;
  record(state, world.tick, item, -1, "consumo: refeição do rancho");
  return true;
}

/** A noite no rancho: o riacho se repõe e, no frio, a lenha queima. */
function night(ctx: EconomyContext, state: Economy, world: World, person: Person, hero: Point | undefined): void {
  const { data } = ctx, rules = data.home!, home = state.home!;
  // A carne fresca não espera: fora do inverno, parte dela se perde a cada noite.
  const fresh = state.stock[rules.place]?.[rules.meat] ?? 0;
  if (fresh && seasonAt(data, home.day) !== rules.winter) {
    const lost = Math.ceil(fresh * rules.rots);
    store(data, state)[rules.meat] = fresh - lost;
    record(state, world.tick, rules.meat, -lost, "perda: carne estragada");
  }
  const { full, grow } = rules.lake;
  home.fish = Math.min(full, home.fish + Math.max(1, Math.round((spawning(data, state) ? 2 : 1) * grow * home.fish * (1 - home.fish / full))));
  if (!hero || !atHomeland(rules, hero)) return;
  home.nights++;
  if (seasonAt(data, home.day) !== rules.winter) return;
  const stock = store(data, state), need = Math.max(0, (hasCabin(data, state) ? rules.warm : rules.exposed) - (home.cloak ? 1 : 0));
  const burnt = Math.min(need, stock[rules.wood] ?? 0);
  stock[rules.wood] = (stock[rules.wood] ?? 0) - burnt;
  record(state, world.tick, rules.wood, -burnt, "consumo: lenha para o frio");
  // Passar frio enfraquece como passar fome.
  if (burnt < need) person.hunger++;
}

export function tickHomestead(ctx: EconomyContext, state: Economy, world: World): void {
  const { data } = ctx, rules = data.home, { home, person } = state;
  if (!rules || !home || !person || person.dead) return;
  if (state.heroAt && atHomeland(rules, state.heroAt)) stepHunt(ctx.grid, rules.hunt, home.hunt, state.heroAt, home.day);
  else home.hunt.last = null;
  if (home.work && state.heroAt) tickChore(ctx, state, world, person);
  if (world.tick % (TICKS_PER_DAY / 24) === 0) {
    const step = growthToday(data, state, world) / 24;
    for (const plot of home.garden) {
      if (plot.stage !== "semeado") continue;
      plot.grown += step;
      if (plot.grown >= data.crop!.days) plot.stage = "maduro";
    }
  }
  const { day } = timeOfDay(world.tick);
  if (day === home.day) return;
  home.day = day;
  // Lobo sem caça ronda o rancho atrás da carne fresca.
  huntDay(rules.hunt, home.hunt, day, seasonAt(data, home.day), () => {
    const fresh = state.stock[rules.place]?.[rules.meat] ?? 0, lost = Math.min(2, fresh);
    if (!lost) return false;
    store(data, state)[rules.meat] = fresh - lost;
    record(state, world.tick, rules.meat, -lost, "perda: levada pelos lobos");
    home.hunt.news = { tick: world.tick, text: "Lobos rondaram o rancho de noite e levaram carne" };
    return true;
  });
  night(ctx, state, world, person, state.heroAt);
}

/** Desiste da cabana: a lenha volta ao rancho e o lote fica livre. */
export function abandonCabin(data: EconomyData, state: Economy, site: Site): void {
  const stock = store(data, state);
  for (const [item, n] of Object.entries(site.delivered)) stock[item] = (stock[item] ?? 0) + n;
  state.sites = state.sites.filter((s) => s !== site);
  if (state.home!.work?.at === site.id) state.home!.work = null;
}

export function homeError(ctx: EconomyContext, state: Economy): string | null {
  const { data } = ctx, rules = data.home, { home } = state;
  if (!!rules !== !!home) return "rancho inválido";
  if (!rules || !home) return null;
  const whole = (n: unknown) => Number.isInteger(n) && (n as number) >= 0;
  const plots = Array.isArray(home.garden) && home.garden.length === rules.garden.w * rules.garden.d &&
    home.garden.every((p) => p.stage in TILL && Number.isFinite(p.grown) && p.grown >= 0);
  const { work } = home;
  const busy = !work || (Number.isFinite(work.progress) && work.progress >= 0 &&
    (work.chore === "derrubar" ? rules.trees.some((t) => key(t) === work.at)
      : work.chore === "pescar" ? rules.water.some((t) => key(t) === work.at)
      : work.chore === "cacar" || work.chore === "defumar" || work.chore === "costurar" ? typeof work.at === "string"
      : work.chore === "horta" ? !!home.garden[Number(work.at)]
      : work.chore === "erguer" && state.sites.some((s) => s.id === work.at && (s.byHand || s.blueprint === rules.cabin))));
  return plots && busy && whole(home.fish) && home.fish <= rules.lake.full && whole(home.day) && whole(home.nights) ? huntError(rules.hunt, home.hunt) ?? neighborError(data, state, data.workers.map((w) => w.id)) : "rancho inválido";
}
