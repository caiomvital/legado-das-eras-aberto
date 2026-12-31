/** Regras do mapa-múndi: o que está aberto, por onde se vai e onde cai cada lugar da semente. */
import { BAYS, LANDMASS, NODES, PLANE, SCATTER, START, TERRAIN_SEEDS, TRAILS, type MapNode, type Terrain, type Trail } from "../content/mundi";
import { generate, type Land } from "./atlas";
import { daysTo, landsOf, portOf, type Atlas } from "./expedition";
import type { Realm } from "./realm";
import { isles } from "./sea";

export const nodeById = (id: string): MapNode | undefined => NODES.find((n) => n.id === id);

/** O lugar do mapa-múndi a que um mapa pertence: "capital_feira" é da "capital". */
export function nodeOfMap(map: string | null): string | null {
  if (map === null) return null;
  const fits = NODES.filter((n) => map === n.id || map.startsWith(`${n.id}_`));
  return fits.sort((a, b) => b.id.length - a.id.length)[0]?.id ?? null;
}

/** Onde o herói está no mapa-múndi. `region` é a região da grade da vila. */
export const hereOf = (realm: Realm, atlas?: Atlas, region = "cedro"): string =>
  nodeOfMap(realm.at) ?? atlas?.at ?? (region === "vau" || region === "arquivo" ? "vau" : "cedro");

export const conquered = (realm: Realm, id: string) => !!realm.fields[id]?.conquered;
/** Deixa passar: tudo, menos campo ainda não conquistado. */
const passes = (realm: Realm, id: string) => nodeById(id)?.kind !== "campo" || conquered(realm, id);

const NEXT = new Map<string, { id: string; hours: number }[]>(NODES.map((n) => [n.id, []]));
for (const { a, b, hours } of TRAILS) {
  NEXT.get(a)!.push({ id: b, hours });
  NEXT.get(b)!.push({ id: a, hours });
}

/** Aonde se chega partindo do começo: um campo fechado se alcança, mas não se atravessa. */
function open(realm: Realm): Set<string> {
  const found = new Set([START]);
  for (const id of found) if (passes(realm, id)) for (const n of NEXT.get(id)!) found.add(n.id);
  return found;
}

/** Tudo a que se pode ir de `from`. De dentro de um campo fechado só se volta, não se segue adiante. */
export function reachable(realm: Realm, from: string): Set<string> {
  const known = open(realm);
  const found = new Set<string>(NEXT.has(from) ? [from] : []);
  for (const id of found) {
    if (id !== from && !passes(realm, id)) continue;
    for (const n of NEXT.get(id)!) if (known.has(n.id) || passes(realm, from)) found.add(n.id);
  }
  found.delete(from);
  return found;
}

export interface Route { path: string[]; hours: number }

/** Caminho mais curto por uma regra de passagem; `cost` pesa cada trilha. */
function shortest(from: string, to: string, through: (id: string) => boolean, cost: (hours: number, id: string) => number): string[] | null {
  if (!NEXT.has(from) || !NEXT.has(to)) return null;
  const best = new Map([[from, 0]]);
  const back = new Map<string, string>();
  const queue = [from];
  while (queue.length) {
    const id = queue.sort((a, b) => best.get(a)! - best.get(b)!).shift()!;
    if (id === to) break;
    if (id !== from && !through(id)) continue;
    for (const n of NEXT.get(id)!) {
      const total = best.get(id)! + cost(n.hours, n.id);
      if (total >= (best.get(n.id) ?? Infinity)) continue;
      best.set(n.id, total);
      back.set(n.id, id);
      queue.push(n.id);
    }
  }
  if (!best.has(to)) return null;
  const path = [to];
  while (path[0] !== from) path.unshift(back.get(path[0]!)!);
  return path;
}

export const trailBetween = (a: string, b: string): Trail => TRAILS.find((t) => (t.a === a && t.b === b) || (t.a === b && t.b === a))!;

