/**
 * Crescimento planejado do povoado. O herói marca um quarteirão e dá a ele um destino;
 * a mata cai árvore a árvore, o chão é aplainado e, nos bosques, replantado.
 */
import { timeOfDay } from "./clock";
import { isFounded } from "./colony";
import { newField } from "./crops";
import { INVESTMENT } from "./finance";
import { funds, occupy, priceOf, treeKey, tradesOf, type Economy, type EconomyContext, type Site, type Worksite } from "./economy";
import { note } from "./knowledge";
import { newcomer } from "./family";
import { nameIn } from "./names";
import { emit, pay } from "./money";
import { setBlocked, sideOf, type Grid, type Point } from "./grid";
import { reachableCells } from "./path";
import { restart, type World } from "./world";

export interface Quarter { id: string; name: string; x: number; z: number; w: number; d: number; /** Encosta na clareira ou na estrada. */ start?: boolean }
export interface QuarterUse {
  id: string; name: string; about: string; max: number;
  /** Cada um depois do primeiro pede um quarteirão deste outro destino. */
  after?: string;
  /** Quarteirões de outros destinos que precisam vir antes. */
  others?: number;
}
export interface LandRules {
  x0: number;
  quarters: Quarter[];
  uses: QuarterUse[];
  /** Árvores de cada quarteirão e da rua em volta, por célula na grade comum. */
  trees: Record<string, Point[]>;
  /** Onde crescem as mudas, se ele virar bosque. */
  groves: Record<string, Worksite[]>;
  /** Plantas de cada serviço. */
  fell: string; level: string; plant: string;
  /** Madeira que cada árvore derrubada deixa no chão. */
  wood: { item: string; amount: number };
  /** Caixa com que a roça nova começa, posto por quem abriu o quarteirão. */
  farmCoins: number;
  /** Planta da casa e onde cada uma fica dentro do quarteirão. */
  house: string; lots: Point[];
  /** Plantas das oficinas, onde ficam no quarteirão e o caixa com que abrem. */
  shops: string[]; shopLot: Point; shopCoins: number;
  /** Moedas de quem vem morar. */
  familyCoins: number;
}
export type QuarterPhase = "derrubar" | "aplainar" | "plantar" | "pronto";
export interface QuarterState { id: string; use: string; phase: QuarterPhase; payer: string; since: number }

const cell = (p: Point) => `${Math.floor(p.x)},${Math.floor(p.z)}`;
export const quarterOf = (ctx: EconomyContext, id: string) => ctx.data.land!.quarters.find((q) => q.id === id)!;
export const quarterState = (state: Economy, id: string) => state.quarters?.find((q) => q.id === id);
const planOf = (ctx: EconomyContext, id: string) => ctx.data.blueprints.find((b) => b.id === id)!;

/** O quarteirão sob um ponto da grade comum. */
export function quarterAt(land: LandRules, p: Point): Quarter | null {
  const x = p.x - land.x0;
  return land.quarters.find((q) => x >= q.x && x < q.x + q.w && p.z >= q.z && p.z < q.z + q.d) ?? null;
}

/** Vizinhos separados só pela rua. */
const touches = (a: Quarter, b: Quarter) =>
  a.x <= b.x + b.w + 2 && b.x <= a.x + a.w + 2 && a.z <= b.z + b.d + 2 && b.z <= a.z + a.d + 2 &&
  (a.x < b.x + b.w && b.x < a.x + a.w || a.z < b.z + b.d && b.z < a.z + a.d);

/** Salários até o fim, para quem marca saber quanto separar. */
export function quarterCost(ctx: EconomyContext, id: string, use: string): number {
  const land = ctx.data.land!;
  const wage = (plan: string) => planOf(ctx, plan).wage ?? 0;
  return land.trees[id]!.length * wage(land.fell) + wage(land.level) + (use === "bosque" ? wage(land.plant) : 0) + (use === "roca" ? land.farmCoins : 0);
}

