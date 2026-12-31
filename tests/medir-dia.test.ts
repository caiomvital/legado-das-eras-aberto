// Diagnóstico A da auditoria: um dia inteiro só pode gerar capturas que reabrem.
import { createValley, worldGrid } from "../src/content/regioes";
import {expect,it} from "vitest";
import {createVillage} from "../src/content/vila";
import {createRoutines} from "../src/content/moradores";
import {createEconomyData} from "../src/content/economia";
import {ADVENTURE} from "../src/content/aventura";
import {advanceGame,createGame} from "../src/sim/game";
import {captureState,validateState} from "../src/sim/save";
import {TICK,TICKS_PER_DAY} from "../src/sim/clock";

it("todas as capturas de um dia sem comandos são válidas", () => {
  const village = createVillage();
  const routines = createRoutines(village);
  const data = createEconomyData(village,routines);
  // A partida usa a grade com as duas regiões, como o jogo.
  village.grid = worldGrid(village.grid, createValley().grid);
  const context = {grid:village.grid, data};
  const game = createGame(village.spawn,routines,1,{context},ADVENTURE);
  const errors = new Map<string,number>();
  for (let tick=1; tick<=TICKS_PER_DAY; tick++) {
    advanceGame(village.grid, game, routines, TICK, null);
    const reason = validateState(game,captureState(game));
    if (reason) errors.set(reason, (errors.get(reason) ?? 0)+1);
  }
  expect(Object.fromEntries(errors)).toEqual({});
});
