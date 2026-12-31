import { describe, expect, it } from "vitest";
import { createEconomyData } from "../src/content/economia";
import { INTERIORS } from "../src/content/interiores";
import { createRoutines } from "../src/content/moradores";
import { createVillage } from "../src/content/vila";
import { TICKS_PER_DAY, timeOfDay } from "../src/sim/clock";
import { createGame, stepWorld } from "../src/sim/game";
import { isFree } from "../src/sim/grid";
import { HERO_RADIUS } from "../src/sim/hero";
import { enterInterior, occupants, stepInterior } from "../src/sim/interior";
import { findPath } from "../src/sim/path";

const setup = () => {
  const village = createVillage(), routines = createRoutines(village);
  const game = createGame(village.spawn, routines, 1, { context: { grid: village.grid, data: createEconomyData(village, routines) } });
  const { context, state } = game.economy!;
  return { game, context, state, routines, step: () => stepWorld(village.grid, game, routines) };
};
const plan = INTERIORS.estalagem!;

describe("dentro dos prédios", () => {
  it.each(Object.values(INTERIORS))("$id: da porta se chega a todos os lugares e serviços", (plan) => {
    const { grid, spawn, spots } = plan.map;
    for (const at of [plan.door, ...plan.slots.map((s) => s.at), ...spots.map((s) => s.access)]) {
      expect(isFree(grid, at.x, at.z, HERO_RADIUS), `${at.x},${at.z}`).toBe(true);
      const end = findPath(grid, spawn, at, HERO_RADIUS).at(-1);
      expect(end && Math.hypot(end.x - at.x, end.z - at.z), `${at.x},${at.z}`).toBeLessThan(0.05);
    }
  });

  it("mostra quem cozinha, come e dorme, sem ninguém dividir lugar nem mudar a partida", () => {
    const watched = setup(), alone = setup();
    const inside = enterInterior(plan, watched.context, watched.state, watched.game.world, watched.routines);
    const seen = new Set<string>(), nights = new Set<string>();
    for (let t = 0; t < TICKS_PER_DAY * 2; t++) {
      watched.step();
      alone.step();
      stepInterior(inside, watched.context, watched.state, watched.game.world, watched.routines, null, 0.1, 1);
      const taken = inside.guests.filter((g) => g.slot).map((g) => g.slot!);
      expect(new Set(taken).size).toBe(taken.length);
      for (const g of inside.guests) if (g.settled) {
        seen.add(g.slot!.kind);
        if (g.slot!.room !== undefined) expect(plan.rooms[g.slot!.room]!.whose).toBe("hospede");
      }
      if (timeOfDay(watched.game.world.tick).hour === 23) for (const o of occupants(watched.context, watched.state, watched.game.world, watched.routines, plan.id)) nights.add(o.id);
    }
    expect([...seen].sort()).toEqual(expect.arrayContaining(["cama", "cozinha", "mesa"]));
    // Cada morador dorme na própria casa: a estalagem é dos viajantes.
    expect([...nights].filter((id) => !id.startsWith("viajante"))).toEqual([]);
    expect(JSON.stringify(watched.state)).toBe(JSON.stringify(alone.state));
  }, 60000);
});