/** Por que este quarteirão não pode ser aberto agora, ou null. */
export function openError(ctx: EconomyContext, state: Economy, id: string): string | null {
  const mine = state.quarters ?? [];
  if (!isFounded(state)) return "Primeiro erga o abrigo";
  if (mine.some((q) => q.id === id)) return "Já faz parte do plano";
  if (mine.some((q) => q.phase !== "pronto")) return "Termine o quarteirão em obra antes de abrir outro";
  const quarter = quarterOf(ctx, id);
  if (!quarter.start && !mine.some((q) => touches(quarterOf(ctx, q.id), quarter))) return "Longe demais: abra antes um vizinho";
  return null;
}

/** Por que o destino não serve agora, ou null. O equilíbrio impede uma cidade só de casas. */
export function useError(ctx: EconomyContext, state: Economy, id: string, use: string, payer: string = "heroi"): string | null {
  const land = ctx.data.land!;
  const rule = land.uses.find((u) => u.id === use);
  if (!rule) return "Destino desconhecido";
  const have = (u: string) => (state.quarters ?? []).filter((q) => q.use === u).length;
  const name = (u: string) => land.uses.find((o) => o.id === u)!.name.toLowerCase();
  if (have(use) >= rule.max) return `O plano só comporta ${rule.max} de ${name(use)}`;
  if (rule.after && have(use) > have(rule.after)) return `Antes, abra mais um de ${name(rule.after)}`;
  if (rule.others && (state.quarters?.length ?? 0) < rule.others) return `Vem depois de ${rule.others} quarteirões`;
  const cost = quarterCost(ctx, id, use);
  return funds(ctx.data, state, payer) < cost ? `Faltam moedas: os salários somam ${cost}` : null;
}

export function markQuarter(ctx: EconomyContext, state: Economy, world: World, id: string, use: string, payer: string = "heroi"): string | null {
  const error = openError(ctx, state, id) ?? useError(ctx, state, id, use, payer);
  if (error) return error;
  (state.quarters ??= []).push({ id, use, phase: "derrubar", payer, since: timeOfDay(world.tick).day });
  return null;
}

const standingIn = (ctx: EconomyContext, state: Economy, id: string) => {
  const gone = new Set(state.cleared);
  return ctx.data.land!.trees[id]!.filter((t) => !gone.has(cell(t)));
};
export const treesLeft = (ctx: EconomyContext, state: Economy, id: string) => standingIn(ctx, state, id).length;

/** Encaminha o serviço seguinte do quarteirão em obra; quem o faz é escolhido como em qualquer obra. */
export function tickQuarters(ctx: EconomyContext, state: Economy, world: World): void {
  const land = ctx.data.land;
  const open = land && state.quarters?.find((q) => q.phase !== "pronto");
  if (land && world.tick % 10 === 0) welcome(ctx, state, world);
  if (!land || !open || world.tick % 10 || state.sites.some((s) => s.quarter === open.id && s.state === "obra")) return;
  const quarter = quarterOf(ctx, open.id);
  const order = (blueprint: string, x: number, z: number, at: Point) =>
    state.sites.push({ id: `terreno-${state.nextId++}`, blueprint, x, z, delivered: {}, progress: 0, state: "obra", payer: open.payer, quarter: open.id, at });
  const reachable = reachableCells(ctx.grid, ctx.grid.road!.ends[1]);
  const can = (x: number, z: number) => reachable.has(z * ctx.grid.width + x);
  if (open.phase === "derrubar") {
    const left = standingIn(ctx, state, open.id);
    if (left.length) {
      for (const t of left) {
        const side = [[1, 0], [0, 1], [-1, 0], [0, -1]].find(([a, b]) => can(t.x + a!, t.z + b!));
        if (side) return void order(land.fell, t.x, t.z, { x: t.x + side[0]! + 0.5, z: t.z + side[1]! + 0.5 });
      }
      return;
    }
    open.phase = "aplainar";
  }
  const x = land.x0 + quarter.x, middle = { x: x + 3.5, z: quarter.z + 3.5 };
  order(open.phase === "aplainar" ? land.level : land.plant, x, quarter.z, middle);
}

