import { describe, expect, it } from "vitest";
import { LIFE } from "../src/content/vida";
import { PERSON } from "../src/content/pessoa";
import { ADVENTURE } from "../src/content/aventura";
import { createAdventure } from "../src/sim/adventure";
import { TICKS_PER_DAY } from "../src/sim/clock";
import { canDo, HERO_ACCOUNT, tradesOf } from "../src/sim/economy";
import { childOf, growUp, passAway, related, yearsOf } from "../src/sim/family";
import { becomeSomeone, heirs, takeKept, tickLife } from "../src/sim/life";
import { balanceOf } from "../src/sim/money";
import { nameIn } from "../src/sim/names";
import { face, isStrong, nerve, scare, shape } from "../src/sim/nature";
import { chooseChildhood } from "../src/sim/person";
import { newRealm } from "../src/sim/realm";
import { captureState, validateState } from "../src/sim/save";
import { canAskOut, relationOf, separate, spouseOf } from "../src/sim/social";
import { perish } from "../src/sim/survival";
import { practiceFor, ranksOf } from "../src/sim/battle";
import { setup } from "./povoado-apoio";

const YEAR = PERSON.daysPerYear;
type S = ReturnType<typeof setup>;
const at = (s: S, day: number) => (s.game.world.tick = (day - 1) * TICKS_PER_DAY);
const who = (s: S, id: string) => s.game.world.villagers.find((v) => v.id === id)!;
const coins = (s: S) => Object.values(s.state.money.balances).reduce((a, b) => a + b, 0);
/** Um filho do herói com Lia, já com idade de sair de casa. */
const raise = (s: S, parents: [string, string] = [HERO_ACCOUNT, "lia"]) => {
  at(s, LIFE.adult * YEAR + 2);
  (s.state.children ??= []).push({ name: "Bia", parents, born: 1, attributes: { forca: 70 } });
  growUp(s.context, s.state, s.game.world, { state: 3 });
  return s.state.children.at(-1)!;
};
const valid = (s: S) => validateState(setup().game, captureState(s.game));

