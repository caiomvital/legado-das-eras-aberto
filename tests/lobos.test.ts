import { describe, expect, it } from "vitest";
import { BLUEPRINTS } from "../src/content/economia";
import { CABIN, createHome, RANCH } from "../src/content/rancho";
import { REGIONS, RESERVED, createValley, worldGrid } from "../src/content/regioes";
import { createVillage } from "../src/content/vila";
import { createArchive } from "../src/content/arquivo";
import { canStart, HERO_ACCOUNT, huntRests } from "../src/sim/economy";
import { stepWorld } from "../src/sim/game";
import { cabinOf, homeOffer, settle, startChore } from "../src/sim/homestead";
import { countOf, createHunt, huntDay, huntError, PREY, spare, stepHunt, takeOne, type GameKind, type Hunt, type Wild } from "../src/sim/hunt";
import { balanceOf, emit } from "../src/sim/money";
import { orderBuilding } from "../src/sim/placement";
import { captureState, validateState } from "../src/sim/save";
import { setup } from "./povoado-apoio";

const home = createHome(), rules = home.hunt;
const SEASONS = ["Primavera", "Verão", "Outono", "Inverno"];
const seasonOf = (day: number) => SEASONS[Math.floor(((day - 1) % 28) / 7)]!;
const grid = worldGrid(createVillage().grid, createValley().grid, createArchive().grid);
const years = (hunt: Hunt, n: number, each?: (day: number, season: string) => void) => {
  for (let day = 2; day < 2 + 28 * n; day++) { huntDay(rules, hunt, day, seasonOf(day)); each?.(day, seasonOf(day)); }
};
const only = (kind: GameKind, n = 1) => {
  const hunt = createHunt(rules, 3);
  hunt.wild = hunt.wild.filter((b) => b.kind === kind).slice(0, n);
  return hunt;
};
const far = { x: 148.5, z: 0.5 };
/** O herói com cabana pronta, no dia pedido. */
function ranch(day = 1) {
  const s = setup(), { state, data, game, context } = s;
  const access = data.places.find((p) => p.id === RANCH)!.access;
  Object.assign(game.hero, { x: access.x, z: access.z, path: [], moving: false });
  expect(orderBuilding(context, state, s.valley.ground, game.world, game.hero, BLUEPRINTS.find((b) => b.id === CABIN)!, REGIONS.vau.x0 + 38, 33, { x0: REGIONS.vau.x0, spawn: REGIONS.vau.exit, reserved: RESERVED })).toBeNull();
  cabinOf(data, state)!.state = "pronta";
  state.home!.day = day;
  const give = (item: string, n: number) => {
    state.stock[RANCH]![item] = (state.stock[RANCH]![item] ?? 0) + n;
    state.ledger.push({ tick: game.world.tick, item, amount: n, reason: "teste" });
  };
  const work = () => { expect(startChore(context, state, game.hero)).toBeNull(); for (let n = 0; n < 400 && state.home!.work; n++) stepWorld(s.grid, game, s.routines); };
  return { ...s, home: state.home!, give, work };
}

describe("mata com lobos", () => {
  it("por dez anos ninguém some, com ou sem caçador de ofício", () => {
    for (const seed of [1, 7, 41]) for (const hunter of [false, true]) {
      const hunt = createHunt(rules, seed);
      let taken = 0;
      years(hunt, 10, (_, season) => {
        const kind = hunter && spare(rules, hunt, season);
        if (kind) { takeOne(hunt, kind); taken++; }
        expect(huntError(rules, hunt)).toBeNull();
        for (const k of PREY) expect(countOf(hunt, k), `${k}, semente ${seed}`).toBeGreaterThan(1);
      });
      expect(countOf(hunt, "lobo")).toBeGreaterThan(0);
      // Dá para viver disso: mais de uma saída por semana.
      if (hunter) expect(taken).toBeGreaterThan(40);
    }
  });

  it("sem caça, o lobo ronda quem guarda carne; sem nada, vai embora", () => {
    const hunt = only("lobo"), wolf = hunt.wild[0]!;
    wolf.ate = 1;
    let raids = 0;
    for (let day = 2; day < 12; day++) huntDay(rules, hunt, day, "Inverno", () => { raids++; return true; });
    expect(raids).toBe(1);
    for (let day = 12; day < 40; day++) huntDay(rules, hunt, day, "Inverno");
    expect(hunt.wild).not.toContain(wolf);
  });

  it("com fome persegue e come; saciado deixa a caça em paz", () => {
    const run = (day: number) => {
      const hunt = createHunt(rules, 5), wolf = hunt.wild.find((b) => b.kind === "lobo")!, prey = hunt.wild.find((b) => b.kind === "coelho")!;
      hunt.wild = [wolf, prey];
      Object.assign(prey, { x: wolf.x + 0.5, z: wolf.z });
      for (let n = 0; n < 40; n++) stepHunt(grid, rules, hunt, far, day);
      return countOf(hunt, "coelho");
    };
    expect(run(6)).toBe(0);
    expect(run(2)).toBe(1);
  });

  it("a perdiz levanta voo por cima da mata e pousa em chão livre", () => {
    const hunt = only("perdiz"), bird: Wild = hunt.wild[0]!;
    const at = { x: bird.x, z: bird.z };
    stepHunt(grid, rules, hunt, { x: at.x + 1, z: at.z });
    expect(bird.mood).toBe("foge");
    for (let n = 0; n < 40; n++) stepHunt(grid, rules, hunt, far);
    expect(Math.hypot(bird.x - at.x, bird.z - at.z)).toBeGreaterThan(4);
    expect(huntError(rules, hunt)).toBeNull();
  });
});

