import { describe, expect, it } from "vitest";
import { CROWN, ORDERS, type Form } from "../src/content/ordens";
import { RULE } from "../src/content/governo";
import { TICKS_PER_DAY } from "../src/sim/clock";
import { changeForm, claims, crownDay, decide, passCrown, proclaim } from "../src/sim/crown";
import { atlasOf, civOf } from "../src/sim/expedition";
import { inhabited } from "../src/sim/civ";
import { becomeSomeone } from "../src/sim/life";
import { balanceOf, emit, moneyError } from "../src/sim/money";
import { foundOrder, guards, joinOrder, orderAct, orderMood, orderOf, ordersDay, ordersOf } from "../src/sim/orders";
import { run } from "../src/sim/rule";
import { captureState, validateState } from "../src/sim/save";
import { setup } from "./povoado-apoio";

type S = ReturnType<typeof setup>;
const friends = ["bento", "dora", "lia", "rosa"];
const rich = (seed = 1) => {
  const s = setup(seed);
  emit(s.state.money, 1, "heroi", 300, "teste");
  for (const id of friends) (s.state.person!.relations ??= {})[id] = { trust: 45, dating: false, lastTalk: 0 } as never;
  return s;
};
const sound = (s: S) => {
  expect(moneyError(s.state.money, Object.keys(s.state.money.balances))).toBeNull();
  expect(validateState(s.game, captureState(s.game))).toBeNull();
};
/** Só o fechamento do dia: a vila não importa aqui. */
const days = (s: S, n: number, step: (s: S) => void) => {
  for (let d = 0; d < n; d++) {
    s.game.world.tick += TICKS_PER_DAY;
    // Todos comeram: a fome tem os seus próprios testes.
    for (const m of Object.values(s.state.meals)) m.last = 1 + Math.floor(s.game.world.tick / TICKS_PER_DAY);
    step(s);
  }
};
const meet = (s: S) => ordersDay(s.context, s.state, s.game.world);
const reign = (s: S) => crownDay(s.context, s.state, s.game.world);

