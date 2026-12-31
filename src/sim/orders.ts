/**
 * Organizações: têm sede, regras, caixa, admissão, liderança e sucessão. O herói
 * pode fundar, entrar ou nunca ligar para elas; elas nascem, racham e acabam sozinhas.
 */
import { ORDERS, type OrderKind } from "../content/ordens";
import { timeOfDay } from "./clock";
import { HERO_ACCOUNT, type Economy, type EconomyContext } from "./economy";
import { balanceOf, pay } from "./money";
import { nameIn } from "./names";
import { nextRandom } from "./rng";
import { purchase } from "./rule";
import { bondOf, chronicle, isIll, tiesOf } from "./society";
import type { World } from "./world";

export interface Order {
  /** A conta do caixa. */
  id: string;
  kind: OrderKind;
  name: string;
  /** Nome de quem fundou: fica mesmo depois da pessoa. */
  founder: string;
  day: number;
  leader: string;
  members: string[];
  open: boolean;
  dues: number;
  /** Tábuas já postas na sede. */
  seat: number;
  /** Quem já liderou, na ordem. */
  past: string[];
}

export const ordersOf = (state: Economy): Order[] => state.orders ?? [];
export const orderOf = (state: Economy, id: string) => ordersOf(state).find((o) => o.members.includes(id));
export const hasSeat = (o: Order) => o.seat >= ORDERS.seat.amount;
/** Quantos vigiam a vila: com sede, valem o dobro. */
export const guards = (state: Economy) => ordersOf(state).filter((o) => o.kind === "ordem").reduce((n, o) => n + o.members.length * (hasSeat(o) ? 2 : 1), 0);
export const orderMood = (state: Economy, id: string) => {
  const o = orderOf(state, id);
  return !o ? 0 : o.kind === "fe" ? ORDERS.faithMood : ORDERS.mood;
};

const folk = (ctx: EconomyContext, world: World) =>
  world.villagers.filter((v) => !v.away && !v.travel && !ctx.data.workers.find((w) => w.id === v.id)?.side).map((v) => v.id);
const called = (ctx: EconomyContext, state: Economy, id: string) => (id === HERO_ACCOUNT ? state.person?.name ?? "Você" : nameIn(ctx, state, id));
const trust = (state: Economy, a: string, b: string) =>
  a === HERO_ACCOUNT ? state.person?.relations?.[b]?.trust ?? 0 : b === HERO_ACCOUNT ? state.person?.relations?.[a]?.trust ?? 0 : bondOf(state, a, b);
const others = (ids: string[]) => ids.filter((id) => id !== HERO_ACCOUNT);

function create(ctx: EconomyContext, state: Economy, world: World, kind: OrderKind, members: string[], named?: string): Order | null {
  const orders = (state.orders ??= []);
  const id = ORDERS.accounts.find((a) => !orders.some((o) => o.id === a));
  if (!id) return null;
  const { day } = timeOfDay(world.tick), { names } = ORDERS.kinds[kind];
  const used = [...orders.map((o) => o.name), ...(state.fallenOrders ?? [])];
  const name = named ?? names.find((n) => !used.includes(n)) ?? `${names[day % names.length]!} de ${called(ctx, state, members[0]!)}`;
  const order: Order = { id, kind, name, founder: called(ctx, state, members[0]!), day, leader: members[0]!, members, open: true, dues: 1, seat: 0, past: [] };
  orders.push(order);
  return order;
}

const friendsOf = (ctx: EconomyContext, state: Economy, world: World) =>
  folk(ctx, world).filter((id) => !orderOf(state, id) && trust(state, HERO_ACCOUNT, id) >= ctx.data.social!.friend);

