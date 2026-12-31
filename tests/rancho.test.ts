import { describe, expect, it } from "vitest";
import { BLUEPRINTS } from "../src/content/economia";
import { CABIN, RANCH } from "../src/content/rancho";
import { REGIONS, RESERVED } from "../src/content/regioes";
import { TICKS_PER_DAY, timeOfDay } from "../src/sim/clock";
import { cancelSite, siteAccess } from "../src/sim/economy";
import { stepWorld } from "../src/sim/game";
import { isWalkable } from "../src/sim/grid";
import { atHomeland, cabinOf, gardenSpot, hasCabin, homeOffer, startChore, type Chore } from "../src/sim/homestead";
import { stopWork } from "../src/sim/person";
import { orderBuilding } from "../src/sim/placement";
import { captureState, restoreState, validateState } from "../src/sim/save";
import { setup } from "./povoado-apoio";

const PLAN = BLUEPRINTS.find((b) => b.id === CABIN)!;
const SPOT = { x: REGIONS.vau.x0 + 38, z: 33 };

function settle() {
  const s = setup();
  const { state, data, context, game, grid } = s, rules = data.home!;
  const access = data.places.find((p) => p.id === RANCH)!.access;
  const go = (p: { x: number; z: number }) => Object.assign(game.hero, { x: p.x, z: p.z, path: [], moving: false });
  const step = (n = 1) => { for (let i = 0; i < n; i++) stepWorld(grid, game, s.routines); };
  /** Fica de pé ao lado de uma célula. */
  const beside = (c: { x: number; z: number }) => {
    for (const [i, j] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) if (isWalkable(grid, c.x + i, c.z + j)) return { x: c.x + i + 0.5, z: c.z + j + 0.5 };
    return null;
  };
  const doIt = (chore: Chore) => {
    const offer = homeOffer(context, state, game.hero);
    expect(offer).toMatchObject({ chore });
    expect(startChore(context, state, game.hero)).toBeNull();
    for (let n = 0; n < 1500 && state.home!.work; n++) step();
    expect(state.home!.work).toBeNull();
  };
  const fell = () => {
    for (const t of rules.trees) {
      const at = beside(t);
      if (!at) continue;
      const offer = homeOffer(context, state, at);
      if (typeof offer !== "object" || offer?.chore !== "derrubar") continue;
      go(at);
      doIt("derrubar");
      return offer!.at;
    }
    throw new Error("nenhuma árvore ao alcance");
  };
  const order = () => orderBuilding(context, state, s.valley.ground, game.world, game.hero, PLAN, SPOT.x, SPOT.z, { x0: REGIONS.vau.x0, spawn: REGIONS.vau.exit, reserved: RESERVED });
  const raise = () => {
    go(access);
    expect(order()).toBeNull();
    for (let n = 0; n < 3; n++) fell();
    go(siteAccess(data, cabinOf(data, state)!));
    doIt("erguer");
    expect(hasCabin(data, state)).toBe(true);
  };
  const stock = () => state.stock[RANCH]!;
  go(access);
  return { ...s, rules, access, go, step, beside, doIt, fell, order, raise, stock };
}

