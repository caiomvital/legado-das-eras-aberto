import { describe, expect, it } from "vitest";
import { BESTIARY, PALETTES } from "../src/content/bestiario";
import type { Body } from "../src/content/criaturas";
import { cellOf, FRAMES, paintCreature } from "../src/view/pixel/criaturas/desenho";
import { CRIATURAS } from "../src/view/pixel/criaturas/grade";
import { frameOf } from "../src/view/pixel/criaturas";
import { CREATURE_PALETTES, creaturePalette, DEFAULT_PALETTE, INKS } from "../src/view/pixel/criaturas/paletas";

/** Record obriga a listar todos os corpos: faltar um não compila. */
const ALL: Record<Body, true> = {
  gosma: true, lobo: true, javali: true, ave: true, morcego: true, serpente: true, aranha: true, besouro: true, sapo: true, caranguejo: true,
  planta: true, cogumelo: true, golem: true, espirito: true, lagarto: true, felino: true, peixe: true, humanoide: true, touro: true, escorpiao: true,
};
const bodies = Object.keys(ALL) as Body[];
const count = (grid: unknown[][]) => grid.flat().filter(Boolean).length;

describe("arte das criaturas", () => {
  it("tem uma grade justa e com tintas válidas para cada corpo", () => {
    expect(Object.keys(CRIATURAS).sort()).toEqual([...bodies].sort());
    for (const body of bodies) {
      const rows = CRIATURAS[body];
      expect(rows.length, body).toBeGreaterThanOrEqual(20);
      expect(rows.length, body).toBeLessThanOrEqual(32);
      expect(rows[0]!.length, body).toBeLessThanOrEqual(32);
      for (const row of rows) {
        expect(row.length, body).toBe(rows[0]!.length);
        for (const ink of row) expect([".", ...INKS], body).toContain(ink);
      }
      expect(rows.at(-1), body).toMatch(/[^.]/);
    }
  });

  it("todo quadro cabe na célula e o espelho é exato", () => {
    for (const body of bodies) {
      const { w, h } = cellOf(body);
      for (const frame of FRAMES) {
        const right = paintCreature(body, frame);
        expect(right.length, `${body} ${frame}`).toBe(h);
        for (const row of right) expect(row.length, `${body} ${frame}`).toBe(w);
        const left = paintCreature(body, frame, true);
        expect(left.map((row) => Array.from(row).reverse()), `${body} ${frame}`).toEqual(right.map((row) => Array.from(row)));
      }
      const still = paintCreature(body, "parado");
      expect(count(still)).toBe(CRIATURAS[body].join("").replaceAll(".", "").length);
      for (const frame of FRAMES.slice(1)) expect(paintCreature(body, frame), `${body} ${frame}`).not.toEqual(still);
    }
  });

  it("toda paleta tem todas as tintas e nome desconhecido cai no padrão", () => {
    for (const name of [...PALETTES, "amarelo"]) {
      expect(CREATURE_PALETTES, name).toHaveProperty(name);
      for (const ink of INKS) expect(creaturePalette(name)[ink], `${name} ${ink}`).toMatch(/^#[0-9a-f]{6}$/);
    }
    expect(creaturePalette("inexistente")).toBe(CREATURE_PALETTES[DEFAULT_PALETTE]);
    expect(creaturePalette("toString")).toBe(CREATURE_PALETTES[DEFAULT_PALETTE]);
  });

  it("toda criatura do bestiário tem corpo, paleta e tamanho desenháveis", () => {
    expect(BESTIARY.length).toBeGreaterThan(0);
    for (const c of BESTIARY) {
      expect(CRIATURAS, c.id).toHaveProperty(c.body);
      expect(CREATURE_PALETTES, c.id).toHaveProperty(c.palette);
      expect(["pequeno", "medio", "grande"], c.id).toContain(c.size);
    }
  });

  it("andar e atacar alternam dois quadros", () => {
    expect([0, 0.5].map((phase) => frameOf({ action: "walk", phase }))).toEqual(["passo1", "passo2"]);
    expect([0, 0.4].map((phase) => frameOf({ action: "work", phase }))).toEqual(["armar", "bater"]);
    expect([0, 0.7].map((phase) => frameOf({ action: "idle", phase }))).toEqual(["parado", "respirar"]);
  });
});
