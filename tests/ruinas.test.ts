import { describe, expect, it } from "vitest";
import { ADVENTURE } from "../src/content/aventura";
import { SKILLS } from "../src/content/combate";
import { fieldMap, FIELD_IDS, RUIN_MAP_IDS } from "../src/content/campos";
import { duelCreature } from "../src/content/duelos";
import { ITEMS } from "../src/content/itens";
import { NODES, TRAILS } from "../src/content/mundi";
import { FEAST, NAMES, QUESTIONS, RUINS, SIGNS, VOWS } from "../src/content/ruinas";
import { RELICS } from "../src/content/reliquias";
import { createAdventure, endEncounter, mirrorDuel, stepAdventure } from "../src/sim/adventure";
import { act, finishBattle, gearBonus, practiceFor, skillBlock, startBattle, type Battle } from "../src/sim/battle";
import { DEEDS, recordDeeds, storyOf } from "../src/sim/deeds";
import { bossSpot, fieldCard, winField } from "../src/sim/field";
import { isFree } from "../src/sim/grid";
import { findPath, reachableCells } from "../src/sim/path";
import { canEnter, nodeById } from "../src/sim/mundi";
import { newRealm, type Realm } from "../src/sim/realm";
import { claimRuin, cursedDays, keepVow, trialDone, trialView, vowNow } from "../src/sim/trials";

const body = { hp: 60, maxHp: 60 };
const maps = RUIN_MAP_IDS.map((id) => fieldMap(id)!);
const pick = (realm: Realm, id: string, stone: number, option = 0) => trialView(realm, id, stone, body).options[option]!.run();

/** Resolve a prova como quem leu e ouviu tudo. */
function solve(realm: Realm, id: string) {
  const ruin = RUINS.find((r) => r.id === id)!;
  if (ruin.trial === "ouvir") {
    trialView(realm, id, 0, body);
    for (const n of String(realm.flags[`prova:${id}:ordem`])) pick(realm, id, Number(n));
  } else if (ruin.trial === "trilhas") SIGNS.forEach((s, n) => pick(realm, id, n, s.right));
  else if (ruin.trial === "maos") pick(realm, id, 3);
  else if (ruin.trial === "nomes") for (let n = 0; n < NAMES.length; n++) {
    const { text } = trialView(realm, id, 3, body);
    pick(realm, id, 3, QUESTIONS.find((q) => text.endsWith(q.text))!.right);
  } else if (ruin.trial === "oferta") for (const n of [0, 1, 2]) pick(realm, id, n);
  else pick(realm, id, 0, 1);
}
const flagsOk = (realm: Realm) => Object.values(realm.flags).every((n) => Number.isInteger(n) && n >= 0);

