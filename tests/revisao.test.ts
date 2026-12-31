// Regressões da auditoria independente da versão 995ad78 (A a F), com o
// contrato escolhido para o caso D, e proteções acrescentadas na correção.
import { createValley, worldGrid } from "../src/content/regioes";
import { expect, it } from "vitest";
import { ADVENTURE } from "../src/content/aventura";
import { BLUEPRINTS, createEconomyData, SCENARIOS } from "../src/content/economia";
import { createRoutines } from "../src/content/moradores";
import { createVillage } from "../src/content/vila";
import { advanceGame, createGame } from "../src/sim/game";
import { commandMoveTo } from "../src/sim/hero";
import { cancelSite, totalOf } from "../src/sim/economy";
import { siteReport } from "../src/sim/report";
import { captureState, restoreState, validateState, type SaveState } from "../src/sim/save";
import { orderBuilding } from "../src/sim/placement";
import { TICKS_PER_DAY } from "../src/sim/clock";
import { createSaves, fromFile, RULES, SCHEMA, snapshotId, type Lineage, type SlotRecord, type SlotStore } from "../src/storage/saves";

function setup() {
  const v = createVillage();
  const routines = createRoutines(v);
  // A partida usa a grade com as duas regiões, como o jogo.
  v.grid = worldGrid(v.grid, createValley().grid);
  const context = { grid: v.grid, data: createEconomyData(v, routines) };
  const game = createGame(v.spawn, routines, 1, {context, initial: SCENARIOS["m3"]}, ADVENTURE);
  const step = (dt = 0.1) => advanceGame(v.grid, game, routines, dt, null);
  const records = new Map<string, SlotRecord>();
  let fail = false;
  const store: SlotStore = {
    async read(key) { return structuredClone(records.get(key)); },
    async write(key, data) {
      if (fail) throw new Error("sem espaço");
      records.set(key, structuredClone(data));
    }
  };
  return { v, context, game, step, records, io: createSaves(store, game), failWrite: (value: boolean) => { fail = value; }};
}
const line = (worldId: string): Lineage => ({worldId, line: "principal", revision: null});

it("preserva uma cópia recuperável do mundo A ao iniciar B sem autorizar descarte", async () => {
  const {io,records} = setup();
  await io.save("auto", line("A"));
  const b = line("B");
  await io.save("auto", b);
  await io.save("auto", b);
  const worlds = [...records.values()].flatMap(r => r.revisions.map(s => s.worldId));
  expect(worlds).toContain("A");
  expect(worlds).toContain("B");
});

it("o pai de uma revisão precisa ter sido salvo com sucesso", async () => {
  const {io, failWrite} = setup();
  const branch = line("A");
  const ok = await io.save("manual", branch);
  failWrite(true);
  await expect(io.save("manual", branch)).rejects.toThrow("sem espaço");
  failWrite(false);
  const next = await io.save("manual", branch);
  expect(next.parentRevision).toBe(ok.revision);
});

it("importação incompleta devolve recusa legível", () => {
  const {game} = setup();
  const data = {format: "legado-das-eras", snapshot: {schema: SCHEMA, rules: RULES}};
  const result = fromFile(game, JSON.stringify(data));
  expect(result.ok).toBe(false);
  if (!result.ok) expect(result.reason.length).toBeGreaterThan(0);
});

it("uma revisão incompleta permite recuperar a revisão anterior", async () => {
  const {io, records} = setup();
  const l = line("A");
  const first = await io.save("manual",l);
  await io.save("manual",l);
  const revisions = records.get("manual")!.revisions;
  Reflect.deleteProperty(revisions[0]!, "state");
  const loaded = await io.load("manual");
  expect(loaded.ok && loaded.recovered && loaded.snapshot.revision).toBe(first.revision);
});