/** A rota aberta mais rápida, ou null se não há. */
export function routeTo(realm: Realm, from: string, to: string): Route | null {
  const can = reachable(realm, from);
  if (!can.has(to)) return null;
  const path = shortest(from, to, (id) => can.has(id) && passes(realm, id), (hours, id) => (can.has(id) || id === from ? hours : Infinity));
  if (!path) return null;
  return { path, hours: path.slice(1).reduce((sum, id, i) => sum + trailBetween(path[i]!, id).hours, 0) };
}

/** Por que não se pode ir até lá; null quando se pode. */
export function canEnter(realm: Realm, id: string, from = nodeOfMap(realm.at) ?? "cedro"): string | null {
  if (!nodeById(id)) return "Esse lugar não está no mapa";
  if (id === from || reachable(realm, from).has(id)) return null;
  // O caminho com menos campos por vencer diz qual vem primeiro.
  const path = shortest(START, id, () => true, (hours, step) => hours + (passes(realm, step) ? 0 : 1000)) ?? [];
  const block = path.slice(0, -1).find((step) => !passes(realm, step));
  return block ? `Caminho fechado. Antes, conquiste: ${nodeById(block)!.name}` : "Não há caminho até lá";
}

// ---------- terreno ----------

const hash = (x: number, z: number) => {
  let h = Math.imul(x + 101, 374761393) ^ Math.imul(z + 211, 668265263);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
};
/** Ruído suave de 0 a 1. */
function noise(x: number, z: number): number {
  const i = Math.floor(x);
  const j = Math.floor(z);
  const u = (x - i) ** 2 * (3 - 2 * (x - i));
  const v = (z - j) ** 2 * (3 - 2 * (z - j));
  const top = hash(i, j) * (1 - u) + hash(i + 1, j) * u;
  const low = hash(i, j + 1) * (1 - u) + hash(i + 1, j + 1) * u;
  return top * (1 - v) + low * v;
}
type Oval = { x: number; z: number; rx: number; rz: number };
/** Na mesma medida para manchas grandes e pequenas: 1 vale trinta unidades. */
const inside = (o: Oval, x: number, z: number) => ((1 - Math.sqrt(((x - o.x) / o.rx) ** 2 + ((z - o.z) / o.rz) ** 2)) * Math.min(o.rx, o.rz)) / 30;

/** Altura da terra: acima de 0 é chão, abaixo é mar; perto de 0 é praia ou água rasa. */
export function height(x: number, z: number): number {
  // Laços simples: o desenho chama isto centenas de milhares de vezes.
  let land = -Infinity;
  let bay = -Infinity;
  for (const o of LANDMASS) land = Math.max(land, inside(o, x, z));
  for (const o of BAYS) bay = Math.max(bay, inside(o, x, z));
  // A borda do papel é sempre mar.
  const rim = (Math.min(x, z, PLANE.w - x, PLANE.d - z) - 4) / 30;
  return Math.min(land, -bay, rim) + (noise(x / 9, z / 9) - 0.5) * 0.2 + (noise(x / 3, z / 3) - 0.5) * 0.08;
}

/** Aceita posições quebradas: o desenho usa mais fino que o plano. */
export const terrainAt = (x: number, z: number): Terrain => (height(x, z) <= 0 ? "mar" : groundAt(x, z));

/** O chão de um ponto que já se sabe ser terra. */
export function groundAt(x: number, z: number): Exclude<Terrain, "mar"> {
  const wx = x + (noise(x / 7 + 40, z / 7) - 0.5) * 12;
  const wz = z + (noise(x / 7, z / 7 + 40) - 0.5) * 12;
  let best = Infinity;
  let kind: Exclude<Terrain, "mar"> = "planicie";
  for (const s of TERRAIN_SEEDS) {
    const far = Math.sqrt((wx - s.x) ** 2 + (wz - s.z) ** 2) - s.pull;
    if (far < best) [best, kind] = [far, s.terrain];
  }
  return kind;
}

