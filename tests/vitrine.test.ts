import { describe, expect, it } from "vitest";
import { createEconomyData, SHOPS } from "../src/content/economia";
import { createRoutines } from "../src/content/moradores";
import { createValley, worldGrid } from "../src/content/regioes";
import { createVillage } from "../src/content/vila";
import { createEconomy, tickEconomy } from "../src/sim/economy";
import { isWalkable } from "../src/sim/grid";
import { placeReport, shopSign } from "../src/sim/report";
import { createWorld, tickWorld } from "../src/sim/world";

function setup() {
  const village = createVillage();
  const routines = createRoutines(village);
  const data = createEconomyData(village, routines);
  const grid = worldGrid(village.grid, createValley().grid);
  const economy = createEconomy(data, {});
  const world = createWorld(routines, 1);
  return { village, routines, data, grid, economy, world };
}

describe("o que se vê da loja por fora", () => {
  it("concorda com a ficha ao longo de um dia e não muda a partida", () => {
    const { routines, data, grid, economy, world } = setup();
    const seen = { working: 0, lack: 0, closed: 0 };
    for (let n = 0; n < 4800; n++) {
      tickWorld(grid, world, routines);
      tickEconomy({ grid, data }, economy, world);
      if (n % 40) continue;
      for (const id of SHOPS) {
        const before = JSON.stringify(economy.stock) + economy.jobs.length;
        const sign = shopSign(data, economy, world, id);
        expect(JSON.stringify(economy.stock) + economy.jobs.length).toBe(before);
        const said = placeReport(data, economy, world, id).rows.filter(([label]) => label === "Situação").map(([, text]) => text);
        expect(sign.working, `${id}: ${said.join()}`).toBe(said.includes("Produzindo"));
        if (sign.lack === "moedas") expect(said.join()).toMatch(/sem moedas/);
        else if (sign.lack) expect(said.join()).toMatch(new RegExp(`(falta|há pouco) ${data.items[sign.lack]!.name}`));
        if (sign.working) seen.working++;
        if (sign.lack) seen.lack++;
        if (!sign.open) seen.closed++;
      }
    }
    expect(seen.working).toBeGreaterThan(0);
    expect(seen.lack).toBeGreaterThan(0);
    expect(seen.closed).toBeGreaterThan(0);
  });

  it("nenhuma pilha de material fica dentro da parede da loja", () => {
    const { data, village } = setup();
    for (const b of village.buildings) {
      const place = data.places.find((p) => p.id === b.id);
      for (const [item, at] of Object.entries(place?.piles ?? {})) {
        const inside = at.x > b.x && at.x < b.x + b.w && at.z > b.z && at.z < b.z + b.d;
        expect(inside, `${b.id}: ${item}`).toBe(false);
      }
      if (place) expect(isWalkable(village.grid, Math.floor(place.access.x), Math.floor(place.access.z))).toBe(true);
    }
  });
});
