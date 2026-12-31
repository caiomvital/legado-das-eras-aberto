/**
 * O primeiro vizinho: quem vive só no Vau, com comida guardada e cabana de pé, acaba
 * recebendo alguém que passa pela trilha. Aceitar é o começo do povoado; recusar é uma vida inteira só.
 */
import { TICKS_PER_SECOND, timeOfDay } from "./clock";
import { FOUNDING, isFounded } from "./colony";
import { counterAt, finishByHand, siteAccess, type Economy, type EconomyContext, type EconomyData, type Site } from "./economy";
import type { Point } from "./grid";
import { atHomeland, cabinOf, hasCabin } from "./homestead";
import { emit } from "./money";
import { restart, type Task, type Villager, type World } from "./world";

export interface NeighborRules {
  who: string;
  /** Noites vividas ali e comida guardada que atraem alguém. */
  nights: number; food: number;
  /** Horas em que chega e em que desiste de esperar resposta. */
  from: number; until: number;
  /** Dias até alguém voltar a tentar. */
  again: number;
  coins: number;
  /** Lenha que vira o abrigo, e as tábuas que ela rende. */
  logs: number;
  /** Dias seguidos sem comer até ir embora. */
  patience: number;
}
/** `vem`: a caminho ou à espera de resposta; `vai`: de partida; `mora`: vive ali. */
export interface Neighbor { id: string; phase: "vem" | "vai" | "mora"; day: number; hungry: number }
/** Uma vida que passou pela cabana. */
export interface PastLife { name: string; from: number; until: number; nights: number; alone: boolean }

const rulesOf = (data: EconomyData) => data.home?.neighbor;
const RAISING = "Erguendo o abrigo";
const personOf = (world: World, id: string) => world.villagers.find((v) => v.id === id);
export const larder = (data: EconomyData, state: Economy) => data.home!.food.reduce((n, item) => n + (state.stock[data.home!.place]?.[item] ?? 0), 0);

/** De visita ou recém-chegado: ainda não pega serviço de ninguém. */
export const isGuest = (state: Economy, id: string) => state.home?.neighbor?.id === id;
/** Só de passagem: não é daqui. */
export const isPassing = (state: Economy, id: string) => isGuest(state, id) && state.home!.neighbor!.phase !== "mora";
export const visitor = (state: Economy) => (state.home?.neighbor?.phase === "vem" ? state.home.neighbor : null);
export const housemate = (state: Economy) => (state.home?.neighbor?.phase === "mora" ? state.home.neighbor : null);

const stand = (v: Villager, task: Task | undefined) => {
  if (v.stay?.doing === task?.doing && v.stay?.spot.x === task?.spot.x && v.stay?.spot.z === task?.spot.z) return;
  if (task) v.stay = task;
  else delete v.stay;
  if (!v.errand) restart(v);
};
const doorOf = (ctx: EconomyContext, state: Economy, v: Point): Point => {
  const access = siteAccess(ctx.data, cabinOf(ctx.data, state)!);
  return counterAt(ctx, v, access, 0) ?? access;
};

/** Por que ainda não vem ninguém, para a ficha do rancho. */
export function solitude(ctx: EconomyContext, state: Economy): string {
  const { data } = ctx, rules = rulesOf(data)!, home = state.home!;
  if (home.neighbor?.phase === "mora") return `${data.workers.find((w) => w.id === home.neighbor!.id)!.name} mora aqui com você`;
  if (home.neighbor?.phase === "vem") return "Alguém espera à porta da cabana";
  if (isFounded(state)) return "O povoado cresce em volta";
  if (home.alone) return "Você prefere viver só";
  if (!hasCabin(data, state)) return "Ninguém por perto";
  if (larder(data, state) < rules.food) return "Só você. Com comida guardada, a notícia corre";
  return "Só você. Às vezes passa gente pela trilha";
}

