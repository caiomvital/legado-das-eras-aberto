import { describe, expect, it } from "vitest";
import { createEconomyData } from "../src/content/economia";
import { createRoutines } from "../src/content/moradores";
import { TRAVELER_IDS } from "../src/content/viajantes";
import { createVillage } from "../src/content/vila";
import { TICKS_PER_DAY } from "../src/sim/clock";
import { accountsOf, totalOf } from "../src/sim/economy";
import { createGame, personStates, stepWorld } from "../src/sim/game";
import { findPath } from "../src/sim/path";
import { moneyError } from "../src/sim/money";
import { captureState, restoreState, validateState } from "../src/sim/save";
import { VILLAGER_RADIUS } from "../src/sim/world";

const setup = (seed = 1) => {
  const village = createVillage();
  const routines = createRoutines(village);
  const data = createEconomyData(village, routines);
  const game = createGame(village.spawn, routines, seed, { context: { grid: village.grid, data } });
  const run = (ticks: number, each?: () => void) => {
    for (let t = 0; t < ticks; t++) { stepWorld(village.grid, game, routines); each?.(); }
  };
  return { village, data, game, state: game.economy!.state, run };
};

describe("viajantes", () => {
  it("todas as estradas levam à estalagem e ao mercador", () => {
    const { village, data } = setup();
    const { gates, inn, kinds } = data.travel!;
    const goals = [inn.place, ...kinds.flatMap((k) => (k.stall ? [k.stall.place] : []))].map((id) => data.places.find((p) => p.id === id)!.access);
    for (const gate of gates) for (const to of [...goals, ...kinds.flatMap((k) => k.strolls.map((s) => s.spot))]) {
      const end = findPath(village.grid, gate, to, VILLAGER_RADIUS).at(-1)!;
      expect(Math.hypot(end.x - to.x, end.z - to.z)).toBeLessThan(0.05);
    }
  });

  it("chegam, ceiam, dormem, compram e partem; moedas e material conferem", () => {
    const { data, state, run } = setup();
    const seen = new Set<string>();
    run(TICKS_PER_DAY * 4, () => {
      for (const t of state.travelers!.here) {
        seen.add(t.step?.goal ?? "");
        expect(TRAVELER_IDS).toContain(t.id);
      }
    });
    for (const goal of ["cear", "dormir", "comprar", "vender", "partir"]) expect(seen, goal).toContain(goal);
    expect(state.travelers!.passed).toBeGreaterThan(2);
    expect(moneyError(state.money, accountsOf(data))).toBeNull();
    for (const item of Object.keys(data.items)) {
      expect(totalOf(state, item), item).toBe(state.ledger.reduce((n, e) => n + (e.item === item ? e.amount : 0), 0));
    }
    // Quem não está mais aqui não deixa moedas na conta.
    for (const id of TRAVELER_IDS) if (!state.travelers!.here.some((t) => t.id === id)) expect(state.money.balances[id]).toBe(0);
  }, 120_000);

  it("nunca dormem mais gente do que camas, e quem dorme não aparece na rua", () => {
    const { data, game, state, run } = setup(2);
    run(TICKS_PER_DAY * 2, () => {
      const inside = state.travelers!.here.filter((t) => t.inside);
      expect(inside.length).toBeLessThanOrEqual(data.travel!.inn.bed);
      if (inside.length) expect(personStates(game).some((p) => p.id === inside[0]!.id)).toBe(false);
    });
  }, 120_000);

  it("salvar no meio e continuar dá o mesmo resultado", () => {
    const a = setup();
    a.run(TICKS_PER_DAY * 0.6);
    expect(a.state.travelers!.here.length).toBeGreaterThan(0);
    const saved = JSON.parse(JSON.stringify(captureState(a.game)));
    const b = setup();
    expect(validateState(b.game, saved)).toBeNull();
    restoreState(b.game, saved);
    a.run(TICKS_PER_DAY * 0.7);
    b.run(TICKS_PER_DAY * 0.7);
    expect(b.game.economy!.state.travelers).toEqual(a.state.travelers);
    expect(b.game.economy!.state.money).toEqual(a.state.money);
  }, 120_000);
});
