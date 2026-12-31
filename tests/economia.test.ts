import { FAMILIES, SETTLERS } from "../src/content/colonos";
import { createValley, worldGrid } from "../src/content/regioes";
import { describe, expect, it } from "vitest";
import { BLUEPRINTS, createEconomyData, ITEMS, SCENARIOS } from "../src/content/economia";
import { createRoutines, PEOPLE } from "../src/content/moradores";
import { createVillage, doorCell, TOWN_SIZE } from "../src/content/vila";
import { TICKS_PER_DAY } from "../src/sim/clock";
import {
  available, cancelSite, createEconomy, sellersNear, tickEconomy, totalOf, type Economy, type EconomyData, type Stocks,
} from "../src/sim/economy";
import { isWalkable } from "../src/sim/grid";
import { createHero } from "../src/sim/hero";
import { reachableCells } from "../src/sim/path";
import { orderBuilding, placementError } from "../src/sim/placement";
import { placeReport, siteReport } from "../src/sim/report";
import { createWorld, tickWorld, type World } from "../src/sim/world";

const BANCA = BLUEPRINTS[0]!;
/** Lotes livres na clareira. */
const LOTS = [{ x: 72, z: 80 }, { x: 72, z: 76 }] as const;

function setup(initial?: Stocks, tweak?: (data: EconomyData) => void) {
  const village = createVillage();
  const routines = createRoutines(village);
  const data = createEconomyData(village, routines);
  tweak?.(data);
  // A partida usa a grade com as duas regiões, como o jogo.
  village.grid = worldGrid(village.grid, createValley().grid);
  const context = { grid: village.grid, data };
  const economy = createEconomy(data, initial);
  const world = createWorld(routines, 1);
  const hero = createHero(village.spawn);

  const check = () => {
    for (const item of Object.keys(data.items)) {
      expect(totalOf(economy, item), `conservação de ${item}`).toBe(
        economy.ledger.filter((e) => e.item === item).reduce((n, e) => n + e.amount, 0),
      );
    }
    for (const [place, stock] of Object.entries(economy.stock)) {
      for (const [item, n] of Object.entries(stock)) {
        expect(n, `${place} ${item}`).toBeGreaterThanOrEqual(0);
        expect(available(data, economy, { kind: "place", id: place }, item), `livre em ${place}: ${item} no tique ${world.tick}: ${JSON.stringify(economy.jobs)}`).toBeGreaterThanOrEqual(0);
      }
    }
    expect(new Set(economy.jobs.map((j) => j.worker)).size).toBe(economy.jobs.length);
  };
  const run = (ticks: number, until?: () => boolean) => {
    for (let n = 0; n < ticks; n++) {
      tickWorld(context.grid, world, routines);
      tickEconomy(context, economy, world);
      check();
      for (const v of world.villagers) expect(isWalkable(context.grid, Math.floor(v.x), Math.floor(v.z))).toBe(true);
      if (until?.()) return true;
    }
    return !until;
  };
  const order = (lot: { x: number; z: number }) =>
    orderBuilding(context, economy, village.ground, world, hero, BANCA, lot.x, lot.z);
  return { village, data, context, economy, world, hero, run, order, check };
}

const planks = (e: Economy, n = 0) => e.sites[n]!.delivered["tabua"] ?? 0;
/** Sem lenhador nem marcenaria: o estoque inicial é tudo o que existe, e só a obra o disputa. */
const noLogging = (data: EconomyData) => {
  data.recipes = data.recipes.filter((r) => r.id !== "cortar" && r.placeType !== "marcenaria");
};
const report = (world: World, data: EconomyData, economy: Economy, site = 0) =>
  Object.fromEntries(siteReport(data, economy, world, economy.sites[site]!.id).rows);

