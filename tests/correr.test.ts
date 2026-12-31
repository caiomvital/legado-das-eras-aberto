import { describe, expect, it } from "vitest";
import { createVillage } from "../src/content/vila";
import { commandMoveTo, createHero, HERO_SPEED, RUN, runBoost, STEP, stepHero, type Hero } from "../src/sim/hero";
import { isFree } from "../src/sim/grid";

const { grid, spawn } = createVillage();
const steps = (hero: Hero, seconds: number, manual: { x: number; z: number } | null = null) => {
  for (let n = 0; n < seconds / STEP; n++) stepHero(grid, hero, manual);
};
const runner = () => ({ ...createHero(spawn), pace: 0 });

describe("correr", () => {
  it("trajeto curto se faz andando; no longo, o herói acelera até quase o dobro", () => {
    const hero = runner();
    commandMoveTo(grid, hero, { x: 56, z: 47.5 });
    expect(hero.path.length).toBeGreaterThan(0);
    steps(hero, RUN.after - 0.1);
    expect(runBoost(hero)).toBe(1);
    steps(hero, RUN.ramp + 0.2);
    expect(runBoost(hero)).toBeCloseTo(RUN.boost, 5);
    const from = { x: hero.x, z: hero.z };
    stepHero(grid, hero, null);
    expect(Math.hypot(hero.x - from.x, hero.z - from.z)).toBeCloseTo(HERO_SPEED * RUN.boost * STEP, 2);
  });

  it("parar recomeça do passo normal", () => {
    const hero = runner();
    steps(hero, 1.5, { x: 1, z: 0 });
    hero.path = [];
    stepHero(grid, hero, null);
    expect(hero.moving).toBe(false);
    expect(runBoost(hero)).toBe(1);
  });

  it("correndo contra as paredes, nunca entra nelas", () => {
    for (const manual of [{ x: 1, z: 0 }, { x: -1, z: 0 }, { x: 0, z: 1 }, { x: 0, z: -1 }, { x: 1, z: -1 }]) {
      const hero = runner();
      for (let n = 0; n < 400; n++) {
        stepHero(grid, hero, manual);
        expect(isFree(grid, hero.x, hero.z, 0.29)).toBe(true);
      }
    }
  });

  it("os outros, sem fôlego de corrida, mantêm o passo", () => {
    const other = createHero(spawn);
    steps(other, 2, { x: 0, z: 1 });
    expect(runBoost(other)).toBe(1);
  });
});