describe("ruínas: mapas", () => {
  it("são seis, cada uma no fim de uma trilha que sai de um campo", () => {
    expect(NODES.filter((n) => n.kind === "ruina").map((n) => n.id).sort()).toEqual(RUINS.map((r) => r.id).sort());
    for (const r of RUINS) {
      const trails = TRAILS.filter((t) => t.a === r.id || t.b === r.id);
      expect(trails).toHaveLength(1);
      const gate = trails[0]!.a;
      expect(FIELD_IDS).toContain(gate);
      const realm = newRealm(1);
      expect(canEnter(realm, r.id, "capital")).toMatch(/conquiste/);
      for (const id of FIELD_IDS) realm.fields[id] = { wins: 9, conquered: true };
      expect(canEnter(realm, r.id, "capital")).toBeNull();
      expect(nodeById(r.id)!.name).toBe(r.name);
    }
  });

  it("tudo se alcança a pé, e só o segundo mapa tem quem guarda", () => {
    for (const map of maps) {
      const open = reachableCells(map.grid, map.spawn);
      expect(map.boss !== null, map.id).toBe(map.deep);
      for (const s of map.spots) {
        expect(isFree(map.grid, s.access.x, s.access.z, 0.3), `${map.id} ${s.id}`).toBe(true);
        const end = findPath(map.grid, map.spawn, s.access, 0.3).at(-1) ?? map.spawn;
        expect(Math.hypot(end.x - s.access.x, end.z - s.access.z), `${map.id} ${s.id}`).toBeLessThan(0.8);
      }
      for (const p of [...map.plants.map((f) => f.at), ...(map.boss ? [map.boss] : [])]) expect(open.has(Math.floor(p.z) * 32 + Math.floor(p.x)), map.id).toBe(true);
      for (const c of map.chests) expect([[1, 0], [-1, 0], [0, 1], [0, -1]].some(([x, z]) => open.has(Math.floor(c.at.z + z!) * 32 + Math.floor(c.at.x + x!))), c.id).toBe(true);
      expect(open.size, map.id).toBe(map.grid.blocked.filter((b) => !b).length);
      for (const s of map.spots.filter((x) => x.to)) expect(isFree(fieldMap(s.to!.map)!.grid, s.to!.at.x, s.to!.at.z, 0.3), map.id).toBe(true);
      expect(map.spots.filter((s) => s.service === "mundi"), map.id).toHaveLength(map.deep ? 0 : 1);
      expect(map.spots.some((s) => s.service === "prova"), map.id).toBe(!map.deep);
    }
  });
});

describe("ruínas: provas", () => {
  it("cada uma vai do começo ao fim: prova, quem guarda, magia e peça, pagas uma vez", () => {
    for (const r of RUINS) {
      const realm = newRealm(5);
      expect(trialDone(realm, r.id), r.id).toBe(false);
      expect(fieldCard(realm, r.id).find(([l]) => l === "Falta")![1]).toMatch(/prova/);
      solve(realm, r.id);
      expect(trialDone(realm, r.id), r.id).toBe(true);
      expect(bossSpot(realm, `${r.id}_2`)!.creature.id).toBe(r.guardian.id);
      expect(winField(realm, `${r.id}_2`, true)!.conquered).toBe(true);
      expect(bossSpot(realm, `${r.id}_2`)).toBeNull();
      expect(claimRuin(realm, `${r.id}_2`)).toBe(r);
      expect(claimRuin(realm, r.id)).toBeNull();
      expect(realm.bag[r.relic]).toBe(1);
      expect(SKILLS.find((s) => s.id === r.magic)!.magic).toBe(true);
      expect(ITEMS[r.relic]!.story).toBeTruthy();
      expect(flagsOk(realm)).toBe(true);
    }
  });

  it("errar volta ao começo, e o que se pega fecha a porta até devolver", () => {
    const realm = newRealm(2);
    trialView(realm, "ruina_aguas", 0, body);
    const first = Number(String(realm.flags["prova:ruina_aguas:ordem"])[0]);
    pick(realm, "ruina_aguas", first);
    const next = Number(String(realm.flags["prova:ruina_aguas:ordem"])[1]);
    expect(pick(realm, "ruina_aguas", (next % 3) + 1).cost).toBeGreaterThan(0);
    expect(realm.flags["prova:ruina_aguas"]).toBeUndefined();

    expect(pick(realm, "ruina_caminho", 0, 0).back).toBe(true);
    expect(trialView(realm, "ruina_caminho", 2, body).options).toEqual([]);

    pick(realm, "ruina_ouro", 0);
    expect(realm.bag[FEAST[0]!]).toBe(1);
    pick(realm, "ruina_ouro", 3);
    expect(trialDone(realm, "ruina_ouro")).toBe(false);
    pick(realm, "ruina_ouro", 0);
    expect(realm.bag[FEAST[0]!]).toBeUndefined();
    pick(realm, "ruina_ouro", 3);
    expect(trialDone(realm, "ruina_ouro")).toBe(true);
  });

  it("o fogo não mata quem está fraco", () => {
    const realm = newRealm(2);
    expect(trialView(realm, "ruina_sol", 0, { hp: 5, maxHp: 60 }).options[0]!.run().cost).toBeUndefined();
    expect(trialDone(realm, "ruina_sol")).toBe(false);
  });

  it("jura quebrada traz maldição por alguns dias; cumprida, não", () => {
    VOWS.forEach((_, n) => {
      const realm = newRealm(1);
      pick(realm, "ruina_inverno", 0, n);
      expect(vowNow(realm)).toBe(VOWS[n]!.label);
      expect(keepVow(realm, { kind: "atacar" }, 4)).toBeNull();
      const bad = [{ kind: "item", item: "infusao" }, { kind: "fugir" }, { kind: "defender" }] as const;
      expect(keepVow(realm, bad[n]!, 4)).toMatch(/jurou/);
      expect(keepVow(realm, bad[n]!, 4)).toBeNull();
      expect(cursedDays(realm, 4)).toBe(3);
      expect(cursedDays(realm, 7)).toBe(0);
    });
    const kept = newRealm(1);
    solve(kept, "ruina_inverno");
    claimRuin(kept, "ruina_inverno");
    expect(vowNow(kept)).toBeNull();
    expect(cursedDays(kept, 1)).toBe(0);
  });
});

