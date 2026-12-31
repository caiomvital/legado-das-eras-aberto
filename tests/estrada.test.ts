import { growthToday } from "../src/sim/crops";
import { describe, expect, it } from "vitest";
import { ADVENTURE } from "../src/content/aventura";
import { TECHNIQUES } from "../src/content/tecnicas";
import { createAdventure } from "../src/sim/adventure";
import { generate } from "../src/sim/atlas";
import { HERO_ACCOUNT } from "../src/sim/economy";
import { atlasOf, depart, explore, landsOf, sellGood, tripDays } from "../src/sim/expedition";
import { balanceOf, emit, moneyError } from "../src/sim/money";
import { MEETS, resolveMeet, waiting, type Meet } from "../src/sim/road";
import { captureState, validateState } from "../src/sim/save";
import { active, teach, teachable, writeBook } from "../src/sim/techniques";
import { setup } from "./povoado-apoio";

const start = () => {
  const s = setup();
  emit(s.state.money, 1, HERO_ACCOUNT, 100, "teste");
  const adventure = createAdventure(ADVENTURE, 1);
  adventure.provisions = 3;
  return { ...s, adventure, atlas: atlasOf(s.state), world: s.game.world };
};

describe("encontros na estrada", () => {
  it("toda escolha de todo encontro resolve, sem deixar a viagem presa nem o dinheiro errado", () => {
    for (const [kind, meet] of Object.entries(MEETS)) {
      for (const [choice] of meet.choices) {
        for (let seed = 0; seed < 4; seed++) {
          const s = start();
          s.atlas.chance = seed * 7919;
          s.atlas.cargo = { sal: 1 };
          s.adventure.provisions = 1;
          s.atlas.trip = { to: null, left: 100, meet: { left: 100, kind: kind as Meet } };
          expect(waiting(s.atlas)).toBe(kind);
          expect(resolveMeet(s.state, s.adventure, s.world, choice)).not.toBeNull();
          expect(waiting(s.atlas), `${kind}/${choice}`).toBeNull();
          expect(balanceOf(s.state.money, HERO_ACCOUNT)).toBeGreaterThanOrEqual(0);
          expect(moneyError(s.state.money, Object.keys(s.state.money.balances))).toBeNull();
        }
      }
    }
  });

  it("viagens longas às vezes param no meio, e o que for salvo ali se reabre", () => {
    let met = 0;
    for (let seed = 0; seed < 30; seed++) {
      const s = start();
      s.atlas.chance = seed * 104729;
      const far = landsOf(s.atlas)[1]!;
      s.atlas.known[far.id] = { kind: far.kind, days: far.days, source: "teste", day: 1 };
      depart(s.state, s.adventure, s.world, far.id);
      expect(waiting(s.atlas)).toBeNull();
      if (!s.atlas.trip!.meet) continue;
      met++;
      s.atlas.trip!.left = s.atlas.trip!.meet.left;
      expect(waiting(s.atlas)).not.toBeNull();
      expect(validateState(s.game, captureState(s.game))).toBeNull();
    }
    expect(met).toBeGreaterThan(5);
    expect(met).toBeLessThan(30);
  });
});

describe("técnicas perdidas", () => {
  it("cada ruína guarda um saber diferente, e o mundo de uma semente não muda", () => {
    for (let seed = 0; seed < 50; seed++) {
      const found = generate(seed).lands.filter((l) => l.kind === "ruina").map((l) => l.technique);
      expect(new Set(found).size).toBe(3);
    }
  });

  const ruin = () => {
    const s = start();
    const land = landsOf(s.atlas).find((l) => l.kind === "ruina")!;
    s.atlas.known[land.id] = { kind: "ruina", days: land.days, source: "teste", day: 1 };
    s.atlas.at = land.id;
    explore(s.state, s.adventure, s.world);
    return { ...s, id: land.technique! };
  };

  it("anota na ruína, alguém do ofício aprende, e some se essa pessoa partir sem livro", () => {
    const s = ruin();
    const holder = s.context.data.workers.find((w) => w.professions.includes(TECHNIQUES.find((t) => t.id === s.id)!.holder))!.id;
    expect(s.state.notes).toEqual([s.id]);
    expect(teachable(s.context, s.state, s.world, holder).map((t) => t.id)).toEqual([s.id]);
    expect(teach(s.context, s.state, s.world, holder, s.id)).toBe(true);
    const villager = s.world.villagers.find((v) => v.id === holder)!;
    villager.away = true;
    expect(active(s.state, s.world, s.id)).toBe(false);
    villager.away = false;
    expect(writeBook(s.state, s.world, s.id, "estalagem")).toBeNull();
    villager.away = true;
    expect(active(s.state, s.world, s.id)).toBe(true);
    villager.away = false;
    expect(validateState(s.game, captureState(s.game))).toBeNull();
  });

  it("os efeitos existem: mais trigo, venda melhor e viagem mais curta", () => {
    const s = start();
    s.state.techniques = Object.fromEntries(["irrigacao", "vidro", "estrelas"].map((id) => [id, { holder: "lia", written: true }]));
    const wet = growthToday(s.context.data, s.state, s.world);
    s.state.society!.drought = 9;
    expect(growthToday(s.context.data, s.state, s.world)).toBe(wet);
    s.state.techniques!["irrigacao"]!.written = false;
    s.state.techniques!["irrigacao"]!.holder = "ninguem";
    expect(growthToday(s.context.data, s.state, s.world)).toBeLessThan(wet / 2);
    expect(tripDays(s.state, s.world, 4)).toBe(3);
    s.atlas.cargo = { sal: 1 };
    const before = balanceOf(s.state.money, HERO_ACCOUNT);
    sellGood(s.state, s.world, "sal");
    expect(balanceOf(s.state.money, HERO_ACCOUNT) - before).toBe(6);
  });
});
