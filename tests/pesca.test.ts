import { describe, expect, it } from "vitest";
import { createEconomyData } from "../src/content/economia";
import { createRoutines } from "../src/content/moradores";
import { createVillage, FISHING } from "../src/content/vila";
import { TICKS_PER_DAY } from "../src/sim/clock";
import { totalOf } from "../src/sim/economy";
import { createGame, stepWorld } from "../src/sim/game";
import { moneyError } from "../src/sim/money";
import { accountsOf } from "../src/sim/economy";
import { isWalkable } from "../src/sim/grid";
import { findPath } from "../src/sim/path";
import { placeReport, shopSign } from "../src/sim/report";
import { VILLAGER_RADIUS } from "../src/sim/world";

function setup() {
  const village = createVillage();
  const routines = createRoutines(village);
  const data = createEconomyData(village, routines);
  const game = createGame(village.spawn, routines, 1, { context: { grid: village.grid, data } });
  const state = game.economy!.state;
  const run = (days: number, each?: () => void) => {
    for (let t = 0; t < TICKS_PER_DAY * days; t++) {
      stepWorld(village.grid, game, routines);
      each?.();
    }
  };
  return { village, data, game, state, run };
}

describe("pesca", () => {
  it("a cabana, a margem e a praça se alcançam a pé", () => {
    const { village, data } = setup();
    const hut = data.places.find((p) => p.id === "pesqueiro")!;
    for (const to of [hut.access, ...FISHING.map((f) => f.spot)]) {
      expect(isWalkable(village.grid, Math.floor(to.x), Math.floor(to.z))).toBe(true);
      expect(findPath(village.grid, village.spawn, to, VILLAGER_RADIUS).length).toBeGreaterThan(0);
    }
    for (const { tree } of FISHING) expect(village.ground[Math.floor(tree.z) * village.grid.width + Math.floor(tree.x)]).toBe("water");
  });

  it("o peixe sai do lago, chega nos braços de alguém e vira ceia na estalagem", () => {
    const s = setup();
    // Com ovos, a lenha da estalagem costuma ir para a omelete.
    s.data.recipes = s.data.recipes.filter((r) => r.id !== "omelete");
    let hauled = false, onWay = false;
    s.run(4, () => {
      hauled ||= s.state.jobs.some((j) => j.kind === "transport" && j.item === "peixe" && j.phase === "levar" && s.state.cargo[j.worker]!["peixe"] === 1);
      onWay ||= s.state.cargo["zeca"]?.["peixe"] === 2;
    });
    expect(onWay && hauled).toBe(true);
    expect(s.state.ledger.some((e) => e.item === "peixe" && e.reason === "consumo: Preparar caldeirada")).toBe(true);
    expect(s.state.ledger.some((e) => e.item === "peixe" && e.reason === "consumo: peixe para casa")).toBe(true);
    expect(totalOf(s.state, "peixe")).toBe(s.state.ledger.reduce((n, e) => n + (e.item === "peixe" ? e.amount : 0), 0));
    expect(moneyError(s.state.money, accountsOf(s.data))).toBeNull();
    expect(s.state.fish).toBeLessThan(s.data.fish!.full);
  });

  it("o lago se refaz com o descanso e, quase vazio, faz a pesca parar", () => {
    const s = setup();
    s.state.fish = s.data.fish!.rest;
    s.run(0.2);
    expect(s.state.jobs.some((j) => j.kind === "produce" && j.place === "pesqueiro")).toBe(false);
    expect(placeReport(s.data, s.state, s.game.world, "pesqueiro").rows.find(([k]) => k === "Situação")![1]).toMatch(/lago precisa descansar/);
    s.run(1);
    expect(s.state.fish).toBeGreaterThan(s.data.fish!.rest - 4);
  });

  it("sem pão na vila, almoça-se peixe", () => {
    const s = setup();
    s.data.recipes = s.data.recipes.filter((r) => r.id !== "assar");
    s.run(3);
    expect(s.state.ledger.some((e) => e.item === "peixe" && e.reason === "consumo: refeição")).toBe(true);
  });

  it("com peixe à mão, a estalagem não reclama da falta de pão", () => {
    const s = setup();
    s.state.stock["estalagem"]!["peixe"] = 4;
    s.state.stock["estalagem"]!["tora"] = 2;
    expect(shopSign(s.data, s.state, s.game.world, "estalagem").lack).toBeNull();
  });
});
