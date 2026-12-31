/**
 * Motor de produção, transporte e obras. Não conhece itens, receitas,
 * estabelecimentos nem pessoas específicos: tudo vem de EconomyData.
 */
import { allowed, byQuota } from "./quotas";
import { createSociety, isClosed, isIll, tickSociety, type Society, type SocietyRules } from "./society";
import { passAway } from "./family";
import type { Kin } from "./family";
import type { Realm } from "./realm";
import type { Memory, Note } from "./knowledge";
import { govern, paveRoad, type Government, type Mayor } from "./mayor";
import { dropHome, finishHome, tickHome, type Deed, type HomeLotRules } from "./homes";
import { finishLand, grovesOf, tickQuarters, type LandRules, type QuarterState, openShop } from "./quarters";
import { stewardDay } from "./steward";
import { crownDay, type Crown } from "./crown";
import { ordersDay, type Order } from "./orders";
import { ORDERS } from "../content/ordens";
import { tickTeams } from "./teams";
import { tickLife, type Child, type Couple, type LifeRules } from "./life";
import type { SocialRules } from "./social";
import { spare, takeOne } from "./hunt";
import { abandonCabin, createHomestead, eatAtHome, seasonAt, tickHomestead, type Homestead, type HomeRules } from "./homestead";
import { housemate, isGuest, tickNeighbor } from "./neighbor";
import { createPerson, tickPerson, type Person, type PersonRules } from "./person";
import { tickCities } from "./expedition";
import { createTravelers, tickTravelers, type Travelers, type TravelRules } from "./travelers";
import { governDay, type Rule } from "./rule";
import { createFields, growFields, layEggs, plotAt, plotFor, tillPlot, type CropRules, type HenRules, type Plot, type PlotStage } from "./crops";
import { active } from "./techniques";
import { isOpen, tickCaravan, traderOf } from "./caravan";
import { TICK, TICKS_PER_DAY, TICKS_PER_SECOND, timeOfDay } from "./clock";
import type { Grid, Point } from "./grid";
import { isWalkable, isFree, setBlocked, sideOf } from "./grid";
import { consolidate, INVESTMENT, KEPT_DAYS, RETURNED, totalsOf, WITHDRAWAL } from "./finance";
import { createMoney, emit, pay, balanceOf, type Account, type Money } from "./money";
import { findPath } from "./path";
import { restart, VILLAGER_RADIUS, VILLAGER_SPEED, type Task, type Villager, type World } from "./world";
import { nextRandom, type Rng } from "./rng";

export type ItemId = string;
export type Amounts = Record<ItemId, number>;
/** Estoque por estabelecimento. */
export type Stocks = Record<string, Amounts>;

/** Conta do protagonista. */
export const HERO_ACCOUNT = "heroi";

export interface ItemDef {
  name: string; plural: string;
  /** Preço fixo, pago a quem cede o material. */
  price?: number;
}
export interface Recipe {
  id: string; name: string; placeType: string; profession: string;
  inputs: Amounts; outputs: Amounts; seconds: number;
  /** A receita só vale enquanto alguém desta profissão está no mundo, ou enquanto não está. */
  withProfession?: string;
  withoutProfession?: string;
  /** "arvore" e "agua": trabalha fora e traz o produto nos braços. */
  at: "local" | "arvore" | "muda" | "agua" | "canteiro" | "mata";
  /** Só vale se alguém deste lado da estrada tem a profissão como a sua. */
  living?: 0 | 1;
  /** Deixa de valer quando abre uma oficina deste tipo. */
  until?: string;
  /** Etapa do canteiro que este serviço pede e a que ele deixa. */
  plot?: { from: PlotStage; to: PlotStage };
  /** Só nestas estações. */
  seasons?: string[];
  /** Pago pelo estabelecimento a quem produz, ao terminar. */
  wage?: number;
}
export interface MoneyRules {
  /** Conta que paga obras. */
  treasury: Account;
  /** Recompensa de missão separada no começo, para nunca faltar. */
  escrow: Account;
  reserve: { from: Account; amount: number } | null;
  initial: Record<Account, number>;
  /** Pago pelo destino a cada unidade transportada. */
  carrierWage: number;
  /** Item que cada morador compra no almoço. */
  meal: ItemId | null;
  /** O que serve de almoço quando a refeição de costume falta. */
  mealAlso?: ItemId[];
  /** Verba cedida quando a primeira obra deste tipo fica pronta. */
  grant?: { blueprint: string; from: Account; to: Account; amount: number };
}


/** Propriedade e capital de giro. */
export interface BusinessRules {
  /** Dono inicial de cada estabelecimento. */
  owners: Record<string, Account>;
  /** Capital de giro: tantos dias de despesa, e nunca menos que o mínimo. */
  reserveDays: number;
  reserveMinimum: number;
  /** Parte do excedente que o dono retira ao fim do dia (0 a 1). */
  withdrawShare: number;
  /** Para repor o caixa do próprio negócio, o dono usa o que passa deste piso pessoal. */
  investKeep: number;
}
/** Desgaste de ferramentas: sem a troca, o trabalho só fica mais lento. */
export interface MaintenanceRules {
  item: ItemId;
  /** Produções até precisar de uma ferramenta nova. */
  every: number;
  places: string[];
}

/** Reparos ocasionais, pagos por quem é atendido. */
export interface RepairRules {
  blueprint: string;
  /** Chance diária por estabelecimento (0 a 1). */
  chance: number;
  places: string[];
}

/** Preferências de cada morador para o que não é obrigatório. */
export interface Taste {
  /** Reserva que ele não gasta com o que é opcional. */
  keep: number;
  /** A cada quantos dias tem vontade de cear fora. */
  supperEvery: number;
  /** Compras que faz com outra frequência que a da vila, em dias. */
  every?: Record<ItemId, number>;
  /** A cada quantos dias cuida da moradia. */
  homeEvery: number;
}
export interface LeisureRules {
  supper: ItemId | null;
  /** Mesa melhor e mais cara: só para quem fica com esta folga além da reserva. */
  dinner?: { item: ItemId; spare: number };
  homes: Record<string, Point>;
  tastes: Record<string, Taste>;
  /** Para quem não tem gosto próprio: filhos crescidos e recém-chegados. */
  common: Taste;
  /** O que se compra para a casa e a cada quantos dias, por ordem de importância. */
  wants: { item: ItemId; why: string; every: number; /** Luxo: só para quem fica com mais que isto. */ keep?: number }[];
  /** Horas em que se vai às compras e à ceia. */
  day: { from: number; until: number };
  evening: { from: number; until: number };
  /** Segundos diante do balcão. */
  stay: number;
}

export interface Blueprint {
  id: string; name: string; w: number; d: number; height: number;
  cost: Amounts; seconds: number; profession: string;
  wage?: number;
  /** Calçamento: não bloqueia a passagem. */
  flat?: boolean;
  /** Só quem governa encomenda. */
  official?: boolean;
  /** Só quem mora na região faz. */
  local?: boolean;
  /** Feita pelo herói, com as próprias mãos. */
  own?: boolean;
}
export interface PlaceDef {
  id: string; type: string; name: string;
  /** Só existe depois que este quarteirão fica pronto. */
  quarter?: string;
  /** Do herói: fica fora da economia do lugar. */
  own?: boolean;
  x: number; z: number; w: number; d: number; height: number;
  access: Point; capacity: Amounts;
  /** Onde cada material fica à vista. */
  piles: Record<ItemId, Point>;
  /** Estoque mantido por fretes, para vender a quem mora perto. */
  restock?: Amounts;
  /** Só compra enquanto quem vende tiver mais que isto: o resto é para o que importa mais. */
  leaves?: Amounts;
  /** Moedas a mais por refeição vendida, para pagar o frete. */
  markup?: number;
  /** Comerciante de passagem: vem a cada `every` dias, das `from` às `until` horas. */
  trade?: { every: number; from: number; until: number; budget: number; buys: ItemId[]; brings: Amounts };
}
export interface Worksite { spot: Point; tree: Point }
/** A mata: cada árvore rende algumas toras, cai e volta a crescer. */
/** `split`: a partir desta coluna, o ponto de corte é do pátio do Vau. */
export interface WoodRules { cuts: number; regrowDays: number; split: number }
/** O lago: os peixes se multiplicam toda noite, mais depressa quando não são poucos nem muitos. */
export interface FishRules {
  /** Quantos cabem no lago; é também com quantos se começa. */
  full: number;
  /** Força da reposição (0 a 1). */
  grow: number;
  /** Com menos que isto, deixa-se o lago descansar. */
  rest: number;
  spots: Worksite[];
}
export interface EconomyData {
  person?: PersonRules;
  social?: SocialRules;
  life?: LifeRules;
  society?: SocietyRules;
  items: Record<ItemId, ItemDef>;
  recipes: Recipe[];
  blueprints: Blueprint[];
  places: PlaceDef[];
  /** Profissão que transporta. */
  carrier: string;
  workers: { id: string; name: string; professions: string[]; aux?: string[]; side?: 0 | 1 }[];
  /** Unidades por viagem de quem atravessa a estrada. */
  roadLoad: number;
  /** Dentro da mesma região, a partir desta distância também se levam vários. */
  longHaul?: number;
  government?: Government;
  /** Quem pode ser chamado para o povoado. */
  settlers?: string[];
  /** Dentre eles, quem só vem quando há casa. */
  families?: string[];
  /** O plano de crescimento do povoado. */
  land?: LandRules;
  /** A vida do herói por conta própria. */
  home?: HomeRules;
  /** O lote e a casa que o herói pode ter no bairro. */
  homeLot?: HomeLotRules;
  worksites: Worksite[];
  wood: WoodRules;
  crop?: CropRules;
  hens?: HenRules;
  fish?: FishRules;
  keepFree: Point[];
  spawn: Point;
  money: MoneyRules;
  business: BusinessRules;
  maintenance: MaintenanceRules;
  repairs: RepairRules;
  leisure: LeisureRules;
  /** Quem passa pela estrada. */
  travel?: TravelRules;
  /** Enquanto falta manutenção, um passo a cada tantos é perdido. */
  slowEvery: number;
}