export function tickNeighbor(ctx: EconomyContext, state: Economy, world: World): void {
  const { data } = ctx, rules = rulesOf(data), { home } = state, road = ctx.grid.road;
  if (!rules || !home || !road) return;
  const { day, hour } = timeOfDay(world.tick), gate = road.ends[1];
  const { neighbor } = home;
  if (!neighbor) {
    if (world.tick % (10 * TICKS_PER_SECOND) || hour !== rules.from || day < home.ask || home.alone || home.nights < rules.nights) return;
    if (isFounded(state) || !hasCabin(data, state) || larder(data, state) < rules.food || !state.heroAt || !atHomeland(data.home!, state.heroAt)) return;
    const v = personOf(world, rules.who);
    if (!v?.away || state.gone?.includes(v.id)) return;
    delete v.away;
    delete v.travel;
    Object.assign(v, { x: gate.x, z: gate.z, prevX: gate.x, prevZ: gate.z, errand: null });
    home.neighbor = { id: v.id, phase: "vem", day, hungry: 0 };
    stand(v, { spot: doorOf(ctx, state, v), seconds: 0, going: "Vindo pela trilha", doing: "Esperando à porta da cabana", look: siteAccess(data, cabinOf(data, state)!) });
    state.alert = "Alguém vem pela trilha, na direção da sua cabana.";
    return;
  }
  const v = personOf(world, neighbor.id);
  if (!v || v.away) return void delete home.neighbor;
  if (isFounded(state)) {
    // O povoado existe: daqui em diante é colono como os outros.
    delete home.neighbor;
    if (neighbor.phase !== "mora") emit(state.money, day, v.id, rules.coins, "chegada ao povoado");
    return stand(v, undefined);
  }
  if (neighbor.phase === "vem") {
    if (day > neighbor.day || hour >= rules.until) sendOff(ctx, state, world, rules.again);
    return;
  }
  if (neighbor.phase === "vai") {
    if (Math.hypot(v.x - gate.x, v.z - gate.z) > 0.6) return;
    v.away = true;
    delete v.stay;
    v.path = [];
    return void delete home.neighbor;
  }
  // Conta os dias em que faltou comida; ninguém fica onde passa fome.
  if (day > neighbor.day) {
    neighbor.hungry = state.meals[v.id]!.last >= neighbor.day ? 0 : neighbor.hungry + 1;
    neighbor.day = day;
    if (neighbor.hungry >= rules.patience) {
      state.alert = `${data.workers.find((w) => w.id === v.id)!.name} foi embora: faltou comida no rancho.`;
      return sendOff(ctx, state, world, rules.again);
    }
    fishFor(ctx, state, world);
  }
  const site = byHand(state);
  const working = site && v.period === "trabalho";
  if (working) stand(v, { spot: siteAccess(data, site), seconds: 0, going: "Indo erguer o abrigo", doing: RAISING, look: { x: site.x + 1.5, z: site.z + 1 } });
  // Só desfaz o que mandou fazer: doente, a pessoa continua de cama.
  else if (v.stay?.doing === RAISING) stand(v, undefined);
  if (!working || Math.hypot(v.x - siteAccess(data, site).x, v.z - siteAccess(data, site).z) > 0.6) return;
  raise(ctx, state, world, site, 1);
}

export const byHand = (state: Economy): Site | undefined => state.sites.find((s) => s.byHand && s.state === "obra");

/** Mais um pouco de serviço no abrigo, de quem quer que seja. */
export function raise(ctx: EconomyContext, state: Economy, world: World, site: Site, steps: number): void {
  site.progress += steps;
  const plan = ctx.data.blueprints.find((b) => b.id === site.blueprint)!;
  if (site.progress >= plan.seconds * TICKS_PER_SECOND) finishByHand(ctx, state, world, site);
}

/** Quem mora ali também põe comida no rancho: um peixe por dia, se o riacho aguenta. */
function fishFor(ctx: EconomyContext, state: Economy, world: World): void {
  const rules = ctx.data.home!, home = state.home!, stock = state.stock[rules.place]!;
  const room = (ctx.data.places.find((p) => p.id === rules.place)!.capacity[rules.fish] ?? 0) - (stock[rules.fish] ?? 0);
  if (room < 1 || home.fish <= rules.lake.rest) return;
  home.fish--;
  stock[rules.fish] = (stock[rules.fish] ?? 0) + 1;
  state.ledger.push({ tick: world.tick, item: rules.fish, amount: 1, reason: "produção: peixe do vizinho" });
}

function sendOff(ctx: EconomyContext, state: Economy, world: World, days: number): void {
  const home = state.home!, v = personOf(world, home.neighbor!.id)!;
  home.neighbor!.phase = "vai";
  home.ask = timeOfDay(world.tick).day + days;
  stand(v, { spot: ctx.grid.road!.ends[1], seconds: 0, going: "Seguindo viagem", doing: "De partida" });
}

