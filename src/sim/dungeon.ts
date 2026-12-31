/** O Arquivo: guardiões, inscrições e o grupo que acompanha o herói. */
import { HERO_ACCOUNT, tradesOf, type Economy, type EconomyContext } from "./economy";
import { timeOfDay } from "./clock";
import { isWalkable, type Grid, type Point } from "./grid";
import { pay } from "./money";
import { note } from "./knowledge";
import { relationOf } from "./social";
import { restart, type World } from "./world";
import type { RivalState } from "./rivals";

type Range = [number, number];

export interface Guardian { id: string; name: string; at: Point; hp: number; damage: Range; verb: string }
export interface Tablet { id: string; guardian: string; at: Point; title: string; text: string }

export interface DungeonData {
  contact: number; rearm: number;
  guardians: Guardian[];
  tablets: Tablet[];
  maxParty: number; hireCoins: number;
  companionHit: { forte: Range; comum: Range };
  strong: string[];
  echo: Range;
  relic: { name: string; bonus: number; after: string };
  echoAfter: string;
  /** Faixa de x em que não se descansa: dentro, a vida não volta sozinha. */
  noRest?: [number, number];
  /** O que amigos sabem contar sobre o que as inscrições dizem. */
  tales?: { id: string; text: string }[];
  rival?: {
    after: string; campDays: number; enterDays: number; leader: Guardian;
    rumor: string; camped: string; took: string; late: string; beaten: string;
  };
}

export interface Ally { id: string; name: string; hit: Range }

export interface Dungeon {
  defeated: string[];
  read: string[];
  party: Ally[];
  /** Falso depois de um encontro, até o herói tomar distância. */
  armed: boolean;
  rival?: RivalState;
  relicTaken?: boolean;
  heard?: string[];
  heardDay?: number;
}

export const newDungeon = (): Dungeon => ({ defeated: [], read: [], party: [], armed: true });

const distance = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.z - b.z);

export const knowsEcho = (data: DungeonData, dungeon: Dungeon | undefined) => !!dungeon?.read.includes(data.echoAfter);
export const relicBonus = (data: DungeonData, dungeon: Dungeon | undefined) =>
  dungeon?.read.includes(data.relic.after) && !dungeon.relicTaken ? data.relic.bonus : 0;

/** Os que podem lutar agora: os do Arquivo e, enquanto acampados, o líder rival. */
export const guardiansNow = (data: DungeonData, dungeon: Dungeon | undefined): Guardian[] =>
  dungeon?.rival?.stage === "acampados" && data.rival ? [...data.guardians, data.rival.leader] : data.guardians;

/** Um amigo conta um pedaço, um por dia: ninguém sabe o que as pedras dizem, só o que se fala delas. */
export function hearTale(data: DungeonData, dungeon: Dungeon, state: Economy, tick: number, name: string): string | null {
  const { day } = timeOfDay(tick);
  if (day < 3 || dungeon.heardDay === day) return null;
  const tale = data.tales?.find((t) => !dungeon.read.includes(t.id) && !dungeon.heard?.includes(t.id));
  if (!tale) return null;
  (dungeon.heard ??= []).push(tale.id);
  dungeon.heardDay = day;
  note(state, tick, `${name} contou`, tale.text);
  return tale.text;
}

/** O guardião que alcança o herói agora, se houver. */
export function guardianAt(data: DungeonData, dungeon: Dungeon, hero: Point): Guardian | null {
  const alive = guardiansNow(data, dungeon).filter((g) => !dungeon.defeated.includes(g.id));
  if (!dungeon.armed) {
    dungeon.armed = alive.every((g) => distance(hero, g.at) > data.rearm);
    return null;
  }
  return alive.find((g) => distance(hero, g.at) <= data.contact) ?? null;
}

export const tabletAt = (data: DungeonData, dungeon: Dungeon, hero: Point) =>
  data.tablets.find((t) => dungeon.defeated.includes(t.guardian) && distance(hero, t.at) <= 1.5) ?? null;

export function readTablet(dungeon: Dungeon, state: Economy, tick: number, tablet: Tablet): void {
  if (dungeon.read.includes(tablet.id)) return;
  dungeon.read.push(tablet.id);
  note(state, tick, `Salões de Pedra: ${tablet.title}`, tablet.text);
}

/** O motivo de a pessoa não poder ir, ou null. Sem amizade, só pagando. */
export function recruitError(ctx: EconomyContext, data: DungeonData, dungeon: Dungeon, state: Economy, world: World, id: string): string | null {
  const barred = [...(ctx.data.settlers ?? []), ...(ctx.data.government?.candidates.map((c) => c.id) ?? []), ...(ctx.data.life?.keep ?? [])];
  const v = world.villagers.find((p) => p.id === id);
  if (!v || v.away || barred.includes(id)) return "Não pode ir com você";
  if (dungeon.party.length >= data.maxParty) return "O grupo está completo";
  const trusted = relationOf(state, id).trust >= ctx.data.social!.friend;
  if (!trusted && (state.money.balances[HERO_ACCOUNT] ?? 0) < data.hireCoins) return `Só vai por amizade ou por ${data.hireCoins} moedas`;
  return null;
}

/** Sai da vila: o serviço que fazia fica sem ela até voltar. */
export function recruit(ctx: EconomyContext, data: DungeonData, dungeon: Dungeon, state: Economy, world: World, id: string): string | null {
  const error = recruitError(ctx, data, dungeon, state, world, id);
  if (error) return error;
  const worker = ctx.data.workers.find((w) => w.id === id)!;
  if (relationOf(state, id).trust < ctx.data.social!.friend) {
    pay(state.money, timeOfDay(world.tick).day, HERO_ACCOUNT, id, data.hireCoins, "contrato de companhia");
  }
  const strong = tradesOf(ctx.data, state, id).some((p) => data.strong.includes(p));
  dungeon.party.push({ id, name: state.names?.[id] ?? worker.name, hit: data.companionHit[strong ? "forte" : "comum"] });
  for (const job of state.jobs.filter((j) => j.worker === id)) state.jobs.splice(state.jobs.indexOf(job), 1);
  const v = world.villagers.find((p) => p.id === id)!;
  v.away = true;
  v.errand = null;
  return null;
}

export function dismiss(dungeon: Dungeon, world: World, id: string, at: Point): void {
  const v = world.villagers.find((p) => p.id === id);
  if (!v || !dungeon.party.some((a) => a.id === id)) return;
  dungeon.party = dungeon.party.filter((a) => a.id !== id);
  delete v.away;
  Object.assign(v, { x: at.x, z: at.z, prevX: at.x, prevZ: at.z });
  restart(v);
}

/** Onde cada companheiro aparece: em fila atrás do herói. */
export function followers(grid: Grid, dungeon: Dungeon, hero: Point & { dirX: number; dirZ: number }): { id: string; position: Point }[] {
  return dungeon.party.map((ally, i) => {
    const length = Math.hypot(hero.dirX, hero.dirZ) || 1;
    const x = hero.x - (hero.dirX / length) * 0.9 * (i + 1);
    const z = hero.z - (hero.dirZ / length) * 0.9 * (i + 1);
    return { id: ally.id, position: isWalkable(grid, Math.floor(x), Math.floor(z)) ? { x, z } : { x: hero.x, z: hero.z } };
  });
}