// Contrato escolhido para D: sem espaço no estoque, o material continua no lote,
// a ficha explica, e uma nova obra o usa primeiro, liberando o lote.
it("cancelar após a terceira entrega não perde material e há como liberar o lote", () => {
  const {game, v, context, step} = setup();
  // Ninguém compra nem usa tábuas: o caso é o estoque que continua cheio.
  context.data.leisure.wants = [];
  context.data.recipes = context.data.recipes.filter((r) => !r.inputs.tabua);
  context.data.repairs.chance = 0;
  delete context.data.travel;
  delete game.economy!.state.travelers;
  const e = game.economy!.state;
  const balance = () => expect(totalOf(e,"tabua")).toBe(e.ledger.filter(x=>x.item==="tabua").reduce((n,x)=>n+x.amount,0));
  const order = (x: number, z: number) => orderBuilding(context,e,v.ground,game.world,game.hero,BLUEPRINTS[0]!,x,z);
  expect(order(36,56)).toBeNull();
  const site = e.sites[0]!;
  for (let i=0; i<TICKS_PER_DAY && site.delivered.tabua!==3; i++) step();
  expect(site.delivered.tabua).toBe(3);
  // O caso a testar é o estoque cheio: completa a serraria, com registro.
  const extra = 4 - e.stock.serraria!.tabua! - (e.production.serraria ? 1 : 0);
  if (extra > 0) { e.stock.serraria!.tabua! += extra; e.ledger.push({tick: game.world.tick, item: "tabua", amount: extra, reason: "teste"}); }
  cancelSite(context,e,game.world,site.id);
  for (let i=0; i<2*TICKS_PER_DAY; i++) step();
  expect(e.stock.serraria!.tabua!).toBeLessThanOrEqual(4);
  balance();
  expect(e.sites.some(x=>x.id===site.id)).toBe(true);
  expect(siteReport(context.data,e,game.world,site.id).rows.join()).toMatch(/sem espaço.*nova obra/);

  // Outro lote livre na clareira.
  const spots = [[34,52],[34,55],[38,52],[38,56],[37,54],[35,53],[39,55]];
  expect(spots.some(([x,z]) => order(x!,z!) === null)).toBe(true);
  const next = e.sites.at(-1)!;
  for (let i=0; i<3*TICKS_PER_DAY && next.state!=="pronta"; i++) step();
  expect(next.state).toBe("pronta");
  expect(e.sites.some(x=>x.id===site.id)).toBe(false);
  expect(v.grid.blocked[56*v.grid.width+36]).toBeFalsy();
  balance();
});

it("a mesma aproximação ao lobo congela o mundo no mesmo instante em 4x", () => {
  function encounter(fps: number) {
    const {game,v,step} = setup();
    game.clock.speed = 4;
    commandMoveTo(v.grid,game.hero,ADVENTURE.creature.at);
    for (let i=0; i<fps*5 && !game.adventure!.state.encounter; i++) step(1/fps);
    expect(game.adventure!.state.encounter).not.toBeNull();
    return game.world.tick + game.clock.pending * 10;
  }
  const baseline = encounter(120);
  for (const fps of [30,60,10]) expect(encounter(fps)).toBeCloseTo(baseline,6);
});

it("aceita a gravação durante o transporte de uma tora recém-cortada", async () => {
  const {game, step, io} = setup();
  const carrying = () => game.economy!.state.jobs.some(j => j.kind === "produce" && j.phase === "guardar");
  for (let i=0; i<TICKS_PER_DAY && !carrying(); i++) step();
  expect(carrying()).toBe(true);
  await io.save("manual", line("A"));
  const found = await io.load("manual");
  expect(found).toMatchObject({ok:true, recovered:false});
});

it("o instante do encontro é o mesmo em 10, 30, 60 e 120 quadros por segundo também a 1x e 2x", () => {
  for (const speed of [1, 2] as const) {
    const at = (fps: number) => {
      const {game,v,step} = setup();
      game.clock.speed = speed;
      commandMoveTo(v.grid,game.hero,ADVENTURE.creature.at);
      for (let i=0; i<fps*20 && !game.adventure!.state.encounter; i++) step(1/fps);
      expect(game.adventure!.state.encounter).not.toBeNull();
      return game.world.tick + game.clock.pending * 10;
    };
    const baseline = at(120);
    for (const fps of [10,30,60]) expect(at(fps)).toBeCloseTo(baseline,6);
  }
});

