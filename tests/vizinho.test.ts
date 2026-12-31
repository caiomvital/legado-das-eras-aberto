import { describe, expect, it } from "vitest";
import { BLUEPRINTS } from "../src/content/economia";
import { CABIN, RANCH } from "../src/content/rancho";
import { REGIONS, RESERVED } from "../src/content/regioes";
import { TICKS_PER_DAY, timeOfDay } from "../src/sim/clock";
import { inviteSettlers, isFounded } from "../src/sim/colony";
import { accountsOf, HERO_ACCOUNT, idleWorkers, siteAccess } from "../src/sim/economy";
import { stepWorld } from "../src/sim/game";
import { cabinOf, homeOffer, startChore } from "../src/sim/homestead";
import { becomeSomeone, heirs, startAgain } from "../src/sim/life";
import { balanceOf, moneyError } from "../src/sim/money";
import { answer, hewShelter, housemate, openDoor, shelterError, solitude, visitor } from "../src/sim/neighbor";
import { orderBuilding } from "../src/sim/placement";
import { captureState, restoreState, validateState } from "../src/sim/save";
import { setup } from "./povoado-apoio";

const plan = (id: string) => BLUEPRINTS.find((b) => b.id === id)!;
const plot = { x0: REGIONS.vau.x0, spawn: REGIONS.vau.exit, reserved: RESERVED };

/** O herói já vive na cabana, com comida guardada, há algumas noites. */
function hermit(food = 8) {
  const s = setup(), { state, data, game, context } = s, home = state.home!, rules = data.home!.neighbor!;
  const access = data.places.find((p) => p.id === RANCH)!.access;
  Object.assign(game.hero, { x: access.x, z: access.z, path: [], moving: false });
  const give = (item: string, n: number) => {
    state.stock[RANCH]![item] = (state.stock[RANCH]![item] ?? 0) + n;
    state.ledger.push({ tick: game.world.tick, item, amount: n, reason: "teste" });
  };
  expect(orderBuilding(context, state, s.valley.ground, game.world, game.hero, plan(CABIN), REGIONS.vau.x0 + 38, 33, plot)).toBeNull();
  const cabin = cabinOf(data, state)!;
  cabin.state = "pronta";
  home.nights = rules.nights;
  give("legume", food);
  const step = (n = 1) => { for (let i = 0; i < n; i++) stepWorld(s.grid, game, s.routines); };
  const until = (done: () => boolean, max = 2 * TICKS_PER_DAY) => { for (let i = 0; i < max && !done(); i++) step(); return done(); };
  const iara = game.world.villagers.find((v) => v.id === rules.who)!;
  const valid = () => validateState(setup().game, captureState(game));
  return { ...s, home, rules, give, step, until, iara, valid, cabin };
}
type S = ReturnType<typeof hermit>;
const come = (s: S) => expect(s.until(() => !!visitor(s.state))).toBe(true);
const settled = () => {
  const s = hermit();
  come(s);
  expect(answer(s.context, s.state, s.game.world, "fica")).toBeTruthy();
  return s;
};

