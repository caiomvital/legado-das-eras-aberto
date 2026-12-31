import { createValley, worldGrid } from "../src/content/regioes";
import { describe, expect, it } from "vitest";
import { ADVENTURE } from "../src/content/aventura";
import { BLUEPRINTS, createEconomyData, SCENARIOS } from "../src/content/economia";
import { createRoutines, PEOPLE } from "../src/content/moradores";
import { createVillage } from "../src/content/vila";
import { TICKS_PER_DAY } from "../src/sim/clock";
import { cancelSite, totalOf, type EconomyData, type Stocks } from "../src/sim/economy";
import { advanceGame, createGame, deliverQuest } from "../src/sim/game";
import { balanceOf, moneyError, pay, totalCoins } from "../src/sim/money";
import { orderBuilding } from "../src/sim/placement";
import { placeReport, siteReport } from "../src/sim/report";
import { captureState, validateState } from "../src/sim/save";

function setup(initial?: Stocks, tweak?: (data: EconomyData) => void) {
  const village = createVillage();
  const routines = createRoutines(village);
  const data = createEconomyData(village, routines);
  // Estes casos são da economia da vila: ninguém de fora traz ou leva moedas.
  delete data.travel;
  tweak?.(data);
  // A partida usa a grade com as duas regiões, como o jogo.
  village.grid = worldGrid(village.grid, createValley().grid);
  const context = { grid: village.grid, data };
  const game = createGame(village.spawn, routines, 1, { context, ...(initial ? { initial } : {}) }, ADVENTURE);
  const economy = game.economy!.state;
  const run = (ticks: number, until?: () => boolean) => {
    for (let n = 0; n < ticks; n++) {
      advanceGame(village.grid, game, routines, 0.1, null);
      if (until?.()) return true;
    }
    return !until;
  };
  const order = () =>
    orderBuilding(context, economy, village.ground, game.world, game.hero, BLUEPRINTS[0]!, 72, 80);
  const coins = (account: string) => balanceOf(economy.money, account);
  const rows = (place: string) => Object.fromEntries(placeReport(data, economy, game.world, place).rows);
  return { village, data, context, game, economy, run, order, coins, rows };
}

const paid = (s: ReturnType<typeof setup>, reason: string) =>
  s.economy.money.ledger.filter((t) => t.reason === reason).reduce((n, t) => n + t.amount, 0);

describe("moedas", () => {
  it("o total nunca muda e os saldos batem com o registro por três dias", () => {
    const s = setup(SCENARIOS["m3"]);
    s.order();
    const start = totalCoins(s.economy.money);
    for (let n = 0; n < 3 * TICKS_PER_DAY; n++) {
      s.run(1);
      expect(totalCoins(s.economy.money)).toBe(start);
      expect(Math.min(...Object.values(s.economy.money.balances))).toBeGreaterThanOrEqual(0);
    }
    expect(validateState(s.game, captureState(s.game))).toBeNull();
    // O registro é somado por dia: não cresce a cada tarefa.
    expect(s.economy.money.ledger.length).toBeLessThan(450);
  });

  it("a padaria compra trigo, paga salário e frete, e vende pão no almoço", () => {
    const s = setup();
    // O primeiro almoço pode ser peixe: espera-se o que a padaria vendeu.
    expect(s.run(2 * TICKS_PER_DAY, () => s.economy.money.ledger.some((t) => t.to === "padaria" && t.reason === "refeição"))).toBe(true);
    for (const reason of ["compra de trigo", "salário", "frete", "refeição"]) expect(paid(s, reason), reason).toBeGreaterThan(0);
    expect(totalOf(s.economy, "pao")).toBe(
      s.economy.ledger.filter((e) => e.item === "pao").reduce((n, e) => n + e.amount, 0),
    );
    const card = s.rows("padaria");
    expect(card["Receita"]).toMatch(/refeição \d+/);
    expect(card["Despesas"]).toMatch(/compra de trigo \d+/);
    expect(card["Despesas"]).toMatch(/salário \d+/);
    expect(card["Moedas na vila toda"]).toMatch(new RegExp(`^${totalCoins(s.economy.money)} `));
  });

  it("sem caixa, só o dono continua trabalhando, sem receber", () => {
    const s = setup({ padaria: { trigo: 4, tora: 2 } });
    pay(s.economy.money, 1, "padaria", "vila", s.coins("padaria"), "teste");
    expect(s.run(600, () => s.economy.stock["padaria"]!["pao"]! > 0)).toBe(true);
    expect(paid(s, "salário") && s.economy.money.ledger.some((t) => t.from === "padaria" && t.reason === "salário")).toBeFalsy();
  });

  it("sem caixa e sem dono, o estabelecimento para e diz por quê", () => {
    const s = setup({ padaria: { trigo: 4, tora: 2 } });
    delete s.economy.owners["padaria"];
    pay(s.economy.money, 1, "padaria", "vila", s.coins("padaria"), "teste");
    s.run(600);
    expect(s.economy.stock["padaria"]!["pao"]).toBe(0);
    expect(s.rows("padaria")["Situação"]).toBe("Parado: sem moedas para o salário");
    expect(s.coins("recompensa"), "a recompensa continua separada").toBe(ADVENTURE.quest.reward);
  });

  it("sem moedas na vila, a obra espera e explica", () => {
    // A marcenaria também compra tábuas: é preciso haver de sobra.
    const s = setup({ serraria: { tabua: 12 } });
    pay(s.economy.money, 1, "vila", "patio", s.coins("vila"), "teste");
    expect(s.order()).toBeNull();
    s.run(900);
    expect(s.economy.sites[0]!.delivered).toEqual({});
    const card = Object.fromEntries(siteReport(s.data, s.economy, s.game.world, s.economy.sites[0]!.id).rows);
    expect(card["Situação"]).toBe("Aguardando 3 tábuas: a vila não tem moedas");
  });

  it("a vila paga material, frete e construtor da banca", () => {
    const s = setup(SCENARIOS["m3"]);
    s.order();
    const before = s.coins("vila");
    expect(s.run(6000, () => s.economy.sites[0]!.state === "pronta")).toBe(true);
    expect(before - s.coins("vila")).toBe(3 * (s.data.items["tabua"]!.price! + s.data.money.carrierWage) + 5);
  });

  it("material devolvido por cancelamento é recomprado", () => {
    const s = setup({ serraria: { tabua: 3 } }, (data) => (data.recipes = []));
    s.order();
    const before = s.coins("vila");
    expect(s.run(3000, () => (s.economy.sites[0]!.delivered["tabua"] ?? 0) >= 1)).toBe(true);
    cancelSite(s.context, s.economy, s.game.world, s.economy.sites[0]!.id);
    expect(s.run(3000, () => s.economy.sites.length === 0 && s.economy.jobs.length === 0)).toBe(true);
    expect(s.economy.stock["serraria"]!["tabua"]).toBe(3);
    // Só os fretes (ida e volta) ficam como despesa.
    expect(before - s.coins("vila")).toBe(paid(s, "frete"));
  });

  it("a recompensa sai do caixa da padaria, uma única vez", () => {
    const s = setup();
    expect(s.coins("padaria") + s.coins("recompensa")).toBe(60);
    s.game.adventure!.state.quest = "com_item";
    expect(deliverQuest(s.game)).toBe(true);
    expect(deliverQuest(s.game)).toBe(false);
    expect([s.coins("heroi"), s.coins("recompensa")]).toEqual([25, 0]);
    expect(moneyError(s.economy.money, Object.keys(s.economy.money.balances))).toBeNull();
  });
});

