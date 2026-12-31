/**
 * Simulador econômico: roda a mesma simulação do jogo, sem tela, e mede.
 * Os cenários só mexem no que um jogador ou um acontecimento poderia mexer.
 */
import { createValley, REGIONS, worldGrid } from "../src/content/regioes";
import { BLUEPRINTS, createEconomyData } from "../src/content/economia";
import { createSettlerRoutines, SETTLER_COINS, SETTLER_PLACE_COINS, SETTLERS } from "../src/content/colonos";
import { createRoutines, PEOPLE } from "../src/content/moradores";
import { inviteSettlers, isFounded } from "../src/sim/colony";
import { createVillage } from "../src/content/vila";
import { TICKS_PER_DAY } from "../src/sim/clock";
import { occupy, recipesOf, totalOf, type EconomyData } from "../src/sim/economy";
import { totalsOf } from "../src/sim/finance";
import { isWorn } from "../src/sim/economy";
import { advanceGame, createGame } from "../src/sim/game";
import { emit, pay, totalCoins } from "../src/sim/money";
import { orderBuilding } from "../src/sim/placement";
import { placeReport } from "../src/sim/report";

export const SCENARIOS = ["base", "obras", "sem-madeira", "sem-padaria", "concentracao", "muitas-obras", "povoado"] as const;
export type Scenario = (typeof SCENARIOS)[number];
/** Dias em que as crises temporárias acontecem. */
export const CRISIS = { from: 5, to: 10 };

export interface Options {
  days: number; seed: number; scenario: Scenario;
  /** Para comparar ajustes sem mexer nos dados do jogo. */
  tune?: (data: EconomyData) => void;
}

