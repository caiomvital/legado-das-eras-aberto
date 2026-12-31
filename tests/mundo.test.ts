import { describe, expect, it } from "vitest";
import { ADVENTURE } from "../src/content/aventura";
import { WORLD } from "../src/content/mundo";
import { createAdventure } from "../src/sim/adventure";
import { generate } from "../src/sim/atlas";
import { TICKS_PER_DAY } from "../src/sim/clock";
import { HERO_ACCOUNT } from "../src/sim/economy";
import { arrive, atlasOf, away, buyGood, buyMap, buyMount, daysTo, depart, explore, hearRumor, landsOf, sellGood } from "../src/sim/expedition";
import { balanceOf, emit } from "../src/sim/money";
import { captureState, validateState } from "../src/sim/save";
import { setup } from "./povoado-apoio";

const start = (coins = 100) => {
  const s = setup();
  emit(s.state.money, 1, HERO_ACCOUNT, coins, "teste");
  const adventure = createAdventure(ADVENTURE, 1);
  adventure.provisions = 3;
  return { ...s, adventure, atlas: atlasOf(s.state), world: s.game.world };
};

describe("o mundo por semente", () => {
  it("a mesma semente dá o mesmo mundo, e sempre com os lugares essenciais", () => {
    expect(generate(7)).toEqual(generate(7));
    expect(generate(7).lands.map((l) => l.name)).not.toEqual(generate(8).lands.map((l) => l.name));
    for (let seed = 0; seed < 50; seed++) {
      const { lands, chronicle } = generate(seed);
      expect(new Set(lands.map((l) => l.name)).size).toBe(lands.length);
      expect(lands.filter((l) => l.kind === "ruina")).toHaveLength(3);
      expect(lands.filter((l) => l.kind === "porto")).toHaveLength(1);
      expect(chronicle.length).toBeGreaterThan(lands.length - 1);
    }
  });
});

describe("saber e viajar", () => {
  it("só se vai aonde se ouviu falar, um boato por dia", () => {
    const s = start();
    const first = landsOf(s.atlas)[0]!;
    expect(depart(s.state, s.adventure, s.world, first.id)).toMatch(/não sabe/);
    hearRumor(s.state, s.world);
    expect(hearRumor(s.state, s.world)).toMatch(/Por hoje/);
    expect(Object.keys(s.atlas.known)).toEqual([first.id]);
    expect(depart(s.state, s.adventure, s.world, first.id)).toBeNull();
    expect(away(s.state)).toBe(true);
    expect(s.adventure.provisions).toBe(3 - first.days);
  });

  it("o comércio entre duas cidades dá lucro, e o dinheiro fecha com o registro", () => {
    const s = start();
    buyMount(s.state, s.world, "cavalo");
    const [a, b] = landsOf(s.atlas);
    s.atlas.known[a!.id] = { kind: "cidade", days: a!.days, source: "teste", day: 1 };
    s.atlas.known[b!.id] = { kind: "cidade", days: b!.days, source: "teste", day: 1 };
    expect(b!.sells).toBeDefined();
    expect(a!.wants).toBe(b!.sells);
    s.adventure.provisions = 6;
    depart(s.state, s.adventure, s.world, b!.id);
    arrive(s.state, s.world);
    const before = balanceOf(s.state.money, HERO_ACCOUNT);
    for (let i = 0; i < 4; i++) expect(buyGood(s.state, s.world, b!.sells!)).toBeNull();
    depart(s.state, s.adventure, s.world, a!.id);
    arrive(s.state, s.world);
    for (let i = 0; i < 4; i++) expect(sellGood(s.state, s.world, b!.sells!)).toBeNull();
    expect(balanceOf(s.state.money, HERO_ACCOUNT)).toBeGreaterThan(before);
    expect(validateState(s.game, captureState(s.game))).toBeNull();
  });

  it("o mapa antigo mostra cidade onde há ruína; ir lá corrige, e a ruína se explora uma vez", () => {
    const s = start();
    const lands = landsOf(s.atlas);
    const city = lands[0]!;
    const ruin = lands.find((l) => l.forgotten)!;
    s.atlas.known[city.id] = { kind: "cidade", days: city.days, source: "teste", day: 1 };
    depart(s.state, s.adventure, s.world, city.id);
    arrive(s.state, s.world);
    expect(buyMap(s.state, s.world)).toBeNull();
    expect(s.atlas.known[ruin.id]!.kind).toBe("cidade");
    depart(s.state, s.adventure, s.world, ruin.id);
    expect(arrive(s.state, s.world)).toMatch(/ruína/);
    expect(s.atlas.known[ruin.id]!.kind).toBe("ruina");
    const before = balanceOf(s.state.money, HERO_ACCOUNT);
    explore(s.state, s.adventure, s.world);
    explore(s.state, s.adventure, s.world);
    const [min, max] = WORLD.loot;
    expect(balanceOf(s.state.money, HERO_ACCOUNT) - before).toBeGreaterThanOrEqual(min);
    expect(balanceOf(s.state.money, HERO_ACCOUNT) - before).toBeLessThanOrEqual(max);
  });

  it("sem comida se chega ferido, a montaria encurta, e a ilha pede o porto", () => {
    const s = start();
    const lands = landsOf(s.atlas);
    for (const l of lands) s.atlas.known[l.id] = { kind: l.kind, days: l.days, source: "teste", day: 1 };
    const island = lands.find((l) => l.kind === "ilha")!;
    expect(depart(s.state, s.adventure, s.world, island.id)).toMatch(/porto/);
    s.adventure.provisions = 0;
    depart(s.state, s.adventure, s.world, lands[0]!.id);
    expect(s.adventure.hurt).toBeGreaterThan(0);
    expect(s.atlas.trip!.left).toBe(lands[0]!.days * TICKS_PER_DAY);
    expect(validateState(s.game, captureState(s.game))).toBeNull();
    const slow = daysTo(s.atlas, 4);
    s.atlas.mounts.push("cavalo");
    expect(daysTo(s.atlas, 4)).toBeLessThan(slow);
  });
});
