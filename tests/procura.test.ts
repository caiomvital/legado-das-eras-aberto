import { describe, expect, it } from "vitest";
import { TICKS_PER_DAY } from "../src/sim/clock";
import { createEconomyData } from "../src/content/economia";
import { createRoutines } from "../src/content/moradores";
import { createValley, worldGrid } from "../src/content/regioes";
import { createVillage } from "../src/content/vila";
import { advanceGame, createGame } from "../src/sim/game";
import { totalCoins } from "../src/sim/money";
import { startWork, workOffer } from "../src/sim/person";
import { captureState, validateState } from "../src/sim/save";

function setup(seed = 1) {
  const village = createVillage();
  const routines = createRoutines(village);
  const data = createEconomyData(village, routines);
  // Só moradores: os viajantes têm testes próprios.
  delete data.travel;
  village.grid = worldGrid(village.grid, createValley().grid);
  const game = createGame(village.spawn, routines, seed, { context: { grid: village.grid, data } });
  return { game, data, state: game.economy!.state, step: () => advanceGame(village.grid, game, routines, 0.1, null) };
}

describe("moradores às compras", () => {
  it("vão a pé, pagam à loja o preço e levam uma unidade; as moedas não mudam", () => {
    const { game, data, state, step } = setup();
    const coins = totalCoins(state.money);
    const bought = new Set<string>();
    const paid = new Set<number>();
    let invalid: string | null = null;
    for (let t = 0; t < TICKS_PER_DAY * 5; t++) {
      step();
      for (const job of state.jobs) {
        if (job.kind !== "buy" || !job.paid || paid.has(job.id)) continue;
        paid.add(job.id);
        const v = game.world.villagers.find((p) => p.id === job.worker)!;
        expect(Math.hypot(v.x - job.spot.x, v.z - job.spot.z)).toBeLessThan(0.1);
        const entry = state.money.ledger.at(-1)!;
        expect(state.money.ledger.some((e) => e.from === job.worker && e.to === job.place && e.reason === job.why && e.amount === data.items[job.item]!.price), JSON.stringify(entry)).toBe(true);
        bought.add(job.item);
        // Uma captura no meio da compra precisa reabrir.
        invalid ??= validateState(game, captureState(game));
      }
    }
    expect(invalid).toBeNull();
    expect(paid.size).toBeGreaterThan(5);
    expect(bought.size).toBeGreaterThan(2);
    expect(totalCoins(state.money)).toBe(coins);
  });

  it("ninguém gasta a própria reserva com o que é opcional", () => {
    const { data, state, step } = setup(2);
    const seen = new Set<number>();
    for (let t = 0; t < TICKS_PER_DAY * 4; t++) {
      step();
      for (const job of state.jobs) {
        if (job.kind !== "buy" || job.paid || seen.has(job.id)) continue;
        seen.add(job.id);
        // Quem perdeu o almoço pode cear sem folga.
        if (job.why === "ceia") continue;
        const left = state.money.balances[job.worker]! - data.items[job.item]!.price!;
        expect(left).toBeGreaterThanOrEqual((data.leisure.tastes[job.worker] ?? data.leisure.common!).keep);
      }
    }
    expect(seen.size).toBeGreaterThan(3);
  });
});

it("o herói continua o serviço que alguém largou pela metade", () => {
  const { game, data, state, step } = setup();
  const { context } = game.economy!;
  const halfDone = () => Object.keys(state.production).find((id) => !state.jobs.some((j) => j.kind === "produce" && j.place === id));
  for (let t = 0; t < TICKS_PER_DAY * 3 && !halfDone(); t++) step();
  const id = halfDone()!;
  const { recipe, progress } = state.production[id]!;
  const { access } = data.places.find((p) => p.id === id)!;
  expect(workOffer(context, state, game.world, access, id)).toMatchObject({ id: recipe });
  expect(startWork(context, state, game.world, access, id)).toBeNull();
  expect(state.person!.work).toMatchObject({ place: id, recipe, progress });
  expect(state.production[id]).toBeUndefined();
  expect(validateState(game, captureState(game))).toBeNull();
});