describe("ruínas: magias e guardiões", () => {
  const ready = (level: number, magic?: string, seed = 3) => {
    const realm = newRealm(seed);
    const p = practiceFor(level);
    realm.arts = { golpe: p, vigor: p, tecnica: p };
    if (magic) realm.flags[`magia:${magic}`] = 1;
    return realm;
  };
  const start = (realm: Realm, level: number, id = "ruina_ouro"): Battle => startBattle(realm, { hp: 40 + 6 * (level - 1), maxHp: 40 + 6 * (level - 1) }, [{ id: "a", name: "Tomé", hit: [4, 7] }], [RUINS.find((r) => r.id === id)!.guardian]);

  it("sem aprender não se usa; aprendida, responde uma vez por luta e faz o que diz", () => {
    for (const r of RUINS) {
      const plain = ready(12);
      expect(act(start(plain, 12), plain, { kind: "habilidade", skill: r.magic })).toMatch(/ainda não sabe/);
      const realm = ready(12, r.magic), battle = start(realm, 12), skill = SKILLS.find((s) => s.id === r.magic)!;
      battle.hero.breath = battle.hero.maxBreath = 9;
      battle.hero.hp = 40;
      battle.hero.past = [90, 40];
      const before = battle.foes[0]!.hp;
      expect(act(battle, realm, { kind: "habilidade", skill: r.magic }), r.magic).toBeNull();
      if (skill.effect === "lembrar") expect(battle.events.find((e) => e.heal)!.amount).toBeGreaterThan(20);
      else expect(battle.foes[0]!.hp, r.magic).toBeLessThan(before);
      if (skill.toll) expect(battle.events[0]!.text).toMatch(/cobra/);
      if (skill.effect === "ouro") expect(Object.keys(battle.stolen)).toHaveLength(1);
      if (skill.effect === "jura") expect(battle.hero.shield).toBe(2);
      expect(skillBlock(battle, skill)).toMatch(/uma vez/);
    }
  });

  it("quem está à altura vence na maioria das vezes, e quem é fraco perde", () => {
    for (const r of RUINS) {
      const play = (level: number, seed: number) => {
        const realm = ready(level, undefined, seed);
        realm.bag.unguento = 2;
        const battle = start(realm, level, r.id);
        for (let n = 0; n < 80 && !battle.outcome; n++) {
          const hurt = battle.hero.hp < battle.hero.maxHp * 0.4 && battle.cures.length;
          act(battle, realm, hurt ? { kind: "item", item: "unguento" } : { kind: "atacar" });
        }
        return battle.outcome === "vitoria" ? 1 : 0;
      };
      const rate = (level: number) => Array.from({ length: 20 }, (_, s) => play(level, s + 1)).reduce<number>((a, b) => a + b, 0);
      expect(rate(Math.min(20, r.guardian.level + 2)), r.id).toBeGreaterThanOrEqual(13);
      expect(rate(Math.max(1, r.guardian.level - 7)), r.id).toBeLessThanOrEqual(8);
    }
  });

  it("à noite o lobo bate mais forte", () => {
    const taken = (night: boolean) => {
      let sum = 0;
      for (let s = 1; s <= 30; s++) {
        const realm = newRealm(s), battle = startBattle(realm, { hp: 400, maxHp: 400 }, [], [duelCreature(ADVENTURE.creature)], { night });
        act(battle, realm, { kind: "defender" });
        sum += 400 - battle.hero.hp;
      }
      return sum;
    };
    expect(taken(true)).toBeGreaterThan(taken(false));
  });
});