/** Por que o herói não pode fundar agora; null se pode. */
export function foundError(ctx: EconomyContext, state: Economy, world: World): string | null {
  if (orderOf(state, HERO_ACCOUNT)) return "Você já faz parte de uma organização";
  if (ordersOf(state).length >= ORDERS.accounts.length) return "A vila já tem organizações demais";
  if (friendsOf(ctx, state, world).length < ORDERS.friends) return `Faltam ${ORDERS.friends} amigos livres para fundar com você`;
  return balanceOf(state.money, HERO_ACCOUNT) < ORDERS.founding ? `Faltam moedas: são ${ORDERS.founding} para o caixa` : null;
}
export function foundOrder(ctx: EconomyContext, state: Economy, world: World, kind: OrderKind): string | null {
  const problem = foundError(ctx, state, world);
  if (problem) return problem;
  const order = create(ctx, state, world, kind, [HERO_ACCOUNT, ...friendsOf(ctx, state, world).slice(0, 4)])!;
  pay(state.money, timeOfDay(world.tick).day, HERO_ACCOUNT, order.id, ORDERS.founding, "fundação");
  chronicle(ctx, state, world, `Nasceu ${order.name}, fundada por ${order.founder}.`, others(order.members));
  return null;
}
export function joinOrder(state: Economy, id: string): string | null {
  const order = ordersOf(state).find((o) => o.id === id);
  if (!order || orderOf(state, HERO_ACCOUNT)) return "Você já faz parte de uma organização";
  if (order.members.length >= ORDERS.max) return "Não há mais lugar";
  if (!order.open && !order.members.some((m) => trust(state, HERO_ACCOUNT, m) >= 30)) return "Só entra quem tem um amigo lá dentro";
  order.members.push(HERO_ACCOUNT);
  return null;
}
/** Como líder, o herói muda as regras; qualquer sócio pode doar ou sair. */
export function orderAct(ctx: EconomyContext, state: Economy, world: World, what: string): string | null {
  const order = orderOf(state, HERO_ACCOUNT);
  if (!order) return "Você não faz parte de nenhuma organização";
  if (what === "sair") return leave(ctx, state, world, order, HERO_ACCOUNT), null;
  if (what === "doar") return pay(state.money, timeOfDay(world.tick).day, HERO_ACCOUNT, order.id, ORDERS.gift, "doação") ? null : "Faltam moedas";
  if (order.leader !== HERO_ACCOUNT) return "Só quem lidera decide isso";
  if (what === "porta") order.open = !order.open;
  else if (what === "taxa") order.dues = ORDERS.dues[(ORDERS.dues.indexOf(order.dues) + 1) % ORDERS.dues.length]!;
  else return "Não há o que decidir";
  return null;
}

/** O mais querido entre os sócios assume; mágoa entre os dois primeiros pode rachar tudo na próxima reunião. */
function succeed(ctx: EconomyContext, state: Economy, world: World, order: Order): void {
  const love = (id: string) => order.members.reduce((n, m) => n + (m === id ? 0 : trust(state, id, m)), 0);
  // O herói só lidera o que fundou: ninguém é posto no cargo sem querer.
  const next = others(order.members).sort((a, b) => love(b) - love(a))[0];
  if (!next) return end(ctx, state, world, order);
  order.leader = next;
  chronicle(ctx, state, world, `${called(ctx, state, next)} passou a liderar ${order.name}.`, [next]);
}
function leave(ctx: EconomyContext, state: Economy, world: World, order: Order, id: string): void {
  order.members = order.members.filter((m) => m !== id);
  if (order.leader !== id) return;
  order.past.push(called(ctx, state, id));
  succeed(ctx, state, world, order);
}
/** Quem troca de vaga (o herói que vira outra pessoa) segue sócio com o novo nome. */
export function moveMember(state: Economy, from: string, to: string | null): void {
  for (const o of ordersOf(state)) {
    o.members = to && !o.members.includes(to) ? o.members.map((m) => (m === from ? to : m)) : o.members.filter((m) => m !== from);
    if (o.leader === from) o.leader = to ?? "";
  }
}