export interface Site {
  id: string; blueprint: string; x: number; z: number;
  delivered: Amounts;
  /** Passos de trabalho já feitos. */
  progress: number;
  state: "obra" | "pronta" | "cancelada";
  /** Reparo de algo que já existe: não ocupa lote e tem quem pague. */
  repair?: { target: string; payer: Account; at: Point; name: string };
  /** Quem paga, quando não é o cofre da vila. */
  payer?: Account;
  /** Erguida por quem vive ali, sem salário nem material de fora. */
  byHand?: boolean;
  /** Serviço de terreno de um quarteirão, e onde fica quem o faz. */
  quarter?: string;
  at?: Point;
  /** Quem mora nesta casa. */
  resident?: string;
  /** Escritura da casa do bairro. */
  deed?: Deed;
}
export interface End { kind: "place" | "site"; id: string }
export type Job =
  | { id: number; worker: string; kind: "transport"; item: ItemId; from: End; to: End; phase: "buscar" | "levar"; amount?: number }
  | { id: number; worker: string; kind: "produce"; place: string; recipe: string; phase: "trabalhar" | "guardar" }
  | { id: number; worker: string; kind: "build"; site: string }
  /** Freguês: vai à loja, paga, demora um pouco e volta. */
  | { id: number; worker: string; kind: "buy"; item: ItemId; place: string; spot: Point; why: string; left: number; paid: boolean };

export interface LedgerEntry { tick: number; item: ItemId; amount: number; reason: string }

/** Estado serializável. */
export interface Economy {
  /** Quem está de passagem, e a fama da vila lá fora. */
  travelers?: Travelers;
  /** Laços, dívidas, sonhos e a crônica da vila. */
  society?: Society;
  /** Presente enquanto o herói governa a vila. */
  rule?: Rule;
  teams?: import("./teams").Teams;
  /** Guildas, ordens e fés de pé, e os nomes das que acabaram. */
  orders?: Order[];
  fallenOrders?: string[];
  crown?: Crown;
  /** Obras públicas encomendadas; ficam na vila mesmo que o governante mude. */
  works?: Record<string, { bought: Record<string, number>; done: boolean }>;
  /** O protagonista, e onde ele está. */
  person?: Person;
  heroAt?: Point;
  /** Casais e filhos, e o relógio da vida. */
  couples?: Couple[];
  children?: Child[];
  lifeDay?: number;
  lifeRng?: Rng;
  /** Partida de vida única: o protagonista pode morrer. */
  mortal?: boolean;
  /** Ofícios que mudaram, nascimento de quem chegou depois, quem já morreu. */
  trades?: Record<string, string[]>;
  kin?: Record<string, Kin>;
  gone?: string[];
  /** De quem é o rosto de cada um, depois de trocar de protagonista. */
  wears?: Record<string, string>;
  /** De quem cada um puxou o cabelo. */
  hair?: Record<string, string>;
  /** Notícia da família que interrompe o descanso. */
  alert?: string;
  /** Nomes que mudaram: antigos protagonistas. */
  names?: Record<string, string>;
  /** Última visita da caravana. */
  caravan?: { day: number; open: boolean };
  /** O que o herói sabe do mundo e onde está nele. */
  atlas?: import("./expedition").Atlas;
  /** Reino, campos de batalha, sacola e equipamento. */
  realm?: Realm;
  /** Estação de agora, conferida de hora em hora. */
  season?: string;
  /** Saber recuperado das ruínas: anotado pelo herói, aprendido por alguém. */
  notes?: string[];
  techniques?: Record<string, import("./techniques").Learned>;
  /** Árvores já golpeadas; com `day`, a árvore caiu naquele dia. */
  /** `day`: quando caiu. `planted`: quando a muda foi posta no lugar; sem ela, fica o toco. */
  felled?: Record<string, { cuts: number; day?: number; planted?: number }>;
  /** Cotas de material diferentes do máximo, por "estabelecimento/material". */
  quotas?: Record<string, number>;
  /** Quarteirões do povoado, na ordem em que foram abertos. */
  quarters?: QuarterState[];
  /** Árvores tiradas de vez, por célula. */
  cleared?: string[];
  /** Peixes no lago. */
  fish?: number;
  /** Rancho do herói no Vau. */
  home?: Homestead;
  /** Canteiros de cada roça, linha por linha. */
  fields?: Record<string, Plot[]>;
  stock: Stocks;
  production: Record<string, { recipe: string; progress: number; /** Canteiro em que se trabalha. */ plot?: number }>;
  sites: Site[];
  jobs: Job[];
  /** O que cada pessoa leva consigo. */
  cargo: Record<string, Amounts>;
  nextId: number;
  harvests: number;
  /** Entradas e saídas de material, com motivo. Transporte não entra. */
  ledger: LedgerEntry[];
  money: Money;
  /** Quem é o dono de cada estabelecimento agora. */
  /** Oficinas abertas nos quarteirões. */
  shops?: string[];
  owners: Record<string, Account>;
  /** Último dia cujo fechamento já foi feito. */
  closedDay: number;
  suppedDay: number;
  /** Produções desde a última troca de ferramentas, por estabelecimento. */
  wear: Record<string, number>;
  /** Sorteios da economia, separados dos do mundo. */
  chance: Rng;
  mayor?: Mayor;
  /** O que o herói sabe: anotações, última visão de pessoas e do povoado. */
  journal?: Note[];
  unread?: number;
  seen?: Record<string, Memory>;
  town?: Memory;
  /** Alimentação de cada morador. */
  meals: Record<string, Meals>;
  /** Último dia em que cada um comprou cada coisa por vontade própria. */
  bought?: Record<string, Record<ItemId, number>>;
}

export type Hunger = "dinheiro" | "estoque" | "acesso";
export interface Meals {
  /** Último dia em que comeu (0: ainda não). */
  last: number;
  eaten: number;
  suppers: number;
  /** O prato do último almoço, e o último dia em que variou. */
  dish?: ItemId;
  varied?: number;
  missed: Record<Hunger, number>;
  /** Almoço em andamento ainda sem comida, e o que impede. */
  trying: { day: number; reason: Hunger } | null;
}

export const newMeals = (): Meals => ({ last: 0, eaten: 0, suppers: 0, missed: { dinheiro: 0, estoque: 0, acesso: 0 }, trying: null });

export interface EconomyContext { grid: Grid; data: EconomyData }

export function createEconomy(data: EconomyData, initial: Stocks = {}, seed = 1): Economy {
  const state: Economy = {
    stock: {}, production: {}, sites: [], jobs: [], cargo: {}, nextId: 1, harvests: 0, ledger: [],
    money: createMoney(accountsOf(data)),
    meals: Object.fromEntries(data.workers.map((w) => [w.id, newMeals()])),
    owners: { ...data.business.owners }, closedDay: 0, suppedDay: 0,
    wear: Object.fromEntries(data.maintenance.places.map((p) => [p, 0])),
    chance: { state: seed >>> 0 },
  };
  for (const [account, amount] of Object.entries(data.money.initial)) emit(state.money, 1, account, amount, "saldo inicial");
  const { reserve, escrow } = data.money;
  if (reserve) pay(state.money, 1, reserve.from, escrow, reserve.amount, "reserva de recompensa");
  for (const place of data.places) {
    const stock: Amounts = {};
    for (const item of Object.keys(place.capacity)) {
      stock[item] = initial[place.id]?.[item] ?? 0;
      if (stock[item]) state.ledger.push({ tick: 0, item, amount: stock[item]!, reason: "estoque inicial" });
    }
    state.stock[place.id] = stock;
  }
  if (data.fish) state.fish = data.fish.full;
  if (data.crop) state.fields = createFields(data);
  if (data.home) state.home = createHomestead(data.home);
  if (data.travel) state.travelers = createTravelers(seed);
  if (data.person) state.person = createPerson(data.person);
  if (data.society) state.society = createSociety(seed);
  return state;
}

// ---------- consultas ----------

export const accountsOf = (data: EconomyData): Account[] => [
  HERO_ACCOUNT, data.money.treasury, data.money.escrow,
  ...(data.money.grant ? [data.money.grant.to] : []),
  ...data.places.map((p) => p.id), ...data.workers.map((w) => w.id),
  ...(data.travel?.kinds.flatMap((k) => k.slots) ?? []),
  ...(data.society ? ORDERS.accounts : []),
];

export const priceOf = (data: EconomyData, item: ItemId) => data.items[item]?.price ?? 0;
/** Quem paga por uma obra ou reparo. */
export const payerOf = (data: EconomyData, state: Economy, site: string): Account => {
    const found = state.sites.find((s) => s.id === site);
    return found?.repair?.payer ?? found?.payer ?? data.money.treasury;
  };
const ownerOf = (data: EconomyData, state: Economy, end: End): Account =>
  end.kind === "place" ? end.id : payerOf(data, state, end.id);

/** Quem paga e quanto custa um transporte. Devolver e reaproveitar sobras não se compra. */
export function haulCost(data: EconomyData, state: Economy, item: ItemId, from: End, to: End, amount = 1) {
  const returning = from.kind === "site" || sameEnd(from, to);
  // A lenha de um quarteirão é buscada por conta de quem a recebe.
  if (from.kind === "site" && to.kind === "place" && state.sites.some((s) => s.id === from.id && s.quarter)) {
    return { payer: ownerOf(data, state, to), price: 0, wage: data.money.carrierWage * amount };
  }
  return {
    payer: returning ? data.money.treasury : ownerOf(data, state, to),
    price: returning || ownerOf(data, state, from) === ownerOf(data, state, to) ? 0 : priceOf(data, item) * amount,
    wage: data.money.carrierWage * amount,
  };
}

/** Moedas já prometidas por tarefas em andamento. */
export function committed(data: EconomyData, state: Economy, account: Account): number {
  let total = 0;
  for (const job of state.jobs) {
    if (job.kind === "transport") {
      const cost = haulCost(data, state, job.item, job.from, job.to, job.amount);
      if (cost.payer === account) total += cost.wage + (job.phase === "buscar" ? cost.price : 0);
    } else if (job.kind === "produce") {
      if (job.place === account) total += data.recipes.find((r) => r.id === job.recipe)!.wage ?? 0;
    } else if (job.kind === "buy") {
      if (job.worker === account && !job.paid) total += priceOf(data, job.item);
    } else if (account === payerOf(data, state, job.site)) {
      total += blueprintOf(data, state.sites.find((s) => s.id === job.site)!).wage ?? 0;
    }
  }
  return total;
}

/** Saldo livre para assumir um novo compromisso. */
export const funds = (data: EconomyData, state: Economy, account: Account) =>
  balanceOf(state.money, account) - committed(data, state, account);

