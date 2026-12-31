import { describe, expect, it } from "vitest";
import { TICKS_PER_DAY } from "../src/sim/clock";
import { delegate } from "../src/sim/mayor";
import { balanceOf, emit, pay } from "../src/sim/money";
import { advise } from "../src/sim/planner";
import { allowed, byQuota, disputed, quotaOf, rivals, turnQuota } from "../src/sim/quotas";
import { captureState, restoreState, validateState } from "../src/sim/save";
import { governed, hurry, insideCoins, setup } from "./povoado-apoio";

/** Verba para o plano, vinda de fora. */
const fund = (s: ReturnType<typeof setup>, coins: number) => {
  emit(s.state.money, 1, "vau", coins, "moedas de fora");
};

describe("prefeito que planeja", () => {
  it("sem verba junta moedas; com verba abre o que mais falta, e as moedas fecham", () => {
    const s = governed(true);
    expect(delegate(s.state)).toBe(true);
    s.run(TICKS_PER_DAY);
    expect(s.state.mayor!.next).toMatch(/^(Juntando|Abrindo)/);
    fund(s, 600);
    const coins = insideCoins(s.state.money);
    const arrivals = () => s.state.money.ledger.reduce((n, t) => n + (!t.from && t.reason === "chegada ao povoado" ? t.amount : 0), 0);
    const settled = arrivals();
    s.run(6 * TICKS_PER_DAY);
    const mine = s.state.quarters ?? [];
    expect(mine.length).toBeGreaterThan(0);
    expect(mine.every((q) => q.payer === "vau")).toBe(true);
    expect(balanceOf(s.state.money, "vau")).toBeGreaterThanOrEqual(0);
    // Se a casa ficou pronta, quem chegou trouxe as próprias moedas.
    expect(insideCoins(s.state.money)).toBe(coins + arrivals() - settled);
    s.conserved();
    expect(validateState(s.game, captureState(s.game))).toBeNull();
  }, 120_000);

  it("a comida curta passa na frente, e o elo mais fraco decide entre roça e moinho", () => {
    const s = governed(true);
    const set = (item: string, n: number) => {
      for (const p of s.data.places) if (p.id.endsWith("_vau") && s.state.stock[p.id]?.[item] !== undefined) s.state.stock[p.id]![item] = 0;
      s.state.stock["despensa_vau"]![item] = n;
    };
    for (const dish of ["pao", "linguica", "peixe", "carne"]) set(dish, 0);
    set("trigo", 0);
    expect(advise(s.context, s.state, s.game.world)[0]).toMatchObject({ kind: "terreno", what: "roca" });
    set("trigo", 20);
    expect(advise(s.context, s.state, s.game.world)[0]).toMatchObject({ kind: "oficina", what: "moinho" });
  });

  it("o prefeito ergue casa em terreno pronto e quem a paga é o tesouro", () => {
    const s = governed(true);
    fund(s, 700);
    pay(s.state.money, 1, "vau", "heroi", 300, "teste");
    hurry(s, "q1", "roca");
    hurry(s, "q2", "moradia");
    for (const p of s.data.places) if (s.state.stock[p.id]?.["pao"] !== undefined && p.id === "despensa_vau") {
      s.state.ledger.push({ tick: 0, item: "pao", amount: 30, reason: "teste" });
      s.state.stock[p.id]!["pao"]! += 30;
    }
    delegate(s.state);
    for (let i = 0; i < 40 && !s.state.sites.some((o) => o.blueprint === s.data.land!.house); i++) s.run(TICKS_PER_DAY / 10);
    expect(s.state.sites.find((o) => o.blueprint === s.data.land!.house)?.payer).toBe("vau");
  }, 120_000);
});

describe("cotas de material", () => {
  it("cota menor guarda menos, recebe depois, e zero não recebe", () => {
    const s = setup();
    const item = disputed(s.context, s.state, 0).find((i) => rivals(s.context, s.state, 0, i).every((p) => (p.capacity[i] ?? 0) > 0))!;
    const [a, b] = rivals(s.context, s.state, 0, item) as [never, never] as ReturnType<typeof rivals>;
    const ends = [a!, b!].map((p) => ({ kind: "place", id: p.id }));
    expect(byQuota(s.state, ends)).toBe(ends);
    turnQuota(s.state, a!.id, item);
    expect(quotaOf(s.state, a!.id, item)).toBe(4);
    expect(byQuota(s.state, ends)[0]!.id).toBe(b!.id);
    for (let i = 0; i < 4; i++) turnQuota(s.state, a!.id, item);
    expect(allowed(s.state, a!, item)).toBe(0);
    const before = s.state.stock[a!.id]![item]!;
    s.run(TICKS_PER_DAY);
    expect(s.state.stock[a!.id]![item]!).toBeLessThanOrEqual(before);
    s.conserved();
    const other = setup(), snapshot = captureState(s.game);
    expect(validateState(other.game, snapshot)).toBeNull();
    restoreState(other.game, snapshot);
    expect(quotaOf(other.state, a!.id, item)).toBe(0);
    turnQuota(s.state, a!.id, item);
    expect(s.state.quotas).toEqual({});
  }, 60_000);

  it("quem tem folga varia o prato", () => {
    const s = setup();
    s.run(4 * TICKS_PER_DAY);
    expect(Object.values(s.state.meals).some((m) => m.varied !== undefined)).toBe(true);
  }, 60_000);
});