/** Pontos da trilha, um a cada meia unidade, com a curva. */
export function trailPoints(trail: Trail): { x: number; z: number }[] {
  const a = nodeById(trail.a)!;
  const b = nodeById(trail.b)!;
  const length = Math.hypot(b.x - a.x, b.z - a.z);
  const steps = Math.ceil(length * 2);
  return Array.from({ length: steps + 1 }, (_, i) => {
    const t = i / steps;
    const side = (Math.sin(t * Math.PI) + Math.sin(t * Math.PI * 3) * 0.25) * trail.bend;
    return { x: a.x + (b.x - a.x) * t - ((b.z - a.z) / length) * side, z: a.z + (b.z - a.z) * t + ((b.x - a.x) / length) * side };
  });
}

// ---------- lugares da semente ----------

export interface Placed { id: string; x: number; z: number }

/** Os pontos do plano que servem a cada tipo de lugar; não mudam com a semente. */
let sites: Record<"terra" | "costa" | "mar", { x: number; z: number }[]> | undefined;
function siteList() {
  if (sites) return sites;
  sites = { terra: [], costa: [], mar: [] };
  const trails = TRAILS.flatMap(trailPoints);
  const { edge } = SCATTER;
  for (let z = edge; z <= PLANE.d - edge; z++) {
    for (let x = edge; x <= PLANE.w - edge; x++) {
      if (NODES.some((n) => Math.hypot(n.x - x, n.z - z) < SCATTER.fromNode)) continue;
      const around = [[4, 0], [-4, 0], [0, 4], [0, -4], [3, 3], [-3, 3], [3, -3], [-3, -3]].map(([a, b]) => height(x + a!, z + b!));
      const dry = height(x, z) > 0.03;
      if (!dry && Math.max(height(x, z), ...around) < -0.03) sites.mar.push({ x, z });
      if (!dry || trails.some((p) => (p.x - x) ** 2 + (p.z - z) ** 2 < SCATTER.fromTrail ** 2)) continue;
      if (Math.min(...around) > 0) sites.terra.push({ x, z });
      else sites.costa.push({ x, z });
    }
  }
  return sites;
}

/**
 * Posição de cada lugar da semente, em volta da Vila do Cedro e mais longe quanto
 * mais dias. Passe sempre a lista inteira: assim ninguém muda de lugar quando o herói
 * descobre mais um.
 */
export function placeLands(lands: Pick<Land, "id" | "name" | "kind" | "days">[]): Placed[] {
  const home = nodeById("cedro")!;
  const placed: Placed[] = [];
  for (const land of [...lands].sort((a, b) => (a.id < b.id ? -1 : 1))) {
    const seed = [...land.name + land.id].reduce((h, c) => (Math.imul(h, 31) + c.charCodeAt(0)) | 0, 7);
    const target = SCATTER.base + land.days * SCATTER.perDay;
    const list = siteList()[land.kind === "ilha" ? "mar" : land.kind === "porto" ? "costa" : "terra"];
    const clear = (gap: number) => list.filter((s) => placed.every((p) => Math.hypot(p.x - s.x, p.z - s.z) >= gap));
    let best = home as { x: number; z: number };
    let score = Infinity;
    for (const s of clear(SCATTER.fromLand)) {
      const value = Math.abs(Math.hypot(s.x - home.x, s.z - home.z) - target) + hash(s.x ^ seed, s.z) * 8;
      if (value < score) [score, best] = [value, s];
    }
    placed.push({ id: land.id, x: best.x, z: best.z });
  }
  return placed;
}

const cache = new Map<number, Placed[]>();
/** Como `placeLands`, pela semente: não depende do que aconteceu com as cidades. */
function placesOf(seed: number): Placed[] {
  let list = cache.get(seed);
  if (!list) {
    cache.clear();
    const far = isles(seed).map((i) => ({ id: i.id, name: i.name, kind: "ilha" as const, days: i.days + 3 }));
    cache.set(seed, (list = placeLands([...generate(seed).lands, ...far])));
  }
  return list;
}