/** O serviço de terreno acabou: muda o chão. Quem chama já pagou o salário. */
export function finishLand(ctx: EconomyContext, state: Economy, site: Site, day: number): { item: string; amount: number } | null {
  const land = ctx.data.land!;
  const open = quarterState(state, site.quarter!)!;
  if (site.blueprint === land.fell) {
    const key = cell(site);
    (state.cleared ??= []).push(key);
    if (state.felled) delete state.felled[key];
    setBlocked(ctx.grid, site.x, site.z, false);
    // A lenha fica no chão, como sobra a recolher.
    site.state = "cancelada";
    site.delivered = { [land.wood.item]: land.wood.amount };
    return land.wood;
  }
  state.sites = state.sites.filter((s) => s !== site);
  if (site.blueprint === land.plant) {
    // Mudas crescem no mesmo prazo em que uma árvore cortada volta.
    for (const g of land.groves[open.id]!) (state.felled ??= {})[treeKey(g)] = { cuts: ctx.data.wood.cuts, day, planted: day };
    open.phase = "pronto";
  } else open.phase = open.use === "bosque" ? "plantar" : "pronto";
  if (open.phase === "pronto" && open.use === "roca") openFarm(ctx, state, open, day);
  return null;
}

// ---------- roça e casas ----------

const farmOf = (ctx: EconomyContext, quarter: string) => ctx.data.places.find((p) => p.quarter === quarter && p.type === ctx.data.crop?.type);
/** Roças dos quarteirões que já ficaram prontos. */
export const openFarms = (ctx: EconomyContext, state: Economy): string[] =>
  (state.quarters ?? []).flatMap((q) => (q.use === "roca" && q.phase === "pronto" ? [farmOf(ctx, q.id)?.id ?? []].flat() : []));

const tills = (ctx: EconomyContext, state: Economy, id: string) => tradesOf(ctx.data, state, id).includes("lavrador");
/** A terra é de quem lavra: o lavrador do povoado com menos roças; sem nenhum, fica com o dono da primeira. */
function openFarm(ctx: EconomyContext, state: Economy, open: QuarterState, day: number): void {
  const place = farmOf(ctx, open.id);
  if (!place) return;
  (state.fields ??= {})[place.id] = newField(place.w, place.d);
  pay(state.money, day, open.payer, place.id, Math.min(ctx.data.land!.farmCoins, Math.max(0, funds(ctx.data, state, open.payer))), INVESTMENT);
  const count = (id: string) => Object.values(state.owners).filter((o) => o === id).length;
  const farmers = state.sites.flatMap((s) => (s.resident && tills(ctx, state, s.resident) ? [s.resident] : []));
  const first = ctx.data.places.find((p) => p.type === place.type && !p.quarter && sideOf(ctx.grid, p.access) === 1);
  state.owners[place.id] = farmers.sort((a, b) => count(a) - count(b))[0] ?? state.owners[first?.id ?? ""] ?? ctx.data.money.treasury;
}

const housesIn = (ctx: EconomyContext, state: Economy, id: string) => {
  const { x0, house } = ctx.data.land!, q = quarterOf(ctx, id);
  return state.sites.filter((s) => s.blueprint === house && s.x >= x0 + q.x && s.x < x0 + q.x + q.w && s.z >= q.z && s.z < q.z + q.d);
};
export const planCost = (ctx: EconomyContext, id: string): number => {
  const plan = planOf(ctx, id);
  return Object.entries(plan.cost).reduce((n, [item, q]) => n + q * (priceOf(ctx.data, item) + ctx.data.money.carrierWage), plan.wage ?? 0);
};
export const houseCost = (ctx: EconomyContext) => planCost(ctx, ctx.data.land!.house);
/** Por que não dá para erguer mais uma casa aqui, ou null. */
export function houseError(ctx: EconomyContext, state: Economy, id: string, payer: string = "heroi"): string | null {
  const land = ctx.data.land!, open = quarterState(state, id);
  if (open?.use !== "moradia" || open.phase !== "pronto") return "O terreno ainda não é de casas";
  if (housesIn(ctx, state, id).length >= land.lots.length) return "Não cabe mais casa aqui";
  return funds(ctx.data, state, payer) < houseCost(ctx) ? `Faltam moedas: a casa custa ${houseCost(ctx)}` : null;
}
/** Encomenda a próxima casa do quarteirão. `people`: quem não pode ficar preso no lote. */
export function orderHouse(ctx: EconomyContext, state: Economy, people: Point[], id: string, payer: string = "heroi"): string | null {
  const error = houseError(ctx, state, id, payer);
  if (error) return error;
  const { lots, house } = ctx.data.land!;
  return raise(ctx, state, people, id, house, lots, payer);
}

