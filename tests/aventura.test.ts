import { createValley, worldGrid } from "../src/content/regioes";
import { describe, expect, it } from "vitest";
import { ADVENTURE } from "../src/content/aventura";
import { BLUEPRINTS, createEconomyData, SCENARIOS } from "../src/content/economia";
import { createRoutines, PEOPLE } from "../src/content/moradores";
import { createVillage } from "../src/content/vila";
import {
  acceptQuest, combatAction, createAdventure, interactionAt, pickUpItem, stepAdventure,
  type CombatAction,
} from "../src/sim/adventure";
import { isPaused, setPause } from "../src/sim/clock";
import { isWalkable } from "../src/sim/grid";
import { advanceGame, createGame, finishCombat, deliverQuest, type Game } from "../src/sim/game";
import { balanceOf } from "../src/sim/money";
import { commandMoveTo } from "../src/sim/hero";
import { findPath } from "../src/sim/path";
import { orderBuilding, placementError } from "../src/sim/placement";

const { creature, quest, reach } = ADVENTURE;

function setup(seed = 1) {
  const village = createVillage();
  const routines = createRoutines(village);
  // A partida usa a grade com as duas regiões, como o jogo.
  village.grid = worldGrid(village.grid, createValley().grid);
  const context = { grid: village.grid, data: createEconomyData(village, routines) };
  const game = createGame(village.spawn, routines, seed, { context, initial: SCENARIOS["m3"] }, ADVENTURE);
  const state = game.adventure!.state;
  const run = (seconds: number, until?: () => boolean) => {
    for (let n = 0; n < seconds * 60; n++) {
      advanceGame(village.grid, game, routines, 1 / 60, null);
      if (until?.()) return true;
    }
    return !until;
  };
  const go = (x: number, z: number, until?: () => boolean) => {
    commandMoveTo(village.grid, game.hero, { x, z });
    return run(30, until ?? (() => game.hero.path.length === 0 || state.encounter !== null));
  };
  const meetWolf = () => {
    expect(go(creature.at.x, creature.at.z, () => state.encounter !== null)).toBe(true);
  };
  const fight = (action: CombatAction) => {
    for (let n = 0; n < 40 && state.encounter && !state.encounter.outcome; n++) {
      expect(combatAction(ADVENTURE, state, action)).toBeNull();
    }
    return finishCombat(village.grid, game);
  };
  return { village, routines, context, game, state, run, go, meetWolf, fight };
}

const snapshot = (game: Game) => JSON.stringify([game.world, game.economy!.state, game.hero]);

describe("caminho e contato", () => {
  it("o lobo e a sacola ficam além da ponte, em terreno alcançável", () => {
    const { village } = setup();
    for (const p of [creature.at, quest.itemAt]) {
      expect(p.x).toBeGreaterThan(24);
      expect(findPath(village.grid, village.spawn, p, 0.3).length).toBeGreaterThan(0);
    }
  });

  it("não dá para chegar à sacola sem enfrentar o lobo", () => {
    const state = createAdventure(ADVENTURE, 1);
    expect(stepAdventure(ADVENTURE, state, { x: quest.itemAt.x - reach.guard + 0.1, z: quest.itemAt.z }, 1)).toBe(true);
  });
});

