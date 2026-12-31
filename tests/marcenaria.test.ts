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

describe("marcenaria", () => {
  it("tábuas viram porta, mesa e cama, que moradores e o mercador levam", () => {
    const village = createVillage();
    const routines = createRoutines(village);
    const data = createEconomyData(village, routines);
    const door = data.places.find((p) => p.id === "marcenaria")!.access;
    expect(findPath(village.grid, village.spawn, door, VILLAGER_RADIUS).length).toBeGreaterThan(0);
    const game = createGame(village.spawn, routines, 1, { context: { grid: village.grid, data } });
    const state = game.economy!.state;
    for (const id of ["lia", "bento", "tome"]) emit(state.money, 1, id, 150, "teste");
    for (let t = 0; t < TICKS_PER_DAY * 8; t++) stepWorld(village.grid, game, routines);
    const reasons = (item: string) => state.ledger.filter((e) => e.item === item).map((e) => e.reason);
    expect(reasons("porta")).toContain("produção: Fazer porta");
    expect(reasons("mesa")).toContain("produção: Fazer mesa");
    expect(reasons("cama")).toContain("produção: Fazer cama");
    expect(reasons("mesa")).toContain("consumo: mesa para casa");
    const buyers = state.money.ledger.filter((t) => t.to === "marcenaria").map((t) => t.from);
    expect(buyers).toContain("viajante6");
    for (const item of ["tabua", "porta", "mesa", "cama"]) expect(totalOf(state, item), item).toBe(state.ledger.reduce((n, e) => n + (e.item === item ? e.amount : 0), 0));
    expect(moneyError(state.money, accountsOf(data))).toBeNull();
  });
});