function end(ctx: EconomyContext, state: Economy, world: World, order: Order): void {
  const { day } = timeOfDay(world.tick), { treasury } = ctx.data.money;
  // O que resta no caixa se divide entre quem ficou; sem ninguém, vai para a vila.
  const heirs = order.members.length ? order.members : [treasury];
  const share = Math.floor(balanceOf(state.money, order.id) / heirs.length);
  for (const id of heirs) pay(state.money, day, order.id, id, share, "partilha");
  pay(state.money, day, order.id, treasury, balanceOf(state.money, order.id), "partilha");
  state.orders = ordersOf(state).filter((o) => o !== order);
  state.fallenOrders = [order.name, ...(state.fallenOrders ?? [])].slice(0, 12);
  chronicle(ctx, state, world, `Acabou ${order.name}, que durou ${day - order.day} dia(s).`, others(order.members));
}

function meet(ctx: EconomyContext, state: Economy, world: World, order: Order, day: number, chance: () => number): void {
  const here = folk(ctx, world), alive = (id: string) => (id === HERO_ACCOUNT ? !state.person?.dead : here.includes(id));
  if (!alive(order.leader)) {
    if (order.leader) order.past.push(called(ctx, state, order.leader));
    order.members = order.members.filter(alive);
    if (order.members.length >= ORDERS.min) succeed(ctx, state, world, order);
  } else order.members = order.members.filter(alive);
  if (order.members.length < ORDERS.min) return end(ctx, state, world, order);
  if (!state.orders!.includes(order)) return;

  // Contribuição: quem não pode pagar só perde o lugar onde a regra é dura.
  for (const id of [...order.members]) {
    if (balanceOf(state.money, id) >= order.dues + ORDERS.spare) pay(state.money, day, id, order.id, order.dues, "contribuição");
    else if (order.dues && !order.open && id !== order.leader && id !== HERO_ACCOUNT && chance() < ORDERS.quit) {
      leave(ctx, state, world, order, id);
      chronicle(ctx, state, world, `${called(ctx, state, id)} saiu de ${order.name} por não poder contribuir.`, [id], false);
    }
  }
  // Admissão: uma pessoa por reunião, a que mais combina.
  const { wish } = ORDERS;
  const drawn = here.filter((id) => !orderOf(state, id)).map((id) => {
    const inside = (kind: "amizade" | "rixa") => tiesOf(state, id, kind).filter((o) => order.members.includes(o)).length;
    const friends = inside("amizade") + (order.members.includes(HERO_ACCOUNT) && trust(state, HERO_ACCOUNT, id) >= ctx.data.social!.friend ? 1 : 0);
    return { id, friends, want: chance() + friends * wish.friend - inside("rixa") * wish.rival + (order.open ? wish.open : 0) };
  }).filter((c) => c.want > wish.base + order.members.length * 0.03 && (order.open || c.friends)).sort((a, b) => b.want - a.want)[0];
  if (drawn && order.members.length < ORDERS.max) {
    order.members.push(drawn.id);
    chronicle(ctx, state, world, `${called(ctx, state, drawn.id)} entrou para ${order.name}.`, [drawn.id], false);
  }

  // Para que serve: cada tipo gasta o caixa de um jeito.
  const coins = () => balanceOf(state.money, order.id);
  if (order.kind === "guilda") {
    const poor = order.members.filter((m) => (m !== HERO_ACCOUNT && isIll(state, m)) || balanceOf(state.money, m) < ORDERS.needy)[0];
    if (poor && coins() >= ORDERS.help) {
      pay(state.money, day, order.id, poor, ORDERS.help, "socorro da guilda");
      chronicle(ctx, state, world, `${order.name} socorreu ${called(ctx, state, poor)}.`, others([poor]), false);
    }
  } else if (order.kind === "ordem") {
    const watch = others(order.members)[day % others(order.members).length];
    if (watch && coins() >= 2) pay(state.money, day, order.id, watch, 2, "ronda da noite");
  } else {
    const hungry = here.find((id) => state.meals[id] && state.meals[id]!.last < day), meal = ctx.data.money.meal;
    if (hungry && meal && typeof purchase(ctx, state, world, order.id, meal, "pão da fé") === "string") {
      state.meals[hungry]!.last = day;
      state.meals[hungry]!.eaten++;
      chronicle(ctx, state, world, `${order.name} deu pão a ${called(ctx, state, hungry)}.`, [hungry], false);
    }
  }
  const { seat } = ORDERS;
  for (let n = 0; n < seat.pace && !hasSeat(order) && coins() > ORDERS.help; n++) {
    if (typeof purchase(ctx, state, world, order.id, seat.item, "sede") !== "string") break;
    if (++order.seat === seat.amount) chronicle(ctx, state, world, `${order.name} terminou a própria sede.`, [order.leader].filter((m) => m !== HERO_ACCOUNT));
  }

  if (order.leader === HERO_ACCOUNT) return;
  // Quem lidera ajusta as regras ao tamanho e ao caixa.
  order.open = order.members.length < 7;
  order.dues = coins() < 6 ? 2 : coins() > 40 ? 0 : 1;
  const foe = order.members.find((m) => m !== HERO_ACCOUNT && tiesOf(state, order.leader, "rixa").includes(m));
  if (!foe || day - order.day < ORDERS.split.apart || order.members.length < ORDERS.split.members || chance() >= ORDERS.split.chance) return;
  const gone = [foe, ...others(order.members).filter((m) => m !== foe && m !== order.leader && trust(state, foe, m) > trust(state, order.leader, m))];
  order.members = order.members.filter((m) => !gone.includes(m));
  const fresh = gone.length >= ORDERS.min ? create(ctx, state, world, order.kind, gone) : null;
  if (fresh) pay(state.money, day, order.id, fresh.id, Math.floor((coins() * gone.length) / (order.members.length + gone.length)), "partilha");
  chronicle(ctx, state, world, `${called(ctx, state, foe)} brigou com ${called(ctx, state, order.leader)} e deixou ${order.name}${fresh ? ` para fundar ${fresh.name}` : ""}.`, [foe, order.leader]);
}