describe("peles, desova e defeso", () => {
  it("quatro peles viram um manto, que poupa a lenha do inverno", () => {
    const s = ranch();
    s.give("couro", 4);
    expect(homeOffer(s.context, s.state, s.game.hero)).toMatchObject({ chore: "costurar" });
    s.work();
    expect(s.home.cloak).toBe(true);
    expect(s.state.stock[RANCH]!.couro).toBe(0);
    s.conserved();
    expect(validateState(setup().game, captureState(s.game))).toBeNull();
  });

  it("pescar na desova avisa antes e leva junto os que nasceriam", () => {
    for (const [day, lost] of [[1, 1], [8, home.lake.harm]] as const) {
      const s = ranch(day), water = s.data.home!.water;
      const bank = water.flatMap((w) => [[1, 0], [-1, 0], [0, 1], [0, -1]].map(([a, b]) => ({ x: w.x + a! + 0.5, z: w.z + b! + 0.5 })))
        .find((p) => { const o = homeOffer(s.context, s.state, p); return !!o && typeof o !== "string" && o.chore === "pescar"; })!;
      Object.assign(s.game.hero, { ...bank, path: [] });
      expect((homeOffer(s.context, s.state, bank) as { label: string }).label).toBe(lost > 1 ? "Pescar (é desova!)" : "Pescar");
      s.game.world.tick = (day - 1) * 4800 + 100;
      const before = s.home.fish;
      s.work();
      expect(before - s.home.fish).toBe(lost);
    }
  });

  it("a vila cobra a infração em moedas, em lenha ou na confiança", () => {
    const charged = () => { const s = ranch(); s.home.hunt.charge = { what: "caçar um veado no defeso", day: 1 }; return s; };
    const poor = charged();
    expect(settle(poor.context, poor.state, poor.game.world, "lenha")).toMatch(/Faltam toras/);
    expect(settle(poor.context, poor.state, poor.game.world, "perdoar")).toMatch(/Quem julga/);
    expect(settle(poor.context, poor.state, poor.game.world, "negar")).toBeNull();
    expect(poor.state.person!.relations!["rosa"]!.trust).toBeLessThan(0);
    expect(poor.home.hunt.charge).toBeUndefined();
    const rich = charged(), vault = balanceOf(rich.state.money, "vila");
    emit(rich.state.money, 1, HERO_ACCOUNT, 50, "teste");
    expect(settle(rich.context, rich.state, rich.game.world, "moedas")).toBeNull();
    expect(balanceOf(rich.state.money, "vila") - vault).toBe(rules.fine.coins);
    const wood = charged();
    wood.give("tora", 6);
    expect(settle(wood.context, wood.state, wood.game.world, "lenha")).toBeNull();
    wood.conserved();
  });

  it("o caçador de ofício para quando a mata não tem o que dispensar", () => {
    const s = ranch(20), recipe = s.data.recipes.find((r) => r.at === "mata")!, place = s.data.places.find((p) => p.type === "caca")!;
    s.home.hunt = createHunt(rules, 2);
    expect(huntRests(s.data, s.state, recipe)).toBe(false);
    expect(canStart(s.data, s.state, { kind: "place", id: place.id }, recipe)).toBe(true);
    for (const kind of PREY) while (countOf(s.home.hunt, kind) > 2) takeOne(s.home.hunt, kind);
    expect(huntRests(s.data, s.state, recipe)).toBe(true);
  });
});
