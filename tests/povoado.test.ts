import { insideCoins } from "./povoado-apoio";
import { describe, expect, it } from "vitest";
import { createRoutines } from "../src/content/moradores";
import { createMayorRoutines } from "../src/content/prefeitos";
import { createSettlerRoutines, createVeteranRoutines, SETTLER_COINS, SETTLER_PLACE_COINS } from "../src/content/colonos";
import { BLUEPRINTS, createEconomyData } from "../src/content/economia";
import { createValley, REGIONS, worldGrid } from "../src/content/regioes";
import { createVillage } from "../src/content/vila";
import { TICKS_PER_DAY } from "../src/sim/clock";
import { canInvite, inviteSettlers, isFounded } from "../src/sim/colony";
import { tickEconomy } from "../src/sim/economy";
import { orderBuilding } from "../src/sim/placement";
import { createGame } from "../src/sim/game";
import { balanceOf, pay } from "../src/sim/money";
import { captureState, restoreState, validateState } from "../src/sim/save";
import { tickWorld } from "../src/sim/world";

const ABRIGO = BLUEPRINTS.find((b) => b.id === "abrigo")!;

export function setup() {
  const village = createVillage();
  const valley = createValley();
  const routines = [...createRoutines(village), ...createSettlerRoutines(), ...createMayorRoutines(), ...createVeteranRoutines()];
  const data = createEconomyData(village, routines);
  const grid = worldGrid(village.grid, valley.grid);
  const context = { grid, data };
  const game = createGame(village.spawn, routines, 1, { context });
  const { state } = game.economy!;
  const run = (ticks: number) => {
    for (let i = 0; i < ticks; i++) {
      tickWorld(grid, game.world, routines);
      tickEconomy(context, state, game.world);
    }
  };
  /** O herói recebe o que a missão pagaria. */
  const fund = () => pay(state.money, 1, "recompensa", "heroi", 25, "missão");
  const found = () =>
    orderBuilding(context, state, valley.ground, game.world, game.hero, ABRIGO, REGIONS.vau.x0 + 38, 33, {
      x0: REGIONS.vau.x0, spawn: REGIONS.vau.exit, payer: "heroi",
    });
  const settle = () => inviteSettlers(context, state, game.world, SETTLER_COINS, SETTLER_PLACE_COINS);
  return { grid, context, data, game, state, run, fund, found, settle, routines };
}

describe("povoado no Vau", () => {
  it("sem moedas do herói, o abrigo não é encomendado", () => {
    const s = setup();
    expect(s.found()).toBe("Faltam moedas: a obra custa 22");
    expect(s.state.sites).toEqual([]);
    expect(s.settle()).toBe(false);
  });

  it("o herói paga, o material cruza a estrada e o povoado é fundado", () => {
    const s = setup();
    s.run(TICKS_PER_DAY); // a serraria junta tábuas
    s.fund();
    expect(s.found()).toBeNull();
    const coins = insideCoins(s.state.money);
    let carried = false;
    for (let i = 0; i < 3 * TICKS_PER_DAY && !isFounded(s.state); i++) {
      s.run(1);
      carried ||= s.game.world.villagers.some((v) => !!v.travel && !!s.state.cargo[v.id]?.tabua);
    }
    expect(carried, "a carga atravessa com quem a leva").toBe(true);
    expect(isFounded(s.state)).toBe(true);
    expect(balanceOf(s.state.money, "heroi")).toBe(3);
    expect(balanceOf(s.state.money, "vau")).toBeGreaterThan(0);
    expect(insideCoins(s.state.money)).toBe(coins);
    expect(canInvite(s.context, s.state, s.game.world)).toBe(true);
  });

  it("os colonos chegam, produzem, comem e a vila continua", () => {
    const s = setup();
    s.run(TICKS_PER_DAY);
    s.fund();
    s.found();
    for (let i = 0; i < 3 * TICKS_PER_DAY && !isFounded(s.state); i++) s.run(1);
    const before = insideCoins(s.state.money);
    expect(s.settle()).toBe(true);
    expect(insideCoins(s.state.money)).toBe(before + 2 * SETTLER_COINS + 4 * SETTLER_PLACE_COINS);
    expect(s.settle()).toBe(false);
    s.run(6 * TICKS_PER_DAY);
    const produced = s.state.ledger.length;
    expect(produced).toBeGreaterThan(0);
    for (const id of ["iara", "davi"]) expect(s.state.meals[id]!.eaten, `${id} comeu`).toBeGreaterThan(0);
    expect(s.state.money.ledger.some((t) => t.to === "iara" && t.reason === "salário")).toBe(true);
    expect(s.state.money.ledger.some((t) => t.to === "davi" && t.reason === "salário")).toBe(true);
  });

  it("salva com alguém na estrada e continua igual", () => {
    const a = setup();
    a.run(TICKS_PER_DAY);
    a.fund();
    a.found();
    let i = 0;
    while (!a.game.world.villagers.some((v) => v.travel) && i++ < TICKS_PER_DAY) a.run(1);
    const snapshot = captureState(a.game);
    const b = setup();
    expect(validateState(b.game, snapshot)).toBeNull();
    restoreState(b.game, snapshot);
    a.run(2000);
    b.run(2000);
    expect(JSON.stringify(captureState(b.game))).toBe(JSON.stringify(captureState(a.game)));
  });
});
