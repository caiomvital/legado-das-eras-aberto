import { LIFE } from "../src/content/vida";
/** Montagem de um povoado fundado e governado, para os testes. */
import { expect } from "vitest";
import { createSettlerRoutines, FAMILIES, createVeteranRoutines, SETTLER_COINS, SETTLER_PLACE_COINS } from "../src/content/colonos";
import { BLUEPRINTS, createEconomyData } from "../src/content/economia";
import { createRoutines } from "../src/content/moradores";
import { createMayorRoutines } from "../src/content/prefeitos";
import { createValley, REGIONS, RESERVED, worldGrid } from "../src/content/regioes";
import { createVillage } from "../src/content/vila";
import { TICKS_PER_DAY } from "../src/sim/clock";
import { inviteSettlers, isFounded } from "../src/sim/colony";
import { tickEconomy, totalOf } from "../src/sim/economy";
import { createGame } from "../src/sim/game";
import { appoint } from "../src/sim/mayor";
import { finishLand, markQuarter, quarterState, tickQuarters } from "../src/sim/quarters";
import { pay, totalCoins, type Money } from "../src/sim/money";
import { mundoPronto } from "./guardado";
import { orderBuilding } from "../src/sim/placement";
import { tickWorld } from "../src/sim/world";

const ABRIGO = BLUEPRINTS.find((b) => b.id === "abrigo")!;

export function setup(seed = 1) {
  const village = createVillage();
  const valley = createValley();
  const routines = [...createRoutines(village), ...createSettlerRoutines(), ...createMayorRoutines(), ...createVeteranRoutines()];
  const data = createEconomyData(village, routines);
  const grid = worldGrid(village.grid, valley.grid);
  const context = { grid, data };
  const game = createGame(village.spawn, routines, seed, { context });
  const { state } = game.economy!;
  const run = (ticks: number) => {
    for (let i = 0; i < ticks; i++) {
      tickWorld(grid, game.world, routines);
      tickEconomy(context, state, game.world);
    }
  };
  const plot = { x0: REGIONS.vau.x0, spawn: REGIONS.vau.exit, payer: "heroi", reserved: RESERVED };
  /** Missão paga, abrigo pronto e colonos chamados. */
  const found = () => mundoPronto("fundado", game, data, foundNow);
  const foundNow = () => {
    run(TICKS_PER_DAY);
    pay(state.money, 1, "recompensa", "heroi", 25, "missão");
    expect(orderBuilding(context, state, valley.ground, game.world, game.hero, ABRIGO, REGIONS.vau.x0 + 38, 33, plot)).toBeNull();
    for (let i = 0; i < 3 * TICKS_PER_DAY && !isFounded(state); i++) run(1);
    expect(isFounded(state)).toBe(true);
    inviteSettlers(context, state, game.world, SETTLER_COINS, SETTLER_PLACE_COINS);
    // Os candidatos continuam fora até serem nomeados.
    expect(game.world.villagers.filter((v) => v.away).map((v) => v.id)).toEqual([...FAMILIES.map((p) => p.id), "amaro", "celina", "bras", "veterano1", "veterano2", "veterano3", ...LIFE.youths]);
  };
  const conserved = () => {
    for (const item of Object.keys(data.items)) {
      expect(totalOf(state, item), item).toBe(state.ledger.reduce((n, e) => n + (e.item === item ? e.amount : 0), 0));
    }
  };
  return { grid, valley, context, data, game, state, run, found, foundNow, conserved, plot, routines };
}

/** Uma partida com o prefeito pedido, nomeado num instante em que ele tem os traços desejados. */
export function governed(honest: boolean) {
  const s = setup();
  s.found();
  for (let tries = 0; tries < 200; tries++) {
    expect(appoint(s.context, s.state, s.game.world, "celina")).toBe(true);
    if (s.state.mayor!.honest === honest && !s.state.mayor!.inheritance) return s;
    delete s.state.mayor;
    s.game.world.villagers.find((v) => v.id === "celina")!.away = true;
    s.run(1);
  }
  throw new Error("nenhum sorteio com os traços pedidos");
}


/** Moedas sem contar o que veio de fora, foi levado ou se perdeu num incêndio. */
export const insideCoins = (money: Money) =>
  totalCoins(money) - money.ledger.reduce((n, t) => n + (t.reason === "moedas de fora" || t.reason === "moedas de viajantes" ? t.amount : ["moedas levadas", "prejuízo do incêndio", "mudança"].includes(t.reason) ? -t.amount : 0), 0);

/** Abre um quarteirão na hora: a ordem é a do jogo, só não se espera quem trabalha. */
export function hurry(s: ReturnType<typeof setup>, id: string, use: string) {
  expect(markQuarter(s.context, s.state, s.game.world, id, use)).toBeNull();
  s.game.world.tick -= s.game.world.tick % 10;
  for (let n = 0; n < 80 && quarterState(s.state, id)!.phase !== "pronto"; n++) {
    tickQuarters(s.context, s.state, s.game.world);
    finishLand(s.context, s.state, s.state.sites.find((o) => o.quarter === id && o.state === "obra")!, 2);
    s.state.sites = s.state.sites.filter((o) => !o.quarter);
  }
  expect(quarterState(s.state, id)!.phase).toBe("pronto");
}