/** A conversa de quem divide a clareira com o herói. */
export function smallTalk(ctx: EconomyContext, state: Economy): string {
  const { data } = ctx;
  if (byHand(state)) return "Segure essa ponta que eu prego a outra.";
  if (larder(data, state) < 2) return "O rancho está quase vazio. Sem comida, não dá para ficar.";
  if (!shelterError(data, state)) return "Já temos lenha para um abrigo. Marque o lugar, e a gente ergue junto.";
  return "Aqui se dorme bem. Com umas seis toras no rancho, dava para erguer um abrigo de verdade.";
}

export type Answer = "fica" | "hojenao" | "so";
/** A resposta de quem abriu a porta. Devolve o que a pessoa diz. */
export function answer(ctx: EconomyContext, state: Economy, world: World, say: Answer): string | null {
  const home = state.home, rules = rulesOf(ctx.data), guest = visitor(state);
  if (!home || !rules || !guest) return null;
  const { day } = timeOfDay(world.tick);
  if (say === "fica") {
    Object.assign(guest, { phase: "mora", day, hungry: 0 });
    emit(state.money, day, guest.id, rules.coins, "chegada ao povoado");
    stand(personOf(world, guest.id)!, undefined);
    return "Obrigada. Sei cortar lenha e pescar. Se um dia quiser um teto maior, a gente ergue junto.";
  }
  if (say === "so") home.alone = true;
  sendOff(ctx, state, world, rules.again);
  return say === "so" ? "Entendo. Há quem ouça melhor a mata sem companhia. Fique bem." : "Está certo. Talvez eu passe outro dia.";
}

/** Muda de ideia sobre viver só. */
export function openDoor(state: Economy, world: World): void {
  delete state.home!.alone;
  state.home!.ask = timeOfDay(world.tick).day + 1;
}

/** Com alguém morando ali, o abrigo sai da lenha do rancho e das quatro mãos, sem moeda. */
export function shelterError(data: EconomyData, state: Economy): string | null {
  const rules = rulesOf(data)!, have = state.stock[data.home!.place]?.[data.home!.wood] ?? 0;
  return have < rules.logs ? `Faltam ${rules.logs - have} toras no rancho para o abrigo` : null;
}
/** A lenha vira as tábuas da obra. Chamado logo depois de marcar o lote. */
export function hewShelter(data: EconomyData, state: Economy, world: World, site: Site): void {
  const rules = rulesOf(data)!, home = data.home!, plan = data.blueprints.find((b) => b.id === FOUNDING)!;
  state.stock[home.place]![home.wood]! -= rules.logs;
  state.ledger.push({ tick: world.tick, item: home.wood, amount: -rules.logs, reason: "consumo: tábuas lavradas à mão" });
  for (const [item, n] of Object.entries(plan.cost)) {
    site.delivered[item] = n;
    state.ledger.push({ tick: world.tick, item, amount: n, reason: "produção: tábuas lavradas à mão" });
  }
  site.byHand = true;
}

/** Guarda a vida que se encerra na cabana e recomeça a contagem. */
export function closeLife(data: EconomyData, state: Economy, name: string, day: number): void {
  const { home } = state;
  if (!home || !hasCabin(data, state) || !home.nights) return;
  home.past.push({ name, from: home.since, until: day, nights: home.nights, alone: !isFounded(state) && home.neighbor?.phase !== "mora" });
  home.nights = 0;
  home.since = day;
  delete home.alone;
}
export const lifeText = (p: PastLife) => `do dia ${p.from} ao ${p.until}, ${p.nights} ${p.nights === 1 ? "noite" : "noites"}${p.alone ? ", sem vizinhos" : ""}`;

export function neighborError(data: EconomyData, state: Economy, people: string[]): string | null {
  const { home } = state;
  if (!home) return null;
  const whole = (n: unknown) => Number.isInteger(n) && (n as number) >= 0;
  const guest = home.neighbor;
  const ok = whole(home.ask) && whole(home.since) && Array.isArray(home.past) &&
    home.past.every((p) => typeof p.name === "string" && whole(p.from) && whole(p.until) && whole(p.nights)) &&
    (!guest || (people.includes(guest.id) && ["vem", "vai", "mora"].includes(guest.phase) && whole(guest.day) && whole(guest.hungry))) &&
    state.sites.every((s) => !s.byHand || s.blueprint === FOUNDING);
  return ok && data ? null : "vizinhança inválida";
}