it("a tora salva a caminho do pátio é entregue uma única vez, mesmo com a troca de turno", () => {
  const a = setup();
  const e = a.game.economy!.state;
  const carrying = () => e.jobs.find(j => j.kind === "produce" && j.phase === "guardar");
  for (let i=0; i<TICKS_PER_DAY && !carrying(); i++) a.step();
  const saved = captureState(a.game);
  const b = setup();
  expect(validateState(b.game, saved)).toBeNull();
  restoreState(b.game, saved);
  const state = b.game.economy!.state;
  const worker = carrying()!.worker;
  // Fim do expediente com a carga nos braços: a tarefa continua até a entrega.
  b.game.world.tick = (10 * TICKS_PER_DAY) / 24 - 1;
  const total = totalOf(state, "tora");
  for (let i=0; i<600 && state.cargo[worker]; i++) b.step();
  expect(state.cargo[worker]).toBeUndefined();
  expect(totalOf(state, "tora")).toBe(total);
});

it("três dias com pedidos e cancelamentos geram apenas capturas válidas", () => {
  const {game, v, context, step} = setup();
  const e = game.economy!.state;
  const bad = new Set<string>();
  for (let tick=1; tick<=3*TICKS_PER_DAY; tick++) {
    if (tick % 700 === 1) orderBuilding(context,e,v.ground,game.world,game.hero,BLUEPRINTS[0]!,[70,74,72][tick%3]!,76 + (tick%5));
    if (tick % 1100 === 0) cancelSite(context,e,game.world,e.sites.find(s=>s.state==="obra")?.id ?? "");
    step();
    const reason = validateState(game, captureState(game));
    if (reason) bad.add(reason);
  }
  expect([...bad]).toEqual([]);
});

it("o conferente recusa posições, tarefas e obras impossíveis", () => {
  const {game, step} = setup();
  for (let i=0; i<300; i++) step();
  const good = captureState(game);
  expect(validateState(game, good)).toBeNull();
  const broken = (change: (s: SaveState) => void) => {
    const copy = structuredClone(good);
    change(copy);
    return validateState(game, copy);
  };
  expect(broken(s => { s.hero.x = -5; })).not.toBeNull();
  expect(broken(s => { s.hero.path = [{x: 999, z: 1}]; })).not.toBeNull();
  expect(broken(s => { s.world.villagers[0]!.step = 99; })).not.toBeNull();
  expect(broken(s => { s.economy!.sites.push({id:"x", blueprint:"banca", x:143, z:2, delivered:{}, progress:0, state:"obra"}); })).not.toBeNull();
  expect(broken(s => { s.economy!.jobs.push({id:999, worker:"dora", kind:"produce", place:"patio", recipe:"serrar", phase:"guardar"}); })).not.toBeNull();
});

it("importar ou carregar outra partida não apaga o automático que ela não continua", async () => {
  const {io, records, game} = setup();
  const original = line("A");
  const first = await io.save("auto", original);
  game.world.tick += 500;
  const newer = await io.save("auto", original);
  // Volta à primeira gravação, como ao importar um arquivo antigo do mesmo mundo.
  await io.save("auto", {worldId: "A", line: "principal", revision: first.revision, known: [snapshotId(first)]});
  const kept = records.get("anteriores")!.revisions.map(snapshotId);
  expect(kept).toContain(snapshotId(newer));
  expect((await io.loadKept(snapshotId(newer))).ok).toBe(true);
});

it("salvar manualmente em outro mundo preserva o manual do anterior", async () => {
  const {io} = setup();
  await io.save("manual", line("A"));
  await io.save("manual", line("B"));
  expect((await io.kept()).map(s => s.worldId)).toEqual(["A"]);
});

it("se não der para preservar a partida anterior, ela não é substituída", async () => {
  const {io, records, failWrite} = setup();
  await io.save("auto", line("A"));
  failWrite(true);
  await expect(io.save("auto", line("B"))).rejects.toThrow("sem espaço");
  expect(records.get("auto")!.revisions[0]!.worldId).toBe("A");
});

it("duas gravações seguidas com falha na primeira mantêm o pai correto", async () => {
  const {io, failWrite} = setup();
  const branch = line("A");
  const ok = await io.save("manual", branch);
  failWrite(true);
  const lost = io.save("manual", branch);
  const next = lost.catch(() => { failWrite(false); }).then(() => io.save("manual", branch));
  await expect(lost).rejects.toThrow("sem espaço");
  expect((await next).parentRevision).toBe(ok.revision);
});