/** Uma vez por dia, no fechamento: cada organização se reúne uma vez por semana. */
export function ordersDay(ctx: EconomyContext, state: Economy, world: World): void {
  if (!state.society) return;
  const { day } = timeOfDay(world.tick);
  const rng = { state: (state.society.seed ^ Math.imul(day, 2654435761)) >>> 0 }, chance = () => nextRandom(rng);
  for (const order of [...ordersOf(state)]) if (day > order.day && (day - order.day) % ORDERS.every === 0) meet(ctx, state, world, order, day, chance);
  if (day < ORDERS.born.day || day % ORDERS.every !== 3 || ordersOf(state).length >= ORDERS.accounts.length) return;
  // Sem o herói: um grupo de amigos se junta. Uma fé é coisa rara, e pode nunca nascer.
  const free = folk(ctx, world).filter((id) => !orderOf(state, id));
  const group = free.map((id) => [id, ...tiesOf(state, id, "amizade").filter((f) => free.includes(f))]).sort((a, b) => b.length - a.length)[0];
  if (!group || group.length < 3) return;
  const luck = chance(), { guilda, ordem, fe } = ORDERS.born;
  const kind: OrderKind | null = luck < fe ? "fe" : luck < fe + ordem ? "ordem" : luck < fe + ordem + guilda ? "guilda" : null;
  const order = kind && create(ctx, state, world, kind, group.slice(0, 4));
  if (order) chronicle(ctx, state, world, `Nasceu ${order.name}, fundada por ${order.founder}.`, order.members);
}

export function ordersError(state: Economy, people: string[]): string | null {
  const count = (n: unknown) => Number.isInteger(n) && (n as number) >= 0;
  const orders = ordersOf(state), known = (id: string) => id === HERO_ACCOUNT || people.includes(id), all = orders.flatMap((o) => o.members);
  const ok = new Set(orders.map((o) => o.id)).size === orders.length && new Set(all).size === all.length &&
    orders.every((o) => ORDERS.accounts.includes(o.id) && !!ORDERS.kinds[o.kind] && [o.name, o.founder, o.leader].every((t) => typeof t === "string") && o.members.every(known) &&
      count(o.day) && count(o.seat) && ORDERS.dues.includes(o.dues) && typeof o.open === "boolean" && Array.isArray(o.past));
  return ok ? null : "organizações inválidas";
}
