import { describe, expect, it } from "vitest";
import { TICKS_PER_DAY } from "../src/sim/clock";
import { isDormant } from "../src/sim/economy";
import { emit } from "../src/sim/money";
import { orderHouse, orderShop, shopError } from "../src/sim/quarters";
import { totalsOf } from "../src/sim/finance";
import { placeReport } from "../src/sim/report";
import { captureState, restoreState, validateState } from "../src/sim/save";
import { hurry, setup } from "./povoado-apoio";

const ready = (s: ReturnType<typeof setup>, blueprint: string, days = 12) => {
  const done = () => s.state.sites.filter((o) => o.blueprint === blueprint).every((o) => o.state === "pronta");
  for (let d = 0; d < days * 4 && !done(); d++) s.run(TICKS_PER_DAY / 4);
  expect(done(), blueprint).toBe(true);
};
/** Povoado com roça, casas e um terreno de ofícios. */
const town = (houses: number) => {
  const s = setup(3);
  s.found();
  emit(s.state.money, 1, "heroi", 900, "moedas de fora");
  hurry(s, "q2", "roca");
  hurry(s, "q1", "moradia");
  hurry(s, "q3", "roca");
  hurry(s, "q4", "moradia");
  hurry(s, "q5", "oficios");
  for (let n = 0; n < houses; n++) expect(orderHouse(s.context, s.state, [], n < 2 ? "q1" : "q4")).toBeNull();
  return s;
};

describe("oficinas do Vau", () => {
  it("abrem no terreno de ofícios, uma de cada tipo, por conta do herói, que fica dono", () => {
    const s = town(0);
    expect(shopError(s.context, s.state, "q1", "moinho")).toMatch(/ofícios/);
    const place = s.data.places.find((p) => p.id === "moinho_q5")!;
    expect(isDormant(s.state, place)).toBe(true);
    expect(orderShop(s.context, s.state, [], "q5", "moinho")).toBeNull();
    expect(shopError(s.context, s.state, "q5", "serra")).toMatch(/Já há/);
    ready(s, "moinho");
    expect(isDormant(s.state, place)).toBe(false);
    expect(s.state.shops).toEqual(["moinho_q5"]);
    expect(s.state.owners["moinho_q5"]).toBe("heroi");
    expect(s.state.money.balances["moinho_q5"]).toBeGreaterThan(0);
    // O caixa inicial é aporte, não lucro.
    expect(totalsOf(s.state.money, "moinho_q5").result).toBe(0);
    // Sem padeira no povoado, ela não compra nem produz, e a ficha diz por quê.
    s.run(TICKS_PER_DAY);
    expect(s.state.stock["moinho_q5"]!["trigo"]).toBe(0);
    expect(placeReport(s.data, s.state, s.game.world, "moinho_q5").rows).toContainEqual(["Situação", "Parada: falta padeiro morando no Vau"]);
    s.conserved();

    const saved = captureState(s.game);
    expect(validateState(s.game, saved)).toBeNull();
    const other = setup();
    restoreState(other.game, saved);
    expect(captureState(other.game)).toEqual(saved);
    const broken = structuredClone(saved);
    broken.economy!.shops!.push("serra_q5");
    expect(validateState(s.game, broken)).toBe("oficina inválida");
  });

  it("com quem saiba o ofício, produzem e vendem a sobra à Vila do Cedro", () => {
    const s = town(3);
    hurry(s, "q9", "oficios");
    expect(orderShop(s.context, s.state, [], "q5", "moinho")).toBeNull();
    expect(orderShop(s.context, s.state, [], "q9", "serra")).toBeNull();
    let boards = 0, bread = 0, sold = 0, mark = 0;
    for (let d = 1; d <= 14 && !(boards && bread && sold); d++) {
      s.run(TICKS_PER_DAY);
      for (const e of s.state.ledger.filter((x) => x.tick > mark)) {
        if (e.reason === "produção: Serrar tábuas no Vau") boards += e.amount;
        if (e.reason === "produção: Moer e assar") bread += e.amount;
      }
      mark = s.game.world.tick;
      const buyers = ["padaria", "marcenaria", "estalagem", "restaurante"];
      sold += s.state.money.ledger.filter((t) => t.day === d && buyers.includes(t.from ?? "") && /_q\d+$/.test(t.to ?? "")).length;
    }
    expect(boards).toBeGreaterThan(0);
    expect(bread).toBeGreaterThan(0);
    expect(sold).toBeGreaterThan(0);
    s.conserved();
  });
});
