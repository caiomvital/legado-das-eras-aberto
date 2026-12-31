/**
 * Regras dos campos de batalha: encontros pelo caminho, vitórias, chefe, baús e
 * colheitas. Tudo o que se guarda fica em `realm.flags` e `realm.fields`, em
 * inteiros não negativos, e todo sorteio usa `realm.rng`.
 */
import { bossOf, rollGroup } from "../content/bestiario";
import { chestsOf, FIELD_RULES, fieldMap, plantsOf, SAFE, type FieldMap, type Find } from "../content/campos";
import type { Creature } from "../content/criaturas";
import { ruinOf } from "../content/ruinas";
import { ITEMS } from "../content/itens";
import { MAP_SIZE } from "../content/vila";
import { dangerOf, gearBonus } from "./battle";
import type { Point } from "./grid";
import { nodeById } from "./mundi";
import { gain, type Realm } from "./realm";
import { nextRandom } from "./rng";
import { trialDone } from "./trials";

/** Milésimos de célula: a distância é guardada em inteiros. */
const UNIT = 1000;
/** Passo maior que isto é troca de lugar, não caminhada. */
const LEAP = 2;

/** Aceita o id do campo ou o de um dos seus mapas. */
const fieldOf = (id: string): FieldMap | undefined => fieldMap(fieldMap(id)?.field ?? "");
const stateOf = (realm: Realm, field: string) => (realm.fields[field] ??= { wins: 0, conquered: false });

export const winsNeeded = (id: string): number => (fieldOf(id)!.ruin ? 0 : FIELD_RULES.wins[fieldOf(id)!.biome]);
/** O chefe do bioma ou quem guarda a ruína. */
const masterOf = (map: FieldMap): Creature => ruinOf(map.ruin)?.guardian ?? bossOf(map.biome);
export const fieldLevel = (mapId: string): number => nodeById(fieldOf(mapId)!.field)!.level! + (fieldMap(mapId)!.deep ? FIELD_RULES.deeper : 0);

export interface StepOptions {
  /** Trecho sem perigo, por exemplo durante uma conversa ou cena. */
  safe?: boolean;
}

/** Quanto a distância andada aqui conta para o próximo encontro; 0 é sem perigo. */
function risk(realm: Realm, map: FieldMap, p: Point): number {
  const done = !!realm.fields[map.field]?.conquered;
  if (done && realm.flags[`calma:${map.field}`]) return 0;
  const ground = map.ground[Math.floor(p.z) * MAP_SIZE + Math.floor(p.x)];
  return (ground && SAFE.has(ground) ? FIELD_RULES.road : 1) * gearBonus(realm).encounters * (done ? FIELD_RULES.conquered : 1);
}

/**
 * Chamar a cada passo do herói, com a posição antes e depois. `fieldId` é o mapa
 * em que ele está ("campo_neve" ou "campo_neve_2"). Devolve o grupo que apareceu, ou null.
 */
export function stepField(realm: Realm, fieldId: string, before: Point, after: Point, opts: StepOptions = {}): Creature[] | null {
  const map = fieldMap(fieldId);
  const moved = Math.hypot(after.x - before.x, after.z - before.z);
  if (!map || opts.safe || !moved || moved > LEAP) return null;
  const key = `passos:${map.field}`;
  const from = realm.flags[key] ?? 0;
  const to = from + Math.round(moved * risk(realm, map, after) * UNIT);
  realm.flags[key] = to;
  // Um sorteio por célula inteira andada: o resultado não depende dos quadros por segundo.
  for (let cell = Math.floor(from / UNIT) + 1; cell <= Math.floor(to / UNIT); cell++) {
    const chance = (cell - FIELD_RULES.grace + 1) * FIELD_RULES.growth;
    if (cell < FIELD_RULES.grace || nextRandom(realm.rng) >= chance) continue;
    realm.flags[key] = 0;
    return rollGroup(realm.rng, map.biome, fieldLevel(fieldId));
  }
  return null;
}

export interface FieldWin {
  wins: number;
  needed: number;
  /** O chefe acabou de aparecer. */
  bossAppeared: boolean;
  /** O campo acabou de ser conquistado. */
  conquered: boolean;
}

/** O chefe à espera neste mapa, se já apareceu e ainda não foi vencido. */
export function bossSpot(realm: Realm, mapId: string): { at: Point; creature: Creature } | null {
  const map = fieldMap(mapId);
  if (!map?.boss) return null;
  const state = realm.fields[map.field] ?? { wins: 0, conquered: false };
  if (state.conquered || state.wins < winsNeeded(mapId)) return null;
  return { at: { ...map.boss }, creature: masterOf(map) };
}