describe("combate", () => {
  it("o mundo e as entregas param na batalha e voltam depois", () => {
    const s = setup();
    orderBuilding(s.context, s.game.economy!.state, s.village.ground, s.game.world, s.game.hero, BLUEPRINTS[0]!, 36, 56);
    const before = s.game.world.tick;
    s.meetWolf();
    expect(s.game.world.tick).toBeGreaterThan(before);
    expect(s.game.economy!.state.jobs.length).toBeGreaterThan(0);
    expect(isPaused(s.game.clock)).toBe(true);
    const frozen = snapshot(s.game);
    s.run(5);
    expect(snapshot(s.game)).toBe(frozen);
    s.fight("atacar");
    expect(isPaused(s.game.clock)).toBe(false);
    s.run(1);
    expect(snapshot(s.game)).not.toBe(frozen);
  });

  it("encerrar o combate não desfaz a pausa manual", () => {
    const s = setup();
    s.meetWolf();
    setPause(s.game.clock, "manual", true);
    s.fight("fugir");
    expect(s.game.clock.pauses).toEqual(["manual"]);
  });

  it("vitória derrota o lobo de vez", () => {
    const s = setup();
    s.meetWolf();
    expect(s.fight("atacar")).toBe("vitoria");
    expect(s.state.creatureAlive).toBe(false);
    s.go(46.5, 49.5);
    s.go(creature.at.x, creature.at.z);
    expect(s.state.encounter).toBeNull();
  });

  it("fuga afasta o herói sem recomeçar na hora, e o lobo volta a atacar depois", () => {
    const s = setup();
    s.meetWolf();
    expect(s.fight("fugir")).toBe("fuga");
    s.run(4);
    expect(s.state.encounter).toBeNull();
    expect(Math.hypot(s.game.hero.x - creature.at.x, s.game.hero.z - creature.at.z)).toBeGreaterThan(reach.rearm);
    expect(isWalkable(s.village.grid, Math.floor(s.game.hero.x), Math.floor(s.game.hero.z))).toBe(true);
    s.meetWolf();
    expect(s.state.encounter!.creatureHp).toBe(creature.hp);
  });

  it("derrota resgata o herói na vila com vida e curativos", () => {
    const s = setup();
    s.state.hp = 3;
    s.state.bandages = 0;
    s.meetWolf();
    expect(s.fight("defender")).toBe("derrota");
    expect({ x: s.game.hero.x, z: s.game.hero.z }).toEqual(ADVENTURE.rescueAt);
    expect([s.state.hp, s.state.bandages, s.state.creatureAlive]).toEqual([ADVENTURE.hero.hp, ADVENTURE.hero.bandages, true]);
  });

  it("valida as ações e é determinístico pela semente", () => {
    const s = setup();
    expect(combatAction(ADVENTURE, s.state, "atacar")).not.toBeNull();
    s.meetWolf();
    expect(combatAction(ADVENTURE, s.state, "curativo")).toBe("A vida já está cheia");
    expect(s.state.encounter!.round).toBe(1);
    combatAction(ADVENTURE, s.state, "atacar");
    const hurt = s.state.hp;
    expect(combatAction(ADVENTURE, s.state, "curativo")).toBeNull();
    expect(s.state.bandages).toBe(1);
    expect(s.state.hp).toBeGreaterThan(hurt - ADVENTURE.creature.damage[1]);
    const log = (seed: number) => {
      const a = setup(seed);
      a.meetWolf();
      a.fight("atacar");
      return [a.state.hp, a.state.rng.state];
    };
    expect(log(7)).toEqual(log(7));
  });

  it("quem só ataca vence, para várias sementes", () => {
    for (let seed = 1; seed <= 200; seed++) {
      const state = createAdventure(ADVENTURE, seed);
      stepAdventure(ADVENTURE, state, creature.at, 0);
      while (!state.encounter!.outcome) combatAction(ADVENTURE, state, "atacar");
      expect(state.encounter!.outcome, `semente ${seed}`).toBe("vitoria");
    }
  });
});

describe("missão", () => {
  it("o pedido vem de quem tem a profissão, e a recompensa sai uma vez", () => {
    const s = setup();
    const baker = PEOPLE.find((p) => p.professions.includes(quest.giver))!;
    const at = () => s.game.world.villagers.filter((v) => v.id === baker.id);
    const near = () => interactionAt(ADVENTURE, s.state, at()[0]!, at());
    expect(near()).toEqual({ kind: "pedido", person: baker.id });
    expect(deliverQuest(s.game)).toBe(false);
    acceptQuest(s.state);
    expect(near()!.kind).toBe("lembrete");
    pickUpItem(s.state);
    expect(s.state.quest, "com o lobo vivo não se pega a sacola").toBe("aceita");
    s.meetWolf();
    s.fight("atacar");
    s.go(quest.itemAt.x, quest.itemAt.z);
    expect(interactionAt(ADVENTURE, s.state, s.game.hero, [])).toEqual({ kind: "item" });
    pickUpItem(s.state);
    expect(near()!.kind).toBe("entrega");
    expect(deliverQuest(s.game)).toBe(true);
    expect(deliverQuest(s.game)).toBe(false);
    acceptQuest(s.state);
    expect([balanceOf(s.game.economy!.state.money, "heroi"), s.state.quest, near()]).toEqual([quest.reward, "concluida", null]);
  });

  it("nenhuma obra pode cobrir o lobo ou a sacola", () => {
    const s = setup();
    for (const p of [creature.at, quest.itemAt]) {
      expect(placementError(s.context, s.game.economy!.state, s.village.ground, [], BLUEPRINTS[0]!, Math.floor(p.x), Math.floor(p.z))).not.toBeNull();
    }
  });
});