/** Os lugares da semente que o herói conhece, como ele acredita que são. */
export function landNodes(atlas: Atlas): MapNode[] {
  const spots = placesOf(atlas.seed);
  const at = (id: string) => spots.find((s) => s.id === id)!;
  const nodes = landsOf(atlas).flatMap((l): MapNode[] => {
    const known = atlas.known[l.id];
    if (!known) return [];
    return [{ ...at(l.id), name: l.name, kind: known.kind, note: known.visited ? l.history : `Segundo ${SOURCE[known.source] ?? known.source}.` }];
  });
  // Ilha achada no mar só aparece enquanto se está nela.
  const isle = isles(atlas.seed).find((i) => i.id === atlas.at);
  if (isle) nodes.push({ ...at(isle.id), name: isle.name, kind: "ilha", note: "Uma ilha que não estava em mapa nenhum." });
  return nodes;
}
const SOURCE: Record<string, string> = { "ouviu dizer": "o que se ouviu dizer", "mapa antigo": "um mapa antigo" };

// ---------- o que a tela pergunta ----------

export interface MapState {
  realm: Realm;
  atlas?: Atlas;
  /** Id do lugar em que o herói está; veja `hereOf`. */
  here: string;
}

export type NodeStatus = "aqui" | "conquistado" | "visitado" | "aberto" | "bloqueado";

export interface Trip {
  /** Horas de viagem; null se não se sabe. */
  hours: number | null;
  /** Por que não dá para ir; null quando dá. */
  reason: string | null;
  /** Lugares por onde passa, quando vai pelas trilhas. */
  path: string[];
}

export function tripTo({ realm, atlas, here }: MapState, id: string): Trip {
  const no = (reason: string, hours: number | null = null): Trip => ({ hours, reason, path: [] });
  if (atlas?.trip) return no("Você já está a caminho");
  if (id === here) return no("Você está aqui");
  const home = here === "cedro" || here === "vau";
  const away = !nodeById(here);
  if (away && atlas && isles(atlas.seed).some((i) => i.id === here)) return no("Daqui só se sai de navio");
  if (nodeById(id)) {
    if (away) {
      if (id !== "cedro") return no("Antes, volte à Vila do Cedro");
      const days = atlas?.known[here]?.days;
      return { hours: atlas && days ? daysTo(atlas, days) * 24 : null, reason: null, path: [] };
    }
    const reason = canEnter(realm, id, here);
    const route = reason ? null : routeTo(realm, here, id);
    return { hours: route?.hours ?? null, reason, path: route?.path ?? [] };
  }
  const known = atlas?.known[id];
  if (!atlas || !known) return no("Você não sabe onde fica");
  const hours = daysTo(atlas, known.days) * 24;
  if (!home && !away) return no("A estrada para lá sai da Vila do Cedro", hours);
  if (known.kind === "ilha" && !atlas.known[portOf(atlas)]?.visited) return no("Só de navio: antes é preciso conhecer o porto", hours);
  return { hours, reason: null, path: [] };
}

export function statusOf(state: MapState, id: string): NodeStatus {
  const { realm, atlas, here } = state;
  if (id === here) return "aqui";
  if (conquered(realm, id)) return "conquistado";
  const fixed = nodeById(id);
  if (fixed && canEnter(realm, id, nodeById(here) ? here : "cedro")) return "bloqueado";
  const seen = fixed ? realm.visited.some((v) => nodeOfMap(v) === id) : !!atlas?.known[id]?.visited;
  return seen ? "visitado" : "aberto";
}

/** "6 horas", "1 dia e 4 horas". */
export function hoursText(hours: number): string {
  const days = Math.floor(hours / 24);
  const rest = Math.round(hours % 24);
  const parts = [days ? `${days} dia${days > 1 ? "s" : ""}` : "", rest ? `${rest} hora${rest > 1 ? "s" : ""}` : ""];
  return parts.filter(Boolean).join(" e ") || "menos de 1 hora";
}