describe("vida sozinho no Vau", () => {
  it("derrubar rende lenha, abre o chão, e a árvore volta", () => {
    const s = settle();
    const key = s.fell(), [x, z] = key.split(",").map(Number) as [number, number];
    expect(s.stock().tora).toBe(2);
    expect(isWalkable(s.grid, x, z)).toBe(true);
    s.go(s.access);
    // Adianta os dias de crescimento; a volta acontece na virada do dia.
    s.state.felled![key]!.planted! -= s.data.wood.regrowDays;
    s.step(TICKS_PER_DAY);
    expect(s.state.felled?.[key]).toBeUndefined();
    expect(isWalkable(s.grid, x, z)).toBe(false);
    s.conserved();
  });

  it("andar interrompe o serviço sem render nada", () => {
    const s = settle();
    const tree = s.rules.trees.find((t) => { const p = s.beside(t); const o = p && homeOffer(s.context, s.state, p); return typeof o === "object" && o?.chore === "derrubar"; })!;
    s.go(s.beside(tree)!);
    startChore(s.context, s.state, s.game.hero);
    s.step(20);
    stopWork(s.state);
    s.step(400);
    expect(s.stock().tora ?? 0).toBe(0);
  });

  it("a cabana só sobe pelas mãos do herói, sem moedas, e guarda o que já foi feito", () => {
    const s = settle();
    const coins = JSON.stringify(s.state.money.ledger.filter((t) => t.from === "heroi"));
    expect(s.order()).toBeNull();
    const site = cabinOf(s.data, s.state)!;
    s.go(siteAccess(s.data, site));
    expect(homeOffer(s.context, s.state, s.game.hero)).toContain("Faltam 6 toras");
    for (let n = 0; n < 3; n++) s.fell();
    s.go(s.access);
    s.step(TICKS_PER_DAY);
    expect([site.progress, site.delivered]).toEqual([0, {}]);
    expect(s.state.jobs.some((j) => JSON.stringify(j).includes(site.id) || JSON.stringify(j).includes(`"${RANCH}"`))).toBe(false);
    s.go(siteAccess(s.data, site));
    startChore(s.context, s.state, s.game.hero);
    s.step(100);
    const half = site.progress;
    expect(half).toBeGreaterThan(0);
    stopWork(s.state);
    s.step(50);
    expect(site.progress).toBe(half);
    s.doIt("erguer");
    expect(site.state).toBe("pronta");
    expect(JSON.stringify(s.state.money.ledger.filter((t) => t.from === "heroi"))).toBe(coins);
    s.conserved();
  });

  it("desistir da cabana devolve a lenha", () => {
    const s = settle();
    s.order();
    for (let n = 0; n < 3; n++) s.fell();
    s.go(siteAccess(s.data, cabinOf(s.data, s.state)!));
    startChore(s.context, s.state, s.game.hero);
    s.step(30);
    cancelSite(s.context, s.state, s.game.world, cabinOf(s.data, s.state)!.id);
    expect(cabinOf(s.data, s.state)).toBeUndefined();
    expect(s.stock().tora).toBe(6);
    s.step(10);
    s.conserved();
  });

  it("a horta vem com a cabana: cavar, semear, crescer e colher", () => {
    const s = settle();
    const bed = gardenSpot(s.rules, 0);
    s.go(bed);
    const before = homeOffer(s.context, s.state, bed);
    expect(typeof before === "object" && before?.chore === "horta").toBe(false);
    s.raise();
    s.go(bed);
    const beds = s.state.home!.garden.length;
    for (let n = 0; n < beds * 2; n++) s.doIt("horta");
    expect(s.state.home!.garden.every((p) => p.stage === "semeado")).toBe(true);
    s.go(s.access);
    s.step(TICKS_PER_DAY / 2);
    expect(s.state.home!.garden.every((p) => p.grown > 0.2)).toBe(true);
    for (const p of s.state.home!.garden) p.grown = s.data.crop!.days - 0.1;
    s.step(TICKS_PER_DAY / 2);
    expect(s.state.home!.garden.every((p) => p.stage === "maduro")).toBe(true);
    s.go(bed);
    s.doIt("horta");
    expect(s.stock().legume).toBeGreaterThanOrEqual(1);
    s.conserved();
  });

  it("o riacho se esgota com exagero e se repõe com descanso", () => {
    const s = settle();
    const spot = s.rules.water.map((w) => s.beside(w)).find((p) => { const o = p && homeOffer(s.context, s.state, p); return typeof o === "object" && o?.chore === "pescar"; })!;
    s.go(spot);
    s.doIt("pescar");
    expect(s.stock().peixe).toBe(1);
    s.state.home!.fish = s.rules.lake.rest;
    expect(homeOffer(s.context, s.state, spot)).toContain("descansar");
    s.go(s.access);
    s.step(2 * TICKS_PER_DAY);
    expect(s.state.home!.fish).toBeGreaterThan(s.rules.lake.rest + 2);
    s.conserved();
  });

  it("come do que guardou; sem nada, passa fome", () => {
    const s = settle();
    s.step(2 * TICKS_PER_DAY);
    expect(s.state.person!.hunger).toBeGreaterThan(0);
    s.stock().peixe = 3;
    s.state.ledger.push({ tick: 0, item: "peixe", amount: 3, reason: "teste" });
    s.step(2 * TICKS_PER_DAY);
    expect(s.state.person!.hunger).toBe(0);
    expect(s.stock().peixe).toBeLessThan(3);
    s.conserved();
  });

  it("no inverno a noite gasta lenha, e menos com a cabana", () => {
    const burnt = (cabin: boolean) => {
      const s = settle();
      if (cabin) s.raise();
      s.go(s.access);
      s.game.world.tick = 22 * TICKS_PER_DAY;
      s.state.home!.day = timeOfDay(s.game.world.tick).day;
      const had = s.stock().tora ?? 0;
      s.stock().tora = 10;
      s.state.ledger.push({ tick: 0, item: "tora", amount: 10 - had, reason: "teste" });
      s.step(TICKS_PER_DAY);
      s.conserved();
      return 10 - s.stock().tora!;
    };
    expect(burnt(false)).toBe(2);
    expect(burnt(true)).toBe(1);
  });

  it("salva e retoma no meio do serviço, e recusa um rancho adulterado", () => {
    const s = settle();
    s.raise();
    s.go(gardenSpot(s.rules, 0));
    startChore(s.context, s.state, s.game.hero);
    s.step(15);
    const saved = captureState(s.game);
    expect(validateState(s.game, saved)).toBeNull();
    const other = setup();
    restoreState(other.game, structuredClone(saved));
    s.step(300);
    for (let n = 0; n < 300; n++) stepWorld(other.grid, other.game, other.routines);
    expect(captureState(other.game)).toEqual(captureState(s.game));
    const bad = structuredClone(saved);
    bad.economy!.home!.fish = 999;
    expect(validateState(s.game, bad)).toBe("rancho inválido");
  });

  it("nada disso existe na Vila do Cedro", () => {
    const s = settle();
    expect(atHomeland(s.rules, { x: 76, z: 64 })).toBe(false);
    expect(homeOffer(s.context, s.state, { x: 76, z: 64 })).toBeNull();
  });

  it("caçar põe carne no rancho; no defeso, quem viu perde a confiança", () => {
    const s = settle();
    s.raise();
    const { hunt } = s.state.home!, deer = hunt.wild.find((b) => b.kind === "veado")!;
    // Só este veado, parado, e um arqueiro experiente.
    hunt.wild = [deer];
    s.state.person!.skills.caca = 100;
    const witness = s.game.world.villagers[0]!, trust = () => s.state.person!.relations?.[witness.id]?.trust ?? 0;
    const before = trust();
    for (let shot = 0; shot < 20 && hunt.wild.length; shot++) {
      Object.assign(deer, { mood: "cisca", to: null, left: 500 });
      s.go({ x: deer.x + 3.6, z: deer.z });
      hunt.last = null;
      if (homeOffer(s.context, s.state, s.game.hero) === null) continue;
      expect(homeOffer(s.context, s.state, s.game.hero)).toMatchObject({ chore: "cacar", label: "Caçar o veado (é defeso!)" });
      expect(startChore(s.context, s.state, s.game.hero)).toBeNull();
      Object.assign(witness, { x: deer.x, z: deer.z, prevX: deer.x, prevZ: deer.z, path: [], away: undefined });
      for (let n = 0; n < 60 && s.state.home!.work; n++) s.step();
    }
    expect(hunt.wild).toHaveLength(0);
    expect(s.stock().carne).toBe(4);
    expect(hunt.broke).toBe(1);
    expect(trust()).toBeLessThan(before);
    s.conserved();
    expect(validateState(s.game, captureState(s.game))).toBeNull();
  });

  it("a carne fresca se perde à noite; defumada, dura e alimenta", () => {
    const s = settle();
    s.raise();
    s.state.home!.hunt.wild = [];
    const give = (item: string, n: number) => {
      s.stock()[item] = (s.stock()[item] ?? 0) + n;
      s.state.ledger.push({ tick: s.game.world.tick, item, amount: n, reason: "produção: teste" });
    };
    give("carne", 6);
    give("tora", 2);
    s.go(s.access);
    s.doIt("defumar");
    expect(s.stock()).toMatchObject({ carne: 2, defumado: 4 });
    s.go({ x: s.access.x, z: s.access.z });
    const day = timeOfDay(s.game.world.tick).day;
    while (timeOfDay(s.game.world.tick).day === day) s.step();
    expect(s.stock().carne).toBeLessThan(2);
    expect(s.stock().defumado).toBe(4);
    s.conserved();
    const snapshot = captureState(s.game), other = setup();
    expect(validateState(other.game, snapshot)).toBeNull();
    restoreState(other.game, snapshot);
    expect(other.state.home!.hunt.wild).toEqual(s.state.home!.hunt.wild);
  });
});