/** Põe a obra no primeiro lote livre do quarteirão. */
function raise(ctx: EconomyContext, state: Economy, people: Point[], id: string, blueprint: string, lots: Point[], payer: string): string | null {
  const land = ctx.data.land!, q = quarterOf(ctx, id), plan = planOf(ctx, blueprint);
  const taken = new Set(state.sites.filter((s) => !s.quarter && !s.repair).map((s) => `${s.x},${s.z}`));
  const free = lots.map((l) => ({ x: land.x0 + q.x + l.x, z: q.z + l.z })).filter((l) => !taken.has(`${l.x},${l.z}`));
  const over = (p: Point, l: Point, margin: number) => p.x > l.x - margin && p.x < l.x + plan.w + margin && p.z > l.z - margin && p.z < l.z + plan.d + margin;
  const lot = free.find((l) => !people.some((p) => over(p, l, 0.35)));
  if (!lot) return "Há alguém no terreno";
  // A lenha que ainda esperava ali vai para o meio do quarteirão.
  for (const s of state.sites) {
    if (s.quarter !== id || s.state !== "cancelada" || !(over({ x: s.x + 0.5, z: s.z + 0.5 }, lot, 0) || (s.at && over(s.at, lot, 0)))) continue;
    Object.assign(s, { x: land.x0 + q.x + 3, z: q.z + 5, at: { x: land.x0 + q.x + 4.5, z: q.z + 5.5 } });
  }
  const site: Site = { id: `obra-${state.nextId++}`, blueprint, ...lot, delivered: {}, progress: 0, state: "obra", payer };
  state.sites.push(site);
  occupy(ctx, site, true);
  return null;
}

// ---------- oficinas ----------

export const shopIn = (ctx: EconomyContext, state: Economy, id: string): Site | undefined => {
  const { x0, shops, shopLot } = ctx.data.land!, q = quarterOf(ctx, id);
  return state.sites.find((s) => shops.includes(s.blueprint) && s.x === x0 + q.x + shopLot.x && s.z === q.z + shopLot.z);
};
export const shopCost = (ctx: EconomyContext, kind: string) => planCost(ctx, kind) + ctx.data.land!.shopCoins;
/** Por que não dá para abrir esta oficina aqui, ou null. */
export function shopError(ctx: EconomyContext, state: Economy, id: string, kind: string, payer: string = "heroi"): string | null {
  const land = ctx.data.land!, open = quarterState(state, id);
  if (!land.shops.includes(kind) || open?.use !== "oficios" || open.phase !== "pronto") return "O terreno ainda não é de ofícios";
  if (shopIn(ctx, state, id)) return "Já há uma oficina aqui";
  if (state.sites.some((s) => s.blueprint === kind)) return "O Vau já tem uma";
  return funds(ctx.data, state, payer) < shopCost(ctx, kind) ? `Faltam moedas: custa ${shopCost(ctx, kind)}` : null;
}
export const orderShop = (ctx: EconomyContext, state: Economy, people: Point[], id: string, kind: string, payer: string = "heroi"): string | null =>
  shopError(ctx, state, id, kind, payer) ?? raise(ctx, state, people, id, kind, [ctx.data.land!.shopLot], payer);

/** Oficina erguida: abre com o caixa posto por quem pagou, que é o dono: o herói ou o tesouro. */
export function openShop(ctx: EconomyContext, state: Economy, site: Site, day: number): void {
  const { land } = ctx.data;
  if (!land?.shops.includes(site.blueprint)) return;
  const place = ctx.data.places.find((p) => p.type === site.blueprint && p.x === site.x && p.z === site.z)!;
  (state.shops ??= []).push(place.id);
  const payer = site.payer ?? "heroi";
  state.owners[place.id] = payer;
  pay(state.money, day, payer, place.id, Math.min(land.shopCoins, Math.max(0, funds(ctx.data, state, payer))), INVESTMENT);
}

