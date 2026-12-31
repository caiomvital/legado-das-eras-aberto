import { describe, expect, it } from "vitest";
import { createHome } from "../src/content/rancho";
import { createHunt, countOf, huntDay, huntError, inRange, isClosed, shoot, stepHunt, type GameKind, type Hunt } from "../src/sim/hunt";
import { isFree } from "../src/sim/grid";
import { createVillage } from "../src/content/vila";
import { createValley, worldGrid } from "../src/content/regioes";
import { createArchive } from "../src/content/arquivo";

const rules = createHome().hunt;
const SEASONS = ["Primavera", "Verão", "Outono", "Inverno"];
const seasonOf = (day: number) => SEASONS[Math.floor(((day - 1) % 28) / 7)]!;
const KINDS = Object.keys(rules.kinds) as GameKind[];
const grid = worldGrid(createVillage().grid, createValley().grid, createArchive().grid);
const years = (hunt: Hunt, n: number, each?: (day: number) => void) => {
  for (let day = 2; day < 2 + 28 * n; day++) { huntDay(rules, hunt, day, seasonOf(day)); each?.(day); }
};
const far = { x: 148.5, z: 0.5 };

describe("caça do Vau", () => {
  it("sem caçador, a mata se mantém cheia e nunca passa do limite", () => {
    for (const seed of [1, 7, 41]) {
      const hunt = createHunt(rules, seed);
      years(hunt, 5, () => expect(huntError(rules, hunt)).toBeNull());
      for (const kind of KINDS) expect(countOf(hunt, kind), kind).toBeGreaterThanOrEqual(rules.kinds[kind].start);
    }
  });

  it("caçar com medida se sustenta; caçar sem parar esvazia, e ainda assim a mata não morre", () => {
    const take = (hunt: Hunt, kind: GameKind) => { const n = hunt.wild.findIndex((b) => b.kind === kind); if (n >= 0) hunt.wild.splice(n, 1); return n >= 0; };
    const calm = createHunt(rules, 5), greedy = createHunt(rules, 5);
    years(calm, 4, (day) => { if (day % 14 === 0) take(calm, "veado"); });
    expect(countOf(calm, "veado")).toBeGreaterThan(3);
    years(greedy, 1, () => take(greedy, "veado"));
    expect(countOf(greedy, "veado")).toBeLessThan(3);
    years(greedy, 4);
    expect(countOf(greedy, "veado")).toBeGreaterThan(3);
  });

  it("os bichos andam só em chão livre e fogem de quem chega perto; correr espanta de mais longe", () => {
    const hunt = createHunt(rules, 3), deer = hunt.wild.find((b) => b.kind === "veado")!;
    for (let n = 0; n < 400; n++) {
      stepHunt(grid, rules, hunt, far);
      for (const b of hunt.wild) expect(isFree(grid, b.x, b.z, 0.05)).toBe(true);
    }
    const near = { x: deer.x + 4.2, z: deer.z };
    hunt.last = { ...near };
    Object.assign(deer, { mood: "cisca", to: null, left: 50 });
    stepHunt(grid, rules, hunt, near);
    expect(deer.mood).not.toBe("foge");
    expect(inRange(rules, hunt, near)).toBeDefined();
    // Um passo de corrida na mesma distância.
    hunt.last = { x: near.x + 0.8, z: near.z };
    stepHunt(grid, rules, hunt, near);
    expect(deer.mood).toBe("foge");
  });

  it("a prática melhora a mira", () => {
    const rate = (skill: number) => {
      let hits = 0;
      for (let seed = 0; seed < 300; seed++) {
        const hunt = createHunt(rules, seed), b = hunt.wild[0]!;
        if (shoot(grid, rules, hunt, { x: b.x + 3, z: b.z }, b.id, skill, 1)) hits++;
      }
      return hits / 300;
    };
    expect(rate(0)).toBeGreaterThan(0.35);
    expect(rate(0)).toBeLessThan(0.65);
    expect(rate(100)).toBeGreaterThan(rate(0) + 0.25);
  });

  it("o defeso vale para os grandes, só na primavera", () => {
    expect(isClosed(rules, "veado", "Primavera") && isClosed(rules, "javali", "Primavera")).toBe(true);
    expect(isClosed(rules, "coelho", "Primavera") || isClosed(rules, "veado", "Outono")).toBe(false);
  });
});
