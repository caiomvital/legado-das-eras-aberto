import { describe, expect, it } from "vitest";
import { createEconomyData } from "../src/content/economia";
import { createRoutines } from "../src/content/moradores";
import { createVillage, WOODLOT } from "../src/content/vila";
import { TICKS_PER_DAY } from "../src/sim/clock";
import { canStart, setTrees, treeKey, woodlot } from "../src/sim/economy";
import { createGame, stepWorld } from "../src/sim/game";
import { placeReport } from "../src/sim/report";
import { isWalkable } from "../src/sim/grid";
import { captureState, restoreState, validateState } from "../src/sim/save";
import { setup } from "./povoado-apoio";

const cell = (key: string) => key.split(",").map(Number) as [number, number];
const down = (s: ReturnType<typeof setup>) => Object.entries(s.state.felled ?? {}).filter(([, t]) => t.day !== undefined).map(([key]) => key);

describe("mata", () => {
  it("o lenhador só corta no bosque, replanta o que derrubou e nunca o esgota", () => {
    const village = createVillage(), routines = createRoutines(village), data = createEconomyData(village, routines);
    const game = createGame(village.spawn, routines, 1, { context: { grid: village.grid, data } }), { state } = game.economy!;
    const inLot = (key: string) => { const [x, z] = cell(key); return x >= WOODLOT.x && x < WOODLOT.x + WOODLOT.w && z >= WOODLOT.z && z < WOODLOT.z + WOODLOT.d; };
    const lot = data.worksites.filter((w) => w.spot.x < data.wood.split);
    expect(lot.length).toBeGreaterThanOrEqual(30);
    expect(lot.every((w) => inLot(treeKey(w)))).toBe(true);
    let least = lot.length, planted = 0;
    const again = new Set<string>(), fell = new Set<string>();
    for (let t = 0; t < 14 * TICKS_PER_DAY; t++) {
      stepWorld(village.grid, game, routines);
      if (t % 100) continue;
      for (const [key, tree] of Object.entries(state.felled ?? {})) {
        expect(inLot(key), key).toBe(true);
        if (tree.day !== undefined) fell.add(key);
        if (tree.planted !== undefined) planted++;
      }
      for (const key of fell) if (!state.felled?.[key]) again.add(key);
      least = Math.min(least, lot.filter((w) => state.felled?.[treeKey(w)]?.day === undefined).length);
    }
    expect(planted).toBeGreaterThan(0);
    expect(again.size).toBeGreaterThan(5);
    expect(least).toBeGreaterThan(0);
  });

  it("sem árvore em pé no bosque, o corte espera em vez de ir longe", () => {
    const s = setup(), patio = s.data.places.find((p) => p.id === "patio")!, cut = s.data.recipes.find((r) => r.id === "cortar")!;
    for (const w of woodlot(s.data, s.state, patio)) (s.state.felled ??= {})[treeKey(w)] = { cuts: s.data.wood.cuts, day: 1, planted: 1 };
    expect(canStart(s.data, s.state, { kind: "place", id: "patio" }, cut)).toBe(false);
    expect(Object.fromEntries(placeReport(s.data, s.state, s.game.world, "patio").rows)["Bosque de corte"]).toMatch(/^0 de \d+ árvores em pé/);
  });

  it("a árvore cai depois de quatro toras, abre passagem e volta a crescer", () => {
    const s = setup();
    for (let n = 0; n < 6 * TICKS_PER_DAY && !down(s).length; n++) s.run(1);
    const key = down(s)[0]!;
    expect(s.state.felled![key]!.cuts).toBe(s.data.wood.cuts);
    expect(isWalkable(s.grid, ...cell(key))).toBe(true);
    s.run((s.data.wood.regrowDays + 2) * TICKS_PER_DAY);
    expect(s.state.felled![key]?.day === undefined || s.state.felled![key]!.day! > 6).toBe(true);
    for (const w of s.data.worksites) {
      const at = `${Math.floor(w.tree.x)},${Math.floor(w.tree.z)}`;
      expect(isWalkable(s.grid, ...cell(at)), at).toBe(down(s).includes(at));
    }
    s.conserved();
  });

  it("a partida salva guarda o que caiu e continua igual", () => {
    const a = setup();
    a.run(5 * TICKS_PER_DAY);
    expect(down(a).length).toBeGreaterThan(0);
    const saved = captureState(a.game);
    expect(validateState(a.game, saved)).toBeNull();
    const b = setup();
    // Quem carrega pode ter outras árvores no chão.
    b.run(3 * TICKS_PER_DAY);
    restoreState(b.game, saved);
    expect(b.grid.blocked).toEqual(a.grid.blocked);
    a.run(1500);
    b.run(1500);
    expect(captureState(b.game)).toEqual(captureState(a.game));
    expect(validateState(a.game, { ...saved, economy: { ...saved.economy!, felled: { "0,0": { cuts: 1 } } } })).toBe("mata inválida");
    setTrees(a.grid, a.state, false);
  });

  it("o corte segue pela beira da mata: quase toda árvore cai à vista", () => {
    const s = setup(), standing = new Set(createVillage().trees.map((t) => `${t.x},${t.z}`));
    let hidden = 0;
    const first = s.data.worksites.filter((w) => w.tree.x < s.data.wood.split).slice(0, 20);
    for (const { tree } of first) {
      const x = Math.floor(tree.x), z = Math.floor(tree.z);
      // Encoberta: duas ou mais em pé logo à frente de quem olha.
      let ahead = 0;
      for (let k = 1; k <= 3; k++) for (const side of [-1, 0, 1]) if (standing.has(`${x + k + side},${z + k}`)) ahead++;
      if (ahead > 1) hidden++;
      standing.delete(`${x},${z}`);
    }
    expect(first).toHaveLength(20);
    expect(hidden).toBeLessThanOrEqual(4);
  });
});
