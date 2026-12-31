import { describe, expect, it } from "vitest";
import { HERD } from "../src/content/animais";
import { createVillage } from "../src/content/vila";
import { createHerd, stepHerd } from "../src/sim/animals";
import { START_HOUR, TICKS_PER_DAY, timeOfDay } from "../src/sim/clock";
import { isFree, type Point } from "../src/sim/grid";

const at = (hour: number) => Math.round(((hour - START_HOUR + 24) % 24) * (TICKS_PER_DAY / 24));

describe("bichos da vila", () => {
  it("passeiam o dia todo sem entrar em parede, e param para fazer outras coisas", () => {
    const { grid } = createVillage(), herd = createHerd(HERD, 7);
    const seen = new Map(herd.beasts.map((b) => [b.id, { moods: new Set<string>(), far: 0 }]));
    for (let t = at(8); t < at(18); t++) {
      stepHerd(grid, HERD, herd, [], t);
      for (const b of herd.beasts) {
        expect(isFree(grid, b.x, b.z, 0.1), `${b.id} em ${b.x},${b.z}`).toBe(true);
        const s = seen.get(b.id)!, home = HERD.beasts.find((d) => d.id === b.id)!.home;
        s.moods.add(b.mood);
        s.far = Math.max(s.far, Math.hypot(b.x - home.x, b.z - home.z));
      }
    }
    for (const [id, s] of seen) {
      expect(s.moods.size, id).toBeGreaterThan(2);
      // Os porcos e o cavalo vivem cercados.
      expect(s.far, id).toBeGreaterThan(/^(porco|cavalo)/.test(id) ? 1 : 3);
    }
  });

  it("a galinha foge de quem chega perto; o gato, não", () => {
    const { grid } = createVillage();
    for (const id of ["galinha1", "gato"]) {
      const herd = createHerd(HERD, 7), b = herd.beasts.find((x) => x.id === id)!;
      const person: Point = { x: b.x + 0.6, z: b.z };
      stepHerd(grid, HERD, herd, [person], at(10));
      expect(b.mood === "foge", id).toBe(id !== "gato");
      if (id === "gato") continue;
      for (let t = 0; t < 15; t++) stepHerd(grid, HERD, herd, [person], at(10) + t);
      expect(Math.hypot(b.x - person.x, b.z - person.z)).toBeGreaterThan(1);
    }
  });

  it("à noite dormem em casa", () => {
    const { grid } = createVillage(), herd = createHerd(HERD, 7);
    for (let t = at(15); timeOfDay(t).hour !== 1; t++) stepHerd(grid, HERD, herd, [], t);
    for (const b of herd.beasts) {
      const { home } = HERD.beasts.find((d) => d.id === b.id)!;
      expect(b.mood, b.id).toBe("dorme");
      expect(Math.hypot(b.x - home.x, b.z - home.z), b.id).toBeLessThan(1);
    }
  });
});
