import { describe, expect, it } from "vitest";
import { createEconomyData } from "../src/content/economia";
import { createRoutines } from "../src/content/moradores";
import { createVillage } from "../src/content/vila";
import { START_HOUR, TICKS_PER_DAY, timeOfDay } from "../src/sim/clock";
import { accountsOf, HERO_ACCOUNT, idleWorkers, totalOf } from "../src/sim/economy";
import { createGame, stepWorld } from "../src/sim/game";
import { balanceOf, emit, moneyError, pay } from "../src/sim/money";
import { captureState, restoreState, validateState } from "../src/sim/save";
import { chat } from "../src/sim/social";
import { bondOf, buyPlace, chronicle, isClosed, tiesOf, unheard } from "../src/sim/society";

function setup(seed = 1) {
  const village = createVillage();
  const routines = createRoutines(village);
  const data = createEconomyData(village, routines);
  const context = { grid: village.grid, data };
  const game = createGame(village.spawn, routines, seed, { context });
  const { state } = game.economy!;
  const society = state.society!;
  // Sem acasos: cada cena provoca só o que quer conferir.
  const calm = () => {
    data.society = { ...data.society!, sick: { ...data.society!.sick, chance: 0, hungry: 0 }, fire: { ...data.society!.fire, chance: 0 }, drought: { ...data.society!.drought, chance: 0 } };
  };
  const step = () => stepWorld(village.grid, game, routines);
  /** Até a hora pedida do dia corrente ou do seguinte. */
  const until = (hour: number) => {
    do step(); while (Math.abs(timeOfDay(game.world.tick).hour - hour) > 1e-6 && game.world.tick % (TICKS_PER_DAY / 24) !== 0 || Math.floor(timeOfDay(game.world.tick).hour) !== hour);
  };
  const drain = (id: string, keep: number) => pay(state.money, 1, id, data.money.treasury, balanceOf(state.money, id) - keep, "teste");
  const sound = () => {
    expect(moneyError(state.money, accountsOf(data))).toBeNull();
    for (const item of Object.keys(data.items)) expect(totalOf(state, item), item).toBe(state.ledger.reduce((n, e) => n + (e.item === item ? e.amount : 0), 0));
  };
  return { village, routines, data, context, game, state, society, calm, step, until, drain, sound };
}

