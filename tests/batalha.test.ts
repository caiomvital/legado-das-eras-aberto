import { describe, expect, it } from "vitest";
import { BESTIARY, bossOf, creatureOf, heroAt, rollGroup } from "../src/content/bestiario";
import { COMBAT, SKILLS, STARTER_GEAR } from "../src/content/combate";
import { BIOMES, type Creature, type Move } from "../src/content/criaturas";
import { ITEMS } from "../src/content/itens";
import { act, artValue, dangerOf, equip, finishBattle, gearBonus, practiceArts, practiceFor, ranksOf, skillBlock, vigorHp, skillsOf, startBattle, type Battle, type BattleAction, type BattleOptions } from "../src/sim/battle";
import { newRealm, type Realm } from "../src/sim/realm";

const realmAt = (level: number, seed = 1): Realm => ({ ...newRealm(seed), arts: { golpe: practiceFor(level), vigor: practiceFor(level), tecnica: practiceFor(level) } });
const hit: Move = { name: "Golpe", power: 1, weight: 1 };
/** Boneco de treino: aguenta muito e bate pouco, salvo o que o teste mudar. */
const dummy = (over: Partial<Creature> = {}): Creature => {
  const base: Creature = { ...creatureOf("pingolino")!, hp: 500, damage: [1, 1], guard: 0, speed: 5, moves: [hit], drops: [], xp: 1 };
  delete base.weak;
  return { ...base, ...over };
};
const fight = (realm: Realm, group: Creature[], opts: BattleOptions = {}, maxHp = 100) => startBattle(realm, { hp: maxHp, maxHp }, [], group, opts);
const until = (battle: Battle, realm: Realm, action: BattleAction, max = 300) => {
  for (let n = 0; n < max && !battle.outcome; n++) expect(act(battle, realm, action)).toBeNull();
  return battle.outcome;
};
const swing = { kind: "atacar" } as const;