describe("cadeia produtiva", () => {
  it("corta, transporta, serra e estoca sem ninguém pedir", () => {
    const s = setup();
    // Em algum momento há tábua guardada; a marcenaria pode levá-la logo depois.
    expect(s.run(3000, () => s.economy.stock["serraria"]!["tabua"]! > 0)).toBe(true);
    expect(s.economy.ledger.some((e) => e.reason === "produção: Serrar tábuas")).toBe(true);
    for (const [place, stock] of Object.entries(s.economy.stock)) {
      for (const [item, n] of Object.entries(stock)) {
        expect(n).toBeLessThanOrEqual(s.data.places.find((p) => p.id === place)!.capacity[item]!);
      }
    }
  });

  it("aceita uma cadeia nova só com dados", () => {
    const s = setup({ patio: { tora: 2 } }, (data) => {
      noLogging(data);
      data.items = { ...data.items, cinza: { name: "cinza", plural: "cinzas" } };
      data.recipes = [{ id: "queimar", name: "Queimar", placeType: "ferraria", profession: "ferreiro", inputs: { tora: 1 }, outputs: { cinza: 2 }, seconds: 3, at: "local" }];
      data.places = data.places.map((p) => (p.id === "ferraria" ? { ...p, capacity: { tora: 2, cinza: 4 } } : p));
      data.money.initial = { ...data.money.initial, ferraria: 10 };
      // As duas toras são da cadeia: ninguém as compra para a lareira.
      data.leisure = { ...data.leisure, wants: [] };
    });
    expect(s.run(2000, () => s.economy.stock["ferraria"]!["cinza"] === 4)).toBe(true);
    expect(totalOf(s.economy, "tora")).toBe(0);
    expect(Object.keys(ITEMS)).not.toContain("cinza");
  });

  it("escolhe o trabalhador por profissão e distância, não por nome", () => {
    const s = setup({ patio: { tora: 1 } }, (data) => {
      data.workers = data.workers.map((w) => ({ ...w, professions: w.id === "rosa" || w.id === "lia" ? ["carregador"] : [] }));
      data.recipes = data.recipes.filter((r) => r.id === "serrar");
      data.leisure = { ...data.leisure, wants: [] };
    });
    // O serviço é distribuído a cada dez passos.
    s.run(10);
    const job = s.economy.jobs.find((j) => j.kind === "transport")!;
    const distance = (id: string) => {
      const v = s.world.villagers.find((p) => p.id === id)!;
      return Math.hypot(v.x - 70.5, v.z - 78.5);
    };
    expect(job.worker).toBe(distance("rosa") < distance("lia") ? "rosa" : "lia");
  });
});

describe("transporte e obra", () => {
  it("material sai da origem, viaja com o transportador e entra no destino", () => {
    const s = setup(SCENARIOS["m3"], (data) => { noLogging(data); data.workers.forEach((w) => (w.aux = [])); });
    expect(s.order(LOTS[0])).toBeNull();
    s.run(10);
    const worker = s.economy.jobs.find((j) => j.kind === "transport")!.worker;
    expect(s.economy.stock["serraria"]!["tabua"]).toBe(2);
    expect(available(s.data, s.economy, { kind: "place", id: "serraria" }, "tabua")).toBe(1);
    expect(s.run(600, () => !!s.economy.cargo[worker])).toBe(true);
    expect(s.economy.stock["serraria"]!["tabua"]).toBe(1);
    expect(s.economy.cargo[worker]).toEqual({ tabua: 1 });
    expect(planks(s.economy)).toBe(0);
    expect(s.run(600, () => planks(s.economy) === 1)).toBe(true);
    expect(s.economy.cargo[worker]).toBeUndefined();
  });

  it("com duas tábuas, aguarda a terceira e depois fica pronta por trabalho", () => {
    const s = setup(SCENARIOS["m3"]);
    s.order(LOTS[0]);
    // Recém-pedida, ainda sem tarefa distribuída: não é falta de caminho.
    expect(report(s.world, s.data, s.economy)["Situação"]).toBe("Aguardando 3 tábuas: aguardando distribuição da entrega");
    expect(s.run(1500, () => planks(s.economy) === 2)).toBe(true);
    expect(report(s.world, s.data, s.economy)["Situação"]).toMatch(/^Aguardando 1 tábua/);
    expect(s.economy.sites[0]!.progress).toBe(0);
    expect(s.run(3000, () => s.economy.sites[0]!.state === "pronta")).toBe(true);
    expect(s.economy.sites[0]!.progress).toBe(BANCA.seconds * 10);
    expect(s.economy.ledger).toContainEqual(expect.objectContaining({ item: "tabua", amount: -3, reason: "obra: Banca" }));
  });

  it("estoque insuficiente deixa a obra esperando com o motivo", () => {
    const s = setup({ serraria: { tabua: 2 } }, noLogging);
    s.order(LOTS[0]);
    s.run(1500);
    expect(planks(s.economy)).toBe(2);
    expect(s.economy.sites[0]!.state).toBe("obra");
    expect(report(s.world, s.data, s.economy)["Situação"]).toBe("Aguardando 1 tábua: nenhuma disponível em estoque");
    const sawmill = Object.fromEntries(placeReport(s.data, s.economy, s.world, "serraria").rows);
    expect(sawmill["Situação"]).toBe("Parado: falta tora");
  });

  it("pedidos simultâneos não reutilizam as mesmas tábuas", () => {
    const s = setup({ serraria: { tabua: 4 } }, noLogging);
    expect(s.order(LOTS[0])).toBeNull();
    expect(s.order(LOTS[1])).toBeNull();
    s.run(1700);
    expect(planks(s.economy, 0) + planks(s.economy, 1)).toBe(4);
    expect(planks(s.economy, 0)).toBe(3);
    expect(s.economy.sites[1]!.state).toBe("obra");
    expect(totalOf(s.economy, "tabua")).toBe(1);
  });

  it.each([
    ["antes de buscar", (s: ReturnType<typeof setup>) => s.economy.jobs.some((j) => j.kind === "transport")],
    ["com a carga nos braços", (s: ReturnType<typeof setup>) => Object.keys(s.economy.cargo).length > 0],
    ["com material na obra", (s: ReturnType<typeof setup>) => planks(s.economy) >= 1],
  ])("cancelar %s devolve tudo e libera o lote", (_name, moment) => {
    const s = setup({ serraria: { tabua: 3 } }, noLogging);
    s.order(LOTS[0]);
    expect(s.run(1500, () => moment(s))).toBe(true);
    cancelSite(s.context, s.economy, s.world, s.economy.sites[0]!.id);
    s.check();
    expect(s.run(2500, () => s.economy.sites.length === 0 && s.economy.jobs.every((j) => j.kind !== "transport"))).toBe(true);
    expect(s.economy.stock["serraria"]!["tabua"]).toBe(3);
    expect(s.economy.cargo).toEqual({});
    expect(isWalkable(s.context.grid, LOTS[0].x, LOTS[0].z)).toBe(true);
  });

  it("a ferramenta comprada para o serviço não é revendida", () => {
    const s = setup({ roca: { ferramenta: 1 } });
    s.economy.stock["ferraria"]!["ferramenta"] = 0;
    expect(sellersNear(s.context, s.economy, "ferramenta", s.hero)).toEqual([]);
  });

  it("ninguém fica com material nos braços durante a noite", () => {
    const s = setup();
    s.run(TICKS_PER_DAY * 2 - 1000);
    expect(s.economy.cargo).toEqual({});
    expect(s.economy.jobs).toEqual([]);
  });
});