/** Consultas repetidas a listas que não mudam durante a partida; outra lista, outra memória. */
const placesById = new WeakMap<PlaceDef[], Map<string, PlaceDef>>();
export function placeDef(data: EconomyData, id: string): PlaceDef {
  let known = placesById.get(data.places);
  if (known?.size !== data.places.length) placesById.set(data.places, (known = new Map(data.places.map((p) => [p.id, p]))));
  return known.get(id)!;
}
export const blueprintOf = (data: EconomyData, site: Site) => data.blueprints.find((b) => b.id === site.blueprint)!;
const recipesByType = new WeakMap<Recipe[], { count: number; of: Map<string, readonly Recipe[]> }>();
export function recipesOf(data: EconomyData, place: PlaceDef): readonly Recipe[] {
  let known = recipesByType.get(data.recipes);
  if (known?.count !== data.recipes.length) recipesByType.set(data.recipes, (known = { count: data.recipes.length, of: new Map() }));
  let list = known.of.get(place.type);
  if (!list) known.of.set(place.type, (list = data.recipes.filter((r) => r.placeType === place.type)));
  return list;
}
export const siteAccess = (data: EconomyData, site: Site): Point => {
  if (site.repair) return site.repair.at;
  if (site.at) return site.at;
  const b = blueprintOf(data, site);
  return { x: site.x + 0.5, z: site.z + b.d + 0.5 };
};
export function endName(data: EconomyData, state: Economy, end: End): string {
  if (end.kind === "place") return placeDef(data, end.id).name;
  const site = state.sites.find((s) => s.id === end.id)!;
  return site.repair ? `Reparo: ${site.repair.name}` : `Obra: ${blueprintOf(data, site).name}`;
}

function endPoint(data: EconomyData, state: Economy, end: End): Point {
  return end.kind === "place" ? placeDef(data, end.id).access : siteAccess(data, state.sites.find((s) => s.id === end.id)!);
}

function holdings(state: Economy, end: End): Amounts {
  return end.kind === "place" ? state.stock[end.id]! : state.sites.find((s) => s.id === end.id)!.delivered;
}

const sameEnd = (a: End, b: End) => a.kind === b.kind && a.id === b.id;

/** Quantidade prometida a quem ainda vai buscar ou a uma produção em curso. */
export function reserved(data: EconomyData, state: Economy, end: End, item: ItemId): number {
  let total = 0;
  for (const j of state.jobs) {
    if (j.kind === "transport") {
      if (j.phase === "buscar" && j.item === item && sameEnd(j.from, end)) total += j.amount ?? 1;
    } else if (j.kind === "buy" && !j.paid && j.item === item && j.place === end.id && end.kind === "place") total++;
  }
  const production = end.kind === "place" ? state.production[end.id] : undefined;
  if (production) total += data.recipes.find((r) => r.id === production.recipe)!.inputs[item] ?? 0;
  return total;
}

export function available(data: EconomyData, state: Economy, end: End, item: ItemId): number {
  return (holdings(state, end)[item] ?? 0) - reserved(data, state, end, item);
}
/** Há ao menos uma unidade livre? */
function hasSpare(data: EconomyData, state: Economy, end: End, item: ItemId): boolean {
  return (holdings(state, end)[item] ?? 0) > 0 && available(data, state, end, item) > 0;
}

/** Quantidade já a caminho de um destino. */
export function incoming(data: EconomyData, state: Economy, end: End, item: ItemId): number {
  let total = 0;
  for (const j of state.jobs) if (j.kind === "transport" && j.item === item && sameEnd(j.to, end)) total += j.amount ?? 1;
  if (end.kind === "place") {
    const production = state.production[end.id];
    if (production) total += data.recipes.find((r) => r.id === production.recipe)!.outputs[item] ?? 0;
    for (const j of state.jobs) {
      if (j.kind === "produce" && j.phase === "guardar" && j.place === end.id) total += state.cargo[j.worker]?.[item] ?? 0;
    }
  }
  return total;
}

export function hasMaterials(data: EconomyData, site: Site): boolean {
  return Object.entries(blueprintOf(data, site).cost).every(([item, n]) => (site.delivered[item] ?? 0) >= n);
}

/** Total físico de um material; deve ser igual à soma do livro de registro. */
export function totalOf(state: Economy, item: ItemId): number {
  const sum = (list: Amounts[]) => list.reduce((n, a) => n + (a[item] ?? 0), 0);
  return (
    sum(Object.values(state.stock)) +
    sum(Object.values(state.cargo)) +
    sum(state.sites.filter((s) => s.state !== "pronta").map((s) => s.delivered))
  );
}

// ---------- tarefas ----------

function errand(spot: Point, going: string, doing: string, look?: Point): Task {
  return { spot, going, doing, seconds: 0, look };
}

/** Texto e destino de quem executa a tarefa, conforme a fase atual. */
function taskFor(ctx: EconomyContext, state: Economy, job: Job): Task {
  const { data } = ctx;
  if (job.kind === "build") {
    const site = state.sites.find((s) => s.id === job.site)!;
    const at = siteAccess(data, site);
    if (site.repair) return errand(at, `Indo consertar: ${site.repair.name}`, `Consertando: ${site.repair.name}`);
    const name = blueprintOf(data, site).name.toLowerCase();
    if (site.quarter) {
      const doing = { [data.land!.fell]: "Derrubando a mata", [data.land!.level]: "Aplainando o terreno" }[site.blueprint] ?? "Plantando mudas";
      return errand(at, `Indo ao quarteirão: ${name}`, doing, { x: site.x + 0.5, z: site.z + 0.5 });
    }
    return errand(at, `Indo construir a ${name}`, `Construindo a ${name}`, { x: site.x + 0.5, z: site.z + 0.5 });
  }
  if (job.kind === "transport") {
    const n = job.amount ?? 1;
    const what = `${n} ${n === 1 ? data.items[job.item]!.name : data.items[job.item]!.plural}`;
    return job.phase === "buscar"
      ? errand(endPoint(data, state, job.from), `Indo buscar ${what}: ${endName(data, state, job.from)}`, `Carregando ${what}`)
      : errand(endPoint(data, state, job.to), `Levando ${what}: ${endName(data, state, job.to)}`, `Descarregando ${what}`);
  }
  const place = placeDef(data, job.place);
  if (job.kind === "buy") {
    const what = data.items[job.item]!.name;
    const supper = isSupper(data, job.item);
    return errand(job.spot, supper ? `Indo cear: ${place.name}` : `Indo comprar ${what}: ${place.name}`, supper ? "Ceando" : `Comprando ${what}`, { x: place.x + place.w / 2, z: place.z + place.d / 2 });
  }
  const recipe = data.recipes.find((r) => r.id === job.recipe)!;
  if (job.phase === "guardar") return errand(place.access, `Levando a produção: ${place.name}`, "Guardando a produção");
  if (recipe.at === "local") return errand(place.access, `Indo trabalhar: ${place.name}`, recipe.name, { x: place.x + place.w / 2, z: place.z + place.d / 2 });
  const spot = spotFor(ctx, state, place, recipe);
  if (recipe.at === "canteiro") return errand(spot.spot, `Indo à roça: ${recipe.name.toLowerCase()}`, recipe.name, spot.tree);
  return errand(spot.spot, recipe.at === "agua" ? "Indo pescar no lago" : recipe.at === "mata" ? "Indo caçar na mata" : recipe.at === "muda" ? "Indo plantar no bosque" : "Indo cortar lenha no bosque", recipe.name, spot.tree);
}

const spotFor = (ctx: EconomyContext, state: Economy, place: PlaceDef, recipe: Recipe): Worksite => {
  const lake = ctx.data.fish;
  if (recipe.at === "canteiro") {
    const at = plotAt(ctx.data, place.id, state.production[place.id]?.plot ?? Math.max(0, plotFor(state, place.id, recipe)));
    return { spot: at, tree: { x: at.x, z: at.z + 0.4 } };
  }
  if (recipe.at === "mata") {
    // Um canto diferente da mata a cada saída.
    const side = sideOf(ctx.grid, place.access), all = ctx.data.worksites.filter((w) => sideOf(ctx.grid, w.spot) === side);
    return all[(state.harvests * 5) % all.length]!;
  }
  return recipe.at === "agua" && lake ? lake.spots[state.harvests % lake.spots.length]! : worksiteFor(ctx.data, state, place, recipe) ?? woodlot(ctx.data, state, place)[0]!;
};

const caught = (recipe: Recipe) => Object.values(recipe.outputs).reduce((n, q) => n + q, 0);
/** O lago está com tão pouco peixe que é melhor esperar. */
export const lakeRests = (data: EconomyData, state: Economy, recipe: Recipe) =>
  recipe.at === "agua" && !!data.fish && (state.fish ?? 0) - caught(recipe) < data.fish.rest;
/** A mata não tem caça a dispensar: é defeso, ou os bichos rarearam. */
export const huntRests = (data: EconomyData, state: Economy, recipe: Recipe) =>
  recipe.at === "mata" && (!data.home || !state.home || !spare(data.home.hunt, state.home.hunt, seasonAt(data, state.home.day)));
/** Com o lago pela metade, os peixes demoram o dobro a morder. */
export const fishScarce = (data: EconomyData, state: Economy) => !!data.fish && (state.fish ?? 0) * 2 < data.fish.full;
export function takeFish(state: Economy, recipe: Recipe): void {
  if (recipe.at === "agua" && state.fish !== undefined) state.fish = Math.max(0, state.fish - caught(recipe));
}
function spawnFish(data: EconomyData, state: Economy): void {
  if (!data.fish || state.fish === undefined) return;
  const { full, grow } = data.fish;
  const born = Math.max(1, Math.round(grow * state.fish * (1 - state.fish / full)));
  state.fish = Math.min(full, state.fish + born);
}

/** O bosque de corte do pátio. O lenhador não colhe fora dele: derrubar o resto é abrir terreno. */
export function woodlot(data: EconomyData, state: Economy, place: PlaceDef): Worksite[] {
  const side = (p: Point) => p.x >= data.wood.split;
  // O que foi plantado num quarteirão vem primeiro: é para isso que ele existe.
  return [...grovesOf({ data } as EconomyContext, state), ...data.worksites].filter((w) => side(w.spot) === side(place.access));
}

