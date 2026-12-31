import { describe, expect, it } from "vitest";
import { BLUEPRINTS } from "../src/content/economia";
import { GOVERNMENT } from "../src/content/prefeitos";
import { REGIONS } from "../src/content/regioes";
import { governed, setup, insideCoins } from "./povoado-apoio";
import { TICKS_PER_DAY } from "../src/sim/clock";
import { appoint, deposit, orderRoad, roadDone } from "../src/sim/mayor";
import { isWalkable } from "../src/sim/grid";
import { balanceOf, pay } from "../src/sim/money";
import { placementError } from "../src/sim/placement";
import { captureState, restoreState, validateState } from "../src/sim/save";

const ABRIGO = BLUEPRINTS.find((b) => b.id === "abrigo")!;

describe("prefeito do Vau", () => {
  it("só se nomeia depois de fundado, e o lote reservado não é do jogador", () => {
    const s = setup();
    expect(appoint(s.context, s.state, s.game.world, "amaro")).toBe(false);
    expect(placementError(s.context, s.state, s.valley.ground, [], ABRIGO, REGIONS.vau.x0 + 27, 39, s.plot)).not.toBeNull();
    expect(placementError(s.context, s.state, s.valley.ground, [], ABRIGO, REGIONS.vau.x0 + 44, 42, s.plot)).toBe("Lote reservado");
  });

  it("honesto: a estrada fica pronta e ele não enriquece", () => {
    const s = governed(true);
    const coins = insideCoins(s.state.money);
    expect(orderRoad(s.state)).toBe(true);
    s.run(10 * TICKS_PER_DAY);
    expect(roadDone(s.context, s.state)).toBe(GOVERNMENT.road.spots.length);
    expect(s.state.sites.some((x) => x.blueprint === "sobrado")).toBe(false);
    expect(balanceOf(s.state.money, "celina")).toBeLessThan(GOVERNMENT.house.savings);
    expect(insideCoins(s.state.money)).toBe(coins);
    s.conserved();
  });

  it("desonesto: a estrada para no meio, o tesouro seca e ele ergue um sobrado", () => {
    const s = governed(false);
    const coins = insideCoins(s.state.money);
    orderRoad(s.state);
    s.run(10 * TICKS_PER_DAY);
    const done = roadDone(s.context, s.state);
    expect(done).toBeGreaterThan(0);
    expect(done).toBeLessThan(GOVERNMENT.road.spots.length);
    expect(balanceOf(s.state.money, "vau")).toBeLessThan(11);
    const house = s.state.sites.find((x) => x.blueprint === "sobrado")!;
    expect(house.payer).toBe("celina");
    // A casa bloqueia a passagem desde que é erguida, não só depois de recarregar.
    expect(isWalkable(s.grid, house.x + 1, house.z)).toBe(false);
    expect(insideCoins(s.state.money)).toBe(coins);
    s.conserved();
  });

  it("o herói pode depositar, e a partida com prefeito se salva igual", () => {
    const a = governed(false);
    pay(a.state.money, 2, "vila", "heroi", 10, "teste");
    const before = balanceOf(a.state.money, "vau");
    expect(deposit(a.context, a.state, a.game.world, "heroi")).toBe(true);
    expect(balanceOf(a.state.money, "vau")).toBe(before + GOVERNMENT.deposit);
    orderRoad(a.state);
    a.run(3000);
    const snapshot = captureState(a.game);
    const b = setup();
    expect(validateState(b.game, snapshot)).toBeNull();
    restoreState(b.game, snapshot);
    a.run(3000);
    b.run(3000);
    expect(JSON.stringify(captureState(b.game))).toBe(JSON.stringify(captureState(a.game)));
  });
});