/** Casa pronta e vazia: chega pela estrada quem vai morar nela. */
function welcome(ctx: EconomyContext, state: Economy, world: World): void {
  const land = ctx.data.land!, plan = planOf(ctx, land.house);
  for (const site of state.sites) {
    if (site.blueprint !== land.house || site.state !== "pronta" || site.resident) continue;
    const id = ctx.data.families?.find((f) => world.villagers.some((o) => o.id === f && o.away) && !state.sites.some((s) => s.resident === f));
    const v = world.villagers.find((o) => o.id === id);
    if (!id || !v) return;
    site.resident = id;
    const end = ctx.grid.road!.ends[1], { day } = timeOfDay(world.tick);
    // Se a vaga já foi de alguém que se foi, quem chega é outra pessoa.
    if (state.gone?.includes(id)) newcomer(ctx, state, world, v, end);
    delete v.away;
    Object.assign(v, { x: end.x, z: end.z, prevX: end.x, prevZ: end.z, home: { x: site.x + 0.5, z: site.z + plan.d + 0.5 } });
    restart(v);
    emit(state.money, day, id, land.familyCoins, "chegada ao povoado");
    // Quem só cuidava da roça na falta de lavrador passa a terra a quem sabe.
    if (tills(ctx, state, id)) {
      const farm = openFarms(ctx, state).find((f) => !tills(ctx, state, state.owners[f]!));
      if (farm) state.owners[farm] = id;
    }
    note(state, world.tick, "Vau das Pedras", `${nameIn(ctx, state, id)} chegou para morar na casa nova.`);
  }
}

/** Pontos de corte dos bosques já plantados. */
export const grovesOf = (ctx: EconomyContext, state: Economy): Worksite[] =>
  (state.quarters ?? []).flatMap((q) => (q.use === "bosque" && q.phase === "pronto" ? ctx.data.land!.groves[q.id]! : []));

/** Põe na colisão o que os quarteirões mudaram, ou devolve a mata original. As árvores caídas vêm depois. */
export function setLand(ctx: EconomyContext, grid: Grid, state: Economy, on: boolean): void {
  if (!ctx.data.land) return;
  const groves = () => grovesOf(ctx, state).forEach((g) => setBlocked(grid, Math.floor(g.tree.x), Math.floor(g.tree.z), on));
  const cleared = () => (state.cleared ?? []).forEach((key) => {
    const [i, j] = key.split(",").map(Number) as [number, number];
    setBlocked(grid, i, j, !on);
  });
  if (on) cleared(), groves();
  else groves(), cleared();
}

/** O chão do povoado com os quarteirões abertos. `base` usa as colunas da região. */
export function landGround<T extends string>(land: LandRules, state: Economy, base: readonly T[]): T[] {
  const ground = [...base];
  const size = Math.sqrt(base.length);
  const kinds: Record<string, string> = { moradia: "clearing", oficios: "clearing", roca: "field", praca: "plaza", bosque: "grass" };
  for (const open of state.quarters ?? []) {
    if (open.phase !== "pronto" && open.phase !== "plantar") continue;
    const q = land.quarters.find((o) => o.id === open.id)!;
    for (let j = q.z - 1; j <= q.z + q.d; j++) {
      for (let i = q.x - 1; i <= q.x + q.w; i++) {
        const inner = i >= q.x && i < q.x + q.w && j >= q.z && j < q.z + q.d;
        // Na roça só os canteiros são lavrados; em volta fica o gramado por onde se anda.
        const tilled = open.use !== "roca" || (i > q.x && i <= q.x + 5 && j > q.z && j <= q.z + 3);
        ground[j * size + i] = (inner ? (tilled ? kinds[open.use]! : "grass") : "road") as T;
      }
    }
  }
  return ground;
}