describe("contas das receitas", () => {
  it("toda receita deixa margem depois de insumos, fretes, salário e ferramenta", () => {
    const { data } = setup();
    const value = (amounts: Record<string, number>, freight: number) =>
      Object.entries(amounts).reduce((n, [item, q]) => n + q * (data.items[item]!.price! + freight), 0);
    // Na roça, arar e semear se pagam na colheita: conta-se o ciclo inteiro.
    const cycle = data.recipes.filter((r) => r.plot);
    const whole = { ...cycle.find((r) => Object.keys(r.outputs).length)!, name: "ciclo da roça", wage: cycle.reduce((n, r) => n + (r.wage ?? 0), 0) };
    // Cada corte carrega o plantio que o segue, ainda que uma árvore dê mais de um corte.
    const felling = data.recipes.find((r) => r.at === "arvore")!, planting = data.recipes.find((r) => r.at === "muda")!;
    const grove = { ...felling, wage: (felling.wage ?? 0) + (planting.wage ?? 0) };
    for (const recipe of [...data.recipes.filter((r) => !r.plot && r !== felling && r !== planting), whole, grove]) {
      // O desgaste é da ferramenta comprada e trazida, dividida pelos usos.
      const wears = data.places.some((p) => p.type === recipe.placeType && data.maintenance.places.includes(p.id));
      const wear = wears ? (data.items[data.maintenance.item]!.price! + data.money.carrierWage) / data.maintenance.every : 0;
      const cost = value(recipe.inputs, data.money.carrierWage) + (recipe.wage ?? 0) + wear;
      expect(value(recipe.outputs, 0) - cost, recipe.name).toBeGreaterThan(0);
    }
  });

  it("um preço que subiu não deixa o material sair sem pagamento", () => {
    const s = setup({ serraria: { tabua: 3 } });
    s.order();
    const job = () => s.economy.jobs.find((j) => j.kind === "transport" && j.item === "tabua" && j.phase === "buscar");
    expect(s.run(50, () => !!job())).toBe(true);
    s.data.items = { ...s.data.items, tabua: { ...s.data.items["tabua"]!, price: 500 } };
    s.run(600);
    expect(s.economy.stock["serraria"]!["tabua"]).toBe(3);
    expect(s.economy.sites[0]!.delivered["tabua"] ?? 0).toBe(0);
  });

  it("todos os moradores têm conta", () => {
    const s = setup();
    for (const p of PEOPLE) expect(s.coins(p.id)).toBeGreaterThan(0);
  });
});