/** A próxima árvore a cortar, ou o próximo toco que espera muda. */
function worksiteFor(data: EconomyData, state: Economy, place: PlaceDef, recipe: Recipe): Worksite | undefined {
  return woodlot(data, state, place).find((w) => {
    const tree = state.felled?.[treeKey(w)];
    return recipe.at === "muda" ? tree?.day !== undefined && tree.planted === undefined : tree?.day === undefined;
  });
}
/** Não há árvore em pé no bosque, ou toco por plantar. */
export const woodRests = (data: EconomyData, state: Economy, place: PlaceDef, recipe: Recipe) =>
  (recipe.at === "arvore" || recipe.at === "muda") && !worksiteFor(data, state, place, recipe);

/** Árvores que estão sendo cortadas agora, com o lenhador já ao pé delas. */
export function choppingNow(ctx: EconomyContext, state: Economy, world: World): Worksite[] {
  return state.jobs.flatMap((j) => {
    if (j.kind !== "produce" || j.phase !== "trabalhar") return [];
    const recipe = ctx.data.recipes.find((r) => r.id === j.recipe);
    const site = recipe?.at === "arvore" ? worksiteFor(ctx.data, state, placeDef(ctx.data, j.place), recipe) : undefined;
    if (!site) return [];
    const worker = world.villagers.find((v) => v.id === j.worker);
    return worker && !worker.path.length && Math.hypot(worker.x - site.spot.x, worker.z - site.spot.z) < 1 ? [site] : [];
  });
}

export const treeKey = (w: Worksite) => `${Math.floor(w.tree.x)},${Math.floor(w.tree.z)}`;
const cellOf = (key: string) => key.split(",").map(Number) as [number, number];

/** Levanta ou retira da colisão as árvores caídas. */
export function setTrees(grid: Grid, state: Economy, standing: boolean): void {
  for (const [key, tree] of Object.entries(state.felled ?? {})) if (tree.day !== undefined) setBlocked(grid, ...cellOf(key), standing);
}

/** Fim de um serviço no bosque: mais um corte na árvore, que na última vez cai e abre passagem, ou uma muda no toco. */
export function tendWood(ctx: EconomyContext, state: Economy, placeId: string, recipe: Recipe, day: number): void {
  if (recipe.at !== "arvore" && recipe.at !== "muda") return;
  const site = worksiteFor(ctx.data, state, placeDef(ctx.data, placeId), recipe);
  if (!site) return;
  if (recipe.at === "muda") {
    state.felled![treeKey(site)]!.planted = day;
    return;
  }
  const tree = ((state.felled ??= {})[treeKey(site)] ??= { cuts: 0 });
  if (tree.day !== undefined || ++tree.cuts < ctx.data.wood.cuts) return;
  tree.day = day;
  setBlocked(ctx.grid, ...cellOf(treeKey(site)), false);
}

/** Toda noite as mudas crescidas viram árvore, se nada ocupou o lugar nem há alguém nele. */
function regrow(ctx: EconomyContext, state: Economy, world: World, day: number): void {
  const people: Point[] = [...world.villagers, ...(state.heroAt ? [state.heroAt] : [])];
  for (const [key, tree] of Object.entries(state.felled ?? {})) {
    if (tree.day === undefined) continue;
    const [i, j] = cellOf(key);
    // Virou terreno de quarteirão: ali não volta árvore.
    if (state.cleared?.includes(key)) {
      delete state.felled![key];
      continue;
    }
    if (tree.planted === undefined || day - tree.planted < ctx.data.wood.regrowDays) continue;
    if (!isWalkable(ctx.grid, i, j) || people.some((p) => Math.hypot(p.x - i - 0.5, p.z - j - 0.5) < 1.2)) continue;
    delete state.felled![key];
    setBlocked(ctx.grid, i, j, true);
  }
}

export function destinationName(data: EconomyData, state: Economy, job: Job): string {
  if (job.kind === "build") return endName(data, state, { kind: "site", id: job.site });
  if (job.kind === "transport") return endName(data, state, job.phase === "buscar" ? job.from : job.to);
  if (job.kind === "buy") return placeDef(data, job.place).name;
  const recipe = data.recipes.find((r) => r.id === job.recipe)!;
  return job.phase === "trabalhar" && recipe.at !== "local" && recipe.at !== "canteiro" ? (recipe.at === "agua" ? "Lago" : "Mata") : placeDef(data, job.place).name;
}

function send(ctx: EconomyContext, state: Economy, world: World, job: Job): void {
  const v = world.villagers.find((p) => p.id === job.worker)!;
  v.errand = taskFor(ctx, state, job);
  restart(v);
}

/** Encerra a tarefa; a pessoa volta à rotina e as reservas são liberadas. */
function release(state: Economy, world: World, job: Job): void {
  state.jobs = state.jobs.filter((j) => j !== job);
  if (job.kind === "produce" && state.production[job.place]?.progress === 0) delete state.production[job.place];
  const v = world.villagers.find((p) => p.id === job.worker)!;
  v.errand = null;
  restart(v);
}

const carrying = (state: Economy, worker: string) => Object.values(state.cargo[worker] ?? {}).some((n) => n > 0);

function record(state: Economy, tick: number, item: ItemId, amount: number, reason: string): void {
  state.ledger.push({ tick, item, amount, reason });
}

/** A verba que a vila cede na primeira obra deste tipo. */
function grantFor(data: EconomyData, state: Economy, site: Site, day: number): void {
  const { grant } = data.money;
  if (grant && grant.blueprint === site.blueprint && !state.money.ledger.some((t) => t.to === grant.to)) {
    pay(state.money, day, grant.from, grant.to, Math.min(grant.amount, Math.max(0, funds(data, state, grant.from))), "verba do povoado");
  }
}
/** Fecha uma obra feita pelas mãos de quem vive ali. */
export function finishByHand(ctx: EconomyContext, state: Economy, world: World, site: Site): void {
  const plan = blueprintOf(ctx.data, site);
  site.state = "pronta";
  for (const [item, n] of Object.entries(plan.cost)) record(state, world.tick, item, -n, `obra: ${plan.name}`);
  grantFor(ctx.data, state, site, timeOfDay(world.tick).day);
}

/** Chegou ao local: avança a fase ou o trabalho. */
function work(ctx: EconomyContext, state: Economy, world: World, job: Job): void {
  const { data } = ctx;
  const day = timeOfDay(world.tick).day;
  const salary = (from: Account, amount: number | undefined, reason: string) =>
    pay(state.money, day, from, job.worker, amount ?? 0, reason);
  if (job.kind === "transport") {
    const n = job.amount ?? 1;
    const cost = haulCost(data, state, job.item, job.from, job.to, n);
    const what = data.items[job.item]!.name;
    if (job.phase === "buscar") {
      // Sem pagamento não há retirada: o preço pode ter mudado desde que a tarefa foi dada.
      if (!pay(state.money, day, cost.payer, ownerOf(data, state, job.from), cost.price, `compra de ${what}`)) {
        release(state, world, job);
        return;
      }
      // Sai da origem e entra na carga no mesmo passo.
      holdings(state, job.from)[job.item]! -= n;
      state.cargo[job.worker] = { [job.item]: n };
      job.phase = "levar";
      send(ctx, state, world, job);
    } else {
      const target = holdings(state, job.to);
      target[job.item] = (target[job.item] ?? 0) + n;
      delete state.cargo[job.worker];
      salary(cost.payer, cost.wage, "frete");
      release(state, world, job);
      // Material de obra cancelada que volta a um estoque é recomprado por ele.
      if (job.to.kind === "place" && (job.from.kind === "site" || sameEnd(job.from, job.to))) {
        const refund = Math.min(priceOf(data, job.item) * n, Math.max(0, funds(data, state, job.to.id)));
        // A lenha de um quarteirão é de quem mandou abri-lo.
        const from = job.from.kind === "site" ? state.sites.find((s) => s.id === job.from.id) : undefined;
        pay(state.money, day, job.to.id, from?.quarter ? from.payer! : data.money.treasury, refund, `devolução de ${what}`);
      }
    }
    return;
  }
  if (job.kind === "build") {
    const site = state.sites.find((s) => s.id === job.site)!;
    const blueprint = blueprintOf(data, site);
    // Com o cimento antigo, cada passo vale dois.
    if ((site.progress += active(state, world, "cimento") ? 2 : 1) >= blueprint.seconds * TICKS_PER_SECOND) {
      site.state = "pronta";
      for (const [item, n] of Object.entries(blueprint.cost)) record(state, world.tick, item, -n, `obra: ${blueprint.name}`);
      salary(payerOf(data, state, site.id), blueprint.wage, "salário");
      release(state, world, job);
      openShop(ctx, state, site, day);
      if (site.quarter) {
        const left = finishLand(ctx, state, site, day);
        if (left) record(state, world.tick, left.item, left.amount, `produção: ${blueprint.name}`);
        return;
      }
      if (site.deed) return finishHome(ctx, state, world);
      grantFor(data, state, site, day);
    }
    return;
  }
  if (job.kind === "buy") {
    if (!job.paid) {
      if (!state.stock[job.place]![job.item] || !pay(state.money, day, job.worker, job.place, priceOf(data, job.item), job.why)) {
        release(state, world, job);
        return;
      }
      job.paid = true;
      state.stock[job.place]![job.item]!--;
      record(state, world.tick, job.item, -1, `consumo: ${job.why}`);
      ((state.bought ??= {})[job.worker] ??= {})[job.item] = day;
      if (isSupper(data, job.item)) {
        const mine = state.meals[job.worker]!;
        mine.suppers++;
        if (mine.last !== day) mine.last = day;
      }
    }
    if (--job.left <= 0) release(state, world, job);
    return;
  }
  const recipe = data.recipes.find((r) => r.id === job.recipe)!;
  const stock = state.stock[job.place]!;
  if (job.phase === "guardar") {
    for (const [item, n] of Object.entries(state.cargo[job.worker]!)) stock[item] = (stock[item] ?? 0) + n;
    delete state.cargo[job.worker];
    salary(job.place, recipe.wage, "salário");
    release(state, world, job);
    return;
  }
  const production = state.production[job.place]!;
  // Ferramenta gasta ou reparo pendente: mais devagar, nunca parado.
  if (needsCare(data, state, job.place) && world.tick % data.slowEvery === 0) return;
  if (recipe.at === "agua" && fishScarce(data, state) && world.tick % 2) return;
  if (++production.progress < recipe.seconds * TICKS_PER_SECOND) return;
  delete state.production[job.place];
  if (job.place in state.wear && recipe.at !== "muda" && !(active(state, world, "aco") && world.tick % 2)) state.wear[job.place]!++;
  for (const [item, n] of Object.entries(recipe.inputs)) {
    stock[item]! -= n;
    record(state, world.tick, item, -n, `consumo: ${recipe.name}`);
  }
  for (const [item, n] of Object.entries(recipe.outputs)) record(state, world.tick, item, n, `produção: ${recipe.name}`);
  if (recipe.at === "canteiro") tillPlot(state, job.place, recipe, production.plot);
  tendWood(ctx, state, job.place, recipe, timeOfDay(world.tick).day);
  if (recipe.at !== "local" && Object.keys(recipe.outputs).length) {
    if (recipe.at === "canteiro") state.harvests--;
    else if (recipe.at === "agua") takeFish(state, recipe);
    else if (recipe.at === "mata") {
      const kind = state.home && spare(data.home!.hunt, state.home.hunt, seasonAt(data, state.home.day));
      if (kind) takeOne(state.home!.hunt, kind);
    }
    state.harvests++;
    state.cargo[job.worker] = { ...recipe.outputs };
    job.phase = "guardar";
    send(ctx, state, world, job);
  } else {
    for (const [item, n] of Object.entries(recipe.outputs)) stock[item] = (stock[item] ?? 0) + n;
    salary(job.place, recipe.wage, "salário");
    release(state, world, job);
  }
}