describe("família e legado", () => {
  it("um filho cresce, mora na vila, tem ofício e pode ser o próximo protagonista", () => {
    const s = setup();
    const total = coins(s);
    const child = raise(s);
    const slot = child.slot!;
    expect(who(s, slot).away).toBeUndefined();
    expect(s.state.names![slot]).toBe("Bia");
    expect(["estalajadeiro", "lavrador"]).toContain(tradesOf(s.data, s.state, slot)[0]);
    expect(canDo(s.data, s.state, slot, tradesOf(s.data, s.state, slot)[0]!, false)).toBe(true);
    expect(yearsOf(s.context, s.state, slot, LIFE.adult * YEAR + 2)).toBe(18);
    expect(heirs(s.context, s.state, s.game.world)[0]).toBe(slot);
    expect(coins(s)).toBe(total);
    s.run(TICKS_PER_DAY);
    expect(valid(s)).toBeNull();
    becomeSomeone(s.context, s.state, s.game.world, s.game.hero, slot);
    expect(s.state.person).toMatchObject({ name: "Bia", born: 1 });
    expect(s.state.person!.attributes["forca"]).toBe(70);
    // Continua filha de quem era e com o mesmo cabelo; a vaga na vila fica livre para outra pessoa.
    expect(childOf(s.state, slot)).toBeUndefined();
    expect(childOf(s.state, HERO_ACCOUNT)!.name).toBe("Bia");
    expect(related(s.state, HERO_ACCOUNT, "lia")).toBe(true);
    expect(s.state.hair).toEqual({ [HERO_ACCOUNT]: HERO_ACCOUNT });
    // Ao passar para outra pessoa, ela segue na vila, filha dos mesmos pais.
    becomeSomeone(s.context, s.state, s.game.world, s.game.hero, "lia");
    expect(s.state.person!.name).toBe("Lia");
    expect(childOf(s.state, HERO_ACCOUNT)).toBeUndefined();
    expect(s.state.children!.filter((c) => c.name === "Bia" && c.slot === "veterano2" && c.parents.includes(HERO_ACCOUNT))).toHaveLength(1);
    expect(s.state.hair).toEqual({ veterano2: HERO_ACCOUNT });
    expect(valid(s)).toBeNull();
    expect(valid(s)).toBeNull();
  });

  it("menor de idade não sai de casa, e parentes não namoram", () => {
    const s = setup();
    at(s, 10 * YEAR);
    s.state.children = [{ name: "Gil", parents: [HERO_ACCOUNT, "lia"], born: 1 }];
    growUp(s.context, s.state, s.game.world, { state: 1 });
    expect(s.state.children[0]!.slot).toBeUndefined();
    s.state.children = [];
    const [a, b] = [raise(s).slot!, raise(s).slot!];
    expect(related(s.state, a, b)).toBe(true);
    expect(related(s.state, a, "lia")).toBe(true);
    expect(related(s.state, a, "nilo")).toBe(false);
    relationOf(s.state, a).trust = 100;
    expect(canAskOut(s.data.social!, s.state, a, 600)).toBe(false);
  });

  it("quem morre de velhice deixa bens à família, e o ofício não fica vago", () => {
    const s = setup();
    s.state.couples = [{ a: "tome", b: "dora", day: 1 }];
    at(s, 20 * YEAR);
    const total = coins(s);
    const had = balanceOf(s.state.money, "tome") + balanceOf(s.state.money, "dora");
    const owned = Object.keys(s.state.owners).filter((p) => s.state.owners[p] === "tome");
    passAway(s.context, s.state, s.game.world, who(s, "tome"), { state: 5 });
    expect(who(s, "tome").away).toBe(true);
    expect(balanceOf(s.state.money, "dora")).toBe(had);
    for (const p of owned) expect(s.state.owners[p]).toBe("dora");
    for (const t of ["ferreiro", "construtor"]) expect(s.game.world.villagers.some((v) => !v.away && canDo(s.data, s.state, v.id, t, false)), t).toBe(true);
    // Só entra dinheiro com quem chega, e fica registrado.
    expect(coins(s)).toBe(total + LIFE.newcomerCoins);
    expect(s.state.couples).toEqual([]);
    s.run(TICKS_PER_DAY);
    s.conserved();
    expect(valid(s)).toBeNull();
  });

  it("em cem anos a vila renova a gente sem perder ofício nem travar", () => {
    const s = setup();
    for (let d = 2; d < 100 * YEAR; d++) {
      at(s, d);
      tickLife(s.context, s.state, s.game.world);
      const names = s.game.world.villagers.filter((v) => !v.away).map((v) => nameIn(s.context, s.state, v.id));
      if (new Set(names).size !== names.length) throw new Error(`nomes repetidos: ${names.join()}`);
    }
    const here = s.game.world.villagers.filter((v) => !v.away);
    expect(s.state.gone!.length).toBeGreaterThan(3);
    expect(here.length).toBeGreaterThanOrEqual(4);
    for (const t of LIFE.trades) expect(here.some((v) => canDo(s.data, s.state, v.id, t, false)), t).toBe(true);
    expect(valid(s)).toBeNull();
    // Sem vida única, o protagonista não morre.
    expect(s.state.person!.dead).toBeUndefined();
  });

  it("a vida só termina na partida de vida única, e só para quem cai já ferido", () => {
    const s = setup();
    const adventure = createAdventure(ADVENTURE, 1);
    adventure.hurt = 5;
    expect(perish(s.state, adventure, 3)).toBe(false);
    s.state.mortal = true;
    expect(perish(s.state, adventure, 8)).toBe(false);
    expect(perish(s.state, adventure, 3)).toBe(true);
    expect(s.state.person!.dead).toBe(3);
  });

  it("em vida, sacola e equipamento ficam com quem era; na morte passam adiante; a prática nunca", () => {
    const run = (dead: boolean) => {
      const s = setup();
      const arts = { golpe: practiceFor(9), vigor: practiceFor(9), tecnica: practiceFor(9) };
      s.state.realm = { ...newRealm(1), bag: { couro: 2 }, gear: { arma: "faca_trilha" }, arts };
      if (dead) s.state.person!.dead = 1;
      becomeSomeone(s.context, s.state, s.game.world, s.game.hero, "lia");
      expect(ranksOf(s.state.realm).golpe).toBe(1);
      expect(valid(s)).toBeNull();
      return s;
    };
    const alive = run(false);
    expect([alive.state.realm!.bag, alive.state.realm!.gear]).toEqual([{}, {}]);
    expect(takeKept(alive.state, "veterano1")).toBe(true);
    expect(alive.state.realm!.bag).toEqual({ couro: 2, faca_trilha: 1 });
    expect(takeKept(alive.state, "veterano1")).toBe(false);
    expect(run(true).state.realm!.gear).toEqual({ arma: "faca_trilha" });
  });

  it("ao trocar de vida, par e filhos acompanham quem os tem", () => {
    const s = setup();
    s.state.couples = [{ a: "lia", b: "nilo", day: 1 }];
    s.state.children = [{ name: "Ivo", parents: ["lia", "nilo"], born: 1 }, { name: "Mel", parents: [HERO_ACCOUNT, "dora"], born: 1 }];
    becomeSomeone(s.context, s.state, s.game.world, s.game.hero, "lia");
    expect(spouseOf(s.state)).toBe("nilo");
    expect(s.state.children.map((c) => c.parents)).toEqual([[HERO_ACCOUNT, "nilo"], ["veterano1", "dora"]]);
    expect(s.state.wears).toEqual({ veterano1: HERO_ACCOUNT, heroi: "lia" });
  });

  it("separar-se desfaz o casamento e custa confiança", () => {
    const s = setup();
    Object.assign(relationOf(s.state, "lia"), { trust: 90, married: true, dating: 1 });
    separate(s.state, s.game.world, "lia");
    expect(spouseOf(s.state)).toBeNull();
    expect(relationOf(s.state, "lia").trust).toBe(55);
  });

  it("a personalidade muda com os atos, e vencer onde caiu cura o medo", () => {
    const { person } = setup().state;
    expect(chooseChildhood(PERSON, person!, "rio")).toBe(true);
    expect(chooseChildhood(PERSON, person!, "aposta")).toBe(false);
    scare(person, "neve");
    expect([nerve(person, "neve"), nerve(person, "costa")]).toEqual([-1, 0]);
    expect(face(person, "neve")).toBe(true);
    for (let n = 0; n < 5; n++) shape(person, "coragem", 3);
    expect(isStrong(person, "coragem")).toBe(true);
    expect(nerve(person, "neve")).toBe(1);
  });
});
