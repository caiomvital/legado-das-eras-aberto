import { describe, expect, it } from "vitest";
import { FAMILIES } from "../src/content/colonos";
import { STEWARD, TEAMS } from "../src/content/equipes";
import { RULE } from "../src/content/governo";
import { TICKS_PER_DAY } from "../src/sim/clock";
import { childOf, passAway, yearsOf } from "../src/sim/family";
import { tickLife } from "../src/sim/life";
import { balanceOf, emit, moneyError } from "../src/sim/money";
import { nameIn } from "../src/sim/names";
import { run } from "../src/sim/rule";
import { captureState, validateState } from "../src/sim/save";
import { appointSteward, dismissSteward, stewardDay, stewards } from "../src/sim/steward";
import { missionChance, ready, recruit, send, targets, tickTeams } from "../src/sim/teams";
import { setup } from "./povoado-apoio";

const rich = (seed = 1) => {
  const s = setup(seed);
  emit(s.state.money, 1, "heroi", 400, "teste");
  return s;
};
type S = ReturnType<typeof setup>;
const go = (s: S) => ({ hire: () => recruit(s.context, s.state, s.game.world), send: (id: string) => send(s.context, s.state, s.game.world, id) });
/** Só o calendário anda: a vila não importa aqui. */
const wait = (s: S, days: number) => {
  for (let d = 0; d < days; d++) {
    s.game.world.tick += TICKS_PER_DAY;
    tickTeams(s.state, s.game.world);
  }
};
const elected = () => {
  const s = rich();
  for (const id of ["bento", "dora", "lia"]) (s.state.person!.relations ??= {})[id] = { trust: 40, dating: false, lastTalk: 0 } as never;
  expect(run(s.context, s.state, s.game.world, false)).toBeNull();
  return s;
};

describe("mandar equipes", () => {
  it("contrata, parte pagando, volta no prazo e o que achou é do herói", () => {
    const s = rich(), { hire, send } = go(s);
    expect(send("campo_planicie")).toMatch(/Ninguém/);
    for (let n = 0; n < 3; n++) expect(hire()).toBeNull();
    const before = balanceOf(s.state.money, "heroi"), inn = balanceOf(s.state.money, "estalagem");
    expect(send("campo_neve")).toMatch(/não vai/);
    expect(send("campo_planicie")).toBeNull();
    expect(balanceOf(s.state.money, "heroi")).toBeLessThan(before);
    expect(balanceOf(s.state.money, "estalagem")).toBeGreaterThan(inn);
    expect(ready(s.state, 1)).toHaveLength(0);
    expect(validateState(s.game, captureState(s.game))).toBeNull();
    const back = s.state.teams!.out[0]!.back;
    wait(s, back - 2);
    expect(s.state.teams!.out).toHaveLength(1);
    wait(s, 1);
    expect(s.state.teams!.out).toHaveLength(0);
    expect(s.state.journal!.some((n) => n.source === "Equipe" && /Trigo-Bravo/.test(n.text))).toBe(true);
    expect(moneyError(s.state.money, Object.keys(s.state.money.balances))).toBeNull();
  });

  it("em muitas saídas há vitória, ferido e perda; o chefe continua à espera do herói", () => {
    const s = rich(), { hire, send } = go(s);
    emit(s.state.money, 1, "heroi", 5000, "teste");
    for (let n = 0; n < 120; n++) {
      hire();
      const day = 1 + Math.floor(s.game.world.tick / TICKS_PER_DAY);
      const list = targets(s.state, day);
      if (list.length) send(list[list.length - 1]!.id);
      wait(s, 3);
    }
    const teams = s.state.teams!, text = s.state.journal!.map((n) => n.text).join(" ");
    expect(text).toMatch(/trouxe \d+ moedas/);
    expect(teams.lost.length).toBeGreaterThan(0);
    expect(Math.max(...teams.band.map((f) => f.level))).toBeGreaterThan(2);
    expect(Object.keys(s.state.realm!.bag).length).toBeGreaterThan(2);
    expect(Object.values(s.state.realm!.fields).every((f) => !f.conquered)).toBe(true);
    expect(validateState(s.game, captureState(s.game))).toBeNull();
  });

  it("mais gente e mais experiência baixam o risco; quem governa paga com o cofre", () => {
    const s = elected(), { hire } = go(s);
    for (let n = 0; n < TEAMS.team; n++) {
      emit(s.state.money, 1, "vila", TEAMS.sign, "teste");
      const mine = balanceOf(s.state.money, "heroi");
      expect(hire()).toBeNull();
      expect(balanceOf(s.state.money, "heroi")).toBe(mine);
    }
    const [plain] = targets(s.state, 1), team = ready(s.state, 1);
    expect(missionChance(team, plain!)).toBeGreaterThan(missionChance(team.slice(0, 1), plain!));
    expect(missionChance(team.map((f) => ({ ...f, level: 4 })), plain!)).toBeGreaterThan(missionChance(team, plain!));
  });
});