/** Anota uma vitória. `boss` diz que o vencido foi o chefe, e só vale se ele já tinha aparecido. */
export function winField(realm: Realm, fieldId: string, boss = false): FieldWin | null {
  const map = fieldOf(fieldId);
  if (!map) return null;
  const state = stateOf(realm, map.field), needed = winsNeeded(map.field);
  const waiting = !state.conquered && state.wins >= needed;
  state.wins++;
  const conquered = boss && waiting;
  if (conquered) state.conquered = true;
  return { wins: state.wins, needed, bossAppeared: !state.conquered && state.wins === needed, conquered };
}

/** Liga ou desliga os encontros de um campo já conquistado. */
export function setCalm(realm: Realm, fieldId: string, calm: boolean): boolean {
  const map = fieldOf(fieldId);
  if (!map || !realm.fields[map.field]?.conquered) return false;
  if (calm) realm.flags[`calma:${map.field}`] = 1;
  else delete realm.flags[`calma:${map.field}`];
  return true;
}

export interface Found { item: string; name: string; n: number }
function take(realm: Realm, find: Find): Found {
  gain(realm, find.item, find.n);
  return { item: find.item, name: ITEMS[find.item]!.name, n: find.n };
}

/** Abre o baú: só rende uma vez. */
export function openChest(realm: Realm, id: string): Found | null {
  const chest = chestsOf().find((c) => c.id === id);
  if (!chest || realm.flags[id]) return null;
  realm.flags[id] = 1;
  return take(realm, chest);
}

/** A planta está no ponto de colher neste dia? */
export const ripe = (realm: Realm, id: string, day: number): boolean => (realm.flags[id] ?? 0) <= day;

/** Colhe; a planta volta depois de `FIELD_RULES.regrow` dias. */
export function gather(realm: Realm, id: string, day: number): Found | null {
  const plant = plantsOf().find((p) => p.id === id);
  if (!plant || !ripe(realm, id, day)) return null;
  // Guarda o dia em que volta a dar.
  realm.flags[id] = Math.floor(day) + FIELD_RULES.regrow;
  return take(realm, plant);
}

/** Baús abertos e plantas colhidas de um mapa, para o desenho. */
export const usedFinds = (realm: Realm, mapId: string, day: number): Set<string> => new Set([
  ...chestsOf(mapId).filter((c) => realm.flags[c.id]).map((c) => c.id),
  ...plantsOf(mapId).filter((p) => !ripe(realm, p.id, day)).map((p) => p.id),
]);

/** O baú fechado ou a planta madura ao alcance da mão. */
export function findNear(realm: Realm, mapId: string, at: Point, day: number, reach = 1.5): (Find & { kind: "bau" | "planta" }) | null {
  const near = (f: Find) => Math.hypot(f.at.x - at.x, f.at.z - at.z) <= reach;
  const chest = chestsOf(mapId).find((c) => near(c) && !realm.flags[c.id]);
  if (chest) return { ...chest, kind: "bau" };
  const plant = plantsOf(mapId).find((p) => near(p) && ripe(realm, p.id, day));
  return plant ? { ...plant, kind: "planta" } : null;
}

/** Ficha do campo em linhas [rótulo, texto]. */
export function fieldCard(realm: Realm, fieldId: string): [string, string][] {
  const map = fieldOf(fieldId);
  if (!map) return [];
  const { wins, conquered } = realm.fields[map.field] ?? { wins: 0, conquered: false };
  const needed = winsNeeded(map.field), left = needed - wins, boss = masterOf(map).name;
  const chests = [...chestsOf(map.field), ...chestsOf(`${map.field}_2`)];
  return [
    [map.ruin ? "Ruína" : "Campo", nodeById(map.field)!.name],
    ["Perigo", dangerOf(realm, fieldLevel(map.field))],
    ["Vitórias", conquered || !needed ? String(wins) : `${Math.min(wins, needed)} de ${needed}`],
    ["Falta", conquered ? map.ruin ? "Nada. O lugar está em paz." : "Nada. A passagem está livre." : left > 0 ? `${left === 1 ? "Mais 1 vitória" : `Mais ${left} vitórias`} para o chefe aparecer.` : map.ruin && !trialDone(realm, map.ruin) ? "Passar pela prova que fecha o fundo." : `Vencer ${boss}, no fundo.`],
    ["Baús", `${chests.filter((c) => realm.flags[c.id]).length} de ${chests.length}`],
    ...(conquered ? [["Encontros", realm.flags[`calma:${map.field}`] ? "Desligados" : "Poucos"] as [string, string]] : []),
  ];
}
