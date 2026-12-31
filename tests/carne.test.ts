import { describe, expect, it } from "vitest";
import { createEconomyData, RECIPES } from "../src/content/economia";
import { PEOPLE, createRoutines } from "../src/content/moradores";
import { createVillage } from "../src/content/vila";
import { TICKS_PER_DAY } from "../src/sim/clock";
import { accountsOf, totalOf } from "../src/sim/economy";
import { createGame, stepWorld } from "../src/sim/game";
import { emit, moneyError } from "../src/sim/money";
import { findPath } from "../src/sim/path";
import { VILLAGER_RADIUS } from "../src/sim/world";

describe("carne e couro", () => {
  const village = createVillage();
  const routines = createRoutines(village);
  const data = createEconomyData(village, routines);

  it("chega-se a pé ao chiqueiro, ao açougue e ao curtume, e cada um tem dono", () => {
    const game = createGame(village.spawn, routines, 1, { context: { grid: village.grid, data } });
    for (const id of ["chiqueiro", "acougue", "curtume"]) {
      const place = data.places.find((p) => p.id === id)!;
      expect(findPath(village.grid, village.spawn, place.access, VILLAGER_RADIUS).length, id).toBeGreaterThan(0);
      expect(PEOPLE.map((p) => p.id)).toContain(game.economy!.state.owners[id]);
    }
  });

  it("do porco saem carne e peles na mesma vez", () => {
    expect(RECIPES.find((r) => r.id === "abater")!.outputs).toEqual({ carne: 4, couro: 2 });
  });

  it("o trigo vira porco, linguiça e roupa, que a vila compra e come", () => {
    const game = createGame(village.spawn, routines, 1, { context: { grid: village.grid, data } });
    const state = game.economy!.state;
    for (const id of ["lia", "bento", "tome"]) emit(state.money, 1, id, 100, "teste");
    for (let t = 0; t < TICKS_PER_DAY * 8; t++) stepWorld(village.grid, game, routines);
    const reasons = (item: string) => state.ledger.filter((e) => e.item === item).map((e) => e.reason);
    expect(reasons("porco")).toContain("produção: Engordar porcos");
    expect(reasons("carne")).toContain("produção: Abater e cortar");
    expect(reasons("linguica")).toContain("consumo: linguiça para casa");
    expect(reasons("roupa")).toContain("produção: Curtir e costurar");
    const paid = (to: string) => state.money.ledger.filter((t) => t.to === to).map((t) => t.from);
    expect(paid("chiqueiro")).toContain("acougue");
    expect(paid("acougue")).toContain("curtume");
    for (const item of ["trigo", "porco", "carne", "linguica", "couro", "roupa"]) expect(totalOf(state, item), item).toBe(state.ledger.reduce((n, e) => n + (e.item === item ? e.amount : 0), 0));
    expect(moneyError(state.money, accountsOf(data))).toBeNull();
  });
});