describe("delegar a vila", () => {
  it("só um amigo aceita; ele julga, regula o imposto e escreve, e o herói pode reassumir", () => {
    const s = elected();
    expect(appointSteward(s.context, s.state, s.game.world, "rosa")).toMatch(/amigo/);
    expect(stewards(s.context, s.state, s.game.world).sort()).toEqual(["bento", "dora", "lia"]);
    expect(appointSteward(s.context, s.state, s.game.world, "dora")).toBeNull();
    s.state.rule!.case = { kind: "briga", who: "bento" };
    s.state.rule!.tax = 2;
    emit(s.state.money, 1, "vila", 200, "teste");
    for (let d = 0; d <= STEWARD.letter; d++) {
      stewardDay(s.context, s.state, s.game.world);
      s.game.world.tick += TICKS_PER_DAY;
    }
    expect(s.state.rule!.case).toBeUndefined();
    expect(s.state.rule!.tax).toBe(1);
    expect(Object.keys(s.state.works ?? {})).toHaveLength(1);
    expect(s.state.journal!.some((n) => n.source === "Carta do regente")).toBe(true);
    expect(validateState(s.game, captureState(s.game))).toBeNull();
    dismissSteward(s.state);
    expect(s.state.rule!.steward).toBeUndefined();
  });

  it("há regente zeloso e regente que gasta sem recibo, e o caixa fecha nos dois", () => {
    const seen = new Set<boolean>();
    const s = elected();
    for (let n = 0; n < 40 && seen.size < 2; n++) {
      s.game.world.tick += TICKS_PER_DAY;
      appointSteward(s.context, s.state, s.game.world, "lia");
      const { careful } = s.state.rule!.steward!;
      if (seen.has(careful)) continue;
      seen.add(careful);
      emit(s.state.money, 1, "vila", 100, "teste");
      stewardDay(s.context, s.state, s.game.world);
      const day = 1 + Math.floor(s.game.world.tick / TICKS_PER_DAY);
      expect(s.state.money.ledger.some((t) => t.day >= day && t.reason === "despesas sem recibo")).toBe(!careful);
      expect(moneyError(s.state.money, Object.keys(s.state.money.balances))).toBeNull();
    }
    expect(seen.size).toBe(2);
  });

  it("com regente, a vila atravessa uma avaliação sem o herói", () => {
    const s = elected();
    appointSteward(s.context, s.state, s.game.world, "dora");
    // Avaliação antecipada: o que se confere é passar por ela.
    s.state.rule!.review = 3;
    s.run(3 * TICKS_PER_DAY);
    expect(s.state.rule!.review).toBeGreaterThan(RULE.term);
    expect(validateState(s.game, captureState(s.game))).toBeNull();
  }, 60000);
});

describe("famílias do Vau", () => {
  const rng = { state: 7 };
  const housed = () => {
    const s = rich(3);
    s.found();
    const [a, b] = FAMILIES;
    for (const [n, p] of [a!, b!].entries()) {
      s.state.sites.push({ id: `casa-${n}`, blueprint: "casinha", x: 140 + n * 4, z: 40, delivered: {}, progress: 0, state: "pronta", payer: "heroi", resident: p.id });
      const v = s.game.world.villagers.find((o) => o.id === p.id)!;
      delete v.away;
      v.home = { x: 140.5 + n * 4, z: 42.5 };
      emit(s.state.money, 1, p.id, 30, "teste");
    }
    return { s, a: a!.id, b: b!.id };
  };

  it("filho do Vau cresce e fica; na morte do pai herda a casa e a terra", () => {
    const { s, a, b } = housed();
    const year = s.data.person!.daysPerYear;
    (s.state.children ??= []).push({ name: "Flora", parents: [a, b], born: 1 - 18 * year });
    s.game.world.tick += TICKS_PER_DAY;
    s.state.lifeDay = 1;
    tickLife(s.context, s.state, s.game.world);
    const slot = s.state.children[0]!.slot!;
    expect(FAMILIES.map((f) => f.id)).toContain(slot);
    expect(nameIn(s.context, s.state, slot)).toBe("Flora");
    expect(yearsOf(s.context, s.state, slot, 2)).toBe(18);
    const child = s.game.world.villagers.find((v) => v.id === slot)!;
    const parent = s.game.world.villagers.find((v) => v.id === a)!;
    expect(child.home).toEqual(parent.home);
    s.state.couples = [];
    passAway(s.context, s.state, s.game.world, parent, rng);
    expect(s.state.sites.find((o) => o.id === "casa-0")!.resident).toBe(slot);
    expect(childOf(s.state, slot)).toBeDefined();
    expect(validateState(s.game, captureState(s.game))).toBeNull();
  }, 60000);

  it("sem herdeiros a casa vaga traz outra pessoa, com outro nome; os primeiros colonos também têm sucessor", () => {
    const { s, a } = housed();
    const find = (id: string) => s.game.world.villagers.find((v) => v.id === id)!;
    passAway(s.context, s.state, s.game.world, find(a), rng);
    passAway(s.context, s.state, s.game.world, find("davi"), rng);
    expect(balanceOf(s.state.money, a)).toBe(0);
    s.run(TICKS_PER_DAY + 20);
    expect(find("davi").away).toBeUndefined();
    expect(nameIn(s.context, s.state, "davi")).not.toBe("Davi");
    const house = s.state.sites.find((o) => o.id === "casa-0")!;
    expect(house.resident).toBeDefined();
    expect(nameIn(s.context, s.state, house.resident!)).not.toBe("Celeste");
    expect(validateState(s.game, captureState(s.game))).toBeNull();
  }, 60000);
});