/** Onde guardar as sobras de uma obra: com quem produz o material, pois quem só o usa não o recebe de graça. */
export function keepersOf(data: EconomyData, state: Economy, item: ItemId): PlaceDef[] {
  const makers = data.places.filter((p) => !isDormant(state, p) && data.recipes.some((r) => r.placeType === p.type && r.outputs[item]));
  return makers.length ? makers : data.places.filter((p) => !p.own);
}

// ---------- manutenção e reparos ----------

export const isWorn = (data: EconomyData, state: Economy, place: string) =>
  (state.wear[place] ?? 0) >= data.maintenance.every;
export const repairOf = (state: Economy, target: string) =>
  state.sites.find((s) => s.repair?.target === target && s.state === "obra");
export const needsCare = (data: EconomyData, state: Economy, place: string) =>
  isWorn(data, state, place) || !!repairOf(state, place);

/** A ferramenta que chegou é posta em uso. */
function maintain(data: EconomyData, state: Economy, tick: number): void {
  const { item, places } = data.maintenance;
  for (const place of places) {
    if (!isWorn(data, state, place) || !(state.stock[place]?.[item])) continue;
    state.stock[place]![item]!--;
    record(state, tick, item, -1, "consumo: manutenção");
    state.wear[place] = 0;
  }
}

/** Abre um pedido de reparo; o material e o construtor seguem o caminho das obras. */
export function orderRepair(data: EconomyData, state: Economy, target: string, payer: Account, at: Point, name: string): void {
  if (repairOf(state, target)) return;
  state.sites.push({
    id: `reparo-${state.nextId++}`, blueprint: data.repairs.blueprint, x: 0, z: 0,
    delivered: {}, progress: 0, state: "obra", repair: { target, payer, at, name },
  });
}

/** Sorteio diário dos estragos. */
function damage(data: EconomyData, state: Economy): void {
  for (const id of data.repairs.places) {
    if (nextRandom(state.chance) >= data.repairs.chance) continue;
    const place = placeDef(data, id);
    orderRepair(data, state, id, id, place.access, place.name);
  }
}

// ---------- distribuição ----------

/** Distâncias já medidas em cada grade; mudou a colisão, mede-se de novo. */
const measured = new WeakMap<Grid, { version: number; found: Map<string, number | null> }>();

function distance(grid: Grid, from: Point, to: Point): number | null {
  const version = grid.version ?? 0;
  let known = measured.get(grid);
  if (known?.version !== version || known.found.size > 4000) measured.set(grid, (known = { version, found: new Map() }));
  const key = `${from.x},${from.z},${to.x},${to.z}`;
  let far = known.found.get(key);
  if (far === undefined) known.found.set(key, (far = measure(grid, from, to)));
  return far;
}

function measure(grid: Grid, from: Point, to: Point): number | null {
  const { road } = grid;
  const start = sideOf(grid, from);
  if (road && start !== sideOf(grid, to)) {
    const near = distance(grid, from, road.ends[start]);
    const far = distance(grid, road.ends[start === 0 ? 1 : 0], to);
    // A travessia conta como o caminho que se faria no mesmo tempo.
    return near === null || far === null ? null : near + far + road.ticks * TICK * VILLAGER_SPEED;
  }
  const path = findPath(grid, from, to, VILLAGER_RADIUS);
  const end = path[path.length - 1];
  if (!end || Math.hypot(end.x - to.x, end.z - to.z) > 0.05) return null;
  let total = 0;
  let last = from;
  for (const point of path) {
    total += Math.hypot(point.x - last.x, point.z - last.z);
    last = point;
  }
  return total;
}

/** Os ofícios de alguém hoje: filhos crescidos e aprendizes mudam a lista de partida. */
export const tradesOf = (data: EconomyData, state: Economy, worker: string): string[] =>
  state.trades?.[worker] ?? data.workers.find((w) => w.id === worker)?.professions ?? [];

/** Quem faz um serviço, como profissão ou como bico. */
export function canDo(data: EconomyData, state: Economy, worker: string, profession: string, aux = true): boolean {
  const w = data.workers.find((p) => p.id === worker);
  return !!w && (tradesOf(data, state, worker).includes(profession) || (aux && !!w.aux?.includes(profession)));
}

/** Quem está livre para cada ofício, enquanto se distribui o serviço; refeita a cada tarefa dada. */
let roster: Map<string, Villager[]> | null = null;
function freeFor(data: EconomyData, state: Economy, world: World, profession: string, aux: boolean): Villager[] {
  const key = `${profession}${aux}`, known = roster?.get(key);
  if (known) return known;
  const list = idleWorkers(data, state, world, profession, aux);
  roster?.set(key, list);
  return list;
}

export function idleWorkers(data: EconomyData, state: Economy, world: World, profession: string, aux = true): Villager[] {
  return world.villagers.filter(
    (v) => !v.away && !isGuest(state, v.id) && !isIll(state, v.id) && v.period === "trabalho" && canDo(data, state, v.id, profession, aux) && !state.jobs.some((j) => j.worker === v.id),
  );
}

/**
 * A pessoa livre mais próxima; empate pela ordem da lista. Sem moedas para o
 * salário, só o dono do negócio aceita o serviço, e trabalha sem receber.
 */
function nearest(ctx: EconomyContext, state: Economy, world: World, profession: string, to: Point, aux: boolean, only?: Account, resident?: 0 | 1) {
  let best: { villager: Villager; distance: number } | null = null;
  for (const villager of freeFor(ctx.data, state, world, profession, aux)) {
    if (only !== undefined && villager.id !== only) continue;
    // Produzir é coisa de quem mora na região.
    if (resident !== undefined && sideIn(ctx.data, villager.id) !== resident) continue;
    const d = distance(ctx.grid, villager, to);
    if (d !== null && (!best || d < best.distance)) best = { villager, distance: d };
  }
  return best;
}

function start(ctx: EconomyContext, state: Economy, world: World, job: Job): void {
  roster?.clear();
  state.jobs.push(job);
  send(ctx, state, world, job);
}

/** Lugar previsto num quarteirão que ainda não foi aberto: não produz, não compra nem guarda nada. */
export const isDormant = (state: Economy, place: PlaceDef) => !!place.own || !!place.quarter && !state.fields?.[place.id] && !state.shops?.includes(place.id);

function places(ctx: EconomyContext, state?: Economy): End[] {
  return ctx.data.places.filter((p) => !state || !isDormant(state, p)).map((p) => ({ kind: "place", id: p.id }));
}

const sideIn = (data: EconomyData, worker: string) => data.workers.find((w) => w.id === worker)?.side ?? 0;

/** Estabelecimentos que podem ceder um material: os que não o usam como insumo. */
function sourcesOf(ctx: EconomyContext, item: ItemId): readonly End[] {
  const { places: all, recipes } = ctx.data;
  let known = sources.get(all);
  if (known?.recipes !== recipes || known.places !== all.length || known.count !== recipes.length) sources.set(all, (known = { recipes, count: recipes.length, places: all.length, of: new Map() }));
  let list = known.of.get(item);
  if (!list) known.of.set(item, (list = findSources(ctx, item)));
  return list;
}
const sources = new WeakMap<PlaceDef[], { recipes: Recipe[]; count: number; places: number; of: Map<ItemId, readonly End[]> }>();
function findSources(ctx: EconomyContext, item: ItemId): readonly End[] {
  return places(ctx).map((end) => Object.freeze(end)).filter((end) => {
    // O que é do herói ninguém leva.
    if (placeDef(ctx.data, end.id).own) return false;
    const place = placeDef(ctx.data, end.id);
    // A caravana só vende o que trouxe; o que comprou vai embora com ela.
    if (place.trade) return item in place.trade.brings;
    // A ferramenta comprada para o próprio serviço não está à venda.
    const { maintenance } = ctx.data;
    if (item === maintenance.item && maintenance.places.includes(place.id) && !recipesOf(ctx.data, place).some((r) => item in r.outputs)) return false;
    return !recipesOf(ctx.data, place).some((r) => item in r.inputs);
  });
}

/** Refeições que uma casa de venda guarda, até o almoço passar, para quem mora ali e ainda não comeu. */
function keptForLunch(ctx: EconomyContext, state: Economy, world: World, from: End, item: ItemId): number {
  const { data, grid } = ctx;
  const { day, hour } = timeOfDay(world.tick);
  if (!data.travel || item !== data.money.meal || from.kind !== "place" || hour > 12) return 0;
  const side = sideOf(grid, placeDef(data, from.id).access);
  return world.villagers.filter((v) => !v.away && sideIn(data, v.id) === side && state.meals[v.id]!.last !== day).length;
}