describe("organizações", () => {
  it("o herói funda com amigos, muda as regras, doa e sai; o caixa sempre fecha", () => {
    const alone = setup();
    expect(foundOrder(alone.context, alone.state, alone.game.world, "guilda")).toMatch(/amigos/);
    const s = rich();
    expect(foundOrder(s.context, s.state, s.game.world, "guilda")).toBeNull();
    const order = orderOf(s.state, "heroi")!;
    expect([order.leader, order.members.length, balanceOf(s.state.money, order.id)]).toEqual(["heroi", 5, ORDERS.founding]);
    expect(foundOrder(s.context, s.state, s.game.world, "fe")).toMatch(/já faz parte/);
    expect(orderAct(s.context, s.state, s.game.world, "porta")).toBeNull();
    expect(order.open).toBe(false);
    expect(orderAct(s.context, s.state, s.game.world, "doar")).toBeNull();
    expect(orderMood(s.state, "bento")).toBe(ORDERS.mood);
    sound(s);
    expect(orderAct(s.context, s.state, s.game.world, "sair")).toBeNull();
    expect(friends).toContain(order.leader);
    expect(joinOrder(s.state, order.id)).toBeNull();
    expect(orderAct(s.context, s.state, s.game.world, "taxa")).toMatch(/lidera/);
    sound(s);
  });

  it("as reuniões cobram, socorrem, erguem a sede e seguem sem o herói", () => {
    const s = rich();
    foundOrder(s.context, s.state, s.game.world, "guilda");
    const order = orderOf(s.state, "heroi")!;
    orderAct(s.context, s.state, s.game.world, "sair");
    for (const id of friends) emit(s.state.money, 1, id, 60, "teste");
    s.state.stock.serraria!.tabua = (s.state.stock.serraria!.tabua ?? 0) + 6;
    s.state.ledger.push({ tick: 0, item: "tabua", amount: 6, reason: "teste" });
    days(s, 35, meet);
    expect(ordersOf(s.state)).toContain(order);
    expect(order.seat).toBeGreaterThan(0);
    expect(s.state.money.ledger.some((t) => t.reason === "contribuição" && t.to === order.id)).toBe(true);
    s.conserved();
    sound(s);
  });

  it("quem lidera some, outro assume; quando sobra um só, acaba e o caixa se divide", () => {
    const s = rich();
    foundOrder(s.context, s.state, s.game.world, "ordem");
    const order = orderOf(s.state, "heroi")!;
    orderAct(s.context, s.state, s.game.world, "sair");
    expect(guards(s.state)).toBe(4);
    const first = order.leader, find = (id: string) => s.game.world.villagers.find((v) => v.id === id)!;
    find(first).away = true;
    days(s, 7, meet);
    expect(order.leader).not.toBe(first);
    expect(order.past.length).toBeGreaterThan(1);
    for (const m of order.members.slice(1)) find(m).away = true;
    days(s, 7, meet);
    expect(s.state.orders!.includes(order)).toBe(false);
    expect(s.state.fallenOrders).toContain(order.name);
    expect(balanceOf(s.state.money, order.id)).toBe(0);
    expect(moneyError(s.state.money, Object.keys(s.state.money.balances))).toBeNull();
  });

  it("rixa com quem lidera racha a organização", () => {
    let split = 0;
    for (let seed = 1; seed <= 12 && !split; seed++) {
      const s = rich(seed);
      foundOrder(s.context, s.state, s.game.world, "fe");
      const order = orderOf(s.state, "heroi")!;
      order.members.push("tome");
      orderAct(s.context, s.state, s.game.world, "sair");
      const foe = order.members.find((m) => m !== order.leader)!;
      s.state.society!.ties[[order.leader, foe].sort().join("|")] = "rixa";
      days(s, 42, meet);
      if (s.state.society!.chronicle.some((h) => h.text.includes("brigou com"))) split++;
      sound(s);
    }
    expect(split).toBe(1);
  });

  it("nascem sozinhas em algumas vilas, e nunca passam do limite", () => {
    let born = 0;
    for (let seed = 1; seed <= 10; seed++) {
      const s = setup(seed), { ties } = s.state.society!;
      for (const [a, b] of [["bento", "dora"], ["bento", "lia"], ["bento", "rosa"], ["dora", "rosa"]]) ties[[a!, b!].sort().join("|")] = "amizade";
      days(s, 84, meet);
      born += ordersOf(s.state).length + (s.state.fallenOrders?.length ?? 0) ? 1 : 0;
      expect(ordersOf(s.state).length).toBeLessThanOrEqual(ORDERS.accounts.length);
      sound(s);
    }
    expect(born).toBeGreaterThan(2);
    expect(born).toBeLessThan(11);
  });

  it("quem vira outra pessoa continua sócio com o corpo novo", () => {
    const s = rich();
    foundOrder(s.context, s.state, s.game.world, "guilda");
    const order = orderOf(s.state, "heroi")!, count = order.members.length;
    s.state.person!.relations!["bento"]!.trust = 90;
    expect(becomeSomeone(s.context, s.state, s.game.world, s.game.hero, "bento")).not.toBeNull();
    expect(new Set(order.members).size).toBe(count);
    expect(order.members).toContain("heroi");
    expect(order.members).not.toContain("bento");
    expect(order.leader).toMatch(/^veterano/);
    sound(s);
  });
});

/** Uma vila com tudo o que um reino pede. */
function kingdom(form: Form = "coroa", seed = 1) {
  const s = rich(seed);
  s.found();
  // `found` parte de um mundo guardado: refaz o que ele não traz.
  for (const id of friends) (s.state.person!.relations ??= {})[id] = { trust: 45, dating: false, lastTalk: 0 } as never;
  s.game.world.villagers.forEach((v) => void v);
  expect(proclaim(s.context, s.state, s.game.world, form)).toMatch(/governar/);
  expect(run(s.context, s.state, s.game.world, true)).toBeNull();
  s.state.rule!.approval = 80;
  emit(s.state.money, 1, "vila", 200, "teste");
  s.state.works = Object.fromEntries(Object.keys(RULE.works).slice(0, 2).map((id) => [id, { bought: {}, done: true }]));
  const atlas = atlasOf(s.state), day = 1 + Math.floor(s.game.world.tick / TICKS_PER_DAY), civ = civOf(atlas, day);
  const cities = inhabited(atlas.seed).map((l) => l.id);
  atlas.pacts = { [cities[0]!]: civ.cities[cities[0]!]!.ruler.name };
  expect(claims(s.context, s.state).filter(([, ok]) => !ok)).toEqual([]);
  expect(proclaim(s.context, s.state, s.game.world, form)).toBeNull();
  return { ...s, civ, cities, crown: s.state.crown! };
}

