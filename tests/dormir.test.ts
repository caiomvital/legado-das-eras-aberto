import { describe, expect, it } from "vitest";
import { TICKS_PER_DAY, timeOfDay } from "../src/sim/clock";
import { advanceGame } from "../src/sim/game";
import { orderRoad } from "../src/sim/mayor";
import { captureState } from "../src/sim/save";
import { sleep, ticksUntilMorning } from "../src/sim/sleep";
import { governed } from "./povoado-apoio";

describe("dormir até amanhã", () => {
  it("acorda às 8h do dia seguinte", () => {
    for (const tick of [0, 1000, TICKS_PER_DAY - 1, TICKS_PER_DAY, 7 * TICKS_PER_DAY + 33]) {
      const wake = timeOfDay(tick + ticksUntilMorning(tick));
      expect([wake.hour, wake.minute]).toEqual([8, 0]);
      expect(wake.day).toBeGreaterThanOrEqual(timeOfDay(tick).day);
      expect(ticksUntilMorning(tick)).toBeLessThanOrEqual(TICKS_PER_DAY);
      expect(ticksUntilMorning(tick)).toBeGreaterThan(0);
    }
  });

  it("dá o mesmo resultado que esperar acordado", () => {
    const prepare = () => {
      const s = governed(false);
      orderRoad(s.state);
      return s;
    };
    const asleep = prepare();
    const awake = prepare();
    sleep(asleep.grid, asleep.game, asleep.routines);
    while (awake.game.world.tick < asleep.game.world.tick) advanceGame(awake.grid, awake.game, awake.routines, 0.1, null);
    const world = (s: typeof asleep) => {
      const { world, economy } = captureState(s.game);
      return JSON.stringify([world, economy]);
    };
    expect(world(asleep)).toBe(world(awake));
  });

  it("uma carta interrompe o sono", () => {
    const s = governed(true);
    let woke = "manha";
    for (let night = 0; night < 8 && woke === "manha"; night++) woke = sleep(s.grid, s.game, s.routines);
    expect(woke).toBe("carta");
    expect(s.state.unread).toBeGreaterThan(0);
  });
});
