import { describe, expect, it } from "vitest";
import { createVillage } from "../src/content/vila";
import { TICKS_PER_DAY } from "../src/sim/clock";
import { setTrees } from "../src/sim/economy";
import { isWalkable } from "../src/sim/grid";
import { captureState, restoreState, validateState } from "../src/sim/save";
import { setup } from "./povoado-apoio";

const cell = (key: string) => key.split(",").map(Number) as [number, number];
const down = (s: ReturnType<typeof setup>) => Object.entries(s.state.felled ?? {}).filter(([, t]) => t.day !== undefined).map(([key]) => key);

describe("mata", () => {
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
    const first = s.data.worksites.filter((w) => w.tree.x < 96).slice(0, 20);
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
