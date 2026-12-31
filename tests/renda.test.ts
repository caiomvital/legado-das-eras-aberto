/** Quanto rende cada forma de ganhar moedas, por dia de jogo. Rode com `npm run medir:renda`. */
// @ts-expect-error o projeto não carrega os tipos do Node
import { writeFileSync } from "node:fs";
import { it } from "vitest";
import { TICKS_PER_DAY } from "../src/sim/clock";
import { HERO_ACCOUNT, tickEconomy } from "../src/sim/economy";
import { arrive, atlasOf, buyGood, buyMount, depart, landsOf, portOf, sellGood, tickCities } from "../src/sim/expedition";
import { balanceOf, emit } from "../src/sim/money";
import { createPerson, startWork } from "../src/sim/person";
import { buyShip, candidates, delegate, hire, loadGood, sail, spec, stock, unload } from "../src/sim/sea";
import { ADVENTURE } from "../src/content/aventura";
import { createAdventure } from "../src/sim/adventure";
import { tickWorld } from "../src/sim/world";
import { setup } from "./povoado-apoio";

declare const process: { env: Record<string, string | undefined> };

const DAYS = 60;
const SEEDS = [1, 2, 3, 4, 5, 6, 7, 8];
const START = 300;

function rich(seed: number) {
  const s = setup();
  emit(s.state.money, 1, HERO_ACCOUNT, START, "medição");
  const atlas = atlasOf(s.state);
  atlas.seed = seed;
  const world = { ...s.game.world };
  const coins = () => balanceOf(s.state.money, HERO_ACCOUNT);
  /** Termina a viagem em curso, sem encontros. */
  const finish = () => {
    delete atlas.trip!.meet;
    world.tick += atlas.trip!.left;
    atlas.trip!.left = 0;
    tickCities(s.state, world);
    arrive(s.state, world);
  };
  const perDay = (spent: number) => (coins() - START + spent) / Math.max(1, world.tick / TICKS_PER_DAY);
  return { ...s, atlas, world, coins, finish, perDay };
}

function village(place: string, ruled = false): number {
  const s = setup();
  if (ruled) s.state.rule = { since: 1, tax: 1, stipend: 0, services: ["lampioes", "reparos", "sopa"], approval: 60, review: 9999 };
  s.state.person = createPerson(s.context.data.person!);
  const at = s.context.data.places.find((p) => p.id === place)!.access;
  const before = balanceOf(s.state.money, HERO_ACCOUNT);
  for (let tick = 0; tick < DAYS * TICKS_PER_DAY; tick++) {
    s.state.heroAt = at;
    if (!s.state.person.work) startWork(s.context, s.state, s.game.world, at, place);
    tickWorld(s.context.grid, s.game.world, s.routines);
    tickEconomy(s.context, s.state, s.game.world);
  }
  // O que ganhou mais o que comeu.
  const meals = s.state.money.ledger.filter((t) => t.from === HERO_ACCOUNT).reduce((n, t) => n + t.amount, 0);
  return (balanceOf(s.state.money, HERO_ACCOUNT) - before + meals) / DAYS;
}

/** Vai e volta entre dois lugares, vendendo num e comprando no outro. */
function overland(seed: number): number {
  let best = 0;
  const probe = rich(seed);
  const ids = [null, ...landsOf(probe.atlas).filter((l) => l.sells).map((l) => l.id)];
  for (const a of ids) {
    for (const b of ids) {
      if (a === b || (a === null && b === null)) continue;
      const s = rich(seed);
      const adventure = createAdventure(ADVENTURE, 1);
      buyMount(s.state, s.world, "cavalo");
      buyMount(s.state, s.world, "carroca");
      const mounts = 40;
      for (const l of landsOf(s.atlas)) s.atlas.known[l.id] = { kind: l.kind, days: l.days, source: "medição", day: 1, visited: true };
      const stop = (here: string | null) => {
        for (const g of Object.keys(s.atlas.cargo)) while (s.atlas.cargo[g] && !sellGood(s.state, s.world, g));
        const sells = here === null ? undefined : landsOf(s.atlas).find((l) => l.id === here)!.sells;
        if (sells) while (!buyGood(s.state, s.world, sells));
      };
      let next = a ?? b;
      while (s.world.tick < DAYS * TICKS_PER_DAY) {
        adventure.provisions = 20;
        if (depart(s.state, adventure, s.world, next)) break;
        s.finish();
        stop(next);
        next = next === a ? b : a;
      }
      best = Math.max(best, s.perDay(mounts));
    }
  }
  return best;
}

function crew(s: ReturnType<typeof rich>, kind: string) {
  s.atlas.at = portOf(s.atlas);
  buyShip(s.state, s.world, kind);
  for (let day = 1; s.atlas.ship!.crew.length < spec(s.atlas.ship!).crew; day++) {
    const world = { ...s.world, tick: (day - 1) * TICKS_PER_DAY };
    hire(s.state, world, candidates(s.atlas, day)[0]!.name);
  }
  s.atlas.ship!.found = ["m0"];
}
const provisionShip = (s: ReturnType<typeof rich>) => { while (s.atlas.ship!.food < 15 && !stock(s.state, s.world)); };

function voyages(seed: number, kind: "barco" | "nau"): number {
  const s = rich(seed);
  crew(s, kind);
  const port = portOf(s.atlas);
  const price = kind === "barco" ? 30 : 70;
  while (s.world.tick < DAYS * TICKS_PER_DAY) {
    provisionShip(s);
    s.atlas.ship!.hull = 100;
    if (sail(s.state, s.world, "m0", port)) break;
    s.finish();
    while (!loadGood(s.state, s.world));
    if (sail(s.state, s.world, port, port)) break;
    s.finish();
    for (const g of Object.keys(s.atlas.ship!.hold)) while (s.atlas.ship!.hold[g] && !unload(s.state, s.world, g, port));
  }
  return s.perDay(price);
}

function captain(seed: number): number {
  const s = rich(seed);
  crew(s, "nau");
  while (s.world.tick < DAYS * TICKS_PER_DAY) {
    provisionShip(s);
    s.atlas.ship!.hull = 100;
    s.atlas.at = portOf(s.atlas);
    if (delegate(s.state, s.world, "m0")) break;
    s.world.tick = (s.atlas.ship!.route!.back - 1) * TICKS_PER_DAY;
    tickCities(s.state, s.world);
  }
  return s.perDay(70);
}

// Medição, não teste: só roda quando pedida.
it.runIf(process.env.MEDIR)("mede a renda", () => {
  const stats = (f: (seed: number) => number) => {
    const all = SEEDS.map(f).sort((x, y) => x - y);
    return { menor: +all[0]!.toFixed(1), media: +(all.reduce((n, v) => n + v, 0) / all.length).toFixed(1), maior: +all.at(-1)!.toFixed(1) };
  };
  const report = {
    "vila: pátio": +village("patio").toFixed(1),
    "vila: serraria": +village("serraria").toFixed(1),
    "vila: roça": +village("roca").toFixed(1),
    "governando, serviços: pátio": +village("patio", true).toFixed(1),
    "governando, serviços: serraria": +village("serraria", true).toFixed(1),
    "terra: melhor rota com carroça": stats(overland),
    "mar: barco": stats((s) => voyages(s, "barco")),
    "mar: nau": stats((s) => voyages(s, "nau")),
    "mar: capitão de nau": stats(captain),
  };
  writeFileSync(process.env.MEDIR!, JSON.stringify(report, null, 1));
});
