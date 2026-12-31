/** Salas em que o herói entra. São maiores do que o prédio por fora, como nos RPGs. Medidas em células. Valores provisórios. */
import { createGrid, setBlocked, type Grid, type Point } from "../sim/grid";
import type { PlaceMap } from "./lugares";
import { MAP_SIZE } from "./vila";

export type FurnitureKind = "forno" | "prateleira" | "balcao" | "mesa" | "barril" | "lareira" | "tapete" | "forja" | "bigorna" | "armas" | "lenha" | "bancada";
export interface Furniture { kind: FurnitureKind; x: number; z: number; w: number; d: number }
export type SlotKind = "cozinha" | "atende" | "balcao" | "mesa" | "cama";
/** Onde alguém fica, e para onde olha. */
export interface Slot { kind: SlotKind; at: Point; look: Point; room?: number }
/** Porta de quarto, numa das paredes. Cada um dorme atrás da sua, trancada. */
export interface Room { wall: "fundo" | "lado"; at: number; whose: "hospede" | "despensa" | "heroi" }

export interface Interior {
  id: string;
  name: string;
  /** O que o botão diz à porta. */
  invite: string;
  /** Canto da sala na grade do lugar. */
  x: number;
  z: number;
  w: number;
  d: number;
  furniture: Furniture[];
  slots: Slot[];
  rooms: Room[];
  /** Vão da porta, na parede da frente. */
  door: Point;
  map: PlaceMap;
}

const X = 9, Z = 10;
const SOLID: FurnitureKind[] = ["forno", "prateleira", "balcao", "mesa", "barril", "lareira", "forja", "bigorna", "armas", "lenha", "bancada"];

function plan(id: string, name: string, invite: string, w: number, d: number, door: number, furniture: Furniture[], slots: Slot[], rooms: Room[]): Interior {
  const grid: Grid = createGrid(MAP_SIZE, MAP_SIZE);
  for (let j = 0; j < MAP_SIZE; j++) for (let i = 0; i < MAP_SIZE; i++) setBlocked(grid, i, j, i < X || j < Z || i >= X + w || j >= Z + d);
  const here = <T extends Point>(p: T): T => ({ ...p, x: p.x + X, z: p.z + Z });
  const placed = furniture.map(here), out = here({ x: door, z: d - 0.4 });
  for (const f of placed) if (SOLID.includes(f.kind)) for (let j = f.z; j < f.z + f.d; j++) for (let i = f.x; i < f.x + f.w; i++) setBlocked(grid, i, j, true);
  const spots: PlaceMap["spots"] = [{ id: "sair", service: "saida", name: "Sair", access: out, area: { x: out.x - 0.6, z: out.z - 0.1, w: 1.2, d: 0.5 }, height: 0.1 }];
  const counter = placed.find((f) => f.kind === "balcao");
  if (counter) spots.push({ id: "balcao", service: "loja", name: "Falar no balcão", access: { x: counter.x + counter.w / 2, z: counter.z + 1.5 }, area: counter, height: 0.9 });
  rooms.forEach((r, n) => {
    const [px, pz] = r.wall === "fundo" ? [r.at, 0] : [0, r.at], access = here(r.wall === "fundo" ? { x: px, z: 0.6 } : { x: 0.6, z: pz });
    const own = r.whose === "heroi";
    spots.push({
      id: own ? "camas" : `quarto${n}`, service: "descanso", name: own ? "Dormir até amanhã" : "Bater à porta", access,
      area: here(r.wall === "fundo" ? { x: px - 0.45, z: 0, w: 0.9, d: 0.15 } : { x: 0, z: pz - 0.45, w: 0.15, d: 0.9 }), height: 1.6,
    });
    if (r.whose === "hospede") slots.push({ kind: "cama", at: { x: access.x - X, z: access.z - Z }, look: { x: px, z: pz }, room: n });
  });
  return {
    id, name, invite, x: X, z: Z, w, d, furniture: placed, door: out, rooms,
    slots: slots.map((s) => ({ ...s, at: here(s.at), look: here(s.look) })),
    map: { grid, ground: [], houses: [], things: [], trees: [], around: "rock", spawn: here({ x: door, z: d - 1.5 }), spots, folk: [] },
  };
}

const f = (kind: FurnitureKind, x: number, z: number, w = 1, d = 1): Furniture => ({ kind, x, z, w, d });
const slot = (kind: SlotKind, x: number, z: number, lx: number, lz: number): Slot => ({ kind, at: { x, z }, look: { x: lx, z: lz } });

const seats = (tables: [number, number][]) => tables.flatMap(([x, z]) => [slot("mesa", x + 0.5, z - 0.32, x + 0.5, z + 1), slot("mesa", x + 1.5, z - 0.32, x + 1.5, z + 1)]);

