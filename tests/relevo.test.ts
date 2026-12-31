import { describe, expect, it } from "vitest";
import { reliefMesh, viewOf } from "../src/view/pixel/relevo";

const spec = { view: [4, 4], anchor: [2, 2], ppu: 2 } as const;
const sheet = { width: 8, height: 8 };
/** Folha de 2 x 2 vistas, com a profundidade dada em cada pixel de uma delas. */
function depthOf(n: number, value: (x: number, y: number) => number): Uint16Array {
  const depth = new Uint16Array(64);
  for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) depth[(Math.floor(n / 2) * 4 + y) * 8 + (n % 2) * 4 + x] = value(x, y);
  return depth;
}

describe("construção em relevo", () => {
  it("escolhe a vista mais próxima e troca no meio do giro", () => {
    const quarter = Math.PI / 2;
    expect([0, 1, 2, 3, 4, -1].map((n) => viewOf(Math.PI / 4 + n * quarter))).toEqual([0, 1, 2, 3, 0, 3]);
    expect(viewOf(Math.PI / 4 + 0.49 * quarter)).toBe(0);
    expect(viewOf(Math.PI / 4 + 0.51 * quarter)).toBe(1);
  });

  it("de frente, cada pixel cai no lugar do desenho, nas quatro vistas", () => {
    const pitch = (42 * Math.PI) / 180;
    for (let n = 0; n < 4; n++) {
      // Profundidades diferentes não mudam a posição na tela, só quem passa na frente.
      const { positions } = reliefMesh(depthOf(n, (x) => 32768 - 1500 - x * 900), sheet, spec, n);
      const yaw = Math.PI / 4 + (n * Math.PI) / 2;
      const [px, py, pz] = [positions[0]!, positions[1]!, positions[2]!];
      expect(px * Math.cos(yaw) - pz * Math.sin(yaw)).toBeCloseTo(-1, 4);
      expect(py * Math.cos(pitch) - (px * Math.sin(yaw) + pz * Math.cos(yaw)) * Math.sin(pitch)).toBeCloseTo(1, 4);
    }
  });

  it("liga por uma lateral as superfícies separadas e nada desce abaixo do chão", () => {
    const flat = reliefMesh(depthOf(0, () => 32768), sheet, spec, 0);
    // Uma face por linha: pixels do mesmo plano se juntam.
    expect(flat.index.length / 6).toBe(4);
    const step = reliefMesh(depthOf(0, (x) => (x < 2 ? 32768 : 31000)), sheet, spec, 0);
    expect(step.index.length / 6).toBe(8 + 4);
    const holes = reliefMesh(depthOf(0, (x) => (x < 2 ? 32768 : 0)), sheet, spec, 0);
    expect(holes.index.length / 6).toBe(4);
    for (const mesh of [flat, step]) for (let i = 1; i < mesh.positions.length; i += 3) expect(mesh.positions[i]).toBeGreaterThan(0.019);
  });
});
