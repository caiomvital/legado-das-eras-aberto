import { funds, occupy, priceOf, setTrees, siteAccess, type Blueprint, type Economy, type EconomyContext, type Site } from "./economy";
import { isFree, isWalkable, setBlocked, type Point } from "./grid";
import { commandMoveTo, HERO_RADIUS, type Hero } from "./hero";
import { reachableCells } from "./path";
import type { World } from "./world";

/** Tipos de terreno onde se pode construir. */
const BUILDABLE = new Set(["grass", "clearing", "plaza"]);

const inside = (p: Point, x: number, z: number, w: number, d: number, margin = 0) =>
  p.x + margin > x && p.x - margin < x + w && p.z + margin > z && p.z - margin < z + d;

/** A região onde se constrói. */
export interface Plot {
  /** Primeira coluna dela na grade comum. */
  x0: number;
  /** Ponto que precisa continuar alcançando tudo. */
  spawn: Point;
  /** Quem paga, se não for o cofre da vila. */
  payer?: string;
  /** Retângulos guardados, a partir da primeira coluna da região. */
  reserved?: { x: number; z: number; w: number; d: number }[];
}

/** Motivo pelo qual o lote não serve, ou null se serve. */
export function placementError(
  ctx: EconomyContext,
  state: Economy,
  ground: readonly string[],
  people: Point[],
  blueprint: Blueprint,
  x: number,
  z: number,
  plot: Plot = { x0: 0, spawn: ctx.data.spawn },
): string | null {
  const { grid, data } = ctx;
  const { w, d } = blueprint;
  const cells: [number, number][] = [];
  for (let j = z; j < z + d; j++) for (let i = x; i < x + w; i++) cells.push([i, j]);
  // `ground` cobre só a região, contado a partir da primeira coluna dela.
  const columns = Math.sqrt(ground.length);
  if (x < plot.x0 || z < 0 || x + w > plot.x0 + columns || z + d >= columns) return "Fora do mapa";
  if (cells.some(([i, j]) => !BUILDABLE.has(ground[j * columns + i - plot.x0]!))) return "Não pode ocupar estrada, ponte ou água";
  if (cells.some(([i, j]) => !isWalkable(grid, i, j))) return "Há um obstáculo no lote";
  if (plot.reserved?.some((r) => cells.some(([i, j]) => inside({ x: i - plot.x0 + 0.5, z: j + 0.5 }, r.x, r.z, r.w, r.d)))) return "Lote reservado";
  const here = (p: Point) => p.x >= plot.x0 && p.x < plot.x0 + columns;
  const keep = [...data.keepFree, ...state.sites.map((s) => siteAccess(data, s))].filter(here);
  if (keep.some((p) => inside(p, x, z, w, d, HERO_RADIUS))) return "Bloquearia uma entrada ou local de trabalho";
  if (people.some((p) => inside(p, x, z, w, d, HERO_RADIUS))) return "Há alguém no local";

  const access = { x: x + 0.5, z: z + d + 0.5 };
  if (!isFree(grid, access.x, access.z, HERO_RADIUS)) return "Sem espaço na frente da obra";
  const trial = { ...grid, blocked: grid.blocked.slice() };
  for (const [i, j] of cells) setBlocked(trial, i, j, true);
  // As árvores derrubadas voltam: a obra não pode depender da passagem que abriram.
  setTrees(trial, state, true);
  const reachable = reachableCells(trial, plot.spawn);
  const cut = [...keep, access, ...people.filter(here)].some(
    (p) => !reachable.has(Math.floor(p.z) * grid.width + Math.floor(p.x)),
  );
  return cut ? "Isolaria uma parte da vila" : null;
}

/** Valida e cria o pedido. Devolve o motivo da recusa, se houver. */
export function orderBuilding(
  ctx: EconomyContext,
  state: Economy,
  ground: readonly string[],
  world: World,
  hero: Hero,
  blueprint: Blueprint,
  x: number,
  z: number,
  plot?: Plot,
): string | null {
  const error = placementError(ctx, state, ground, [hero, ...world.villagers.filter((v) => !v.away)], blueprint, x, z, plot);
  if (error) return error;
  if (plot?.payer) {
    const { carrierWage } = ctx.data.money;
    const materials = Object.entries(blueprint.cost).reduce((n, [item, q]) => n + q * (priceOf(ctx.data, item) + carrierWage), 0);
    const total = materials + (blueprint.wage ?? 0);
    if (funds(ctx.data, state, plot.payer) < total) return `Faltam moedas: a obra custa ${total}`;
  }
  const site: Site = {
    id: `obra-${state.nextId++}`, blueprint: blueprint.id, x, z, delivered: {}, progress: 0, state: "obra",
    ...(plot?.payer ? { payer: plot.payer } : {}),
  };
  state.sites.push(site);
  occupy(ctx, site, true);
  const goal = hero.path[hero.path.length - 1];
  if (goal) commandMoveTo(ctx.grid, hero, goal);
  return null;
}
