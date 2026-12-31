import { describe, expect, it } from "vitest";
import { Sharpness } from "../src/view/sharpness";

/** Roda a tela por alguns segundos, com o tempo de quadro que cada nitidez dá. */
function play(s: Sharpness, ms: (ratio: number) => number, seconds: number) {
  for (let t = 1; t < seconds * 1000; t += ms(s.ratio)) s.watch(t);
  return s.ratio;
}

describe("nitidez", () => {
  it("num aparelho folgado, não muda", () => {
    expect(play(new Sharpness(2.6, true), () => 16, 60)).toBe(1.5);
    expect(play(new Sharpness(1, false), () => 16, 60)).toBe(1);
  });
  it("baixa enquanto ajuda, sem passar do mínimo", () => {
    expect(play(new Sharpness(2.6, true), (r) => 30 * r * r, 60)).toBe(1);
  });
  it("se baixar não adianta, volta ao que era", () => {
    expect(play(new Sharpness(2.6, true), () => 40, 60)).toBe(1.5);
  });
});
