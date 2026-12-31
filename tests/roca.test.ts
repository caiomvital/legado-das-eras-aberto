import { describe, expect, it } from "vitest";
import { createEconomyData } from "../src/content/economia";
import { createRoutines } from "../src/content/moradores";
import { createVillage } from "../src/content/vila";
import { TICKS_PER_DAY } from "../src/sim/clock";
import { growFields, growthToday, layEggs, plotFor, tillPlot } from "../src/sim/crops";
import { canStart, totalOf } from "../src/sim/economy";
import { createGame, stepWorld } from "../src/sim/game";
import { placeReport } from "../src/sim/report";
import { captureState, validateState } from "../src/sim/save";

function setup(seed = 1) {
  const village = createVillage(), routines = createRoutines(village), data = createEconomyData(village, routines);
  const game = createGame(village.spawn, routines, seed, { context: { grid: village.grid, data } });
  const { state, context } = game.economy!;
  return { village, data, game, state, context, run: (ticks: number) => { for (let t = 0; t < ticks; t++) stepWorld(village.grid, game, routines); } };
}
const recipe = (s: ReturnType<typeof setup>, id: string) => s.data.recipes.find((r) => r.id === id)!;
/** Só o crescimento, sem ninguém trabalhando. */
const grow = (s: ReturnType<typeof setup>, day: number, days: number) => {
  for (let t = 0; t < days * TICKS_PER_DAY; t += TICKS_PER_DAY / 24) growFields(s.context, s.state, { ...s.game.world, tick: (day - 1) * TICKS_PER_DAY + t });
};

describe("roça viva", () => {
  it("cada canteiro passa por arar, semear, crescer e colher, nessa ordem", () => {
    const s = setup();
    s.state.fields!["roca"] = s.state.fields!["roca"]!.map(() => ({ stage: "restolho", grown: 0 }));
    const end = { kind: "place" as const, id: "roca" };
    const can = () => ["colher", "semear", "arar"].filter((id) => canStart(s.data, s.state, end, recipe(s, id)));
    expect(can()).toEqual(["arar"]);
    for (const _ of s.state.fields!["roca"]!) tillPlot(s.state, "roca", recipe(s, "arar"));
    expect(can()).toEqual(["semear"]);
    for (const _ of s.state.fields!["roca"]!) tillPlot(s.state, "roca", recipe(s, "semear"));
    expect(can()).toEqual([]);
    grow(s, 1, 4);
    expect(can()).toEqual(["colher"]);
    tillPlot(s.state, "roca", recipe(s, "colher"));
    expect(plotFor(s.state, "roca", recipe(s, "arar"))).toBe(0);
  });

  it("no verão cresce mais que no inverno, e a seca atrasa", () => {
    const s = setup();
    const at = (day: number) => growthToday(s.data, s.state, { ...s.game.world, tick: (day - 1) * TICKS_PER_DAY });
    expect(at(8)).toBeGreaterThan(at(1));
    expect(at(22)).toBeLessThan(at(15) / 2);
    const normal = at(8);
    s.state.society!.drought = 9;
    expect(at(8)).toBeLessThan(normal);
  });

  it("alguém vai ao canteiro, e o trigo colhido chega ao estoque nos braços", () => {
    const s = setup();
    let inField = false, carried = false;
    for (let t = 0; t < TICKS_PER_DAY && !(inField && carried); t += 5) {
      s.run(5);
      const job = s.state.jobs.find((j) => j.kind === "produce" && j.place === "roca");
      if (!job) continue;
      const v = s.game.world.villagers.find((p) => p.id === job.worker)!;
      const f = s.data.places.find((p) => p.id === "roca")!;
      if (v.activity === "trabalhando" && v.x > f.x && v.x < f.x + f.w && v.z > f.z && v.z < f.z + f.d) inField = true;
      if (s.state.cargo[job.worker]?.["trigo"] === 4) carried = true;
    }
    expect([inField, carried]).toEqual([true, true]);
  });

  it("as galinhas põem conforme a estação, até encher o ninho", () => {
    const s = setup();
    const lay = (day: number) => {
      const before = totalOf(s.state, "ovo");
      layEggs(s.context, s.state, { ...s.game.world, tick: (day - 1) * TICKS_PER_DAY });
      return totalOf(s.state, "ovo") - before;
    };
    expect([lay(1), lay(22), lay(8), lay(8)]).toEqual([4, 1, 3, 0]);
  });

  it("os ovos viram ceia na estalagem, e a partida continua válida", () => {
    const s = setup();
    const used = () => s.state.ledger.some((e) => e.item === "ovo" && e.reason.includes("omeletes"));
    for (let n = 0; n < 60 && !used(); n++) s.run(TICKS_PER_DAY / 20);
    expect(used()).toBe(true);
    expect(validateState(s.game, captureState(s.game))).toBeNull();
    expect(s.state.ledger.filter((e) => e.item === "ovo").reduce((n, e) => n + e.amount, 0)).toBe(totalOf(s.state, "ovo"));
  });

  it("nenhuma árvore encobre a roça da vila", () => {
    const s = setup();
    const f = s.data.places.find((p) => p.id === "roca")!;
    expect(s.village.trees.filter((t) => t.x >= f.x && t.z >= f.z && t.x < f.x + f.w + 4 && t.z < f.z + f.d + 4)).toEqual([]);
  });

  it("a ficha conta os canteiros", () => {
    const s = setup();
    const rows = Object.fromEntries(placeReport(s.data, s.state, s.game.world, "roca").rows);
    expect(rows["Plantação"]).toMatch(/^16 canteiros: 4 no ponto/);
    expect(rows["Crescimento"]).toBe("bom");
  });
});
