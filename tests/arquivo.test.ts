import { sealNotes } from "../src/content/arquivo";
import { describe, expect, it } from "vitest";
import { ARCHIVE_DOOR, createArchive, DUNGEON } from "../src/content/arquivo";
import { ADVENTURE } from "../src/content/aventura";
import { createValley, GATE_ACCESS, worldGrid } from "../src/content/regioes";
import { createVillage } from "../src/content/vila";
import { combatAction, createAdventure, endEncounter, stepAdventure } from "../src/sim/adventure";
import { dismiss, knowsEcho, newDungeon, readTablet, recruit, relicBonus } from "../src/sim/dungeon";
import { HERO_ACCOUNT } from "../src/sim/economy";
import { balanceOf, pay } from "../src/sim/money";
import { findPath } from "../src/sim/path";
import { setup } from "./povoado-apoio";

const grid = () => worldGrid(createVillage().grid, createValley().grid, createArchive().grid);

describe("o Arquivo", () => {
  it("a porta se alcança do Vau, e dentro tudo se liga à entrada", () => {
    const g = grid();
    const reaches = (from: { x: number; z: number }, to: { x: number; z: number }) => {
      const path = findPath(g, from, to, 0.3);
      const end = path[path.length - 1];
      return !!end && Math.hypot(end.x - to.x, end.z - to.z) < 0.1;
    };
    expect(reaches({ x: 243, z: 40 }, GATE_ACCESS)).toBe(true);
    for (const spot of [...DUNGEON.guardians, ...DUNGEON.tablets]) expect(reaches(ARCHIVE_DOOR, spot.at), spot.id).toBe(true);
  });

  it("o guardião barra o caminho; vencido, não volta", () => {
    const state = createAdventure(ADVENTURE, 1);
    const guardian = DUNGEON.guardians[0]!;
    expect(stepAdventure(ADVENTURE, state, guardian.at, 0.1)).toBe(true);
    expect(state.encounter!.foe).toBe(guardian.id);
    state.encounter!.creatureHp = 1;
    combatAction(ADVENTURE, state, "atacar");
    expect(endEncounter(ADVENTURE, state)).toBe("vitoria");
    expect(state.creatureAlive).toBe(true);
    stepAdventure(ADVENTURE, state, ARCHIVE_DOOR, 0.1);
    expect(stepAdventure(ADVENTURE, state, guardian.at, 0.1)).toBe(false);
  });

  it("as inscrições ensinam o eco e entregam a arma, uma vez só", () => {
    const s = setup();
    const dungeon = newDungeon();
    expect(knowsEcho(DUNGEON, dungeon)).toBe(false);
    for (const t of DUNGEON.tablets) {
      readTablet(dungeon, s.state, 0, t);
      readTablet(dungeon, s.state, 0, t);
    }
    expect(s.state.journal!.length).toBe(DUNGEON.tablets.length);
    expect(knowsEcho(DUNGEON, dungeon)).toBe(true);
    expect(relicBonus(DUNGEON, dungeon)).toBeGreaterThan(0);
  });

  it("chamar alguém tira da vila, custa moedas sem amizade, e dispensar devolve", () => {
    const s = setup();
    const dungeon = newDungeon();
    const call = (id: string) => recruit(s.context, DUNGEON, dungeon, s.state, s.game.world, id);
    expect(call("tome")).toMatch(/moedas/);
    pay(s.state.money, 1, "recompensa", HERO_ACCOUNT, 25, "missão");
    expect(call("tome")).toBeNull();
    expect(balanceOf(s.state.money, HERO_ACCOUNT)).toBe(25 - DUNGEON.hireCoins);
    expect(call("rosa")).toMatch(/Não pode/);
    s.run(600);
    expect(s.state.jobs.some((j) => j.worker === "tome")).toBe(false);
    dismiss(dungeon, s.game.world, "tome", s.game.hero);
    expect(s.game.world.villagers.find((v) => v.id === "tome")!.away).toBeUndefined();
    expect(dungeon.party).toHaveLength(0);
  });

  it("com companheiros o combate acaba mais cedo", () => {
    const rounds = (party: boolean) => {
      const state = createAdventure(ADVENTURE, 3);
      stepAdventure(ADVENTURE, state, DUNGEON.guardians[0]!.at, 0.1);
      if (party) state.dungeon!.party = [{ id: "tome", name: "Tomé", hit: [4, 7] }, { id: "bento", name: "Bento", hit: [4, 7] }];
      while (!state.encounter!.outcome) combatAction(ADVENTURE, state, "atacar");
      return state.encounter!.round;
    };
    expect(rounds(true)).toBeLessThan(rounds(false));
  });
});

describe("o segredo do mundo", () => {
  const forbidden = /s[ée]timo|(nesta|desta) tentativa|(mundo|mundos)[^"]{0,40}(refeit|feit[oa] (de novo|outras)|anterior|outras vezes)|refaz(emos|er) o mundo|povo que (dure|não se acabe)/i;

  it("nenhum texto do jogo fala de mundos anteriores", () => {
    const files = import.meta.glob("../src/**/*.ts", { query: "?raw", import: "default", eager: true }) as Record<string, string>;
    expect(Object.keys(files).length).toBeGreaterThan(20);
    for (const [file, code] of Object.entries(files)) for (const text of code.match(/"[^"\n]{12,}"|`[^`]{12,}`/g) ?? []) expect(text, file).not.toMatch(forbidden);
  });

  it("diários antigos perdem o que contavam", () => {
    const [note] = sealNotes([{ tick: 1, source: "Arquivo: Primeira inscrição", text: "Isto é um arquivo. Se você lê, este mundo foi feito de novo: é o sétimo." }]);
    expect(note!.text).toBe(DUNGEON.tablets[0]!.text);
    expect(note!.source).toBe("Salões de Pedra: Primeira inscrição");
  });
});

it("o líder rival acampa em chão livre, perto da porta do Arquivo", () => {
  const { at } = DUNGEON.rival!.leader;
  expect(Math.hypot(at.x - GATE_ACCESS.x, at.z - GATE_ACCESS.z)).toBeLessThan(8);
  expect(findPath(grid(), GATE_ACCESS, at, 0.3).length).toBeGreaterThan(0);
});