export function landError(ctx: EconomyContext, state: Economy, payers: string[]): string | null {
  const land = ctx.data.land;
  const mine = state.quarters ?? [], cleared = state.cleared ?? [];
  if (!land) return mine.length || cleared.length ? "terreno desconhecido" : null;
  if (new Set(mine.map((q) => q.id)).size !== mine.length || new Set(cleared).size !== cleared.length) return "quarteirão repetido";
  const known = mine.every((q) =>
    land.quarters.some((o) => o.id === q.id) && land.uses.some((u) => u.id === q.use) && payers.includes(q.payer) &&
    ["derrubar", "aplainar", "plantar", "pronto"].includes(q.phase) && Number.isInteger(q.since));
  if (!known) return "quarteirão inválido";
  const trees = new Set(mine.flatMap((q) => land.trees[q.id]!.map(cell)));
  if (!cleared.every((key) => trees.has(key))) return "mata inválida";
  const shops = state.shops ?? [];
  const built = shops.every((id) => {
    const p = ctx.data.places.find((o) => o.id === id);
    return !!p && state.sites.some((s) => s.state === "pronta" && s.blueprint === p.type && s.x === p.x && s.z === p.z);
  });
  if (!built || new Set(shops).size !== shops.length) return "oficina inválida";
  return state.sites.every((s) => !s.quarter || (mine.some((q) => q.id === s.quarter) && !!s.at)) ? null : "obra de terreno inválida";
}

export function quarterRows(ctx: EconomyContext, state: Economy, id: string): [string, string][] {
  const land = ctx.data.land!;
  const open = quarterState(state, id);
  const planned = `${state.quarters?.length ?? 0} de ${land.quarters.length} quarteirões`;
  const total = land.trees[id]!.length;
  if (!open) return [["Situação", openError(ctx, state, id) ?? "Mata fechada: escolha um destino"], ["Árvores", `${total}`], ["Salários", `${quarterCost(ctx, id, "")} moedas (bosque: ${quarterCost(ctx, id, "bosque")})`], ["Plano", planned]];
  const use = land.uses.find((u) => u.id === open.use)!;
  const shop = shopIn(ctx, state, id);
  const site = state.sites.find((s) => s.quarter === id && s.state === "obra");
  const plan = site && planOf(ctx, site.blueprint);
  const working = site && state.jobs.some((j) => j.kind === "build" && j.site === site.id);
  const waiting = !plan || working ? "" : funds(ctx.data, state, open.payer) < (plan.wage ?? 0) ? " · parado: faltam moedas para o salário" : ` · esperando ${plan.profession} livre`;
  const doing = { derrubar: `Derrubando a mata: faltam ${treesLeft(ctx, state, id)} de ${total} árvores`, aplainar: "Aplainando o terreno", plantar: "Plantando as mudas", pronto: "Terreno pronto" }[open.phase];
  const wood = state.sites.filter((s) => s.quarter === id && s.state === "cancelada").reduce((n, s) => n + (s.delivered[land.wood.item] ?? 0), 0);
  return [
    ["Situação", doing + waiting],
    ...(open.use === "moradia" && open.phase === "pronto" ? [["Casas", `${housesIn(ctx, state, id).filter((s) => s.state === "pronta").length} de ${land.lots.length} prontas${housesIn(ctx, state, id).some((s) => s.state === "obra") ? " · obra em andamento" : ""}`], ["Moradores", housesIn(ctx, state, id).flatMap((s) => (s.resident ? [nameIn(ctx, state, s.resident)] : [])).join(", ") || "ninguém ainda"]] as [string, string][] : []),
    ...(open.use === "oficios" && open.phase === "pronto" ? [["Oficina", shop ? `${planOf(ctx, shop.blueprint).name}${shop.state === "pronta" ? "" : " · em obra"}` : "nenhuma ainda"] as [string, string]] : []),
    ["Destino", `${use.name}: ${use.about}`],
    ...(wood ? [["Lenha a recolher", `${wood} toras no chão`] as [string, string]] : []),
    ...(open.use === "bosque" && open.phase === "pronto" ? [["Árvores em pé", `${land.groves[id]!.filter((g) => state.felled?.[treeKey(g)]?.day === undefined).length} de ${land.groves[id]!.length}`] as [string, string]] : []),
    ["Plano", planned],
  ];
}
