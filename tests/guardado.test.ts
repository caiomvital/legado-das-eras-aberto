import { expect, it } from "vitest";
import { captureState, validateState } from "../src/sim/save";
import { stepWorld } from "../src/sim/game";
import { setup } from "./povoado-apoio";

it("o povoado guardado para os testes segue exatamente como o simulado na hora", () => {
  const now = setup(), kept = setup(), again = setup();
  now.foundNow();
  kept.found();
  again.found();
  const run = (s: typeof now) => { for (let n = 0; n < 1500; n++) stepWorld(s.grid, s.game, s.routines); return captureState(s.game); };
  expect(validateState(again.game, captureState(again.game))).toBeNull();
  const expected = run(now);
  expect(run(kept)).toEqual(expected);
  expect(run(again)).toEqual(expected);
  expect(again.grid.blocked).toEqual(now.grid.blocked);
});
