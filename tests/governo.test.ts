import { describe, expect, it } from "vitest";
import { RULE } from "../src/content/governo";
import { TICKS_PER_DAY } from "../src/sim/clock";
import { totalOf } from "../src/sim/economy";
import { balanceOf, moneyError, pay } from "../src/sim/money";
import { campaign, feast, judge, orderWork, run, toggleLaw, toggleService } from "../src/sim/rule";
import { atlasOf, hasPact, landsOf, pactTargets, signPact } from "../src/sim/expedition";
import { captureState, validateState } from "../src/sim/save";
import { setup } from "./povoado-apoio";

const elected = () => {
  const s = setup();
  expect(run(s.context, s.state, s.game.world, false)).toMatch(/apoios/);
  for (const id of ["bento", "dora", "lia"]) (s.state.person!.relations ??= {})[id] = { trust: 40, dating: false, lastTalk: 0 } as never;
  expect(run(s.context, s.state, s.game.world, false)).toBeNull();
  return s;
};
const recorded = (s: ReturnType<typeof elected>, item: string) => s.state.ledger.filter((e) => e.item === item).reduce((n, e) => n + e.amount, 0);

describe("herói governante", () => {
  it("cobra imposto, compra para os serviços e as contas e o material fecham", () => {
    const s = elected();
    for (const id of Object.keys(RULE.services)) toggleService(s.state, id);
    s.run(10 * TICKS_PER_DAY);
    const coins = s.state.money.ledger.filter((t) => t.reason === "imposto").reduce((n, t) => n + t.amount, 0);
    expect(coins).toBeGreaterThan(0);
    expect(s.state.ledger.some((e) => e.reason === "consumo: lampiões nas ruas")).toBe(true);
    expect(moneyError(s.state.money, Object.keys(s.state.money.balances))).toBeNull();
    for (const item of ["tora", "pao", "tabua"]) expect(totalOf(s.state, item), item).toBe(recorded(s, item));
    expect(validateState(s.game, captureState(s.game))).toBeNull();
  });

  it("quem cobra muito e embolsa muito perde o cargo na avaliação", () => {
    const s = elected();
    s.state.rule!.tax = 2;
    s.state.rule!.stipend = 2;
    s.run((RULE.term + 1) * TICKS_PER_DAY);
    expect(s.state.rule).toBeUndefined();
    expect(s.state.journal!.some((n) => n.text.includes("não quis você"))).toBe(true);
  });

  it("sem abusos o mandato é renovado, e o salário sai do cofre para o herói", () => {
    const s = elected();
    s.state.rule!.tax = 0;
    toggleService(s.state, "sopa");
    const before = s.state.rule!.review;
    s.run((RULE.term + 1) * TICKS_PER_DAY);
    expect(s.state.rule!.review).toBeGreaterThan(before);
    s.state.rule!.stipend = 1;
    const hero = balanceOf(s.state.money, "heroi");
    s.run(TICKS_PER_DAY);
    expect(balanceOf(s.state.money, "heroi")).toBeGreaterThanOrEqual(hero);
  });

  it("a festa paga a estalagem e não se repete logo em seguida", () => {
    const s = elected();
    const inn = balanceOf(s.state.money, "estalagem");
    expect(feast(s.context, s.state, s.game.world)).toBeNull();
    expect(balanceOf(s.state.money, "estalagem")).toBe(inn + RULE.feast.cost);
    expect(feast(s.context, s.state, s.game.world)).toMatch(/última festa/);
  });
});

describe("fechar o governo", () => {
  const treasury = (s: ReturnType<typeof elected>) => s.context.data.money.treasury;

  it("a obra consome material de verdade, fica pronta e as contas fecham", () => {
    const s = elected();
    s.state.money.balances[treasury(s)] = 500;
    expect(orderWork(s.state, "praca")).toBeNull();
    expect(orderWork(s.state, "praca")).toMatch(/já/);
    s.run(30 * TICKS_PER_DAY);
    expect(s.state.works!.praca!.done).toBe(true);
    expect(s.state.works!.praca!.bought).toEqual(RULE.works.praca!.cost);
    for (const item of ["tabua", "ferramenta"]) expect(totalOf(s.state, item), item).toBe(recorded(s, item));
  });

  it("aparecem casos, a multa vai para o cofre e a sentença muda a opinião", () => {
    const s = elected();
    s.run((RULE.docket + 1) * TICKS_PER_DAY);
    const open = s.state.rule!.case!;
    expect(open).toBeDefined();
    const accounts = Object.entries(s.state.money.balances).sort((a, b) => b[1] - a[1]);
    const rich = accounts.find(([id]) => id !== open.who)![0];
    expect(pay(s.state.money, 1, rich, open.who, Math.min(10, balanceOf(s.state.money, rich)), "teste")).toBe(true);
    const choice = RULE.cases[open.kind]!.choices.multar!;
    const fine = Math.min(choice.fine, balanceOf(s.state.money, open.who));
    expect(fine).toBeGreaterThan(0);
    const before = balanceOf(s.state.money, treasury(s));
    expect(judge(s.context, s.state, s.game.world, "multar")).toBeNull();
    expect(balanceOf(s.state.money, treasury(s))).toBe(before + fine);
    expect(s.state.rule!.case).toBeUndefined();
    expect(judge(s.context, s.state, s.game.world, "multar")).toMatch(/julgar/);
    expect(validateState(s.game, captureState(s.game))).toBeNull();
  });

  it("depois da renovação surge um rival, e a campanha enfraquece a disputa", () => {
    const s = elected();
    s.state.rule!.tax = 0;
    toggleService(s.state, "sopa");
    toggleLaw(s.state, "feira");
    s.run((RULE.term + 1) * TICKS_PER_DAY);
    const rival = s.state.rule!.rival!;
    const appeal = rival.appeal;
    s.state.money.balances.heroi = 20;
    expect(campaign(s.context, s.state, s.game.world)).toBeNull();
    expect(rival.appeal).toBe(appeal - RULE.rival.cut);
    expect(campaign(s.context, s.state, s.game.world)).toMatch(/já fez/);
    s.state.rule!.rival!.appeal = 101;
    s.run((RULE.term + 1) * TICKS_PER_DAY);
    expect(s.state.rule).toBeUndefined();
    expect(s.state.journal!.some((n) => n.text.includes("venceu a disputa"))).toBe(true);
  });

  it("o acordo vale enquanto o governante que assinou estiver no poder", () => {
    const s = elected();
    const atlas = atlasOf(s.state);
    s.run(TICKS_PER_DAY);
    const land = landsOf(atlas).find((l) => atlas.civ!.cities[l.id])!;
    atlas.known[land.id] = { days: land.days, day: 1, visited: true, kind: land.kind } as never;
    atlas.civ!.cities[land.id]!.war = undefined;
    expect(pactTargets(atlas).map((l) => l.id)).toContain(land.id);
    s.state.money.balances[treasury(s)] = RULE.pact;
    expect(signPact(s.state, s.game.world, treasury(s), land.id)).toBeNull();
    expect(hasPact(atlas, land.id)).toBe(true);
    atlas.civ!.cities[land.id]!.ruler = { ...atlas.civ!.cities[land.id]!.ruler, name: "Outro" };
    expect(hasPact(atlas, land.id)).toBe(false);
  });
});
