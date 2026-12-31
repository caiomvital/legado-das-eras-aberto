import { describe, expect, it } from "vitest";
import { ITEMS as GEAR } from "../src/content/itens";
import { WARES } from "../src/content/compras";
import { ADVENTURE } from "../src/content/aventura";
import { createEconomyData } from "../src/content/economia";
import { createRoutines } from "../src/content/moradores";
import { createVillage } from "../src/content/vila";
import { combatAction, createAdventure } from "../src/sim/adventure";
import { TICKS_PER_DAY } from "../src/sim/clock";
import { accountsOf, canStart, HERO_ACCOUNT, totalOf } from "../src/sim/economy";
import { createGame, stepWorld } from "../src/sim/game";
import { createHero, HERO_SPEED, isRiding, stepHero } from "../src/sim/hero";
import { createGrid } from "../src/sim/grid";
import { emit, moneyError } from "../src/sim/money";
import { findPath } from "../src/sim/path";
import { buyWare, hasHorse, waresAt } from "../src/sim/ware";
import { VILLAGER_RADIUS } from "../src/sim/world";

const village = createVillage();
const routines = createRoutines(village);
const setup = () => {
  const data = createEconomyData(village, routines);
  const game = createGame(village.spawn, routines, 1, { context: { grid: village.grid, data } }, ADVENTURE);
  return { data, game, state: game.economy!.state, context: game.economy!.context };
};

describe("metal, vinho e cavalos", () => {
  it("chega-se a pé a todos os lugares novos", () => {
    const { data } = setup();
    for (const id of ["jazida", "fundicao", "estabulo", "vinha", "adega"]) {
      expect(findPath(village.grid, village.spawn, data.places.find((p) => p.id === id)!.access, VILLAGER_RADIUS).length, id).toBeGreaterThan(0);
    }
  });

  it("minério e carvão viram barra, ferramenta e arma, sem sumir nada", () => {
    const { data, game, state } = setup();
    for (const id of ["ferraria", "fundicao"]) emit(state.money, 1, id, 120, "teste");
    for (let t = 0; t < TICKS_PER_DAY * 8; t++) stepWorld(village.grid, game, routines);
    const reasons = (item: string) => state.ledger.filter((e) => e.item === item).map((e) => e.reason);
    expect(reasons("ferro")).toContain("produção: Fundir ferro");
    expect(reasons("ferramenta")).toContain("produção: Forjar ferramentas de ferro");
    expect([...reasons("espada"), ...reasons("cota")].some((r) => r.startsWith("produção"))).toBe(true);
    expect(reasons("cavalo")).toContain("produção: Criar cavalo");
    for (const item of ["minerio", "carvao", "ferro", "espada", "cota", "cavalo", "trigo"]) expect(totalOf(state, item), item).toBe(state.ledger.reduce((n, e) => n + (e.item === item ? e.amount : 0), 0));
    expect(moneyError(state.money, accountsOf(data))).toBeNull();
  });

  it("uva só se colhe no verão e no outono", () => {
    const { data, state } = setup();
    const recipe = data.recipes.find((r) => r.id === "vindimar")!;
    for (const [season, open] of [["Primavera", false], ["Verão", true], ["Outono", true], ["Inverno", false]] as const) {
      state.season = season;
      expect(canStart(data, state, { kind: "place", id: "vinha" }, recipe), season).toBe(open);
    }
  });

  it("o herói compra a espada, veste o que é melhor e paga a loja", () => {
    const { game, state, context } = setup();
    const hero = { ...context.data.places.find((p) => p.id === "ferraria")!.access };
    state.stock["ferraria"]!["espada"] = 1;
    state.ledger.push({ tick: 0, item: "espada", amount: 1, reason: "teste" });
    expect(waresAt(context, state, "ferraria").map((w) => w.item)).toEqual(["espada"]);
    expect(buyWare(context, state, game.world, hero, "ferraria", "espada")).toBe("Faltam moedas");
    emit(state.money, 1, HERO_ACCOUNT, 100, "teste");
    expect(buyWare(context, state, game.world, { x: 0, z: 0 }, "ferraria", "espada")).toBe("Chegue mais perto da loja");
    const till = state.money.balances["ferraria"]!;
    expect(buyWare(context, state, game.world, hero, "ferraria", "espada")).toBeNull();
    expect(state.money.balances["ferraria"]).toBe(till + context.data.items["espada"]!.price!);
    expect(state.realm!.gear.arma).toBe("espada_ferro");
    expect(totalOf(state, "espada")).toBe(0);
    for (const ware of Object.values(WARES)) if ("gear" in ware) expect(GEAR[ware.gear], ware.gear).toBeDefined();
  });

  it("a arma aumenta o golpe e a cota diminui o que se sofre", () => {
    const fight = (bonus: number, armor: number) => {
      const s = createAdventure(ADVENTURE, 5);
      Object.assign(s, { bonus, armor, encounter: { creatureHp: 200, round: 1, guarding: false, outcome: null, log: [], from: { x: 0, z: 0 } } });
      combatAction(ADVENTURE, s, "atacar");
      return { dealt: 200 - s.encounter!.creatureHp, left: s.hp };
    };
    const bare = fight(0, 0), armed = fight(4, 2);
    expect(armed.dealt).toBe(bare.dealt + 4);
    expect(armed.left).toBe(bare.left + 2);
  });

  it("quem tem cavalo monta depois de correr e desmonta ao parar", () => {
    const grid = createGrid(200, 10), run = (horse: boolean) => {
      const hero = { ...createHero({ x: 5, z: 5 }), pace: 0, horse };
      for (let n = 0; n < 60 * 5; n++) stepHero(grid, hero, { x: 1, z: 0 });
      return hero;
    };
    const walker = run(false), rider = run(true);
    expect(isRiding(walker)).toBe(false);
    expect(isRiding(rider)).toBe(true);
    expect(rider.x).toBeGreaterThan(walker.x * 1.25);
    expect(rider.x).toBeLessThan(5 + HERO_SPEED * 3.1 * 5);
    stepHero(grid, rider, null);
    expect(isRiding(rider)).toBe(false);
  });

  it("o cavalo do estábulo é um só para o herói", () => {
    const { game, state, context } = setup();
    state.stock["estabulo"]!["cavalo"] = 1;
    emit(state.money, 1, HERO_ACCOUNT, 100, "teste");
    expect(buyWare(context, state, game.world, context.data.places.find((p) => p.id === "estabulo")!.access, "estabulo", "cavalo")).toBeNull();
    expect(hasHorse(state)).toBe(true);
    state.stock["estabulo"]!["cavalo"] = 1;
    expect(waresAt(context, state, "estabulo")).toEqual([]);
  });
});