/** Atribui um transporte de uma unidade; escolhe o par pessoa/origem de menor percurso. */
function haul(ctx: EconomyContext, state: Economy, world: World, item: ItemId, sources: readonly End[], to: End, aux: boolean, want = 1): boolean {
  // Sem ninguém livre não há por que calcular caminhos.
  if (!freeFor(ctx.data, state, world, ctx.data.carrier, aux).length) return false;
  const target = endPoint(ctx.data, state, to);
  let best: { worker: string; from: End; total: number; leg: number } | null = null;
  for (const from of sources) {
    if (sameEnd(from, to) || available(ctx.data, state, from, item) - keptForLunch(ctx, state, world, from, item) < 1) continue;
    if (from.kind === "place" && !isOpen(state, placeDef(ctx.data, from.id))) continue;
    // Despensas guardam para quem mora perto; não revendem para longe.
    if (from.kind === "place" && placeDef(ctx.data, from.id).restock) continue;
    const cost = haulCost(ctx.data, state, item, from, to);
    if (funds(ctx.data, state, cost.payer) < cost.price + cost.wage) continue;
    const at = endPoint(ctx.data, state, from);
    const leg = distance(ctx.grid, at, target);
    const found = leg === null ? null : nearest(ctx, state, world, ctx.data.carrier, at, aux);
    if (found && (!best || found.distance + leg! < best.total)) {
      best = { worker: found.villager.id, from, total: found.distance + leg!, leg: leg! };
    }
  }
  if (!best) return false;
  // Quem atravessa a estrada leva mais de uma unidade por viagem.
  let amount = 1;
  if (sideOf(ctx.grid, endPoint(ctx.data, state, best.from)) !== sideOf(ctx.grid, target) || best.leg > (ctx.data.longHaul ?? Infinity)) {
    const most = Math.min(want, ctx.data.roadLoad, available(ctx.data, state, best.from, item));
    while (amount < most) {
      const cost = haulCost(ctx.data, state, item, best.from, to, amount + 1);
      if (funds(ctx.data, state, cost.payer) < cost.price + cost.wage) break;
      amount++;
    }
  }
  start(ctx, state, world, {
    id: state.nextId++, worker: best.worker, kind: "transport", item, from: best.from, to, phase: "buscar",
    ...(amount > 1 ? { amount } : {}),
  });
  return true;
}

function assign(ctx: EconomyContext, state: Economy, world: World, aux: boolean): void {
  const { data } = ctx;
  // 1. Obras com material completo.
  for (const site of state.sites) {
    if (site.state !== "obra" || blueprintOf(data, site).own || site.byHand || !hasMaterials(data, site) || state.jobs.some((j) => j.kind === "build" && j.site === site.id)) continue;
    if (funds(data, state, payerOf(data, state, site.id)) < (blueprintOf(data, site).wage ?? 0)) continue;
    const found = nearest(ctx, state, world, blueprintOf(data, site).profession, siteAccess(data, site), aux, undefined, blueprintOf(data, site).local ? sideOf(ctx.grid, siteAccess(data, site)) : undefined);
    if (found) start(ctx, state, world, { id: state.nextId++, worker: found.villager.id, kind: "build", site: site.id });
  }
  // 2. Levar material às obras, na ordem dos pedidos. As sobras de obras
  //    canceladas vão primeiro, o que libera o lote mesmo com o estoque cheio.
  const leftovers: End[] = state.sites.filter((s) => s.state === "cancelada").map((s) => ({ kind: "site", id: s.id }));
  for (const site of state.sites.filter((s) => s.state === "obra" && !s.byHand && !blueprintOf(data, s).own)) {
    const to: End = { kind: "site", id: site.id };
    for (const [item, n] of Object.entries(blueprintOf(data, site).cost)) {
      while ((site.delivered[item] ?? 0) + incoming(data, state, to, item) < n) {
        const missing = () => n - (site.delivered[item] ?? 0) - incoming(data, state, to, item);
        if (!haul(ctx, state, world, item, leftovers, to, aux, missing()) && !haul(ctx, state, world, item, sourcesOf(ctx, item), to, aux, missing())) break;
      }
    }
  }
  // 3. Devolver o material de obras canceladas.
  for (const site of state.sites.filter((s) => s.state === "cancelada")) {
    // A lenha dos quarteirões são muitos montes pequenos: basta olhar uma vez por segundo.
    if (site.quarter && world.tick % TICKS_PER_SECOND) continue;
    const from: End = { kind: "site", id: site.id };
    for (const item of Object.keys(site.delivered)) {
      const keepers = keepersOf(data, state, item);
      while (available(data, state, from, item) > 0) {
        const at = sideOf(ctx.grid, siteAccess(data, site));
        const away = (end: End) => (sideOf(ctx.grid, placeDef(data, end.id).access) === at ? 0 : 1);
        // A lenha do quarteirão espera lugar no pátio dali, em vez de cruzar a estrada.
        const to = places(ctx, state).filter((end) => keepers.some((p) => p.id === end.id) && !(site.quarter && away(end))).sort((a, b) => away(a) - away(b)).find((end) => {
          const capacity = placeDef(data, end.id).trade ? undefined : placeDef(data, end.id).capacity[item];
          return capacity !== undefined && state.stock[end.id]![item]! + incoming(data, state, end, item) < capacity;
        });
        if (!to || !haul(ctx, state, world, item, [from], to, aux)) break;
      }
    }
  }
  // 4. Abastecer a produção. Sem carregador livre, nada abaixo teria efeito.
  let seen = -1, hands = false;
  const carrier = () => {
    if (seen !== state.jobs.length) {
      seen = state.jobs.length;
      hands = idleWorkers(data, state, world, data.carrier, aux).length > 0;
    }
    return hands;
  };
  // Primeiro uma viagem para quem não tem nem uma leva; só depois enchem-se os estoques, senão o último da fila nunca recebe.
  const supplied = byQuota(state, places(ctx, state)) as End[];
  for (const batch of [true, false]) for (const to of supplied) {
    if (!carrier()) break;
    const place = placeDef(data, to.id);
    const active = recipesOf(data, place).filter((r) => isActive(data, state, world, r));
    for (const item of new Set(active.flatMap((r) => Object.keys(r.inputs)))) {
      const capacity = allowed(state, place, item);
      if (batch && state.stock[place.id]![item]! + incoming(data, state, to, item) >= Math.max(...active.map((r) => r.inputs[item] ?? 0))) continue;
      const from = plentiful(ctx, state, place, item);
      if (!from.length) continue;
      const missing = () => capacity - state.stock[place.id]![item]! - incoming(data, state, to, item);
      // O que só vem de longe é pedido quando falta metade: uma viagem carrega vários.
      if (missing() * 2 < capacity && !sellersNear(ctx, state, item, place.access).length) continue;
      while (missing() > 0 && affords(data, state, place, active, item) && haul(ctx, state, world, item, plentiful(ctx, state, place, item), to, aux, missing()) && !batch);
    }
  }
  // Despensas: só há o que abastecer onde já mora alguém.
  for (const place of data.places) {
    if (!carrier()) break;
    const to: End = { kind: "place", id: place.id };
    const side = sideOf(ctx.grid, place.access);
    if (!place.restock || !world.villagers.some((v) => !v.away && sideIn(data, v.id) === side)) continue;
    for (const [item, n] of Object.entries(place.restock)) {
      const missing = () => n - state.stock[place.id]![item]! - incoming(data, state, to, item);
      // Metade do estoque já vale uma viagem.
      if (missing() * 2 < n) continue;
      while (missing() > 0 && haul(ctx, state, world, item, sourcesOf(ctx, item), to, aux, missing()));
    }
  }
  sellToCaravan(ctx, state, world, aux);
  sellAcross(ctx, state, world, aux);
  // Ferramenta nova, encomendada um pouco antes de a atual gastar de vez.
  const { item: tool, every, places: users } = data.maintenance;
  const makers = places(ctx, state).filter((end) => recipesOf(data, placeDef(data, end.id)).some((r) => tool in r.outputs));
  for (const id of users) {
    const to: End = { kind: "place", id };
    if ((state.wear[id] ?? 0) < every - 2 || (state.stock[id]![tool] ?? 0) + incoming(data, state, to, tool) > 0) continue;
    haul(ctx, state, world, tool, makers, to, aux);
  }
  // 5. Produzir (ou retomar o que ficou pela metade).
  // Quem paga melhor escolhe primeiro.
  const wages = new Map(data.places.map((p) => [p, Math.max(0, ...recipesOf(data, p).map((r) => r.wage ?? 0))]));
  for (const place of [...data.places].sort((a, b) => wages.get(b)! - wages.get(a)!)) {
    if (isDormant(state, place) || state.jobs.some((j) => j.kind === "produce" && j.place === place.id)) continue;
    // O herói está trabalhando ali.
    if (state.person?.work?.place === place.id) continue;
    const end: End = { kind: "place", id: place.id };
    const running = state.production[place.id];
    const ready = recipesOf(data, place).filter((r) =>
      running ? r.id === running.recipe : isActive(data, state, world, r) && canStart(data, state, end, r),
    );
    // Entre o que dá para fazer, primeiro o que falta na prateleira.
    const recipe = ready.find((r) => r.at === "muda") ?? ready.find((r) => Object.keys(r.outputs).some((item) => state.stock[place.id]![item] === 0)) ?? ready[0];
    if (!recipe) continue;
    // Com lenha dos quarteirões no chão, recolhe-se essa antes de cortar mais.
    if (recipe.at === "arvore" && sideOf(ctx.grid, place.access) === 1 && !running && state.sites.some((s) => s.quarter && s.state === "cancelada")) continue;
    const broke = funds(data, state, place.id) < (recipe.wage ?? 0);
    if (broke && !state.owners[place.id]) continue;
    const spot = recipe.at === "local" ? place.access : spotFor(ctx, state, place, recipe).spot;
    const found = nearest(ctx, state, world, recipe.profession, spot, aux, broke ? state.owners[place.id] : undefined, sideOf(ctx.grid, place.access));
    if (!found) continue;
    state.production[place.id] ??= { recipe: recipe.id, progress: 0, ...(recipe.plot && { plot: plotFor(state, place.id, recipe) }) };
    start(ctx, state, world, { id: state.nextId++, worker: found.villager.id, kind: "produce", place: place.id, recipe: recipe.id, phase: "trabalhar" });
  }
}

/**
 * Encher o estoque de um material não pode levar as moedas do outro que falta:
 * sem lenha, trigo não vira pão. O que cabe em uma fornada sempre se compra.
 */
function affords(data: EconomyData, state: Economy, place: PlaceDef, active: readonly Recipe[], item: ItemId): boolean {
  const to: End = { kind: "place", id: place.id };
  const lacks = (recipe: Recipe, i: ItemId) => Math.max(0, recipe.inputs[i]! - state.stock[place.id]![i]! - incoming(data, state, to, i));
  const cost = (i: ItemId) => priceOf(data, i) + data.money.carrierWage;
  const using = active.filter((r) => item in r.inputs);
  if (using.some((r) => lacks(r, item) > 0)) return true;
  const kept = Math.min(...using.map((r) => Object.keys(r.inputs).reduce((n, i) => n + lacks(r, i) * cost(i), r.wage ?? 0)));
  return funds(data, state, place.id) - cost(item) >= kept;
}

