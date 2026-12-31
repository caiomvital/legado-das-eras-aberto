import { describe, expect, it } from "vitest";
import { createEconomyData } from "../src/content/economia";
import { createRoutines } from "../src/content/moradores";
import { createVillage } from "../src/content/vila";
import { TICKS_PER_DAY } from "../src/sim/clock";
import { accountsOf, totalOf } from "../src/sim/economy";
import { createGame, stepWorld } from "../src/sim/game";
import { emit, moneyError } from "../src/sim/money";
import { findPath } from "../src/sim/path";
import { VILLAGER_RADIUS } from "../src/sim/world";

function setup() {
  const village = createVillage();
  const routines = createRoutines(village);
  const data = createEconomyData(village, routines);
  const game = createGame(village.spawn, routines, 1, { context: { grid: village.grid, data } });
  const state = game.economy!.state;
  const run = (days: number) => {
    for (let t = 0; t < TICKS_PER_DAY * days; t++) stepWorld(village.grid, game, routines);
  };
  return { village, data, state, run };
}

describe("restaurante", () => {
  it("alcança-se a porta a pé", () => {
    const { village, data } = setup();
    const door = data.places.find((p) => p.id === "restaurante")!.access;
    expect(findPath(village.grid, village.spawn, door, VILLAGER_RADIUS).length).toBeGreaterThan(0);
  });

  it("peixe e pão viram peixada, servida a moradores com folga e a viajantes", () => {
    const s = setup();
    for (const id of ["lia", "tome"]) emit(s.state.money, 1, id, 80, "teste");
    s.run(7);
    const sold = (test: (from: string | null) => boolean) =>
      s.state.money.ledger.some((t) => t.to === "restaurante" && ["jantar fora", "ceia de viajante", "almoço de viajante"].includes(t.reason) && test(t.from));
    expect(sold((from) => !!from?.startsWith("viajante"))).toBe(true);
    expect(sold((from) => from === "lia" || from === "tome")).toBe(true);
    expect(totalOf(s.state, "prato")).toBe(s.state.ledger.reduce((n, e) => n + (e.item === "prato" ? e.amount : 0), 0));
    expect(moneyError(s.state.money, accountsOf(s.data))).toBeNull();
  });

  it("quem pode varia de mesa, e ninguém ceia duas vezes na mesma noite", () => {
    const s = setup();
    emit(s.state.money, 1, "tome", 300, "teste");
    s.run(9);
    const nights = s.state.money.ledger.filter((t) => t.from === "tome" && ["ceia", "jantar fora"].includes(t.reason));
    expect(new Set(nights.map((t) => t.reason)).size).toBe(2);
    const byDay = new Map<number, number>();
    for (const t of nights) byDay.set(t.day, (byDay.get(t.day) ?? 0) + t.amount);
    expect(Math.max(...byDay.values())).toBeLessThanOrEqual(10);
  });
});