describe("a mesma luta em todo lugar", () => {
  it("lobo e sentinelas passam pela tela de batalha e mantêm as consequências", () => {
    const state = createAdventure(ADVENTURE, 1), realm = newRealm(4);
    expect(stepAdventure(ADVENTURE, state, ADVENTURE.creature.at, 0.1)).toBe(true);
    const battle = startBattle(realm, { hp: 40, maxHp: 40 }, [], [duelCreature(ADVENTURE.creature)]);
    expect([battle.foes[0]!.hp, battle.boss]).toEqual([ADVENTURE.creature.hp, false]);
    battle.foes[0]!.hp = 1;
    act(battle, realm, { kind: "atacar" });
    const reward = finishBattle(battle, realm)!;
    mirrorDuel(state, { foeHp: 0, hp: reward.hp, bandages: 1, outcome: battle.outcome });
    expect([state.creatureAlive, state.bandages, state.encounter!.outcome]).toEqual([false, 1, "vitoria"]);
    expect(endEncounter(ADVENTURE, state)).toBe("vitoria");
    expect(state.encounter).toBeNull();
  });
});

describe("itens com história", () => {
  it("a arma lembra onde venceu e quem caiu, e melhora com o costume", () => {
    const realm = newRealm(1);
    realm.gear.arma = "faca_trilha";
    expect(storyOf(realm, "faca_trilha")).toBeNull();
    const before = gearBonus(realm).power;
    const won = { outcome: "vitoria", foes: [{ creature: RUINS[0]!.guardian }] } as unknown as Battle;
    recordDeeds(realm, { ...won, outcome: "fuga" }, 3, "Vila do Cedro");
    expect(realm.tales).toBeUndefined();
    for (let n = 0; n < DEEDS.steps[0]!; n++) recordDeeds(realm, won, 3 + n, "Vila do Cedro");
    expect(gearBonus(realm).power).toBe(before + 1);
    expect(storyOf(realm, "faca_trilha")).toMatch(/dia 3, em Vila do Cedro: 20 vitórias.*Coro Submerso/);
  });
});

it("nada nas ruínas entrega o segredo, e as lendas se contradizem sem se ligar", () => {
  const texts = [
    ...RUINS.flatMap((r) => [r.name, r.ending, r.guardian.note, r.guardian.name, r.legends.coin, r.legends.coinless]),
    ...maps.flatMap((m) => m.spots.flatMap((s) => [s.name, s.text ?? ""])), ...RELICS.map((r) => r.story!),
    ...NODES.map((n) => n.note), ...NAMES.map((n) => n.text), ...QUESTIONS.map((q) => q.text), ...SIGNS.map((s) => s.text),
  ];
  expect(texts.join("\n")).not.toMatch(/s[ée]tim|mundos?\b|refeit|refaz|recriad|recome[çc]|tentativa|de novo|outra vez|deus(es)?\b|profecia|destino|escolhid[oa]|simula|arquivo|civiliza|era(s)? (passad|anterior)|antes d(e|o) (n[óo]s|tempo)/i);
  for (const r of RUINS) for (const o of RUINS) if (o !== r) expect(`${r.legends.coin} ${r.legends.coinless}`).not.toContain(o.name);
});
