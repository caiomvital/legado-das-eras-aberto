import { describe, expect, it } from "vitest";
import { TICKS_PER_DAY } from "../src/sim/clock";
import { isActive } from "../src/sim/economy";
import { orderRoad, roadDone } from "../src/sim/mayor";
import { captureState, validateState } from "../src/sim/save";
import { TRAVEL_TICKS } from "../src/sim/travel";

import { governed, setup } from "./povoado-apoio";

const recipe = (data: ReturnType<typeof setup>["data"], id: string) => data.recipes.find((r) => r.id === id)!;

describe("mina do Vau", () => {
  it("sem minerador, a ferraria continua como antes", () => {
    const s = setup();
    expect(isActive(s.data, s.state, s.game.world, recipe(s.data, "forjar"))).toBe(true);
    expect(isActive(s.data, s.state, s.game.world, recipe(s.data, "forjar_ferro"))).toBe(false);
  });

  it("com minerador, o minério sai do Vau e vira ferramenta na vila, com tudo conferindo", () => {
    const s = setup();
    s.found();
    expect(isActive(s.data, s.state, s.game.world, recipe(s.data, "forjar"))).toBe(false);
    s.run(10 * TICKS_PER_DAY);
    const made = (reason: string) => s.state.ledger.filter((e) => e.reason === reason).reduce((n, e) => n + e.amount, 0);
    expect(made("produção: Tirar minério")).toBeGreaterThan(0);
    expect(made("produção: Forjar com ferro")).toBeGreaterThan(0);
    s.conserved();
    expect(validateState(s.game, captureState(s.game))).toBeNull();
  });

  it("a pedra calça a estrada e a viagem encurta", () => {
    const s = governed(true);
    orderRoad(s.state);
    for (let day = 0; day < 20 && roadDone(s.context, s.state) < 4; day++) s.run(TICKS_PER_DAY);
    expect(roadDone(s.context, s.state)).toBe(4);
    s.run(1);
    expect(s.game.world.roadTicks).toBe(TRAVEL_TICKS / 2);
    s.conserved();
  });
});
