/** A roça viva: cada canteiro é arado, semeado, cresce conforme a estação e é colhido. E os ovos do galinheiro. */
import { TICKS_PER_DAY, timeOfDay } from "./clock";
import type { Economy, EconomyContext, EconomyData, Recipe } from "./economy";
import type { Point } from "./grid";
import { calendar } from "./life";
import { active } from "./techniques";
import type { World } from "./world";

export type PlotStage = "restolho" | "lavrado" | "semeado" | "maduro";
export interface Plot {
  stage: PlotStage;
  /** Dias bons de crescimento já vividos desde a semeadura. */
  grown: number;
}
export interface CropRules {
  /** Tipo de estabelecimento que tem canteiros, um por célula. */
  type: string;
  /** Dias bons até o ponto de colheita. */
  days: number;
  /** Quanto se cresce em um dia de cada estação. */
  seasons: Record<string, number>;
  /** Na seca, e com a irrigação, que também livra da seca. */
  dry: number; watered: number;
  /** Como os canteiros começam uma partida, em sequência que se repete. */
  start: Plot[];
}
export interface HenRules {
  place: string; item: string;
  /** Ovos por dia em cada estação. */
  lay: Record<string, number>;
}

/** As roças do começo e as dos quarteirões já abertos. */
const fieldsOf = (data: EconomyData, opened: string[] = []) => (data.crop ? data.places.filter((p) => p.type === data.crop!.type && (!p.quarter || opened.includes(p.id))) : []);

/** Uma roça nova começa toda por arar. */
export const newField = (w: number, d: number): Plot[] => Array.from({ length: w * d }, () => ({ stage: "restolho", grown: 0 }));

export const createFields = (data: EconomyData): Record<string, Plot[]> =>
  Object.fromEntries(fieldsOf(data).map((p) => [p.id, Array.from({ length: p.w * p.d }, (_, n) => ({ ...data.crop!.start[n % data.crop!.start.length]! }))]));

/** O canteiro em que esta receita pode ser feita; -1 se não há. */
export const plotFor = (state: Economy, place: string, recipe: Recipe): number =>
  recipe.plot ? (state.fields?.[place]?.findIndex((p) => p.stage === recipe.plot!.from) ?? -1) : -1;

export function plotAt(data: EconomyData, place: string, n: number): Point {
  const p = data.places.find((x) => x.id === place)!;
  return { x: p.x + (n % p.w) + 0.5, z: p.z + Math.floor(n / p.w) + 0.5 };
}

/** O serviço acabou: o canteiro passa à etapa seguinte. */
export function tillPlot(state: Economy, place: string, recipe: Recipe, n = plotFor(state, place, recipe)): void {
  const plot = state.fields?.[place]?.[n];
  if (plot && recipe.plot) Object.assign(plot, { stage: recipe.plot.to, grown: 0 });
}

/** Quanto o trigo cresce em um dia, hoje. */
export function growthToday(data: EconomyData, state: Economy, world: World): number {
  const { crop, life } = data;
  if (!crop) return 0;
  const { day } = timeOfDay(world.tick);
  const season = life ? (crop.seasons[calendar(life, day).season] ?? 1) : 1;
  if (active(state, world, "irrigacao")) return season * crop.watered;
  return season * (state.society && state.society.drought >= day ? crop.dry : 1);
}

const HOUR = TICKS_PER_DAY / 24;
/** De hora em hora, o que foi semeado cresce. */
export function growFields(ctx: EconomyContext, state: Economy, world: World): void {
  if (ctx.data.life && (!state.season || world.tick % HOUR === 0)) state.season = calendar(ctx.data.life, timeOfDay(world.tick).day).season;
  if (!ctx.data.crop || !state.fields || world.tick % HOUR) return;
  const step = growthToday(ctx.data, state, world) / 24;
  for (const plot of Object.values(state.fields).flat()) {
    if (plot.stage !== "semeado") continue;
    plot.grown += step;
    if (plot.grown >= ctx.data.crop.days) plot.stage = "maduro";
  }
}

/** Uma vez por dia as galinhas põem, até encher o ninho. */
export function layEggs(ctx: EconomyContext, state: Economy, world: World): void {
  const { hens, life } = ctx.data;
  if (!hens) return;
  const stock = state.stock[hens.place]!, room = ctx.data.places.find((p) => p.id === hens.place)!.capacity[hens.item]! - (stock[hens.item] ?? 0);
  const n = Math.min(room, life ? (hens.lay[calendar(life, timeOfDay(world.tick).day).season] ?? 0) : 0);
  if (n <= 0) return;
  stock[hens.item] = (stock[hens.item] ?? 0) + n;
  state.ledger.push({ tick: world.tick, item: hens.item, amount: n, reason: "ovos do galinheiro" });
}

/** O que está salvo confere com os canteiros do mapa? */
export function fieldsValid(data: EconomyData, fields: Record<string, Plot[]> | undefined, opened: string[] = []): boolean {
  const known = fieldsOf(data, opened);
  return Object.keys(fields ?? {}).length === known.length && known.every((p) => {
    const plots = fields?.[p.id];
    return Array.isArray(plots) && plots.length === p.w * p.d &&
      plots.every((q) => ["restolho", "lavrado", "semeado", "maduro"].includes(q.stage) && Number.isFinite(q.grown) && q.grown >= 0);
  });
}