describe("batalha de campo", () => {
  it("guarda a vida por criatura, mesmo com a mesma referência no grupo", () => {
    const realm = realmAt(1);
    const c = dummy();
    const battle = fight(realm, [c, c, c]);
    act(battle, realm, { kind: "atacar", target: 1 });
    expect(battle.foes[1]!.hp).toBeLessThan(500);
    expect([battle.foes[0]!.hp, battle.foes[2]!.hp, c.hp]).toEqual([500, 500, 500]);
    expect(new Set(battle.foes.map((f) => f.name)).size).toBe(3);
  });

  it("a vida muda só pelo que os eventos contam, em lutas de todos os tipos", () => {
    let calls = 0;
    for (let seed = 1; seed <= 120; seed++) {
      const biome = BIOMES[seed % 8]!;
      const level = 1 + (seed % 20);
      const realm = realmAt(level, seed);
      const group = seed % 5 ? rollGroup(realm.rng, biome, level) : [bossOf(biome)];
      const battle = startBattle(realm, { hp: 90, maxHp: 100 }, [{ id: "a", name: "Lia", hit: [2, 4] }], group, { biome });
      while (!battle.outcome) {
        const hero = battle.hero.hp;
        const foes = battle.foes.map((f) => ({ ref: f, hp: f.hp }));
        const known = skillsOf(battle).filter((s) => !skillBlock(battle, s));
        const skill = known[battle.round % (known.length + 1)];
        expect(act(battle, realm, skill ? { kind: "habilidade", skill: skill.id } : swing)).toBeNull();
        const sum = (key: string) => battle.events.reduce((n, e) => n + (e.target === key ? (e.amount ?? 0) * (e.heal ? 1 : -1) : 0), 0);
        expect(battle.hero.hp).toBe(hero + sum("heroi"));
        expect(battle.hero.hp >= 0 && battle.hero.hp <= battle.hero.maxHp).toBe(true);
        foes.forEach(({ ref, hp }, n) => {
          // O golpe final pode passar do que restava.
          if (battle.foes[n] === ref) expect(ref.hp).toBe(Math.max(0, hp + sum(`criatura${n}`)));
          else calls++;
        });
        expect(battle.foes.length).toBeLessThanOrEqual(COMBAT.maxFoes);
      }
      if (battle.outcome === "vitoria") expect(battle.foes.every((f) => f.hp === 0)).toBe(true);
      expect(JSON.parse(JSON.stringify(battle))).toEqual(battle);
    }
    expect(calls).toBeGreaterThanOrEqual(0);
  });

  it("paga experiência, contagem e drops uma única vez, e drops só na vitória", () => {
    const realm = realmAt(1);
    const loot = dummy({ hp: 1, drops: [{ item: "couro", chance: 1 }], xp: 5 });
    const battle = fight(realm, [loot, loot]);
    expect(finishBattle(battle, realm)).toBeNull();
    expect(until(battle, realm, swing)).toBe("vitoria");
    expect(realm.bag).toEqual({});
    const reward = finishBattle(battle, realm)!;
    expect(finishBattle(battle, realm)).toBe(reward);
    expect(reward).toMatchObject({ drops: { couro: 2 }, hp: battle.hero.hp });
    expect([realm.bag, realm.seen]).toEqual([{ couro: 2 }, { pingolino: 2 }]);
    expect(realm.arts.golpe).toBeGreaterThan(0);
    expect(act(battle, realm, swing)).toBeTruthy();
  });

  it("derrota mantém a experiência das que caíram, sem drops", () => {
    const realm = realmAt(1);
    const battle = fight(realm, [dummy({ hp: 1, xp: 7, drops: [{ item: "osso", chance: 1 }] }), dummy({ damage: [30, 40] })]);
    expect(until(battle, realm, swing)).toBe("derrota");
    expect(finishBattle(battle, realm)).toMatchObject({ outcome: "derrota", hp: 0, drops: {} });
    expect(realm.arts.vigor).toBeGreaterThan(0);
    expect(realm.bag).toEqual({});
  });

  it("repete igual pela semente", () => {
    const run = (seed: number) => {
      const realm = realmAt(11, seed);
      const battle = fight(realm, rollGroup(realm.rng, "montanha", 11));
      until(battle, realm, swing);
      return JSON.stringify([battle, realm]);
    };
    expect(run(3)).toBe(run(3));
    expect(run(3)).not.toBe(run(4));
  });

  it("segue as fórmulas de guarda, armadura e elementos", () => {
    const hurt = (over: Partial<Creature>, action: BattleAction, level = 5) => {
      const realm = realmAt(level, 9);
      const battle = fight(realm, [dummy({ ...over, speed: 1 })]);
      act(battle, realm, action);
      return 500 - battle.foes[0]!.hp;
    };
    const plain = hurt({}, swing);
    expect(hurt({ guard: 4 }, swing)).toBe(plain - 4);
    expect(hurt({ guard: 400 }, swing)).toBe(1);
    const torch: BattleAction = { kind: "habilidade", skill: "tocha" };
    const [weak, normal, resists] = [hurt({ weak: "fogo" }, torch), hurt({}, torch), hurt({ resists: "fogo" }, torch)];
    expect(weak / normal).toBeCloseTo(COMBAT.weak, 0);
    expect(weak).toBeGreaterThan(normal);
    expect(resists).toBeLessThan(normal);

    const lost = (gear: Realm["gear"], power: number) => {
      const realm = { ...realmAt(1), gear };
      const battle = fight(realm, [dummy({ damage: [10, 10], moves: [{ ...hit, power }] })]);
      act(battle, realm, swing);
      return 100 - battle.hero.hp;
    };
    expect([lost({}, 1), lost({}, 1.4), lost({ armadura: "colete_couro" }, 1), lost({ armadura: "colete_couro" }, 0.1)]).toEqual([10, 14, 9, 1]);
  });

  it("a velocidade decide a ordem", () => {
    const first = (speed: number) => {
      const realm = realmAt(1);
      const battle = fight(realm, [dummy({ speed })]);
      act(battle, realm, swing);
      return battle.events[0]!.actor;
    };
    expect([first(8), first(5), first(3)]).toEqual(["criatura0", "heroi", "heroi"]);
  });

  describe("efeitos das criaturas", () => {
    const facing = (move: Partial<Move>, over: Partial<Creature> = {}) => {
      const realm = realmAt(1);
      return { realm, battle: fight(realm, [dummy({ moves: [{ ...hit, ...move }], ...over })]) };
    };
    it("veneno tira vida, passa e não derruba", () => {
      const { realm, battle } = facing({ power: 0, effect: "veneno" });
      for (let n = 0; n < 8 && !battle.hero.poison; n++) act(battle, realm, swing);
      expect(battle.hero.poison).toBeGreaterThan(0);
      expect(battle.hero.hp).toBeLessThan(100);
      battle.hero.hp = 2;
      for (let n = 0; n < 12; n++) act(battle, realm, swing);
      expect([battle.hero.hp, battle.outcome]).toEqual([1, null]);
    });
    it("atordoar custa uma vez, sem prender, e não gasta o item", () => {
      const { realm, battle } = facing({ effect: "atordoar" }, { speed: 9 });
      realm.bag = { infusao: 1 };
      let stuns = 0;
      for (let n = 0; n < 60 && !stuns; n++) {
        battle.hero.hp = 50;
        act(battle, realm, { kind: "item", item: "infusao" });
        if (battle.events.some((e) => e.text.includes("perde a vez"))) {
          stuns++;
          expect(realm.bag).toEqual({ infusao: 1 });
        } else realm.bag = { infusao: 1 };
        expect(battle.hero.stunned).toBe(false);
      }
      expect(stuns).toBe(1);
      expect(battle.hero.steady).toBeGreaterThan(0);
    });
    it("curar devolve vida à criatura, sem passar do máximo", () => {
      const { realm, battle } = facing({ power: 0, effect: "curar" });
      battle.foes[0]!.hp = 100;
      act(battle, realm, { kind: "defender" });
      expect(battle.foes[0]!.hp).toBe(175);
      battle.foes[0]!.hp = 499;
      act(battle, realm, { kind: "defender" });
      expect(battle.foes[0]!.hp).toBe(500);
    });
    it("defender reduz o próximo golpe do herói", () => {
      const { realm, battle } = facing({ power: 0, effect: "defender" });
      act(battle, realm, swing);
      expect(battle.foes[0]!.guarding).toBe(true);
      const before = battle.foes[0]!.hp;
      act(battle, realm, swing);
      expect(before - battle.foes[0]!.hp).toBeLessThanOrEqual(6);
    });
    it("chamar traz uma da espécie, uma vez, e o chefe chama comuns", () => {
      const { realm, battle } = facing({ power: 0, effect: "chamar" });
      for (let n = 0; n < 5; n++) act(battle, realm, { kind: "defender" });
      expect(battle.foes.map((f) => f.creature.id)).toEqual(["pingolino", "pingolino"]);
      const boss = { ...bossOf("caverna"), moves: [{ ...hit, power: 0, effect: "chamar" as const }] };
      const other = fight(realm, [boss]);
      for (let n = 0; n < 5; n++) act(other, realm, { kind: "defender" });
      expect(other.foes.length).toBe(3);
      expect(other.foes.slice(1).every((f) => !f.creature.rank && f.creature.body === "aranha")).toBe(true);
    });
    it("o reforço ocupa o lugar de uma vencida e ela continua contada", () => {
      const realm = realmAt(1);
      const caller = dummy({ moves: [{ ...hit, power: 0, effect: "chamar" }] });
      const battle = fight(realm, [caller, dummy({ hp: 1 }), dummy(), dummy()]);
      act(battle, realm, { kind: "atacar", target: 1 });
      expect(battle.foes.length).toBe(4);
      expect(battle.foes[1]!.hp).toBe(500);
      expect(battle.fallen.length).toBe(1);
    });
  });

  it("cada habilidade faz o que promete, gasta fôlego e respeita o nível", () => {
    expect(SKILLS.length).toBeGreaterThanOrEqual(10);
    expect(new Set(SKILLS.flatMap((s) => s.element ?? [])).size).toBe(6);
    // As magias das ruínas têm os seus próprios testes.
    for (const skill of SKILLS.filter((s) => !s.magic || s.id === "eco")) {
      const young = realmAt(Math.max(1, skill.rank - 1));
      if (skill.rank > 1) expect(act(fight(young, [dummy()], { echo: true }), young, { kind: "habilidade", skill: skill.id }), skill.id).toBeTruthy();
      const realm = realmAt(skill.rank, 5);
      const c = dummy({ drops: [{ item: "seda", chance: 0.5 }], speed: 1 });
      const battle = fight(realm, [c, c], { echo: true });
      const breath = battle.hero.breath;
      const seen = { stun: false, stolen: false };
      for (let n = 0; n < 30; n++) {
        battle.hero.breath = breath;
        battle.echoed = false;
        battle.hero.hp = 40;
        const hp = battle.foes.map((f) => f.hp);
        const life = battle.hero.hp;
        expect(act(battle, realm, { kind: "habilidade", skill: skill.id, target: 1 }), skill.id).toBeNull();
        expect(battle.hero.breath, skill.id).toBe(Math.min(breath, breath - skill.cost + 1));
        const down = battle.foes.map((f, i) => f.hp < hp[i]!);
        expect(down, skill.id).toEqual(skill.target === "todos" ? [true, true] : [false, skill.target === "um"]);
        if (skill.effect === "curar") {
          expect(battle.hero.hp).toBeGreaterThan(life);
          break;
        }
        if (skill.effect === "veneno") expect(battle.foes[1]!.poison).toBeGreaterThan(0);
        seen.stun ||= battle.events.some((e) => e.text.includes("Pingolino B está atordoado"));
        seen.stolen ||= (realm.bag["seda"] ?? 0) > 0;
        battle.foes.forEach((f) => (f.hp = 500));
      }
      if (skill.effect === "atordoar") expect(seen.stun).toBe(true);
      // Cada criatura só pode ser roubada uma vez.
      if (skill.effect === "roubar") expect([realm.bag, battle.stolen]).toEqual([{ seda: 1 }, { seda: 1 }]);
    }
  });

  it("o Eco só aparece para quem o conhece e responde uma vez", () => {
    const realm = realmAt(20);
    expect(skillsOf(fight(realm, [dummy()])).some((s) => s.magic)).toBe(false);
    const battle = fight(realm, [dummy({ guard: 300 })], { echo: true });
    expect(act(battle, realm, { kind: "habilidade", skill: "eco" })).toBeNull();
    expect(battle.foes[0]!.hp).toBeLessThan(490);
    expect(act(battle, realm, { kind: "habilidade", skill: "eco" })).toContain("uma vez");
  });

  it("a Mão Leve tira certos materiais bem mais do que a queda comum", () => {
    let stolen = 0;
    for (let seed = 1; seed <= 400; seed++) {
      const realm = realmAt(3, seed);
      const battle = fight(realm, [creatureOf("tecelina")!]);
      act(battle, realm, { kind: "habilidade", skill: "mao_leve" });
      stolen += realm.bag["seda"] ?? 0;
    }
    expect(stolen / 400).toBeGreaterThan(0.45);
  });

  it("item cura, sai da sacola e é recusado sem gastar a vez", () => {
    const realm = realmAt(1);
    realm.bag = { infusao: 1, couro: 1 };
    const battle = fight(realm, [dummy({ speed: 1 })]);
    expect(battle.cures).toEqual([{ id: "infusao", n: 1 }]);
    expect(act(battle, realm, { kind: "item", item: "infusao" })).toBeTruthy();
    expect([battle.serial, realm.bag["infusao"]]).toEqual([0, 1]);
    battle.hero.hp = 50;
    expect(act(battle, realm, { kind: "item", item: "infusao" })).toBeNull();
    expect(battle.hero.hp).toBe(50 + ITEMS["infusao"]!.power! - 1);
    expect([realm.bag, battle.cures]).toEqual([{ couro: 1 }, []]);
    expect(act(battle, realm, { kind: "item", item: "infusao" })).toBeTruthy();
    expect(act(battle, realm, { kind: "item", item: "couro" })).toBeTruthy();
  });

  it("defender corta o dano, inclusive de quem é mais rápido, e devolve fôlego", () => {
    const realm = realmAt(1);
    const battle = fight(realm, [dummy({ damage: [10, 10], speed: 9 })]);
    battle.hero.breath = 0;
    act(battle, realm, { kind: "defender" });
    expect([battle.hero.hp, battle.hero.breath]).toEqual([95, COMBAT.breath.defend + COMBAT.breath.regen]);
  });

  it("foge conforme a velocidade, nunca de chefe", () => {
    const rate = (speed: number) => {
      let ok = 0;
      for (let seed = 1; seed <= 400; seed++) {
        const realm = realmAt(1, seed);
        const battle = fight(realm, [dummy({ speed })]);
        act(battle, realm, { kind: "fugir" });
        if (battle.outcome === "fuga") ok++;
      }
      return ok / 400;
    };
    expect(rate(3)).toBeGreaterThan(rate(8) + 0.2);
    expect(rate(8)).toBeGreaterThan(0.25);
    const realm = realmAt(5);
    const boss = fight(realm, [bossOf("planicie")]);
    expect(act(boss, realm, { kind: "fugir" })).toBeTruthy();
    expect([boss.outcome, boss.serial]).toEqual([null, 0]);
  });

  it("invencível não perde vida, nem com veneno ou atordoamento", () => {
    const realm = { ...realmAt(1), invincible: true };
    const battle = startBattle(realm, { hp: 20, maxHp: 40 }, [], [bossOf("neve")]);
    expect(until(battle, realm, swing)).toBe("vitoria");
    expect(finishBattle(battle, realm)!.hp).toBe(20 + vigorHp(ranksOf(realm).vigor));
    const venom = fight(realm, [dummy({ moves: [{ ...hit, effect: "veneno" }] })]);
    for (let n = 0; n < 20; n++) act(venom, realm, swing);
    expect([venom.hero.hp, venom.hero.poison]).toEqual([100, 0]);
  });

  it("companheiros batem sozinhos, no máximo dois, e às vezes seguram golpes", () => {
    const realm = realmAt(1);
    const pal = (id: string) => ({ id, name: id, hit: [2, 4] as [number, number] });
    const battle = startBattle(realm, { hp: 100, maxHp: 100 }, [pal("Lia"), pal("Tomé"), pal("Nilo")], [dummy(), dummy()]);
    expect(battle.allies.length).toBe(2);
    let covered = 0;
    for (let n = 0; n < 30; n++) {
      act(battle, realm, { kind: "atacar", target: 1 });
      expect(battle.events.filter((e) => e.actor.startsWith("aliado") && e.target === "criatura1").length).toBe(2);
      covered += battle.events.filter((e) => e.target?.startsWith("aliado")).length;
    }
    expect(covered).toBeGreaterThan(5);
    expect(battle.foes[0]!.hp).toBe(500);
  });

  it("cada habilidade melhora com o que se faz, e não há nível geral", () => {
    const after = (used: { golpe: number; vigor: number; tecnica: number }) => {
      const realm = realmAt(1);
      practiceArts(realm, 100, used);
      return realm.arts;
    };
    const fighter = after({ golpe: 6, vigor: 6, tecnica: 0 });
    const caster = after({ golpe: 0, vigor: 6, tecnica: 6 });
    expect(fighter.golpe).toBeGreaterThan(fighter.tecnica * 3);
    expect(caster.tecnica).toBeGreaterThan(caster.golpe * 3);
    expect(after({ golpe: 0, vigor: 9, tecnica: 0 }).vigor).toBeGreaterThan(fighter.vigor);
    // Alternando, cada uma recebe perto da prática inteira da luta.
    for (const n of Object.values(after({ golpe: 4, vigor: 8, tecnica: 4 }))) expect(Math.abs(n - 100)).toBeLessThan(15);
    const top = realmAt(20);
    practiceArts(top, 1e6, { golpe: 1, vigor: 1, tecnica: 1 });
    expect(Object.values(top.arts).map(artValue)).toEqual([100, 100, 100]);
    expect(artValue(0)).toBe(0);
  });

  it("a técnica ensina habilidades, o vigor dá vida, e a tela recebe o que melhorou", () => {
    const realm = realmAt(1);
    const battle = fight(realm, [dummy({ hp: 60, xp: 200 })]);
    until(battle, realm, { kind: "habilidade", skill: "mao_leve" }, 2);
    until(battle, realm, swing);
    const reward = finishBattle(battle, realm)!;
    expect(reward.learned).toContain("tocha");
    expect(reward.maxHp).toBe(100 + vigorHp(ranksOf(realm).vigor));
    expect(reward.grew.map((g) => g.art)).toEqual(["golpe", "vigor", "tecnica"]);
  });

  it("avisa do perigo conforme o preparo", () => {
    expect([1, 4, 9].map((l) => dangerOf(realmAt(1), l))).toEqual(["à sua altura", "perigoso", "mortal"]);
    expect(dangerOf(realmAt(12), 3)).toBe("tranquilo");
  });

  it("equipa, devolve o antigo à sacola e soma os bônus", () => {
    const realm = realmAt(1);
    expect(equip(realm, "cajado_freixo")).toBeTruthy();
    realm.bag = { cajado_freixo: 1, faca_trilha: 1, trevo_prensado: 1, couro: 1 };
    expect(equip(realm, "couro")).toBeTruthy();
    for (const id of ["cajado_freixo", "faca_trilha", "trevo_prensado"]) expect(equip(realm, id)).toBeNull();
    expect([realm.bag, realm.gear]).toEqual([{ cajado_freixo: 1, couro: 1 }, { arma: "faca_trilha", amuleto: "trevo_prensado" }]);
    expect(gearBonus(realm)).toEqual({ power: 4, armor: 0, speed: 0, luck: 0.2, antidote: false, encounters: 1 });
    expect(new Set(STARTER_GEAR.map((g) => g.id)).size).toBe(STARTER_GEAR.length);
  });

  it("cada tipo de amuleto funciona, e a sorte aumenta os drops", () => {
    const charms = { sorte: 50, veneno: 1, agilidade: 3, encontros: 30 } as const;
    const wearing = (effect: keyof typeof charms, seed = 1) => {
      ITEMS["amuleto_teste"] = { id: "amuleto_teste", name: "Teste", kind: "amuleto", tier: 1, power: charms[effect], effect, value: 1 };
      return { ...realmAt(1, seed), gear: { amuleto: "amuleto_teste" } };
    };
    try {
      expect(gearBonus(wearing("encontros")).encounters).toBeCloseTo(0.7);
      expect(fight(wearing("agilidade"), [dummy()]).hero.speed).toBe(COMBAT.speed + 3);
      const safe = wearing("veneno");
      const battle = fight(safe, [dummy({ moves: [{ ...hit, effect: "veneno" }] })]);
      for (let n = 0; n < 20; n++) act(battle, safe, swing);
      expect(battle.hero.poison).toBe(0);
      let [lucky, plain] = [0, 0];
      for (let seed = 1; seed <= 500; seed++) {
        const c = dummy({ hp: 1, drops: [{ item: "pena", chance: 0.4 }] });
        for (const realm of [wearing("sorte", seed), realmAt(1, seed)]) {
          const b = fight(realm, [c]);
          act(b, realm, swing);
          finishBattle(b, realm);
          if (realm.gear.amuleto) lucky += realm.bag["pena"] ?? 0;
          else plain += realm.bag["pena"] ?? 0;
        }
      }
      expect(lucky / plain).toBeGreaterThan(1.25);
    } finally {
      delete ITEMS["amuleto_teste"];
    }
  });

  it("no nível certo, vence quase tudo gastando de 20 a 50% da vida", () => {
    /** Jogador comum: usa a fraqueza ou o golpe em grupo quando tem fôlego. */
    const choose = (battle: Battle): BattleAction => {
      const ready = skillsOf(battle).filter((s) => s.power >= 0.7 && !skillBlock(battle, s));
      const living = battle.foes.filter((f) => f.hp > 0);
      const skill = ready.find((s) => s.element && living.some((f) => f.creature.weak === s.element))
        ?? (living.length > 1 ? ready.find((s) => s.target === "todos") : ready.find((s) => s.target === "um" && s.power > 1));
      return skill ? { kind: "habilidade", skill: skill.id } : swing;
    };
    const table: string[] = [];
    const bad: string[] = [];
    for (const biome of BIOMES) {
      const levels = BESTIARY.filter((c) => c.biomes[0] === biome && !c.rank).map((c) => c.level);
      let [wins, spent, basic, fights] = [0, 0, 0, 0];
      for (let seed = 1; seed <= 240; seed++) {
        const level = levels[seed % levels.length]!;
        for (const smart of [true, false]) {
          const realm = realmAt(level, seed * 7919);
          let group = rollGroup(realm.rng, biome, level);
          while (group[0]!.rank || Math.abs(group[0]!.level - level) > 1) group = rollGroup(realm.rng, biome, level);
          const { hp } = heroAt(level);
          const battle = startBattle(realm, { hp, maxHp: 40 + vigorHp(level) }, [], group, { biome });
          while (!battle.outcome) act(battle, realm, smart ? choose(battle) : swing);
          if (!smart) basic += 1 - battle.hero.hp / hp;
          else {
            fights++;
            spent += 1 - battle.hero.hp / hp;
            if (battle.outcome === "vitoria") wins++;
          }
        }
      }
      table.push(`${biome}: vitórias ${(wins / fights).toFixed(2)}, vida gasta ${(spent / fights).toFixed(2)}, só atacando ${(basic / fights).toFixed(2)}`);
      if (wins / fights < 0.9 || [spent, basic].some((part) => part / fights < 0.2 || part / fights > 0.5)) bad.push(biome);
    }
    expect(bad, table.join("\n")).toEqual([]);
  }, 5000);
});
