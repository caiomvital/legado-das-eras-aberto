import { describe, expect, it } from "vitest";
import { ADVENTURE } from "../src/content/aventura";
import { SEA } from "../src/content/mar";
import { createAdventure } from "../src/sim/adventure";
import { TICKS_PER_DAY } from "../src/sim/clock";
import { HERO_ACCOUNT } from "../src/sim/economy";
import { arrive, atlasOf, landsOf, placeName, portOf, tickCities } from "../src/sim/expedition";
import { balanceOf, emit, moneyError } from "../src/sim/money";
import { resolveMeet } from "../src/sim/road";
import { captureState, validateState } from "../src/sim/save";
import { buyShip, candidates, delegate, hire, isles, loadGood, repair, sail, sellChart, spec, stock, unload } from "../src/sim/sea";
import { setup } from "./povoado-apoio";

const atPort = (coins = 500) => {
  const s = setup();
  emit(s.state.money, 1, HERO_ACCOUNT, coins, "teste");
  const atlas = atlasOf(s.state);
  atlas.at = portOf(atlas);
  const world = s.game.world;
  const port = atlas.at;
  const equip = (kind = "barco") => {
    expect(buyShip(s.state, world, kind)).toBeNull();
    for (let day = 1; atlas.ship!.crew.length < spec(atlas.ship!).crew; day++) {
      const sailor = candidates(atlas, day)[0]!;
      hire(s.state, { ...world, tick: (day - 1) * TICKS_PER_DAY }, sailor.name);
    }
    stock(s.state, world);
    stock(s.state, world);
  };
  return { ...s, atlas, world, port, equip, coins: () => balanceOf(s.state.money, HERO_ACCOUNT) };
};

/** Procura até achar a primeira ilha, voltando ao porto quando só há água. */
const discover = (s: ReturnType<typeof atPort>) => {
  for (let tick = 0; tick < 40 && !s.atlas.ship!.found.length; tick++) {
    stock(s.state, s.world);
    expect(sail(s.state, s.world, "mar", s.port)).toBeNull();
    delete s.atlas.trip!.meet;
    arrive(s.state, { ...s.world, tick: tick * 977 });
  }
  expect(s.atlas.ship!.found).toEqual(["m0"]);
};

describe("navegação", () => {
  it("não zarpa sem navio, gente e mantimentos", () => {
    const s = atPort();
    expect(sail(s.state, s.world, "mar", s.port)).toMatch(/navio/);
    buyShip(s.state, s.world, "barco");
    expect(sail(s.state, s.world, "mar", s.port)).toMatch(/marinheiros/);
    for (const c of candidates(s.atlas, 1).slice(0, 2)) hire(s.state, s.world, c.name);
    for (let day = 2; s.atlas.ship!.crew.length < 2; day++) hire(s.state, { ...s.world, tick: (day - 1) * TICKS_PER_DAY }, candidates(s.atlas, day)[0]!.name);
    expect(sail(s.state, s.world, "mar", s.port)).toMatch(/mantimentos/);
  });

  it("descobre uma ilha, carrega, vende no porto e vende a carta uma vez só", () => {
    const s = atPort();
    s.equip();
    discover(s);
    expect(placeName(s.atlas, "m0")).toBe(isles(s.atlas.seed)[0]!.name);
    for (let i = 0; i < spec(s.atlas.ship!).hold; i++) expect(loadGood(s.state, s.world)).toBeNull();
    expect(loadGood(s.state, s.world)).toMatch(/cheio/);
    expect(validateState(s.game, captureState(s.game))).toBeNull();
    stock(s.state, s.world);
    expect(sail(s.state, s.world, s.port, s.port)).toBeNull();
    delete s.atlas.trip!.meet;
    arrive(s.state, s.world);
    const before = s.coins();
    const good = Object.keys(s.atlas.ship!.hold)[0]!;
    expect(unload(s.state, s.world, good, s.port)).toBeNull();
    expect(s.coins() - before).toBe(SEA.portPrice);
    expect(sellChart(s.state, s.world, "m0")).toBeNull();
    expect(sellChart(s.state, s.world, "m0")).toMatch(/não vale/);
    expect(moneyError(s.state.money, Object.keys(s.state.money.balances))).toBeNull();
  });

  it("as ilhas do mar não aparecem nos boatos de terra", () => {
    const s = atPort();
    expect(landsOf(s.atlas).some((l) => l.id.startsWith("m"))).toBe(false);
  });

  it("um capitão faz a rota sozinho e presta contas na volta", () => {
    const s = atPort();
    s.equip("nau");
    discover(s);
    s.atlas.at = s.port;
    s.atlas.ship!.hold = {};
    stock(s.state, s.world);
    stock(s.state, s.world);
    expect(delegate(s.state, s.world, "m0")).toBeNull();
    expect(sail(s.state, s.world, "m0", s.port)).toMatch(/capitão/);
    const before = s.coins();
    s.atlas.at = null;
    tickCities(s.state, { ...s.world, tick: 30 * TICKS_PER_DAY });
    expect(s.atlas.ship!.route).toBeUndefined();
    expect(s.coins()).toBeGreaterThan(before);
    expect(s.atlas.ship!.hull).toBeLessThan(100);
    expect(s.state.journal!.some((n) => n.source.startsWith("Carta de"))).toBe(true);
    s.atlas.at = s.port;
    expect(repair(s.state, s.world)).toBeNull();
  });

  it("todo perigo do mar resolve com navio, sem afundar de vez", () => {
    for (const [kind, choices] of [["tormenta", ["recolher", "avancar"]], ["piratas", ["tributo", "abordar", "velas"]], ["calmaria", ["aguardar", "remar"]]] as const) {
      for (const choice of choices) {
        for (let seed = 0; seed < 5; seed++) {
          const s = atPort();
          s.equip();
          const adventure = createAdventure(ADVENTURE, 1);
          s.atlas.chance = seed * 7919;
          s.atlas.ship!.hold = { coral: 4 };
          s.atlas.ship!.hull = 20;
          s.atlas.at = null;
          s.atlas.trip = { to: "mar", left: 100, sea: true, meet: { left: 100, kind } };
          expect(resolveMeet(s.state, adventure, s.world, choice), `${kind}/${choice}`).not.toBeNull();
          expect(s.atlas.trip.meet).toBeUndefined();
          expect(s.atlas.ship!.hull).toBeGreaterThan(0);
        }
      }
    }
  });
});

describe("sem saída", () => {
  it("da ilha sempre se volta, mesmo sem comida nem moedas, ao preço de um marinheiro", () => {
    const s = atPort();
    s.equip();
    discover(s);
    s.atlas.ship!.food = 0;
    s.atlas.ship!.hull = 10;
    s.state.money.balances[HERO_ACCOUNT] = 0;
    expect(sail(s.state, s.world, "mar", s.port)).not.toBeNull();
    expect(sail(s.state, s.world, s.port, s.port)).toBeNull();
    expect(s.atlas.ship!.crew.length).toBe(1);
  });
});