export function simulate({ days, seed, scenario, tune }: Options) {
  const village = createVillage();
  const routines = [...createRoutines(village), ...createSettlerRoutines()];
  const valley = createValley();
  const everyone = scenario === "povoado" ? [...PEOPLE, ...SETTLERS] : PEOPLE;
  const data = createEconomyData(village, routines);
  tune?.(data);
  // A partida usa a grade com as duas regiões, como o jogo.
  village.grid = worldGrid(village.grid, valley.grid);
  const context = { grid: village.grid, data };
  const game = createGame(village.spawn, routines, seed, { context });
  const state = game.economy!.state;
  const world = game.world;
  const businesses = data.places.filter((p) => recipesOf(data, p).length);
  const jobsOf = new Map(data.workers.map((w) => [w.id, w.professions]));
  const auxOf = new Map(data.workers.map((w) => [w.id, w.aux]));
  // Só para diagnóstico: uma vila que não fica sem verba, para haver demanda contínua.
  if (scenario === "muitas-obras") emit(state.money, 1, data.money.treasury, 3000, "cenário: encomendas");
  let startCoins = totalCoins(state.money);
  const errors: string[] = [];

  const idle = Object.fromEntries(everyone.map((p) => [p.id, { work: 0, free: 0 }]));
  const stalled: Record<string, { days: number; reasons: Record<string, number> }> =
    Object.fromEntries(businesses.map((p) => [p.id, { days: 0, reasons: {} }]));
  const daily: { day: number; meals: number; coins: Record<string, number> }[] = [];
  const stockSum: Record<string, number> = {};
  let built = 0;
  /** Movimento das lojas: fregueses que chegaram e tempo de expediente produzindo. */
  const bustle = { visits: 0, samples: 0, working: Object.fromEntries(businesses.map((p) => [p.id, 0])) as Record<string, number> };
  const counted = new Set<number>();

  const produced = (place: string) =>
    state.ledger.filter((e) => e.reason.startsWith("produção:") && recipesOf(data, data.places.find((p) => p.id === place)!).some((r) => e.reason.endsWith(r.name))).reduce((n, e) => n + e.amount, 0);
  const mealsSoFar = () => -state.ledger.filter((e) => e.reason === "consumo: refeição").reduce((n, e) => n + e.amount, 0);

  const lots: [number, number][] = [[4, 24], [4, 20], [2, 20], [6, 20], [2, 24], [6, 24], [3, 22], [5, 22], [2, 26], [6, 26]];

  for (let day = 1; day <= days; day++) {
    if (scenario === "sem-madeira" || scenario === "sem-padaria") {
      const gone = scenario === "sem-madeira" ? "lenhador" : "padeiro";
      if (day === CRISIS.from) {
        for (const w of data.workers) {
          w.professions = w.professions.filter((p) => p !== gone);
          if (w.aux) w.aux = w.aux.filter((p) => p !== gone);
        }
      }
      if (day === CRISIS.to) for (const w of data.workers) [w.professions, w.aux] = [jobsOf.get(w.id)!, auxOf.get(w.id)!];
    }
    if (scenario === "concentracao" && day === CRISIS.from) {
      for (const account of Object.keys(state.money.balances)) {
        if (account === "serraria" || account === "recompensa") continue;
        pay(state.money, day, account, "serraria", Math.floor(state.money.balances[account]! / 2), "cenário: concentração");
      }
    }
    // O herói gasta a recompensa da missão no abrigo e chama os colonos quando fica pronto.
    if (scenario === "povoado" && day === 2) {
      pay(state.money, day, "recompensa", "heroi", 25, "missão");
      const error = orderBuilding(context, state, valley.ground, world, game.hero, BLUEPRINTS.find((b) => b.id === "abrigo")!, REGIONS.vau.x0 + 14, 9, { x0: REGIONS.vau.x0, spawn: REGIONS.vau.exit, payer: "heroi" });
      if (error) errors.push(error);
    }
    if (scenario === "povoado" && isFounded(state) && inviteSettlers(context, state, world, SETTLER_COINS, SETTLER_PLACE_COINS)) {
      startCoins = totalCoins(state.money);
    }
    const before = Object.fromEntries(businesses.map((p) => [p.id, produced(p.id)]));
    const mealsBefore = mealsSoFar();

    for (let t = 0; t < TICKS_PER_DAY; t++) {
      // Obras frequentes: sempre que não há obra aberta, encomenda outra.
      if ((scenario === "obras" || scenario === "muitas-obras") && t === 0 && !state.sites.some((s) => !s.repair && s.state === "obra")) {
        const finished = state.sites.filter((s) => s.state === "pronta");
        built += finished.length;
        // O simulador desfaz as bancas prontas para sempre haver lote.
        for (const s of finished) occupy(context, s, false);
        state.sites = state.sites.filter((s) => s.state !== "pronta");
        lots.some(([x, z]) => orderBuilding(context, state, village.ground, world, game.hero, BLUEPRINTS[0]!, x, z) === null);
      }
      advanceGame(village.grid, game, routines, 0.1, null);
      if (t % 10 === 0) {
        for (const j of state.jobs) if (j.kind === "buy" && j.paid && !counted.has(j.id)) { counted.add(j.id); bustle.visits++; }
        if (world.villagers.some((v) => !v.away && v.period === "trabalho")) {
          bustle.samples++;
          for (const j of state.jobs) if (j.kind === "produce" && world.villagers.find((v) => v.id === j.worker)!.activity === "trabalhando") bustle.working[j.place]!++;
        }
        for (const v of world.villagers) {
          if (v.away || !idle[v.id]) continue;
          if (v.period !== "trabalho") continue;
          idle[v.id]!.work++;
          if (!state.jobs.some((j) => j.worker === v.id)) idle[v.id]!.free++;
        }
      }
      // Meio da tarde: o motivo de quem está parado.
      if (t === Math.floor(TICKS_PER_DAY / 4)) {
        for (const p of businesses) {
          const rows = placeReport(data, state, world, p.id).rows;
          const status = rows.filter(([k]) => k === "Situação").map(([, v]) => v).join(" / ");
          if (status.startsWith("Parado")) stalled[p.id]!.reasons[status] = (stalled[p.id]!.reasons[status] ?? 0) + 1;
        }
      }
    }

    for (const p of businesses) if (produced(p.id) === before[p.id]) stalled[p.id]!.days++;
    for (const stock of Object.values(state.stock)) for (const [item, n] of Object.entries(stock)) stockSum[item] = (stockSum[item] ?? 0) + n;
    daily.push({ day, meals: mealsSoFar() - mealsBefore, coins: { ...state.money.balances } });
    const outside = state.money.ledger.reduce((n, t) => n + (t.reason === "moedas de fora" || t.reason === "moedas de viajantes" ? t.amount : t.reason === "moedas levadas" || t.reason === "prejuízo do incêndio" ? -t.amount : 0), 0);
    if (totalCoins(state.money) - outside !== startCoins) errors.push(`dia ${day}: moedas ${totalCoins(state.money) - outside} de ${startCoins}`);
    for (const item of Object.keys(data.items)) {
      const recorded = state.ledger.reduce((n, e) => n + (e.item === item ? e.amount : 0), 0);
      if (totalOf(state, item) !== recorded) errors.push(`dia ${day}: ${item} não confere`);
    }
  }

  const flow = (account: string) => {
    const income: Record<string, number> = {};
    const spending: Record<string, number> = {};
    for (const t of state.money.ledger) {
      if (t.from === null) continue;
      if (t.to === account) income[t.reason] = (income[t.reason] ?? 0) + t.amount;
      if (t.from === account) spending[t.reason] = (spending[t.reason] ?? 0) + t.amount;
    }
    return { income, spending };
  };
  const mealsMean = (from: number, to: number) => {
    const slice = daily.filter((d) => d.day >= from && d.day <= to);
    return slice.length ? slice.reduce((n, d) => n + d.meals, 0) / slice.length : 0;
  };
  const meals = (state as { meals?: Record<string, { eaten: number; missed: Record<string, number> }> }).meals;
  const eaten = mealsSoFar();

  return {
    scenario, seed, days,
    totalCoins: totalCoins(state.money),
    errors,
    balances: { ...state.money.balances },
    residents: everyone.map((p) => ({
      id: p.id,
      coins: state.money.balances[p.id]!,
      idle: idle[p.id]!.work ? idle[p.id]!.free / idle[p.id]!.work : 0,
      ...flow(p.id),
      meals: meals?.[p.id]?.eaten,
      missed: meals?.[p.id]?.missed,
      professions: jobsOf.get(p.id)!,
    })),
    businesses: businesses.map((p) => {
      const f = flow(p.id);
      const { revenue, expense, result } = totalsOf(state.money, p.id);
      return {
        id: p.id, coins: state.money.balances[p.id]!, revenue, expense, profit: result,
        withdrawn: f.spending["retirada de lucro"] ?? 0,
        stalledDays: stalled[p.id]!.days, reasons: stalled[p.id]!.reasons,
      };
    }),
    meals: { eaten, missed: everyone.length * days - eaten, perDay: eaten / days },
    mealsPhases: { before: mealsMean(1, CRISIS.from - 1), during: mealsMean(CRISIS.from, CRISIS.to - 1), after: mealsMean(Math.max(CRISIS.to, days - 9), days) },
    stockAverage: Object.fromEntries(Object.entries(stockSum).map(([item, n]) => [item, n / days])),
    built,
    guests: state.travelers && { fame: state.travelers.fame, passed: state.travelers.passed, pleased: state.travelers.pleased },
    visitsPerDay: bustle.visits / days,
    working: Object.fromEntries(Object.entries(bustle.working).map(([id, n]) => [id, n / bustle.samples])),
    owners: { ...state.owners },
    repairsOpen: state.sites.filter((s) => s.repair).length,
    worn: Object.keys(state.wear).filter((id) => isWorn(data, state, id)),
    /** Faturamento e custo por estabelecimento nos últimos dias: o que ainda dá lucro. */
    recent: Object.fromEntries(businesses.map((p) => [p.id, totalsOf(state.money, p.id, Math.max(1, days - 6))])),
    ledgerSize: state.money.ledger.length + state.ledger.length,
  };
}

export type Result = ReturnType<typeof simulate>;