describe("primeiro vizinho", () => {
  it("com cabana, noites vividas e comida, alguém vem andando pela estrada até a porta", () => {
    const s = hermit();
    come(s);
    expect(s.iara.x).toBeCloseTo(s.grid.road!.ends[1].x, 0);
    expect(s.state.alert).toMatch(/trilha/);
    const door = siteAccess(s.data, s.cabin);
    expect(s.until(() => Math.hypot(s.iara.x - door.x, s.iara.z - door.z) < 2.2, 3000)).toBe(true);
    // Quem está de visita não pega serviço da vila.
    expect(idleWorkers(s.data, s.state, s.game.world, "lenhador").map((v) => v.id)).not.toContain(s.iara.id);
    expect(heirs(s.context, s.state, s.game.world)).not.toContain(s.iara.id);
    expect(s.valid()).toBeNull();
  });

  it("sem comida guardada ninguém aparece", () => {
    const s = hermit(0);
    s.step(TICKS_PER_DAY + 100);
    expect(s.home.neighbor).toBeUndefined();
    expect(solitude(s.context, s.state)).toMatch(/comida guardada/);
  });

  it("sem resposta até o fim da tarde, vai embora e só volta dias depois", () => {
    const s = hermit(16);
    come(s);
    const { day } = timeOfDay(s.game.world.tick);
    expect(s.until(() => !!s.iara.away)).toBe(true);
    expect(s.home.neighbor).toBeUndefined();
    expect(s.home.ask).toBe(day + s.rules.again);
    s.step(TICKS_PER_DAY);
    expect(s.iara.away).toBe(true);
  });

  it("quem prefere viver só não é mais procurado, até abrir a porta de novo", () => {
    const s = hermit(20);
    come(s);
    expect(answer(s.context, s.state, s.game.world, "so")).toMatch(/companhia/);
    expect(s.until(() => !!s.iara.away)).toBe(true);
    s.home.ask = 0;
    s.step(2 * TICKS_PER_DAY);
    expect(s.home.neighbor).toBeUndefined();
    expect(isFounded(s.state)).toBe(false);
    openDoor(s.state, s.game.world);
    s.give("legume", 6);
    expect(s.until(() => !!visitor(s.state), 3 * TICKS_PER_DAY)).toBe(true);
  });

  it("aceito, come do rancho, pesca e, sem comida, vai embora", () => {
    const s = settled(), { state } = s;
    const coins = Object.values(state.money.balances).reduce((a, b) => a + b, 0);
    expect(s.until(() => state.meals[s.iara.id]!.eaten > 0)).toBe(true);
    expect(state.ledger.some((e) => e.reason === "consumo: refeição do rancho")).toBe(true);
    expect(balanceOf(state.money, s.iara.id)).toBe(s.rules.coins);
    expect(coins).toBeGreaterThan(0);
    s.step(TICKS_PER_DAY);
    expect(state.ledger.some((e) => e.reason === "produção: peixe do vizinho")).toBe(true);
    s.conserved();
    // Some a comida e o riacho não ajuda.
    const empty = () => { for (const item of s.data.home!.food) { const n = state.stock[RANCH]![item] ?? 0; if (n) s.give(item, -n); } s.home.fish = 0; };
    expect(s.until(() => { empty(); return s.home.neighbor?.phase === "vai"; }, 6 * TICKS_PER_DAY)).toBe(true);
    expect(state.alert).toMatch(/faltou comida/);
    s.conserved();
  });

  it("os dois erguem o abrigo só com lenha, e ele vira povoado", () => {
    const s = settled(), { state, context, game } = s;
    expect(shelterError(s.data, state)).toMatch(/Faltam 6 toras/);
    s.give("tora", 6);
    expect(shelterError(s.data, state)).toBeNull();
    const before = balanceOf(state.money, HERO_ACCOUNT);
    const lots = Array.from({ length: 200 }, (_, n) => ({ x: REGIONS.vau.x0 + 30 + (n % 20), z: 32 + Math.floor(n / 20) }));
    expect(lots.some((l) => orderBuilding(context, state, s.valley.ground, game.world, game.hero, plan("abrigo"), l.x, l.z, plot) === null)).toBe(true);
    const site = state.sites.at(-1)!;
    hewShelter(s.data, state, game.world, site);
    expect(state.stock[RANCH]!.tora).toBe(0);
    s.conserved();
    expect(s.valid()).toBeNull();
    // Trabalha primeiro a vizinha; depois o herói ajuda e o serviço anda mais depressa.
    expect(s.until(() => site.progress > 20)).toBe(true);
    const door = siteAccess(s.data, site);
    Object.assign(game.hero, { x: door.x, z: door.z, path: [] });
    expect(homeOffer(context, state, game.hero)).toMatchObject({ chore: "erguer", label: "Ajudar a erguer o abrigo" });
    expect(startChore(context, state, game.hero)).toBeNull();
    const at = site.progress;
    s.step(20);
    expect(site.progress - at).toBeGreaterThan(30);
    expect(s.until(() => isFounded(state))).toBe(true);
    s.step(2);
    expect(balanceOf(state.money, HERO_ACCOUNT)).toBe(before);
    expect(housemate(state)).toBeNull();
    expect(state.home!.work).toBeNull();
    // Daqui em diante é o povoado de sempre: falta chamar só quem não veio.
    expect(inviteSettlers(context, state, game.world, 20, 15)).toBe(true);
    expect(game.world.villagers.find((v) => v.id === "davi")!.away).toBeUndefined();
    s.step(TICKS_PER_DAY);
    s.conserved();
    expect(moneyError(state.money, accountsOf(s.data))).toBeNull();
    expect(s.valid()).toBeNull();
  });

  it("salvar com a visita à porta continua igual", () => {
    const a = hermit(), b = setup();
    come(a);
    a.step(40);
    restoreState(b.game, JSON.parse(JSON.stringify(captureState(a.game))));
    for (let i = 0; i < 1200; i++) { a.step(); stepWorld(b.grid, b.game, b.routines); }
    expect(captureState(b.game)).toEqual(captureState(a.game));
  });
});

describe("a cabana guarda quem viveu nela", () => {
  it("ao viver como outra pessoa, a vida anterior fica contada", () => {
    const s = hermit(), { state } = s;
    state.person!.name = "Aurora";
    expect(becomeSomeone(s.context, state, s.game.world, s.game.hero, "lia")).not.toBeNull();
    expect(s.home.past).toMatchObject([{ name: "Aurora", nights: s.rules.nights, alone: true }]);
    expect(s.home.nights).toBe(0);
    expect(s.valid()).toBeNull();
  });

  it("morto o herói, alguém de fora recomeça na cabana sem herdar moedas nem amigos", () => {
    const s = hermit(), { state } = s, total = Object.values(state.money.balances).reduce((a, b) => a + b, 0);
    state.person!.name = "Aurora";
    expect(startAgain(s.context, state, s.game.world)).toBeNull();
    state.person!.dead = 1;
    const food = state.stock[RANCH]!.legume;
    expect(startAgain(s.context, state, s.game.world)).toEqual(siteAccess(s.data, s.cabin));
    expect(state.person).toMatchObject({ origin: null, points: s.data.person!.points });
    expect(state.person!.name).not.toBe("Aurora");
    expect(state.person!.dead).toBeUndefined();
    expect(balanceOf(state.money, HERO_ACCOUNT)).toBe(0);
    expect(Object.values(state.money.balances).reduce((a, b) => a + b, 0)).toBe(total);
    expect(state.stock[RANCH]!.legume).toBe(food);
    expect(s.home.past).toMatchObject([{ name: "Aurora", alone: true }]);
    s.step(200);
    expect(s.valid()).toBeNull();
  });
});
