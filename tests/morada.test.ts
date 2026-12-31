import { describe, expect, it } from "vitest";
import { HOME, INTERIORS } from "../src/content/interiores";
import { TICKS_PER_DAY, timeOfDay } from "../src/sim/clock";
import { cancelSite } from "../src/sim/economy";
import { buyHome, heroHouse, homePrice, inheritsHome, livesIn, lotHouse, orderHome, salePrice, sellHome, setRent, sleepWell, tickHome } from "../src/sim/homes";
import { occupants } from "../src/sim/interior";
import { becomeSomeone } from "../src/sim/life";
import { balanceOf, pay, totalCoins } from "../src/sim/money";
import { passAway } from "../src/sim/family";
import { newRelation } from "../src/sim/social";
import { validateState, captureState } from "../src/sim/save";
import { insideCoins, setup } from "./povoado-apoio";

type S = ReturnType<typeof setup>;
/** Moedas do cofre para quem o teste precisa, sem criar nenhuma. */
const give = (s: S, who: string, n: number) => {
  const { money } = s.state;
  money.balances[who] = (money.balances[who] ?? 0) + n;
  money.ledger.push({ day: 1, from: null, to: who, amount: n, reason: "teste" });
};
const dora = (s: S) => s.game.world.villagers.find((v) => v.id === "dora")!;
/** Casa já erguida, sem esperar a obra. */
function housed() {
  const s = setup();
  give(s, "heroi", 200);
  expect(orderHome(s.context, s.state, s.game.world, [])).toBeNull();
  const house = lotHouse(s.state)!;
  house.state = "pronta";
  tickHome(s.context, s.state, s.game.world, true);
  return { ...s, house };
}
const marry = (s: S, id: string) => { (s.state.person!.relations ??= {})[id] = { ...newRelation(90), married: true }; };