/** A casa do herói. Não é um estabelecimento: a porta é a do lote dele. */
export const HOME = "morada";
/** As pessoas sentam atrás da mesa, para ela cobrir as pernas. */
export const INTERIORS: Record<string, Interior> = {
  estalagem: plan("estalagem", "Estalagem", "Entrar na estalagem", 12, 9, 6.5, [
    f("forno", 0, 0), f("lareira", 1, 0), f("prateleira", 2, 0), f("prateleira", 3, 0),
    f("balcao", 0, 2, 3),
    f("mesa", 2, 5, 2), f("mesa", 7, 5, 2), f("mesa", 2, 7, 2), f("mesa", 9, 7, 2), f("mesa", 8, 3, 2),
    f("barril", 11, 4), f("barril", 11, 5), f("tapete", 5, 7, 3, 2),
  ], [
    slot("cozinha", 0.6, 1.5, 0.6, 0), slot("atende", 1.8, 1.5, 1.8, 3),
    slot("balcao", 0.6, 3.5, 0.6, 2), slot("balcao", 1.6, 3.5, 1.6, 2), slot("balcao", 2.6, 3.5, 2.6, 2),
    ...seats([[2, 5], [7, 5], [2, 7], [9, 7], [8, 3]]),
  ], [
    ...[4.8, 6, 7.2, 8.4, 9.6].map((at): Room => ({ wall: "fundo", at, whose: "hospede" })),
    { wall: "fundo", at: 11.1, whose: "heroi" }, { wall: "lado", at: 4.6, whose: "despensa" }, { wall: "lado", at: 7.4, whose: "despensa" },
  ]),
  morada: plan(HOME, "Sua casa", "Entrar em casa", 7, 6, 4.5, [
    f("forno", 0, 0), f("lareira", 1, 0), f("prateleira", 2, 0), f("prateleira", 4, 0), f("mesa", 1, 3, 2), f("lenha", 0, 5), f("barril", 6, 3), f("tapete", 3, 4, 3, 2),
  ], [...seats([[1, 3]]), { ...slot("cama", 5.8, 0.6, 5.8, 0), room: 0 }], [{ wall: "fundo", at: 5.8, whose: "heroi" }]),
  restaurante: plan("restaurante", "Restaurante", "Entrar no restaurante", 10, 8, 5.5, [
    f("forno", 0, 0), f("forno", 1, 0), f("prateleira", 2, 0), f("prateleira", 3, 0), f("balcao", 0, 2, 3),
    f("mesa", 5, 2, 2), f("mesa", 8, 2, 2), f("mesa", 2, 4, 2), f("mesa", 7, 4, 2), f("mesa", 2, 6, 2), f("barril", 9, 7), f("tapete", 4, 6, 3, 2),
  ], [
    slot("cozinha", 0.6, 1.5, 0.6, 0), slot("atende", 1.8, 1.5, 1.8, 3),
    slot("balcao", 0.6, 3.5, 0.6, 2), slot("balcao", 1.8, 3.5, 1.8, 2),
    ...seats([[7, 4], [2, 6], [5, 2], [2, 4], [8, 2]]),
  ], [{ wall: "fundo", at: 6.4, whose: "despensa" }]),
  padaria: plan("padaria", "Padaria", "Entrar na padaria", 8, 7, 4.5, [
    f("forno", 0, 0), f("forno", 1, 0), f("bancada", 3, 0), f("prateleira", 4, 0), f("prateleira", 5, 0), f("balcao", 0, 3, 4),
    f("barril", 7, 1), f("barril", 7, 2), f("mesa", 6, 5, 2), f("tapete", 3, 5, 3, 2),
  ], [
    slot("cozinha", 0.6, 1.5, 0.6, 0), slot("cozinha", 3.5, 1.5, 3.5, 0), slot("atende", 2, 2.4, 2, 4),
    slot("balcao", 0.8, 4.5, 0.8, 3), slot("balcao", 2, 4.5, 2, 3), slot("balcao", 3.2, 4.5, 3.2, 3), ...seats([[6, 5]]),
  ], [{ wall: "fundo", at: 7, whose: "despensa" }]),
  ferraria: plan("ferraria", "Ferraria", "Entrar na ferraria", 8, 7, 4.5, [
    f("forja", 0, 0), f("forja", 1, 0), f("bigorna", 1, 2), f("armas", 3, 0), f("armas", 4, 0), f("lenha", 0, 3), f("barril", 0, 4),
    f("balcao", 4, 3, 3), f("bancada", 0, 6), f("tapete", 3, 5, 3, 2),
  ], [
    slot("cozinha", 0.7, 1.5, 0.7, 0), slot("cozinha", 1.5, 3.4, 1.5, 2), slot("atende", 5.5, 2.4, 5.5, 4),
    slot("balcao", 4.6, 4.5, 4.6, 3), slot("balcao", 5.6, 4.5, 5.6, 3), slot("balcao", 6.6, 4.5, 6.6, 3), slot("mesa", 1.5, 5.5, 3, 5.5),
  ], [{ wall: "fundo", at: 6.6, whose: "despensa" }]),
};