/** Uma receita pode depender de haver, ou não haver, quem faça certo ofício. */
export function isActive(data: EconomyData, state: Economy, world: World, recipe: Recipe): boolean {
  if (isClosed(state, recipe.placeType)) return false;
  if (recipe.until && state.shops?.some((id) => placeDef(data, id).type === recipe.until)) return false;
  const here = (profession: string) => world.villagers.some((v) => !v.away && canDo(data, state, v.id, profession, false));
  if (recipe.living !== undefined && !world.villagers.some((v) => !v.away && sideIn(data, v.id) === recipe.living && tradesOf(data, state, v.id).includes(recipe.profession))) return false;
  if (recipe.withProfession && !here(recipe.withProfession)) return false;
  return !(recipe.withoutProfession && here(recipe.withoutProfession));
}

/** Fora do tempo da colheita? */
export const outOfSeason = (data: EconomyData, state: Economy, recipe: Recipe) => !!recipe.seasons && !!data.life && !recipe.seasons.includes(state.season ?? "");

export function canStart(data: EconomyData, state: Economy, end: End, recipe: Recipe): boolean {
  const place = placeDef(data, end.id);
  return (
    !lakeRests(data, state, recipe) &&
    !huntRests(data, state, recipe) &&
    !woodRests(data, state, place, recipe) &&
    !outOfSeason(data, state, recipe) &&
    (!recipe.plot || plotFor(state, place.id, recipe) >= 0) &&
    Object.entries(recipe.inputs).every(([item, n]) => available(data, state, end, item) >= n) &&
    Object.entries(recipe.outputs).every(
      ([item, n]) => (state.stock[end.id]![item] ?? 0) + incoming(data, state, end, item) + n <= (place.capacity[item] ?? 0),
    )
  );
}

/** Leva à caravana o que passa da reserva de cada produtor da região. */
function sellToCaravan(ctx: EconomyContext, state: Economy, world: World, aux: boolean): void {
  const { data } = ctx;
  const trader = traderOf(ctx);
  if (!trader || !state.caravan?.open || timeOfDay(world.tick).hour >= trader.trade!.until - 2) return;
  const to: End = { kind: "place", id: trader.id };
  const side = sideOf(ctx.grid, trader.access);
  for (const item of trader.trade!.buys) {
    const sources = places(ctx, state).filter((end) => {
      const place = placeDef(data, end.id);
      return (
        !place.trade && sideOf(ctx.grid, place.access) === side &&
        recipesOf(data, place).some((r) => item in r.outputs) && available(data, state, end, item) > 1
      );
    });
    const room = () => (trader.capacity[item] ?? 0) - (state.stock[trader.id]![item] ?? 0) - incoming(data, state, to, item);
    if (sources.length && room() > 0) haul(ctx, state, world, item, sources, to, aux);
  }
}

/** O que sobra no povoado atravessa a estrada e entra onde a vila tem falta. Quem compra paga o preço e o frete. */
function sellAcross(ctx: EconomyContext, state: Economy, world: World, aux: boolean): void {
  const { data, grid } = ctx;
  if (!state.shops?.length || world.tick % (5 * TICKS_PER_SECOND)) return;
  const far = places(ctx, state).map((end) => ({ end, place: placeDef(data, end.id) }));
  for (const { end, place } of far) {
    if (place.trade || sideOf(grid, place.access) !== 1) continue;
    for (const item of new Set(recipesOf(data, place).flatMap((r) => Object.keys(r.outputs)))) {
      // Metade fica para quem mora ali.
      const spare = available(data, state, end, item) - Math.ceil((place.capacity[item] ?? 0) / 2);
      if (spare < 2) continue;
      const missing = (o: (typeof far)[number]) => (o.place.capacity[item] ?? 0) - (state.stock[o.place.id]![item] ?? 0) - incoming(data, state, o.end, item);
      const buyer = far
        .filter((o) => !o.place.trade && sideOf(grid, o.place.access) === 0 && missing(o) >= 2 && recipesOf(data, o.place).some((r) => item in r.inputs && isActive(data, state, world, r)))
        .sort((a, b) => missing(b) - missing(a))[0];
      if (buyer) haul(ctx, state, world, item, [end], buyer.end, aux, Math.min(spare, missing(buyer)));
    }
  }
}

// ---------- consumo voluntário ----------

/** Onde há o item à venda na região de quem compra. */
export function sellersNear(ctx: EconomyContext, state: Economy, item: ItemId, at: Point): End[] {
  return sourcesOf(ctx, item).filter(
    (end) => hasSpare(ctx.data, state, end, item) && sideOf(ctx.grid, endPoint(ctx.data, state, end)) === sideOf(ctx.grid, at),
  );
}

/** De onde um lugar pode comprar sem tirar o que faz falta a outros. */
export function plentiful(ctx: EconomyContext, state: Economy, place: PlaceDef, item: ItemId): End[] {
  const least = place.leaves?.[item] ?? 0;
  return sourcesOf(ctx, item).filter((end) => !least || available(ctx.data, state, end, item) > least);
}

/** O gosto de cada um; quem chegou depois segue o costume da vila. */
const tasteOf = (data: EconomyData, worker: string): Taste | undefined =>
  data.leisure.tastes[worker] ?? (sideIn(data, worker) === 0 ? data.leisure.common : undefined);

/** Já é dia de comprar de novo? Quem nunca comprou começa em dias diferentes dos outros. */
/** Pratos que se comem à mesa, à noite. */
export const isSupper = (data: EconomyData, item: ItemId) => item === data.leisure.supper || item === data.leisure.dinner?.item;

/** As mesas de hoje, na ordem de preferência: varia-se de casa, e quem pode pagar escolhe a melhor. */
function tables(data: EconomyData, state: Economy, worker: string, taste: Taste, day: number, index: number): { item: ItemId; why: string; every: number; keep: number }[] {
  const { supper, dinner } = data.leisure;
  if (!supper) return [];
  const last = (item?: ItemId) => (item && state.bought?.[worker]?.[item]) || 0;
  const latest = Math.max(last(supper), last(dinner?.item));
  const hungry = !!data.money.meal && state.meals[worker]!.last !== day;
  if (latest === day || (!hungry && latest && day - latest < taste.supperEvery) || (!hungry && !latest && !isDue(state, worker, supper, taste.supperEvery, day, index))) return [];
  const plain = { item: supper, why: "ceia", every: 1, keep: hungry ? 0 : taste.keep };
  if (!dinner) return [plain];
  const better = { item: dinner.item, why: "jantar fora", every: 1, keep: taste.keep + dinner.spare };
  return last(dinner.item) > last(supper) ? [plain, better] : [better, plain];
}

const isDue = (state: Economy, worker: string, item: ItemId, every: number, day: number, index: number) =>
  day - (state.bought?.[worker]?.[item] ?? (index % every) + 1 - every) >= every;

/** Um lugar livre em frente à porta, para os fregueses não ficarem todos no mesmo ponto. */
export function counterAt(ctx: EconomyContext, from: Point, access: Point, index: number): Point | null {
  const spots = [-1, 0, 1].map((n) => ({ x: access.x + ((index + n + 3) % 3) - 1, z: access.z + 1 }));
  return [...spots, access].find((p) => isFree(ctx.grid, p.x, p.z, VILLAGER_RADIUS) && distance(ctx.grid, from, p) !== null) ?? null;
}

/**
 * Quem está livre vai a pé comprar o que tem vontade e pode pagar: coisas da
 * casa durante o dia, a ceia à noite. Quem perdeu o almoço ceia mesmo sem folga.
 */
function shopping(ctx: EconomyContext, state: Economy, world: World): void {
  const { data } = ctx;
  if (world.tick % TICKS_PER_SECOND) return;
  const { day: open, evening, wants } = data.leisure;
  const { day, hour } = timeOfDay(world.tick);
  const night = hour >= evening.from && hour < evening.until;
  if (!night && (hour < open.from || hour >= open.until)) return;
  world.villagers.forEach((v, index) => {
    const taste = tasteOf(data, v.id);
    if (!taste || v.away || isIll(state, v.id) || v.period === "almoco" || state.jobs.some((j) => j.worker === v.id)) return;
    // Cada um sai numa hora.
    if (hour < (night ? evening.from + (index % 6) * 0.25 : open.from + (index % 4))) return;
    const list = night ? tables(data, state, v.id, taste, day, index)
      // O pão da casa espera o almoço, para não faltar a quem ainda vai comer.
      : wants.filter((w) => hour < 12 ? w.item !== data.money.meal : true).map((w) => ({ ...w, every: taste.every?.[w.item] ?? w.every, keep: Math.max(taste.keep, w.keep ?? 0) }));
    for (const want of list) {
      if (!isDue(state, v.id, want.item, want.every, day, index)) continue;
      if (funds(data, state, v.id) - priceOf(data, want.item) < want.keep) continue;
      for (const seller of sellersNear(ctx, state, want.item, v)) {
        const spot = seller.kind === "place" ? counterAt(ctx, v, placeDef(data, seller.id).access, index) : null;
        if (!spot) continue;
        start(ctx, state, world, { id: state.nextId++, worker: v.id, kind: "buy", item: want.item, place: seller.id, spot, why: want.why, left: data.leisure.stay * TICKS_PER_SECOND, paid: false });
        return;
      }
    }
  });
}

/** Quanto custaria um reparo encomendado hoje. */
function repairEstimate(data: EconomyData): number {
  const plan = data.blueprints.find((b) => b.id === data.repairs.blueprint)!;
  const materials = Object.entries(plan.cost).reduce((n, [item, q]) => n + q * (priceOf(data, item) + data.money.carrierWage), 0);
  return materials + (plan.wage ?? 0);
}

/** Conserto da moradia: só quando é hora e sobra além da reserva. */
function homeCare(data: EconomyData, state: Economy, day: number): void {
  data.workers.forEach((w, index) => {
    const taste = tasteOf(data, w.id);
    const home = data.leisure.homes[w.id];
    if (!taste || !home || (day + index * 2) % taste.homeEvery !== 0) return;
    if (funds(data, state, w.id) - repairEstimate(data) < taste.keep) return;
    orderRepair(data, state, w.id, w.id, home, `moradia de ${w.name}`);
  });
}