describe("casa própria", () => {
  it("terreno, material e pedreiro são pagos de verdade, e a obra termina", () => {
    const s = setup(), price = homePrice(s.context);
    expect(orderHome(s.context, s.state, s.game.world, [])).toContain("Faltam moedas");
    give(s, "heroi", price);
    const coins = insideCoins(s.state.money), vila = balanceOf(s.state.money, "vila");
    expect(orderHome(s.context, s.state, s.game.world, [])).toBeNull();
    expect(balanceOf(s.state.money, "vila")).toBe(vila + 14);
    expect(orderHome(s.context, s.state, s.game.world, [])).toContain("dono");
    for (let n = 0; n < 6 * TICKS_PER_DAY && !heroHouse(s.state); n++) s.run(1);
    expect(heroHouse(s.state)).toBeDefined();
    expect(livesIn(s.state)).toBe(true);
    expect(insideCoins(s.state.money)).toBe(coins);
    s.conserved();
    expect(validateState(s.game, captureState(s.game))).toBeNull();
  }, 60_000);

  it("desistir da obra devolve o terreno e libera o lote", () => {
    const s = setup();
    give(s, "heroi", 100);
    orderHome(s.context, s.state, s.game.world, []);
    cancelSite(s.context, s.state, s.game.world, lotHouse(s.state)!.id);
    s.run(1);
    expect(balanceOf(s.state.money, "heroi")).toBe(100);
    expect(orderHome(s.context, s.state, s.game.world, [])).toBeNull();
  });

  it("alugada: o inquilino muda para lá, paga por semana e sai se não puder", () => {
    const s = housed(), total = totalCoins(s.state.money);
    expect(setRent(s.context, s.state, s.game.world, true)).toBeNull();
    expect(s.house.deed.tenant).toBeUndefined();
    give(s, "dora", 60);
    const before = balanceOf(s.state.money, "heroi");
    tickHome(s.context, s.state, s.game.world, true);
    expect(s.house.deed.tenant).toBe("dora");
    expect(dora(s).home).toEqual(s.house.at);
    expect(livesIn(s.state)).toBe(false);
    s.game.world.tick += 7 * TICKS_PER_DAY;
    tickHome(s.context, s.state, s.game.world, true);
    expect(balanceOf(s.state.money, "heroi")).toBe(before + 8);
    const { day } = timeOfDay(s.game.world.tick);
    pay(s.state.money, day, "dora", "vila", balanceOf(s.state.money, "dora"), "teste");
    for (let n = 0; n < 2; n++) {
      s.game.world.tick += 7 * TICKS_PER_DAY;
      tickHome(s.context, s.state, s.game.world, true);
    }
    expect(s.house.deed.tenant).toBeUndefined();
    expect(dora(s).home).toBeUndefined();
    expect(totalCoins(s.state.money)).toBe(total + 60);
  });

  it("vendida: quem compra paga e se muda; dá para comprar de volta", () => {
    const s = housed();
    give(s, "dora", 200);
    const before = balanceOf(s.state.money, "heroi"), total = totalCoins(s.state.money);
    expect(sellHome(s.context, s.state, s.game.world)).toBeNull();
    expect(s.house.deed.owner).toBe("dora");
    expect(balanceOf(s.state.money, "heroi")).toBe(before + salePrice(s.context));
    expect(dora(s).home).toEqual(s.house.at);
    give(s, "heroi", 200);
    expect(buyHome(s.context, s.state, s.game.world)).toBeNull();
    expect(livesIn(s.state)).toBe(true);
    expect(dora(s).home).toBeUndefined();
    expect(totalCoins(s.state.money)).toBe(total + 200);
  });

  it("na morte fica com a família; sem ela, com a vila", () => {
    for (const family of [true, false]) {
      const s = housed();
      if (family) marry(s, "dora");
      s.state.person!.dead = 1;
      expect(inheritsHome(s.state, "dora")).toBe(family);
      expect(becomeSomeone(s.context, s.state, s.game.world, s.game.hero, "dora")).not.toBeNull();
      expect(s.house.deed.owner).toBe(family ? "heroi" : "vila");
      expect(validateState(s.game, captureState(s.game))).toBeNull();
    }
  });

  it("quem continua a vida como um estranho deixa a casa para a viúva", () => {
    const s = housed();
    marry(s, "dora");
    s.state.person!.dead = 1;
    becomeSomeone(s.context, s.state, s.game.world, s.game.hero, "nilo");
    expect(s.house.deed.owner).toBe("dora");
    expect(dora(s).home).toEqual(s.house.at);
  });

  it("trocar de protagonista em vida deixa a casa com o antigo", () => {
    const s = housed();
    becomeSomeone(s.context, s.state, s.game.world, s.game.hero, "dora");
    expect(s.house.deed.owner).toBe("veterano1");
  });

  it("dono que morre sem família deixa a casa para a vila", () => {
    const s = housed();
    s.house.deed.owner = "dora";
    s.state.couples = [];
    passAway(s.context, s.state, s.game.world, dora(s), { state: 1 });
    expect(s.house.deed.owner).toBe("vila");
    expect(s.house.deed.moved).toEqual({});
  });

  it("o cônjuge mora junto e aparece dentro da casa", () => {
    const s = housed();
    marry(s, "dora");
    tickHome(s.context, s.state, s.game.world, true);
    expect(dora(s).home).toEqual(s.house.at);
    Object.assign(dora(s), { ...s.house.at, activity: "descansando" });
    expect(occupants(s.context, s.state, s.game.world, s.routines, HOME)).toEqual([{ id: "dora", kind: "mesa" }]);
    expect(INTERIORS[HOME]!.map.spots.some((p) => p.id === "camas")).toBe(true);
  });

  it("dormir na própria cama cura e adianta a ferida", () => {
    const a = { hp: 3, maxHp: 20, hurt: 5 } as Parameters<typeof sleepWell>[0];
    sleepWell(a, 3);
    expect(a).toMatchObject({ hp: 20, hurt: 4 });
  });
});
