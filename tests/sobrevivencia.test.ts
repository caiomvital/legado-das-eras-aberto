import { describe, expect, it } from "vitest";
import { ARCHIVE_DOOR, createArchive, DUNGEON } from "../src/content/arquivo";
import { ADVENTURE } from "../src/content/aventura";
import { createValley, worldGrid } from "../src/content/regioes";
import { createVillage } from "../src/content/vila";
import { createAdventure, stepAdventure } from "../src/sim/adventure";
import { TICKS_PER_DAY } from "../src/sim/clock";
import { hearTale, newDungeon, readTablet, relicBonus } from "../src/sim/dungeon";
import { HERO_ACCOUNT } from "../src/sim/economy";
import { isFree } from "../src/sim/grid";
import { balanceOf, pay } from "../src/sim/money";
import { tickRivals } from "../src/sim/rivals";
import { eatProvision, injure, injuredDays, takeProvision } from "../src/sim/survival";
import { setup } from "./povoado-apoio";

const day = (n: number) => (n - 1) * TICKS_PER_DAY;

describe("ferimentos e provisões", () => {
  it("derrota ou saída por um fio deixam ferida, que passa com os dias", () => {
    const state = createAdventure(ADVENTURE, 1);
    expect(injure(state, 1, false, 40)).toBe(0);
    state.hp = 3;
    expect(injure(state, 1, false, 40)).toBeGreaterThan(0);
    expect(injure(state, 1, true, 40)).toBeGreaterThan(0);
    expect(injuredDays(state, 2)).toBeGreaterThan(0);
    expect(injuredDays(state, 9)).toBe(0);
  });

  it("dentro do Arquivo a vida não volta sozinha", () => {
    const state = createAdventure(ADVENTURE, 1);
    state.hp = 10;
    stepAdventure(ADVENTURE, state, ARCHIVE_DOOR, 20);
    expect(state.hp).toBe(10);
    stepAdventure(ADVENTURE, state, { x: 82.5, z: 73.5 }, 20);
    expect(state.hp).toBeGreaterThan(10);
  });

  it("o pão sai do estoque, é pago, cabe até três e cura ao ser comido", () => {
    const s = setup();
    const adventure = createAdventure(ADVENTURE, 1);
    s.state.stock["padaria"]!["pao"] = 5;
    pay(s.state.money, 1, "recompensa", HERO_ACCOUNT, 25, "missão");
    const take = () => takeProvision(s.context, s.state, adventure, s.game.world, "padaria");
    expect([take(), take(), take()]).toEqual([null, null, null]);
    expect(take()).toMatch(/mochila/);
    expect(s.state.stock["padaria"]!["pao"]).toBe(2);
    expect(balanceOf(s.state.money, HERO_ACCOUNT)).toBeLessThan(25);
    adventure.hp = 10;
    expect(eatProvision(s.state, adventure, s.game.world, 40)).toBeNull();
    expect(adventure.hp).toBeGreaterThan(10);
    expect(adventure.provisions).toBe(2);
  });
});

describe("os Cinzentos", () => {
  const started = () => {
    const s = setup();
    const dungeon = newDungeon();
    readTablet(dungeon, s.state, 0, DUNGEON.tablets[0]!);
    for (const d of [1, 3]) tickRivals(DUNGEON, dungeon, s.state, { ...s.game.world, tick: day(d) });
    return { s, dungeon, at: (d: number) => tickRivals(DUNGEON, dungeon, s.state, { ...s.game.world, tick: day(d) }) };
  };

  it("acampam num ponto livre do Vau e, barrados, vão embora", () => {
    const { dungeon, at } = started();
    expect(dungeon.rival!.stage).toBe("acampados");
    const camp = DUNGEON.rival!.leader.at;
    const grid = worldGrid(createVillage().grid, createValley().grid, createArchive().grid);
    expect(isFree(grid, camp.x, camp.z, 0.3)).toBe(true);
    const state = createAdventure(ADVENTURE, 1);
    state.dungeon = dungeon;
    expect(stepAdventure(ADVENTURE, state, camp, 0.1)).toBe(true);
    expect(state.encounter!.foe).toBe("cinzento");
    dungeon.defeated.push("cinzento");
    at(4);
    expect(dungeon.rival!.stage).toBe("vencidos");
  });

  it("se entrarem, levam a arma, mas as inscrições continuam legíveis", () => {
    const { s, dungeon, at } = started();
    at(20);
    expect(dungeon.rival!.stage).toBe("entraram");
    for (const t of DUNGEON.tablets) {
      expect(dungeon.defeated).toContain(t.guardian);
      readTablet(dungeon, s.state, day(20), t);
    }
    expect(relicBonus(DUNGEON, dungeon)).toBe(0);
  });
});

describe("a verdade sem entrar", () => {
  it("amigos contam um pedaço por dia, até completar", () => {
    const s = setup();
    const dungeon = newDungeon();
    const hear = (d: number, who: string) => hearTale(DUNGEON, dungeon, s.state, day(d), who);
    expect(hear(3, "Bento")).not.toBeNull();
    expect(hear(3, "Lia")).toBeNull();
    expect(hear(4, "Lia")).not.toBeNull();
    expect(hear(5, "Rosa")).not.toBeNull();
    expect(hear(6, "Rosa")).toBeNull();
    expect(dungeon.heard).toHaveLength(DUNGEON.tales!.length);
  });
});
