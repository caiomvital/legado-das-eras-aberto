/** O dia dos moradores de uma cidade: onde cada um está, o que diz e o que pede. */
import type { Person, PlaceMap } from "../content/lugares";
import { ERRANDS, itemById, SHOPS, type Errand } from "../content/reino";
import type { Point } from "./grid";
import { commandMoveTo } from "./hero";
import { gain, lose, type Realm } from "./realm";
import { createVisit, type Visit } from "./visit";

/** Passo de quem vai de um lugar a outro e de quem só passeia. */
const PACE = { going: 0.5, idle: 0.3 };

/** Onde a pessoa fica nesta hora; antes da primeira parada, vale a última do dia anterior. */
export function placeAt(person: Person, hour: number): Point {
  const stops = person.routine;
  if (!stops?.length) return person.at;
  const now = ((hour % 24) + 24) % 24;
  return ([...stops].reverse().find((s) => s.from <= now) ?? stops[stops.length - 1]!).at;
}

/** Entra na cidade com cada um já no lugar da hora. `at` é onde o herói chega. */
export function createTown(map: PlaceMap, hour: number, at: Point = map.spawn): Visit {
  const visit = createVisit({ ...map, spawn: at, folk: map.folk.map((p) => ({ ...p, at: placeAt(p, hour) })) });
  visit.map = map;
  return visit;
}

/** Chame a cada quadro, antes de `stepVisit`: quem mudou de parada começa a andar. */
export function stepTown(visit: Visit, hour: number): void {
  let sent = false;
  visit.folk.forEach((walker, i) => {
    const goal = placeAt(visit.map.folk[i]!, hour);
    if (walker.home.x !== goal.x || walker.home.z !== goal.z) {
      // Um caminho por quadro, para a virada da hora não travar a tela.
      if (sent) return;
      sent = true;
      walker.home = goal;
      walker.body.speed = PACE.going;
      commandMoveTo(visit.map.grid, walker.body, goal);
    } else if (!walker.body.path.length) walker.body.speed = PACE.idle;
  });
}

const errandFlag = (id: string) => `missao:${id}`;
const TAKEN = 1, DONE = 2;

export type ErrandState = "oferta" | "andamento" | "pronta" | "feita";

const met = (realm: Realm, { wants }: Errand) =>
  Object.entries(wants.items ?? {}).every(([item, n]) => (realm.bag[item] ?? 0) >= n)
  && (!wants.wins || (realm.fields[wants.wins.field]?.wins ?? 0) >= wants.wins.count);

/** A missão desta pessoa e em que pé está; null se ela não pede nada. */
export function errandAt(realm: Realm, personId: string): { errand: Errand; state: ErrandState } | null {
  const errand = ERRANDS.find((e) => e.person === personId);
  if (!errand) return null;
  const mark = realm.flags[errandFlag(errand.id)] ?? 0;
  return { errand, state: mark >= DONE ? "feita" : mark < TAKEN ? "oferta" : met(realm, errand) ? "pronta" : "andamento" };
}

export function acceptErrand(realm: Realm, personId: string): boolean {
  const found = errandAt(realm, personId);
  if (found?.state !== "oferta") return false;
  realm.flags[errandFlag(found.errand.id)] = TAKEN;
  return true;
}

/** Entrega o pedido. Os itens do prêmio entram na sacola; as moedas são devolvidas para quem cuida do dinheiro pagar. */
export function completeErrand(realm: Realm, personId: string): Errand["reward"] | null {
  const found = errandAt(realm, personId);
  if (found?.state !== "pronta" || !lose(realm, found.errand.wants.items ?? {})) return null;
  const { id, reward } = found.errand;
  realm.flags[errandFlag(id)] = DONE;
  for (const [item, n] of Object.entries(reward.items ?? {})) gain(realm, item, n);
  return reward;
}

/** A fala da vez. Missão em andamento vem primeiro como lembrete; a feita acrescenta o agradecimento. */
export function lineOf(person: Person, realm: Realm, n: number): string {
  const found = errandAt(realm, person.id);
  const own = [person.line, ...(person.lines ?? [])];
  const all = found?.state === "feita" ? [found.errand.thanks, ...own]
    : found && found.state !== "oferta" ? [found.errand.reminder, ...own] : own;
  return all[((Math.floor(n) % all.length) + all.length) % all.length]!;
}

/** Quanto a loja paga por uma unidade; null quando ela não compra isso. */
export function shopOffer(shopId: string, itemId: string): number | null {
  const shop = SHOPS[shopId], item = itemById(itemId);
  if (!shop || !item || !shop.buys.kinds.includes(item.kind)) return null;
  return Math.max(1, Math.floor(item.value * shop.buys.share));
}