describe("vida da vila", () => {
  it("doze dias sem ninguém mexer: acontece algo, nada se perde, e o que é particular não se anuncia", () => {
    const s = setup(3);
    for (let t = 0; t < TICKS_PER_DAY * 12; t++) s.step();
    s.sound();
    expect(validateState(s.game, captureState(s.game))).toBeNull();
    expect(s.society.chronicle.length).toBeGreaterThan(3);
    // O herói está na vila: vê a festa, mas não fica sabendo dos sonhos alheios.
    expect(s.society.chronicle.find((h) => h.text.includes("Festa"))?.known).toBe(true);
    expect(s.society.chronicle.filter((h) => /sonho|emprestou/.test(h.text)).every((h) => !h.known)).toBe(true);
    expect(Object.keys(s.society.goals).length).toBeGreaterThan(5);
  });

  it("um incêndio leva também o que estava pela metade, sem deixar estoque negativo", () => {
    const s = setup();
    s.calm();
    s.data.society = { ...s.data.society!, fire: { ...s.data.society!.fire, chance: 1, places: ["marcenaria"] } };
    // Fora do expediente, com uma cama começada e as tábuas na bancada.
    s.until(18);
    s.state.jobs = s.state.jobs.filter((j) => !("place" in j && j.place === "marcenaria"));
    s.state.stock["marcenaria"]!["tabua"] = (s.state.stock["marcenaria"]!["tabua"] ?? 0) + 3;
    s.state.ledger.push({ tick: s.game.world.tick, item: "tabua", amount: 3, reason: "teste" });
    s.state.production["marcenaria"] = { recipe: "fazer_cama", progress: 400 };
    for (let t = 0; t < TICKS_PER_DAY * 2 && !s.state.ledger.some((e) => e.reason === "perda: incêndio"); t++) s.step();
    expect(s.state.ledger.some((e) => e.reason === "perda: incêndio")).toBe(true);
    expect(s.state.production["marcenaria"]).toBeUndefined();
    s.sound();
  });

  it("a mesma semente repete a história; outra semente conta outra", () => {
    const run = (seed: number) => {
      const s = setup(seed);
      for (let t = 0; t < TICKS_PER_DAY * 6; t++) s.step();
      return JSON.stringify([s.society.bonds, s.society.goals, s.society.chronicle]);
    };
    const first = run(5);
    expect(run(5)).toBe(first);
    expect(run(6)).not.toBe(first);
  });

  it("amigo empresta a quem não tem para comer; dívida esquecida vira rixa", () => {
    const s = setup();
    s.calm();
    s.society.bonds["dora|tome"] = 30;
    s.until(18);
    s.drain("dora", 0);
    emit(s.state.money, 1, "tome", 100, "teste");
    s.until(20);
    expect(s.society.loans).toContainEqual(expect.objectContaining({ from: "tome", to: "dora", amount: 10 }));
    s.sound();
    const before = bondOf(s.state, "dora", "tome");
    // Passado o prazo, ela continua sem pagar.
    s.data.society!.loan.due = 0;
    for (let n = 0; n < 18; n++) {
      s.until(18);
      s.drain("dora", 0);
      s.until(20);
    }
    expect(bondOf(s.state, "dora", "tome")).toBeLessThan(before - 20);
    expect(tiesOf(s.state, "dora", "rixa")).toContain("tome");
  });

  it("negócio sem caixa vai à venda, fecha e reabre com quem comprar", () => {
    const s = setup();
    s.calm();
    s.society.goals = Object.fromEntries(s.data.workers.map((w) => [w.id, { kind: "juntar" as const, since: 1, target: 99999 }]));
    s.society.day = 0;
    s.society.bad["restaurante"] = 7;
    // Sem um tostão até o fechamento do dia, mesmo que entre freguês no jantar.
    const broke = () => {
      s.until(18);
      const end = s.game.world.tick + TICKS_PER_DAY / 12;
      while (s.game.world.tick < end) {
        for (const id of ["restaurante", "olivia"]) if (balanceOf(s.state.money, id)) s.drain(id, 0);
        s.step();
      }
    };
    broke();
    // Primeiro a placa de venda; no dia seguinte, as portas fechadas.
    expect(s.society.sale["restaurante"]).toBeDefined();
    s.society.loans = [];
    broke();
    expect(isClosed(s.state, "restaurante")).toBe(true);
    expect(buyPlace(s.context, s.state, s.game.world, "restaurante", HERO_ACCOUNT)).toMatch(/Faltam moedas/);
    emit(s.state.money, 1, HERO_ACCOUNT, 200, "teste");
    expect(buyPlace(s.context, s.state, s.game.world, "restaurante", HERO_ACCOUNT)).toBeNull();
    expect(isClosed(s.state, "restaurante")).toBe(false);
    expect(s.state.owners["restaurante"]).toBe(HERO_ACCOUNT);
    s.sound();
  });

  it("o doente fica em casa, não trabalha, e sara", () => {
    const s = setup();
    s.calm();
    s.data.society!.sick.chance = 1;
    s.data.society!.sick.hungry = 1;
    s.until(19);
    s.until(20);
    const ill = Object.keys(s.society.ill);
    expect(ill.length).toBeGreaterThan(0);
    s.data.society!.sick.chance = 0;
    s.data.society!.sick.hungry = 0;
    s.until(10);
    for (const id of ill) {
      const v = s.game.world.villagers.find((p) => p.id === id)!;
      expect(v.stay?.doing).toMatch(/doente/);
      for (const profession of s.data.workers.find((w) => w.id === id)!.professions) expect(idleWorkers(s.data, s.state, s.game.world, profession).map((p) => p.id)).not.toContain(id);
    }
    for (const id of ill) s.society.ill[id] = 1;
    s.until(20);
    expect(s.society.ill).toEqual({});
    expect(s.game.world.villagers.every((v) => !v.stay)).toBe(true);
  });

  it("na festa todos vão à praça e depois voltam", () => {
    const s = setup();
    s.calm();
    s.data.society!.festival.dayOfSeason = 1;
    s.until(21);
    const { square } = s.data.society!;
    const near = s.game.world.villagers.filter((v) => !v.away && Math.hypot(v.x - square.x, v.z - square.z) < 5);
    expect(near.length).toBeGreaterThanOrEqual(6);
    s.until(22);
    expect(s.game.world.villagers.every((v) => !v.stay)).toBe(true);
  });

  it("de longe o herói não fica sabendo; ao conversar, contam uma novidade por vez", () => {
    const s = setup();
    delete s.state.heroAt;
    chronicle(s.context, s.state, s.game.world, "Primeira novidade.", ["bento"]);
    chronicle(s.context, s.state, s.game.world, "Segunda novidade.", ["dora"]);
    expect(unheard(s.state)).toBe(2);
    expect(chat(s.context, s.state, s.game.world, "bento")).toMatch(/Primeira novidade/);
    expect(chat(s.context, s.state, s.game.world, "bento")).toMatch(/Segunda novidade/);
    expect(unheard(s.state)).toBe(0);
    expect(s.society.chronicle[1]).toMatchObject({ known: true, from: "Bento" });
    s.state.heroAt = { ...s.village.spawn };
    chronicle(s.context, s.state, s.game.world, "Todos viram.", []);
    chronicle(s.context, s.state, s.game.world, "Assunto particular.", ["lia"], false);
    expect(s.society.chronicle.map((h) => !!h.known).slice(0, 2)).toEqual([false, true]);
  });

  it("salvar e carregar no meio preserva a história", () => {
    const s = setup(4);
    for (let t = 0; t < TICKS_PER_DAY * 3; t++) s.step();
    const saved = structuredClone(captureState(s.game));
    const other = setup(9);
    expect(validateState(other.game, saved)).toBeNull();
    restoreState(other.game, saved);
    for (let t = 0; t < TICKS_PER_DAY; t++) { s.step(); other.step(); }
    expect(other.state.society).toEqual(s.state.society);
    expect(tiesOf(s.state, "bento", "amizade")).toEqual(tiesOf(other.state, "bento", "amizade"));
    expect(START_HOUR).toBeLessThan(19);
  });
});