// ---------- fechamento do dia ----------

/** Quanto o estabelecimento precisa manter em caixa para continuar funcionando. */
export function workingCapital(data: EconomyData, state: Economy, place: string, day: number): number {
  const { reserveDays, reserveMinimum } = data.business;
  const since = Math.max(0, day - KEPT_DAYS + 1);
  const { expense } = totalsOf(state.money, place, since);
  return Math.max(reserveMinimum, Math.ceil((expense / Math.min(day, KEPT_DAYS)) * reserveDays));
}

/**
 * O dono retira parte do excedente: só lucro da operação ainda não retirado,
 * e só o que passa do capital de giro e dos compromissos.
 */
function withdraw(data: EconomyData, state: Economy, day: number): void {
  for (const place of data.places) {
    const owner = state.owners[place.id];
    if (!owner || owner === data.money.treasury) continue;
    const short = workingCapital(data, state, place.id, day) - funds(data, state, place.id);
    if (short > 0) {
      // Capital de giro posto pelo dono, sem zerar as próprias economias.
      const spare = funds(data, state, owner) - data.business.investKeep;
      const put = Math.min(short, spare);
      if (put > 0) pay(state.money, day, owner, place.id, put, INVESTMENT);
      continue;
    }
    const spare = () => funds(data, state, place.id) - workingCapital(data, state, place.id, day);
    // Primeiro volta o que o dono aportou; isso não é lucro.
    const total = (from: string, to: string, reason: string) =>
      state.money.ledger.reduce((n, t) => n + (t.from === from && t.to === to && t.reason === reason ? t.amount : 0), 0);
    const owed = total(owner, place.id, INVESTMENT) - total(place.id, owner, RETURNED);
    const back = Math.min(spare(), owed);
    if (back > 0) pay(state.money, day, place.id, owner, back, RETURNED);
    const { result, withdrawn } = totalsOf(state.money, place.id);
    const amount = Math.floor(Math.min(spare(), result - withdrawn) * data.business.withdrawShare);
    if (amount > 0) pay(state.money, day, place.id, owner, amount, WITHDRAWAL);
  }
}

/** Ao fim do expediente, uma vez por dia. */
function closeDay(ctx: EconomyContext, state: Economy, world: World): void {
  const { day, hour } = timeOfDay(world.tick);
  if (hour < 18 || state.closedDay >= day) return;
  state.closedDay = day;
  stewardDay(ctx, state, world);
  governDay(ctx, state, world);
  ordersDay(ctx, state, world);
  crownDay(ctx, state, world);
  tickTeams(state, world);
  withdraw(ctx.data, state, day);
  damage(ctx.data, state);
  homeCare(ctx.data, state, day);
  regrow(ctx, state, world, day);
  spawnFish(ctx.data, state);
  layEggs(ctx, state, world);
  consolidate(state.money, day);
  consolidateItems(state, world.tick);
}

/** O mesmo para o registro de materiais. */
function consolidateItems(state: Economy, tick: number): void {
  const limit = tick - KEPT_DAYS * TICKS_PER_DAY;
  const old = state.ledger.filter((e) => e.tick < limit);
  if (!old.length) return;
  const merged = new Map<string, LedgerEntry>();
  for (const e of old) {
    const key = e.item + "|" + e.reason;
    const sum = merged.get(key);
    if (sum) sum.amount += e.amount;
    else merged.set(key, { ...e, tick: 0 });
  }
  state.ledger = [...merged.values(), ...state.ledger.filter((e) => e.tick >= limit)];
}

/** Intervalo entre tentativas de quem não conseguiu comer. */
const MEAL_RETRY = 3 * TICKS_PER_SECOND;

/** No almoço, cada morador tenta comprar uma refeição até conseguir ou o horário acabar. */
/** Refeições que a pessoa precisa poder pagar para escolher outro prato. */
const VARY = 4;
/** Quanto a casa precisa ter para que o prato conte como sobra. */
const SPARE_DISHES = 6;

function meals(ctx: EconomyContext, state: Economy, world: World): void {
  const { data } = ctx;
  const usual = data.money.meal;
  if (!usual) return;
  const { day } = timeOfDay(world.tick);
  for (const v of world.villagers) {
    if (v.away) continue;
    const mine = state.meals[v.id]!;
    if (v.period !== "almoco") {
      // O horário acabou sem comida.
      if (mine.trying) mine.missed[mine.trying.reason]++;
      mine.trying = null;
      continue;
    }
    if (mine.last === day || (mine.trying && world.tick % MEAL_RETRY !== 0)) continue;
    // Quem divide a casa com o herói come do que há no rancho.
    if (housemate(state)?.id === v.id && eatAtHome(ctx, state, world, v)) {
      mine.last = day;
      mine.eaten++;
      mine.trying = null;
      continue;
    }
    // Sem a refeição de costume, come-se o que houver.
    const dishes = [usual, ...(data.money.mealAlso ?? [])].filter((i) => balanceOf(state.money, v.id) >= priceOf(data, i) && sellersNear(ctx, state, i, v).length);
    // Quem tem folga evita repetir o prato de ontem, sem tirar das cozinhas o que é pouco.
    const plenty = (i: ItemId) => i === usual || sellersNear(ctx, state, i, v).some((end) => available(data, state, end, i) >= SPARE_DISHES);
    const other = dishes.find((i) => i !== mine.dish && balanceOf(state.money, v.id) >= VARY * priceOf(data, i) && plenty(i));
    const item = other ?? dishes[0] ?? usual;
    const sellers = sellersNear(ctx, state, item, v);
    const seller = sellers.find((end) => distance(ctx.grid, v, endPoint(data, state, end)) !== null);
    // Quem busca longe cobra o frete de quem compra ali.
    const at = seller ?? sellers[0];
    const price = priceOf(data, item) + (at?.kind === "place" ? (placeDef(data, at.id).markup ?? 0) : 0);
    let reason: Hunger | null = null;
    // Sem moedas é pobreza, haja ou não pão; com moedas, faltou pão ou caminho.
    if (balanceOf(state.money, v.id) < price) reason = "dinheiro";
    else if (!sellers.length) reason = "estoque";
    else if (!seller) reason = "acesso";
    if (reason) {
      mine.trying = { day, reason };
      continue;
    }
    pay(state.money, day, v.id, seller!.id, price, "refeição");
    state.stock[seller!.id]![item]!--;
    record(state, world.tick, item, -1, "consumo: refeição");
    if (mine.dish && mine.dish !== item) mine.varied = day;
    mine.dish = item;
    mine.last = day;
    mine.eaten++;
    mine.trying = null;
  }
}

/** Passos entre uma distribuição de serviço e outra; divide os intervalos usados dentro dela. */
const ASSIGN_EVERY = 10;

/** Um passo da economia, depois do movimento das pessoas. */
export function tickEconomy(ctx: EconomyContext, state: Economy, world: World): void {
  tickCaravan(ctx, state, world);
  tickPerson(ctx, state, world);
  tickHomestead(ctx, state, world);
  tickHome(ctx, state, world);
  tickNeighbor(ctx, state, world);
  tickLife(ctx, state, world);
  tickSociety(ctx, state, world, (v, rng) => passAway(ctx, state, world, v, rng, true));
  growFields(ctx, state, world);
  tickCities(state, world);
  const { hour } = timeOfDay(world.tick);
  for (const job of [...state.jobs]) {
    const v = world.villagers.find((p) => p.id === job.worker)!;
    // Fora do expediente larga a tarefa, a menos que esteja com algo nos braços ou às compras.
    const buying = job.kind === "buy" && v.period === "descanso" && hour >= 18 && hour < ctx.data.leisure.evening.until + 1;
    if (v.period !== "trabalho" && !buying && !carrying(state, job.worker)) release(state, world, job);
    else if (v.activity === "trabalhando" && v.errand) work(ctx, state, world, job);
  }
  state.sites = state.sites.filter((site) => {
    const empty =
      site.state === "cancelada" &&
      Object.values(site.delivered).every((n) => n === 0) &&
      !state.jobs.some((j) => j.kind === "transport" && sameEnd(j.from, { kind: "site", id: site.id }));
    if (empty) occupy(ctx, site, false);
    return !empty;
  });
  maintain(ctx.data, state, world.tick);
  // Reparo concluído não deixa nada para trás.
  state.sites = state.sites.filter((s) => !(s.repair && s.state === "pronta"));
  meals(ctx, state, world);
  closeDay(ctx, state, world);
  govern(ctx, state, world);
  paveRoad(ctx, state, world);
  tickQuarters(ctx, state, world);
  shopping(ctx, state, world);
  tickTravelers(ctx, state, world);
  // Distribuir serviço é o que mais pesa na simulação: uma vez por segundo basta.
  if (world.tick % ASSIGN_EVERY) return;
  // Sem ninguém livre no expediente não há o que distribuir: é o caso da noite inteira.
  const busy = new Set(state.jobs.map((j) => j.worker));
  if (!world.villagers.some((v) => !v.away && v.period === "trabalho" && !busy.has(v.id))) return;
  // Primeiro cada um na sua profissão; só depois os bicos.
  roster = new Map();
  assign(ctx, state, world, false);
  assign(ctx, state, world, true);
  roster = null;
}

// ---------- pedidos ----------

export function occupy(ctx: EconomyContext, site: Site, blocked: boolean): void {
  if (site.repair) return;
  const b = blueprintOf(ctx.data, site);
  if (b.flat) return;
  for (let j = site.z; j < site.z + b.d; j++) {
    for (let i = site.x; i < site.x + b.w; i++) setBlocked(ctx.grid, i, j, blocked);
  }
}

export function cancelSite(ctx: EconomyContext, state: Economy, world: World, id: string): void {
  const site = state.sites.find((s) => s.id === id);
  if (!site || site.state !== "obra") return;
  if (blueprintOf(ctx.data, site).own) {
    occupy(ctx, site, false);
    return abandonCabin(ctx.data, state, site);
  }
  dropHome(ctx, state, site, timeOfDay(world.tick).day);
  site.state = "cancelada";
  for (const job of [...state.jobs]) {
    if (job.kind === "build" && job.site === id) release(state, world, job);
    else if (job.kind === "transport" && job.to.kind === "site" && job.to.id === id) {
      if (job.phase === "buscar") release(state, world, job);
      else {
        // Já está carregando: devolve à origem.
        job.to = job.from;
        send(ctx, state, world, job);
      }
    }
  }
}
