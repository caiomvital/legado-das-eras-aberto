import { describe, expect, it } from "vitest";
import { MARKET } from "../src/content/mercado";
import type { Atlas } from "../src/sim/expedition";
import { afterGlut, sold } from "../src/sim/market";

const atlas = () => ({ seed: 1, known: {}, at: null, trip: null, cargo: {}, mounts: [] }) as Atlas;

describe("mercado", () => {
  it("vender baixa o preço até o piso, só naquele lugar e naquela mercadoria, e os dias o devolvem", () => {
    const a = atlas();
    for (let i = 0; i < 40; i++) sold(a, "l0", "sal", 1);
    expect(afterGlut(9, a, "l0", "sal", 1)).toBe(Math.ceil(9 * MARKET.floor));
    expect(afterGlut(9, a, "l1", "sal", 1)).toBe(9);
    expect(afterGlut(9, a, "l0", "vinho", 1)).toBe(9);
    expect(afterGlut(9, a, "l0", "sal", 41)).toBe(9);
  });

  it("o piso nunca deixa um preço baixo mais caro do que era", () => {
    const a = atlas();
    for (let i = 0; i < 40; i++) sold(a, null, "sal", 1);
    expect(afterGlut(1, a, null, "sal", 1)).toBe(1);
  });
});
