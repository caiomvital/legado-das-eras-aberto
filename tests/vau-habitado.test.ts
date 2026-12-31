import { describe, expect, it } from "vitest";
import { FAMILIES } from "../src/content/colonos";
import { TICKS_PER_DAY } from "../src/sim/clock";
import { cancelSite } from "../src/sim/economy";
import { isWalkable } from "../src/sim/grid";
import { emit } from "../src/sim/money";
import { houseCost, houseError, landGround, openFarms, orderHouse } from "../src/sim/quarters";
import { captureState, restoreState, validateState } from "../src/sim/save";
import { hurry, setup } from "./povoado-apoio";

const founded = (coins = 500) => {
  const s = setup(3);
  s.found();
  emit(s.state.money, 1, "heroi", coins, "moedas de fora");
  return s;
};
const made = (s: ReturnType<typeof setup>, reason: string) => s.state.ledger.filter((e) => e.reason === reason).reduce((n, e) => n + e.amount, 0);

describe("Vau habitado", () => {
  it("cada quarteirão de roça vira uma lavoura à parte, que só existe depois de pronta", () => {
    const s = founded();
    expect(s.state.fields!["roca_q2"]).toBeUndefined();
    hurry(s, "q2", "roca");
    expect(openFarms(s.context, s.state)).toEqual(["roca_q2"]);
    const place = s.data.places.find((p) => p.id === "roca_q2")!;
    expect(s.state.fields!["roca_q2"]).toHaveLength(place.w * place.d);
    expect(isWalkable(s.grid, Math.floor(place.access.x), Math.floor(place.access.z))).toBe(true);
    // Lavrado é só onde há canteiro.
    const { land } = s.data;
    expect(landGround(land!, s.state, s.valley.ground).filter((g, n) => g === "field" && s.valley.ground[n] !== "field")).toHaveLength(place.w * place.d);
    expect(s.state.owners["roca_q2"]).toBe("davi");
  });

  it("a casa é paga, erguida com material e traz uma pessoa pela estrada; duas por quarteirão", () => {
    const s = founded();
    expect(houseError(s.context, s.state, "q1")).toMatch(/casas/);
    hurry(s, "q1", "moradia");
    expect(orderHouse(s.context, s.state, [], "q1")).toBeNull();
    expect(orderHouse(s.context, s.state, [], "q1")).toBeNull();
    expect(houseError(s.context, s.state, "q1")).toMatch(/Não cabe/);
    const homes = () => s.state.sites.filter((o) => o.blueprint === "casinha");
    for (let d = 0; d < 40 && !homes().every((o) => o.resident); d++) s.run(TICKS_PER_DAY / 4);
    expect(homes().map((o) => o.resident).sort()).toEqual([FAMILIES[0]!.id, FAMILIES[1]!.id]);
    const celeste = s.game.world.villagers.find((v) => v.id === "celeste")!;
    expect(celeste.away).toBeUndefined();
    expect(celeste.home!.z).toBe(homes().find((o) => o.resident === "celeste")!.z + 2.5);
    // De noite, está à porta da própria casa.
    while (s.game.world.tick % TICKS_PER_DAY !== 0) s.run(1);
    s.run(TICKS_PER_DAY * 0.7);
    expect(Math.hypot(celeste.x - celeste.home!.x, celeste.z - celeste.home!.z)).toBeLessThan(0.5);
    s.conserved();
    const saved = captureState(s.game);
    expect(validateState(s.game, saved)).toBeNull();
    const other = setup();
    restoreState(other.game, saved);
    expect(captureState(other.game)).toEqual(saved);
    const broken = structuredClone(saved);
    broken.economy!.fields!["roca_q5"] = [{ stage: "restolho", grown: 0 }];
    expect(validateState(s.game, broken)).not.toBeNull();
  }, 60000);

  it("sem moedas não há casa, e o lote de uma obra cancelada só volta quando esvazia", () => {
    const s = founded(90);
    hurry(s, "q1", "moradia");
    s.state.money.balances["heroi"] = houseCost(s.context) - 1;
    expect(houseError(s.context, s.state, "q1")).toMatch(/Faltam moedas/);
    s.state.money.balances["heroi"] = 200;
    expect(orderHouse(s.context, s.state, [], "q1")).toBeNull();
    const site = s.state.sites.find((o) => o.blueprint === "casinha")!;
    site.delivered = { tabua: 1 };
    cancelSite(s.context, s.state, s.game.world, site.id);
    expect(orderHouse(s.context, s.state, [], "q1")).toBeNull();
    const lots = s.state.sites.filter((o) => o.blueprint === "casinha").map((o) => o.x);
    expect(new Set(lots).size).toBe(lots.length);
  });

  it("com roça e padeira, o Vau faz o próprio pão", () => {
    const s = founded();
    s.run(2 * TICKS_PER_DAY);
    expect(made(s, "produção: Assar pão no forno do Vau")).toBe(0);
    hurry(s, "q2", "roca");
    hurry(s, "q1", "moradia");
    orderHouse(s.context, s.state, [], "q1");
    orderHouse(s.context, s.state, [], "q1");
    let bread = 0;
    for (let d = 0; d < 12 && !bread; d++) {
      s.run(TICKS_PER_DAY);
      bread = made(s, "produção: Assar pão no forno do Vau");
    }
    expect(bread).toBeGreaterThan(0);
    s.conserved();
  }, 60000);
});
