import { describe, expect, it } from "vitest";
import { QUARTERS } from "../src/content/quarteiroes";
import { ARCHIVE_GATE, createValley, FORD, LAKE_VAU, MEADOW, REGIONS, streamAt, VAU_AT, VAU_SIZE } from "../src/content/regioes";
import { within } from "../src/content/vila";
import { reachableCells } from "../src/sim/path";

const valley = createValley();
const local = { x: REGIONS.vau.exit.x - REGIONS.vau.x0, z: REGIONS.vau.exit.z };
const reached = reachableCells(valley.grid, local);
const reaches = (x: number, z: number) => reached.has(Math.floor(z) * VAU_SIZE + Math.floor(x));
/** Há chão alcançável a até `r` células do ponto. */
const near = (x: number, z: number, r = 2) => {
  for (let j = -r; j <= r; j++) for (let i = -r; i <= r; i++) if (reaches(x + i, z + j)) return true;
  return false;
};

describe("mapa do Vau", () => {
  it("tem 96 de lado, com o plano inteiro longe das bordas e do riacho", () => {
    expect(valley.ground).toHaveLength(96 * 96);
    for (const q of QUARTERS) {
      expect(Math.min(q.x, q.z, VAU_SIZE - q.x - q.w, VAU_SIZE - q.z - q.d), q.id).toBeGreaterThan(12);
      for (let z = q.z - 1; z <= q.z + q.d; z++) for (let x = q.x - 1; x <= q.x + q.w; x++) {
        expect(["water", "rock"], q.id).not.toContain(valley.ground[z * VAU_SIZE + x]);
      }
    }
  });

  it("da estrada se chega a pé à clareira, à porta de pedra, à campina, ao lago e ao outro lado do riacho", () => {
    expect(near(VAU_AT + 12, VAU_AT + 13)).toBe(true);
    expect(reaches(ARCHIVE_GATE.x + 1, ARCHIVE_GATE.z + 1)).toBe(true);
    expect(near(MEADOW.x, MEADOW.z)).toBe(true);
    expect(near(LAKE_VAU.x + LAKE_VAU.rx + 1, LAKE_VAU.z)).toBe(true);
    expect(near(streamAt(FORD.z) - 4, FORD.z)).toBe(true);
    // Só pelas pedras: fora delas a água fecha a passagem.
    for (let z = 0; z < LAKE_VAU.z; z++) {
      if (z >= FORD.z && z < FORD.z + FORD.d) continue;
      expect(valley.grid.blocked[z * VAU_SIZE + streamAt(z)], `linha ${z}`).toBe(1);
    }
  });

  it("a campina é aberta e a mata em volta, fechada", () => {
    const trees = (test: (x: number, z: number) => boolean) => valley.trees.filter((t) => test(t.x, t.z)).length;
    const meadow = trees((x, z) => within(MEADOW, x, z) > 0) / (Math.PI * MEADOW.rx * MEADOW.rz);
    expect(meadow).toBeLessThan(0.06);
    expect(valley.trees.length / 96 / 96).toBeGreaterThan(0.12);
  });
});
