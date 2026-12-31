import { describe, expect, it } from "vitest";
import { ADVENTURE } from "../src/content/aventura";
import { PEOPLES } from "../src/content/povos";
import { createAdventure } from "../src/sim/adventure";
import { catchUp, createCiv, inhabited } from "../src/sim/civ";
import { TICKS_PER_DAY } from "../src/sim/clock";
import { HERO_ACCOUNT } from "../src/sim/economy";
import { aid, arrive, atlasOf, civOf, depart, hearRumor, joinGuild, landsOf, sellPrice, tickCities } from "../src/sim/expedition";
import { balanceOf, emit } from "../src/sim/money";
import { captureState, validateState } from "../src/sim/save";
import { setup } from "./povoado-apoio";

describe("civilizações vivas", () => {
  it("a mesma semente vive a mesma história, em um passo ou em muitos", () => {
    const a = createCiv(11, 1);
    const b = createCiv(11, 1);
    catchUp(a, 11, 400);
    for (let day = 1; day <= 400; day++) catchUp(b, 11, day);
    expect(a).toEqual(b);
  });

  it("em muitos anos há guerra, queda, retorno e sucessão, e sempre sobra uma cidade", () => {
    const seen = new Set<string>();
    for (let seed = 0; seed < 30; seed++) {
      const civ = createCiv(seed, 1);
      for (let day = 8; day <= 1400; day += PEOPLES.every) {
        catchUp(civ, seed, day);
        const cities = Object.values(civ.cities);
        expect(cities.filter((c) => !c.fallen).length, `semente ${seed}, dia ${day}`).toBeGreaterThan(0);
        for (const c of cities) {
          expect(c.pop).toBeGreaterThanOrEqual(0);
          if (c.war) expect(civ.cities[c.war]!.war).toBeDefined();
        }
        for (const n of civ.news) {
          for (const word of ["guerra com", "venceu", "caiu", "voltou a morar", "governar", "Nasceu", "fome"]) if (n.text.includes(word)) seen.add(word);
        }
      }
    }
    expect(seen.size).toBe(7);
  });

  const inCity = () => {
    const s = setup();
    emit(s.state.money, 1, HERO_ACCOUNT, 100, "teste");
    const adventure = createAdventure(ADVENTURE, 1);
    adventure.provisions = 3;
    const atlas = atlasOf(s.state);
    civOf(atlas, 1);
    const port = landsOf(atlas).find((l) => l.kind === "porto")!;
    atlas.at = port.id;
    return { ...s, adventure, atlas, port, city: atlas.civ!.cities[port.id]! };
  };

  it("o imposto do governante reduz a venda; a guilda isenta; a guerra paga mais", () => {
    const s = inCity();
    s.city.ruler.trait = "avarento";
    const good = s.port.wants!;
    const taxed = sellPrice(s.atlas, s.port.id, good);
    expect(joinGuild(s.state, s.game.world)).toBeNull();
    expect(balanceOf(s.state.money, HERO_ACCOUNT)).toBe(100 - PEOPLES.guildPrice);
    expect(sellPrice(s.atlas, s.port.id, good)).toBeGreaterThan(taxed);
    const peace = sellPrice(s.atlas, s.port.id, good);
    s.city.war = "l0";
    expect(sellPrice(s.atlas, s.port.id, good)).toBeGreaterThan(peace);
  });

  it("pão doado só onde falta, e uma cidade caída vira ruína que os boatos ainda não sabem", () => {
    const s = inCity();
    expect(aid(s.state, s.adventure, s.game.world)).toMatch(/não precisam/);
    s.city.food = 0;
    expect(aid(s.state, s.adventure, s.game.world)).toBeNull();
    expect(s.city.food).toBeGreaterThan(0);
    s.atlas.at = null;
    s.atlas.known[s.port.id] = { kind: "porto", days: s.port.days, source: "teste", day: 1 };
    s.city.fallen = { day: 2, cause: "a fome" };
    expect(landsOf(s.atlas).find((l) => l.id === s.port.id)!.kind).toBe("ruina");
    expect(s.atlas.known[s.port.id]!.kind).toBe("porto");
    depart(s.state, s.adventure, s.game.world, s.port.id);
    expect(arrive(s.state, s.game.world)).toMatch(/ruína/);
    expect(validateState(s.game, captureState(s.game))).toBeNull();
  });

  it("as estações passam sozinhas e as notícias chegam só sobre lugares conhecidos", () => {
    const s = setup();
    const atlas = atlasOf(s.state);
    tickCities(s.state, { ...s.game.world, tick: 140 * TICKS_PER_DAY });
    expect(atlas.civ!.day).toBeGreaterThan(130);
    expect(atlas.civ!.news.length).toBeGreaterThan(0);
    expect(hearRumor(s.state, { ...s.game.world, tick: 141 * TICKS_PER_DAY })).not.toMatch(/Notícia/);
    for (const l of landsOf(atlas)) atlas.known[l.id] ??= { kind: l.kind, days: l.days, source: "teste", day: 1 };
    expect(hearRumor(s.state, { ...s.game.world, tick: 142 * TICKS_PER_DAY })).toMatch(/Notícia/);
    expect(inhabited(atlas.seed).map((l) => l.id)).toEqual(Object.keys(atlas.civ!.cities));
  });
});

describe("porto caído", () => {
  it("o cais antigo ainda leva à ilha", () => {
    const s = setup();
    emit(s.state.money, 1, HERO_ACCOUNT, 100, "teste");
    const adventure = createAdventure(ADVENTURE, 1);
    const atlas = atlasOf(s.state);
    const lands = landsOf(atlas);
    const port = lands.find((l) => l.kind === "porto")!;
    const island = lands.find((l) => l.kind === "ilha")!;
    for (const l of [port, island]) atlas.known[l.id] = { kind: l.kind, days: l.days, source: "teste", day: 1, visited: true };
    civOf(atlas, 1).cities[port.id]!.fallen = { day: 1, cause: "a guerra" };
    expect(depart(s.state, adventure, s.game.world, island.id)).toBeNull();
  });
});