describe("escolha do lote", () => {
  const error = (x: number, z: number) => {
    const s = setup();
    return placementError(s.context, s.economy, s.village.ground, [s.hero], BANCA, x, z);
  };

  it("protege estrada, ponte, água, entradas e pessoas", () => {
    expect(error(72, 80)).toBeNull();
    expect(error(70, 71)).toMatch(/estrada/);
    expect(error(90, 71)).toMatch(/estrada, ponte ou água/);
    expect(error(90, 64)).toMatch(/água/);
    expect(error(70, 78)).toMatch(/entrada ou local de trabalho/);
    const door = doorCell(createVillage().buildings[0]!);
    expect(error(Math.floor(door.x), Math.floor(door.z))).not.toBeNull();
    const s = setup();
    s.hero.x = 72.5;
    s.hero.z = 80.5;
    expect(s.order(LOTS[0])).toBe("Há alguém no local");
    expect(s.economy.sites).toEqual([]);
  });

  it("nenhum lote aceito isola entradas", () => {
    const s = setup();
    let accepted = 0;
    for (let z = 54; z < 86; z++) {
      for (let x = 66; x < 98; x++) {
        if (placementError(s.context, s.economy, s.village.ground, [], BANCA, x, z)) continue;
        accepted++;
        const { grid } = s.context;
        const trial = { ...grid, blocked: grid.blocked.slice() };
        trial.blocked[z * grid.width + x] = trial.blocked[z * grid.width + x + 1] = 1;
        const reachable = reachableCells(trial, s.village.spawn);
        // Só os pontos da vila; os do Vau ficam na outra região.
        for (const p of s.data.keepFree.filter((k) => k.x < TOWN_SIZE)) expect(reachable.has(Math.floor(p.z) * grid.width + Math.floor(p.x))).toBe(true);
      }
    }
    expect(accepted).toBeGreaterThan(20);
  });

  it("é determinística", () => {
    const run = () => {
      const s = setup(SCENARIOS["m3"]);
      s.order(LOTS[0]);
      s.run(800);
      return JSON.stringify([s.world, s.economy]);
    };
    expect(run()).toBe(run());
  });

  it("toda profissão exigida existe na vila", () => {
    const s = setup();
    const needed = [...s.data.recipes.map((r) => r.profession), BANCA.profession, s.data.carrier];
    for (const profession of needed) expect([...PEOPLE, ...SETTLERS, ...FAMILIES].some((p) => p.professions.includes(profession)), profession).toBe(true);
  });
});
