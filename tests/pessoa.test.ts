import { describe, expect, it } from "vitest";
import { ADVENTURE } from "../src/content/aventura";
import { PERSON } from "../src/content/pessoa";
import { TICKS_PER_DAY } from "../src/sim/clock";
import { HERO_ACCOUNT } from "../src/sim/economy";
import { balanceOf, pay } from "../src/sim/money";
import { bodyOf, chooseOrigin, spendPoint, startWork, workOffer } from "../src/sim/person";
import { captureState, restoreState, validateState } from "../src/sim/save";
import { setup } from "./povoado-apoio";

describe("o herói como pessoa", () => {
  it("duas origens começam com posses e ofícios diferentes, e só se escolhe uma vez", () => {
    const a = setup();
    const b = setup();
    expect(chooseOrigin(PERSON, a.state, a.game.world, "ferreiro")).toBe(true);
    expect(chooseOrigin(PERSON, b.state, b.game.world, "mercador")).toBe(true);
    expect(chooseOrigin(PERSON, b.state, b.game.world, "campones")).toBe(false);
    expect(balanceOf(a.state.money, HERO_ACCOUNT)).not.toBe(balanceOf(b.state.money, HERO_ACCOUNT));
    expect(a.state.person!.skills["ferraria"]).toBe(20);
    expect(b.state.person!.skills["ferraria"]).toBeUndefined();
  });

  it("os pontos acabam e mudam o corpo", () => {
    const s = setup();
    const person = s.state.person!;
    const before = bodyOf(person, ADVENTURE.hero.hp);
    while (spendPoint(PERSON, person, "vitalidade"));
    expect(person.points).toBe(0);
    expect(bodyOf(person, ADVENTURE.hero.hp).maxHp).toBeGreaterThan(before.maxHp);
  });

  it("trabalhar rende salário, material e habilidade; praticar deixa mais rápido", () => {
    const s = setup();
    const place = s.data.places.find((p) => p.id === "roca")!;
    const hero = { ...place.access };
    s.state.heroAt = hero;
    // Sem vizinhos, para ninguém ocupar a roça antes do herói.
    for (const v of s.game.world.villagers) v.away = true;
    const spend = () => {
      expect(startWork(s.context, s.state, s.game.world, hero, "roca")).toBeNull();
      let ticks = 0;
      while (s.state.person!.work) {
        s.run(1);
        ticks++;
      }
      return ticks;
    };
    const first = spend();
    expect(balanceOf(s.state.money, HERO_ACCOUNT)).toBe(2);
    expect(s.state.stock["roca"]!["trigo"]).toBeGreaterThan(0);
    const skill = s.state.person!.skills["lavoura"]!;
    expect(skill).toBeGreaterThan(0);
    s.state.person!.skills["lavoura"] = 80;
    expect(spend()).toBeLessThan(first);
  });

  it("longe do lugar não dá para trabalhar", () => {
    const s = setup();
    expect(workOffer(s.context, s.state, s.game.world, { x: 1, z: 1 }, "roca")).toBe("Chegue mais perto para trabalhar");
  });

  it("come sozinho se tem moedas; sem comer, perde vida máxima", () => {
    const s = setup();
    s.state.heroAt = { ...s.game.hero };
    s.run(4 * TICKS_PER_DAY);
    const person = s.state.person!;
    expect(person.hunger).toBeGreaterThan(1);
    const weak = bodyOf(person, ADVENTURE.hero.hp).maxHp;
    pay(s.state.money, 1, "recompensa", HERO_ACCOUNT, 25, "missão");
    s.run(3 * TICKS_PER_DAY);
    expect(person.hunger).toBe(0);
    expect(bodyOf(person, ADVENTURE.hero.hp).maxHp).toBeGreaterThan(weak);
  });

  it("a pessoa se salva e continua igual", () => {
    const a = setup();
    chooseOrigin(PERSON, a.state, a.game.world, "campones");
    a.run(500);
    const snapshot = captureState(a.game);
    const b = setup();
    expect(validateState(b.game, snapshot)).toBeNull();
    restoreState(b.game, snapshot);
    expect(b.state.person).toEqual(a.state.person);
  });
});
