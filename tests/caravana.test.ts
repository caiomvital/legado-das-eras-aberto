import { describe, expect, it } from "vitest";
import { TICKS_PER_DAY, timeOfDay } from "../src/sim/clock";
import { nextVisit, traderOf } from "../src/sim/caravan";
import { balanceOf, pay, totalCoins } from "../src/sim/money";
import { captureState, restoreState, validateState } from "../src/sim/save";

import { setup } from "./povoado-apoio";

const sum = (s: ReturnType<typeof setup>, reason: string) =>
  s.state.money.ledger.filter((t) => t.reason === reason).reduce((n, t) => n + t.amount, 0);

describe("caravana", () => {
  it("não vem enquanto ninguém mora no Vau", () => {
    const s = setup();
    s.run(5 * TICKS_PER_DAY);
    expect(s.state.caravan).toBeUndefined();
    expect(sum(s, "moedas de fora")).toBe(0);
  });

  it("vem nos dias pares, compra dos colonos, vai embora e tudo confere", () => {
    const s = setup();
    s.found();
    const trader = traderOf(s.context)!;
    const seen = new Set<number>();
    for (let i = 0; i < 8 * TICKS_PER_DAY; i++) {
      s.run(1);
      if (s.state.caravan?.open) seen.add(timeOfDay(s.game.world.tick).day);
    }
    expect([...seen].every((d) => d % 2 === 0)).toBe(true);
    expect(seen.size).toBeGreaterThanOrEqual(3);
    expect(s.state.ledger.some((e) => e.reason === "partiu com a caravana")).toBe(true);
    // Os colonos venderam de verdade.
    expect(s.state.money.ledger.some((t) => t.from === trader.id && t.reason.startsWith("compra de "))).toBe(true);
    // Na visita seguinte, a bolsa só recebe de fora o que falta para o combinado.
    for (let i = 0; i < 2 * TICKS_PER_DAY && s.state.caravan!.open; i++) s.run(1);
    const before = sum(s, "moedas de fora"), day = timeOfDay(s.game.world.tick).day;
    expect(pay(s.state.money, day, trader.id, "davi", balanceOf(s.state.money, trader.id) - 10, "frete")).toBe(true);
    for (let i = 0; i < 3 * TICKS_PER_DAY && !s.state.caravan!.open; i++) s.run(1);
    expect(sum(s, "moedas de fora") - before).toBe(trader.trade!.budget - 10);
    expect(totalCoins(s.state.money)).toBe(s.state.money.ledger.reduce((n, t) => n + (t.from === null ? t.amount : t.to === null ? -t.amount : 0), 0));
    s.conserved();
    expect(validateState(s.game, captureState(s.game))).toBeNull();
    expect(nextVisit(trader, s.game.world.tick) % 2).toBe(0);
  });

  it("a partida salva com a caravana parada continua igual", () => {
    const a = setup();
    a.found();
    for (let i = 0; i < 4 * TICKS_PER_DAY && !a.state.caravan?.open; i++) a.run(1);
    a.run(300);
    const snapshot = captureState(a.game);
    const b = setup();
    expect(validateState(b.game, snapshot)).toBeNull();
    restoreState(b.game, snapshot);
    a.run(1500);
    b.run(1500);
    expect(JSON.stringify(captureState(b.game))).toBe(JSON.stringify(captureState(a.game)));
  });
});
