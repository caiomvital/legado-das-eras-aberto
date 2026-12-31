import { describe, expect, it } from "vitest";
import { createEconomyData } from "../src/content/economia";
import { createRoutines } from "../src/content/moradores";
import { createValley, regionOf, REGIONS, worldGrid } from "../src/content/regioes";
import { createVillage } from "../src/content/vila";
import { createGame } from "../src/sim/game";
import { isWalkable } from "../src/sim/grid";
import { commandMoveTo } from "../src/sim/hero";
import { captureState, restoreState, validateState } from "../src/sim/save";
import { travel, TRAVEL_TICKS } from "../src/sim/travel";

function setup(valleyContent = true) {
  const village = createVillage();
  const routines = createRoutines(village);
  const full = createEconomyData(village, routines);
  const here = (x: number) => x < REGIONS.vau.x0;
  const data = valleyContent ? full : {
    ...full,
    places: full.places.filter((p) => here(p.x)),
    workers: full.workers.filter((w) => !w.side),
    worksites: full.worksites.filter((w) => here(w.spot.x)),
  };
  const grid = worldGrid(village.grid, createValley().grid);
  const people = valleyContent ? routines : routines.filter((r) => !r.away);
  const game = createGame(village.spawn, people, 1, { context: { grid, data } });
  return { grid, game, routines: people };
}

describe("viagem ao terreno novo", () => {
  it("o Vau ainda vazio não muda o que acontece na vila", () => {
    const run = (valleyContent: boolean) => {
      const { grid, game, routines } = setup(valleyContent);
      for (let i = 0; i < 10; i++) travel(grid, game, routines, REGIONS.cedro.exit);
      const { stock, sites, cargo, money } = game.economy!.state;
      const village = Object.entries(stock).filter(([id]) => id !== "rancho" && !id.endsWith("_vau") && !/_q\d+$/.test(id));
      return JSON.stringify([game.world.villagers.filter((v) => !v.away), village, sites, cargo, money.ledger]);
    };
    expect(run(true)).toBe(run(false));
  });

  it("gasta o tempo da viagem, leva o herói e a vila continua trabalhando", () => {
    const { grid, game, routines } = setup();
    const records = game.economy!.state.ledger.length;
    travel(grid, game, routines, REGIONS.vau.exit);
    travel(grid, game, routines, REGIONS.vau.exit);
    expect(game.world.tick).toBe(2 * TRAVEL_TICKS);
    expect(regionOf(game.hero).id).toBe("vau");
    expect(isWalkable(grid, Math.floor(game.hero.x), Math.floor(game.hero.z))).toBe(true);
    expect(game.economy!.state.ledger.length).toBeGreaterThan(records);
  });

  it("anda no terreno novo, mas não vai a pé de uma região à outra", () => {
    const { grid, game, routines } = setup();
    travel(grid, game, routines, REGIONS.vau.exit);
    commandMoveTo(grid, game.hero, { x: REGIONS.vau.x0 + 36, z: 39 });
    expect(game.hero.path.at(-1)!.x).toBeCloseTo(REGIONS.vau.x0 + 36, 0);
    commandMoveTo(grid, game.hero, { x: 48, z: 47 });
    expect(game.hero.path.every((p) => regionOf(p).id === "vau")).toBe(true);
  });

  it("salva e retoma no terreno novo", () => {
    const { grid, game, routines } = setup();
    travel(grid, game, routines, REGIONS.vau.exit);
    const saved = captureState(game);
    const other = setup().game;
    expect(validateState(other, saved)).toBeNull();
    restoreState(other, saved);
    expect(regionOf(other.hero).id).toBe("vau");
  });
});
