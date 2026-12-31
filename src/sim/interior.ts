/**
 * Quem está dentro de um prédio agora. Nada aqui muda a partida: a sala só mostra,
 * com lugar para todos, quem na simulação está à porta trabalhando, comendo ou dormindo.
 */
import { HOME, type Interior, type Slot, type SlotKind } from "../content/interiores";
import { TICKS_PER_SECOND, timeOfDay } from "./clock";
import { heroHouse } from "./homes";
import { isSupper, placeDef, type Economy, type EconomyContext } from "./economy";
import type { Point } from "./grid";
import { commandMoveTo, createHero, HERO_SPEED, STEP, stepHero, type Hero } from "./hero";
import { currentTask, VILLAGER_SPEED, type Routine, type World } from "./world";

export interface Occupant { id: string; kind: SlotKind }
export interface Guest extends Occupant {
  body: Hero;
  slot: Slot | null;
  /** Chegou ao lugar: senta, cozinha ou se tranca no quarto. */
  settled: boolean;
  /** Passo do mundo até o qual ainda termina de comer. */
  until: number;
  leaving: boolean;
}
export interface Inside { plan: Interior; hero: Hero; guests: Guest[]; spare: number; tick: number }

/** Quem ceia fica à mesa mais um pouco do que o tempo de pagar. */
const LINGER = 12 * TICKS_PER_SECOND;
/** Num salto maior do que este, cada um já aparece no lugar. */
const JUMP = 60 * TICKS_PER_SECOND;

export function occupants(ctx: EconomyContext, state: Economy, world: World, routines: Routine[], place: string): Occupant[] {
  // Em casa só fica quem mora com o herói: à mesa e, tarde da noite, no quarto.
  const house = place === HOME ? heroHouse(state) : undefined;
  if (place === HOME) {
    const { hour } = timeOfDay(world.tick), asleep = hour >= 22 || hour < 6;
    return world.villagers.filter((v) => house && v.id in house.deed.moved && v.activity !== "andando" && v.activity !== "esperando" && Math.hypot(v.x - house.at!.x, v.z - house.at!.z) < 1.5)
      .map((v) => ({ id: v.id, kind: asleep ? "cama" : "mesa" }));
  }
  const { data } = ctx, door = placeDef(data, place).access;
  const close = (p: Point) => Math.hypot(p.x - door.x, p.z - door.z) < 2.2;
  const list: Occupant[] = [];
  for (const v of world.villagers) {
    if (v.away || v.travel || v.activity === "andando" || v.activity === "esperando") continue;
    const job = state.jobs.find((j) => j.worker === v.id), indoors = job ? undefined : currentTask(routines.find((r) => r.id === v.id)!, v).indoors;
    if (indoors) {
      if (indoors.place === place) list.push({ id: v.id, kind: indoors.as });
      continue;
    }
    if (!close(v)) continue;
    if (job?.kind === "produce" && job.place === place && job.phase === "trabalhar") list.push({ id: v.id, kind: "cozinha" });
    else if (job?.kind === "buy" && job.place === place) list.push({ id: v.id, kind: isSupper(data, job.item) ? "mesa" : "balcao" });
  }
  const inn = data.travel?.inn.place === place;
  for (const t of state.travelers?.here ?? []) {
    if (t.inside) {
      if (inn) list.push({ id: t.id, kind: "cama" });
    } else if (t.arrived && t.step?.place === place) list.push({ id: t.id, kind: t.step.goal === "cear" || t.step.goal === "almocar" ? "mesa" : "balcao" });
  }
  return list;
}

const free = (inside: Inside, kind: SlotKind) => inside.plan.slots.find((s) => s.kind === kind && !inside.guests.some((g) => g.slot === s)) ?? null;
const face = (body: Hero, to: Point) => {
  const d = Math.hypot(to.x - body.x, to.z - body.z) || 1;
  Object.assign(body, { dirX: (to.x - body.x) / d, dirZ: (to.z - body.z) / d, moving: false });
};
function settle(guest: Guest): void {
  Object.assign(guest.body, { ...guest.slot!.at, path: [] });
  face(guest.body, guest.slot!.look);
  guest.settled = true;
}
function seat(inside: Inside, guest: Guest, kind: SlotKind, now: boolean): void {
  guest.kind = kind;
  guest.slot = null;
  guest.slot = free(inside, kind) ?? free(inside, "balcao");
  guest.settled = guest.leaving = false;
  if (!guest.slot) return;
  if (now) return settle(guest);
  commandMoveTo(inside.plan.map.grid, guest.body, guest.slot.at);
}

export function enterInterior(plan: Interior, ctx: EconomyContext, state: Economy, world: World, routines: Routine[]): Inside {
  const inside: Inside = { plan, hero: { ...createHero(plan.map.spawn), dirX: 0, dirZ: -1 }, guests: [], spare: 0, tick: world.tick };
  sync(inside, ctx, state, world, routines, true);
  return inside;
}

function sync(inside: Inside, ctx: EconomyContext, state: Economy, world: World, routines: Routine[], now: boolean): void {
  const here = occupants(ctx, state, world, routines, inside.plan.id), { grid } = inside.plan.map;
  if (now) inside.guests = [];
  for (const { id, kind } of here) {
    let guest = inside.guests.find((g) => g.id === id);
    if (!guest) {
      guest = { id, kind, body: { ...createHero(inside.plan.door), speed: VILLAGER_SPEED / HERO_SPEED }, slot: null, settled: false, until: 0, leaving: false };
      inside.guests.push(guest);
      seat(inside, guest, kind, now);
    } else if ((guest.kind !== kind && world.tick >= guest.until) || guest.leaving) seat(inside, guest, kind, now);
    if (kind === "mesa") guest.until = world.tick + LINGER;
  }
  for (const guest of inside.guests) {
    if (guest.leaving || here.some((o) => o.id === guest.id) || world.tick < guest.until) continue;
    Object.assign(guest, { leaving: true, slot: null, settled: false });
    commandMoveTo(grid, guest.body, inside.plan.door);
  }
}

/** `dt` do herói e dos outros: estes acompanham a velocidade do relógio. */
export function stepInterior(inside: Inside, ctx: EconomyContext, state: Economy, world: World, routines: Routine[], manual: Point | null, dt: number, pace: number): void {
  const jumped = Math.abs(world.tick - inside.tick) > JUMP;
  if (world.tick !== inside.tick) sync(inside, ctx, state, world, routines, jumped);
  inside.tick = world.tick;
  const { grid } = inside.plan.map;
  for (inside.spare += dt; inside.spare >= STEP; inside.spare -= STEP) {
    stepHero(grid, inside.hero, manual);
    // Dentro de casa não se corre.
    inside.hero.pace = 0;
    for (const guest of inside.guests) {
      if (guest.settled) continue;
      stepHero(grid, guest.body, null, STEP * pace);
      guest.body.pace = 0;
      if (!guest.body.path.length && guest.slot) settle(guest);
    }
  }
  inside.guests = inside.guests.filter((g) => !g.leaving || g.body.path.length > 0);
}

export const atDoor = (inside: Inside): boolean => Math.hypot(inside.hero.x - inside.plan.door.x, inside.hero.z - inside.plan.door.z) < 0.45;