describe("reino", () => {
  it("cidade entra, paga tributo, se revolta sem cuidado e pode ser libertada", () => {
    const s = kingdom(), [city] = s.cities;
    s.crown.offer = city!;
    expect(decide(s.context, s.state, s.game.world, "aceitar")).toBeNull();
    const before = balanceOf(s.state.money, "vila"), wealth = s.civ.cities[city!]!.wealth;
    days(s, 7, reign);
    const due = wealth - s.civ.cities[city!]!.wealth;
    expect(due).toBeGreaterThan(0);
    expect(s.state.money.ledger.some((t) => t.reason === "tributo" && t.amount === due)).toBe(true);
    expect(balanceOf(s.state.money, "vila")).toBeGreaterThanOrEqual(before);
    sound(s);
    const { unrest } = s.crown.lands[city!]!;
    expect(decide(s.context, s.state, s.game.world, "acalmar", city!)).toBeNull();
    expect(s.crown.lands[city!]!.unrest).toBeLessThan(unrest);
    s.crown.lands[city!]!.unrest = CROWN.unrest.revolt;
    days(s, 7, reign);
    expect(s.crown.lands[city!]).toBeUndefined();
    s.crown.lands[city!] = { since: 1, unrest: 0 };
    expect(decide(s.context, s.state, s.game.world, "libertar", city!)).toBeNull();
    expect(s.crown.lands).toEqual({});
  });

  it("a guerra custa por semanas, se decide, e a paz pode ser comprada", () => {
    const results = new Set<string>();
    for (let seed = 1; seed <= 8; seed++) {
      const s = kingdom("coroa", 1), foe = s.cities[1]!;
      s.state.chance.state = seed * 7919;
      s.crown.war = { city: foe, since: 1 + Math.floor(s.game.world.tick / TICKS_PER_DAY) };
      if (seed === 1) {
        expect(decide(s.context, s.state, s.game.world, "paz")).toBeNull();
        expect(s.crown.war).toBeUndefined();
        s.crown.war = { city: foe, since: 1 + Math.floor(s.game.world.tick / TICKS_PER_DAY) };
      }
      days(s, 28, reign);
      expect(s.state.money.ledger.some((t) => t.reason === "prejuízo de guerra")).toBe(true);
      for (const n of s.state.journal!) if (/venceu/.test(n.text)) results.add(n.text.startsWith("O reino") ? "vitória" : "derrota");
      sound(s);
    }
    expect([...results].sort()).toEqual(["derrota", "vitória"]);
  });

  it("mudar de forma tem preço e prazo, e cada forma mexe no governo", () => {
    const s = kingdom("coroa");
    expect(changeForm(s.state, s.game.world, "assembleia")).toMatch(/espere/);
    s.game.world.tick += CROWN.change.days * TICKS_PER_DAY;
    expect(changeForm(s.state, s.game.world, "assembleia")).toBeNull();
    expect(s.crown.stability).toBe(CROWN.stability + CROWN.change.stability);
    sound(s);
  });

  it("sem o herói, outro governa e o reino decide sozinho; sem confiança, se desfaz", () => {
    const s = kingdom("conselho");
    passCrown(s.context, s.state, s.game.world, "dora");
    delete s.state.rule;
    s.crown.offer = s.cities[0]!;
    days(s, 7, reign);
    expect(s.crown.ruler).toBe("dora");
    expect(s.crown.offer).toBeUndefined();
    expect(Object.keys(s.crown.lands)).toEqual([s.cities[0]]);
    days(s, 112, reign);
    sound(s);
    if (!s.state.crown) return;
    s.state.crown.stability = 5;
    days(s, 7, reign);
    expect(s.state.crown).toBeUndefined();
    expect(s.state.journal![0]!.text).toMatch(/se desfez/);
    sound(s);
  });
});
