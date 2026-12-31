import { createValley, worldGrid } from "../src/content/regioes";
import { describe, expect, it } from "vitest";
import { ADVENTURE } from "../src/content/aventura";
import { BLUEPRINTS, createEconomyData, SCENARIOS } from "../src/content/economia";
import { createRoutines } from "../src/content/moradores";
import { createVillage } from "../src/content/vila";
import { acceptQuest, combatAction, pickUpItem, stepAdventure } from "../src/sim/adventure";
import { setPause } from "../src/sim/clock";
import { totalOf } from "../src/sim/economy";
import { balanceOf } from "../src/sim/money";
import { advanceGame, createGame, deliverQuest, finishCombat, type Game } from "../src/sim/game";
import { isWalkable } from "../src/sim/grid";
import { commandMoveTo } from "../src/sim/hero";
import { orderBuilding } from "../src/sim/placement";
import { captureState, restoreState, validateState } from "../src/sim/save";
import { checksum, createSaves, fromFile, toFile, type Lineage, type SlotRecord, type SlotStore } from "../src/storage/saves";

function setup() {
  const village = createVillage();
  const routines = createRoutines(village);
  // A partida usa a grade com as duas regiões, como o jogo.
  village.grid = worldGrid(village.grid, createValley().grid);
  const context = { grid: village.grid, data: createEconomyData(village, routines) };
  const game = createGame(village.spawn, routines, 1, { context, initial: SCENARIOS["m3"] }, ADVENTURE);
  const run = (frames: number, until?: () => boolean) => {
    for (let n = 0; n < frames; n++) {
      advanceGame(village.grid, game, routines, 1 / 60, null);
      if (until?.()) return true;
    }
    return !until;
  };
  const order = (x = 36, z = 56) =>
    expect(orderBuilding(context, game.economy!.state, village.ground, game.world, game.hero, BLUEPRINTS[0]!, x, z)).toBeNull();
  const carryingToSite = () =>
    game.economy!.state.jobs.some((j) => j.kind === "transport" && j.phase === "levar" && j.to.kind === "site");
  return { village, routines, context, game, run, order, carryingToSite };
}

/** Banco em memória que copia na entrada e na saída, como o IndexedDB. */
function memory() {
  const data = new Map<string, SlotRecord>();
  let failing = false;
  const store: SlotStore = {
    read: async (key) => structuredClone(data.get(key)),
    write: async (key, record) => {
      if (failing) throw new Error("sem espaço");
      data.set(key, structuredClone(record));
    },
  };
  return { data, store, fail: (value: boolean) => (failing = value) };
}

const lineage = (): Lineage => ({ worldId: "mundo-teste", line: "principal", revision: null });
const image = (game: Game) => JSON.stringify(captureState(game));

describe("retomada da partida", () => {
  it("recarga completa durante uma entrega continua igual à partida sem interrupção", async () => {
    const a = setup();
    const { data, store } = memory();
    a.order();
    commandMoveTo(a.village.grid, a.game.hero, { x: 59, z: 49 });
    a.game.clock.speed = 2;
    expect(a.run(4000, a.carryingToSite)).toBe(true);
    a.run(7); // no meio de um passo
    await createSaves(store, a.game).save("manual", lineage());

    const b = setup(); // como reabrir a aba: tudo novo
    const found = await createSaves(store, b.game).load("manual");
    expect(found.ok).toBe(true);
    restoreState(b.game, (found as { ok: true; snapshot: { state: ReturnType<typeof captureState> } }).snapshot.state);
    expect(image(b.game)).toBe(image(a.game));
    expect(isWalkable(b.village.grid, 36, 56), "a obra volta a bloquear o lote").toBe(false);
    a.run(6000);
    b.run(6000);
    expect(image(b.game)).toBe(image(a.game));
    expect(data.get("manual")!.revisions[0]!.worldId).toBe("mundo-teste");
  });

  it("a carga salva chega uma única vez", () => {
    const a = setup();
    a.order();
    expect(a.run(4000, a.carryingToSite)).toBe(true);
    const saved = captureState(a.game);
    expect(Object.keys(saved.economy!.cargo)).toHaveLength(1);
    const before = totalOf(a.game.economy!.state, "tabua");

    const b = setup();
    restoreState(b.game, saved);
    expect(b.run(40000, () => b.game.economy!.state.sites[0]!.state === "pronta")).toBe(true);
    const state = b.game.economy!.state;
    expect(state.sites[0]!.delivered).toEqual({ tabua: 3 });
    expect(state.ledger.filter((e) => e.reason.startsWith("obra:"))).toHaveLength(1);
    expect(validateState(b.game, captureState(b.game))).toBeNull();
    expect(before).toBeGreaterThan(0);
  });

  it("carregar de novo na mesma partida não acumula obras nem bloqueios", () => {
    const s = setup();
    const empty = captureState(s.game);
    s.order();
    const withSite = captureState(s.game);
    restoreState(s.game, empty);
    expect(isWalkable(s.village.grid, 36, 56)).toBe(true);
    restoreState(s.game, withSite);
    restoreState(s.game, withSite);
    expect(s.game.economy!.state.sites).toHaveLength(1);
    expect(isWalkable(s.village.grid, 36, 56)).toBe(false);
  });

  it("missão, inventário e sorteio voltam, e o pagamento não se repete", () => {
    const a = setup();
    const state = a.game.adventure!.state;
    acceptQuest(state);
    stepAdventure(ADVENTURE, state, ADVENTURE.creature.at, 0);
    while (!state.encounter!.outcome) combatAction(ADVENTURE, state, "atacar");
    finishCombat(a.village.grid, a.game);
    pickUpItem(state);
    expect(deliverQuest(a.game)).toBe(true);
    const saved = captureState(a.game);

    const b = setup();
    restoreState(b.game, saved);
    const after = b.game.adventure!.state;
    expect(after).toEqual(state);
    expect(deliverQuest(b.game)).toBe(false);
    expect([balanceOf(b.game.economy!.state.money, "heroi"), after.quest, after.creatureAlive]).toEqual([ADVENTURE.quest.reward, "concluida", false]);
  });

  it("não salva em batalha e guarda só a pausa do jogador", async () => {
    const s = setup();
    setPause(s.game.clock, "construcao", true);
    setPause(s.game.clock, "menu", true);
    expect(captureState(s.game).clock.paused).toBe(false);
    setPause(s.game.clock, "manual", true);
    const saved = captureState(s.game);
    restoreState(s.game, saved);
    expect(s.game.clock.pauses).toEqual(["manual"]);
    stepAdventure(ADVENTURE, s.game.adventure!.state, ADVENTURE.creature.at, 0);
    expect(() => createSaves(memory().store, s.game).save("auto", lineage())).toThrow(/batalha/);
  });
});

describe("arquivo exportado", () => {
  it("leva a partida para outro navegador sem mudar nada", async () => {
    const a = setup();
    a.order();
    expect(a.run(4000, a.carryingToSite)).toBe(true);
    const snapshot = await createSaves(memory().store, a.game).save("manual", lineage());

    const b = setup();
    const found = fromFile(b.game, toFile(snapshot));
    expect(found.ok).toBe(true);
    if (!found.ok) return;
    restoreState(b.game, found.snapshot.state);
    expect(image(b.game)).toBe(image(a.game));
  });

  it("recusa arquivo alheio, alterado ou de outra versão", async () => {
    const s = setup();
    const snapshot = await createSaves(memory().store, s.game).save("manual", lineage());
    const reasonOf = (text: string) => {
      const found = fromFile(s.game, text);
      return found.ok ? "aceito" : found.reason;
    };
    expect(reasonOf("isto não é json")).toMatch(/ilegível/);
    expect(reasonOf("null")).toMatch(/não é um salvamento/);
    expect(reasonOf('{"format":"outro"}')).toMatch(/não é um salvamento/);
    expect(reasonOf(toFile(snapshot).replace('"bandages":2', '"bandages":9'))).toMatch(/danificado/);
    expect(reasonOf(toFile({ ...snapshot, rules: "outra" }))).toMatch(/outra versão/);
    expect(reasonOf(toFile(snapshot))).toBe("aceito");
  });
});

describe("revisões, versão e falhas", () => {
  it("guarda a revisão anterior e a usa quando a última está danificada", async () => {
    const s = setup();
    const { data, store } = memory();
    const saves = createSaves(store, s.game);
    const line = lineage();
    await saves.save("manual", line);
    s.run(600);
    await saves.save("manual", line);
    s.run(600);
    await saves.save("manual", line);
    const revisions = data.get("manual")!.revisions;
    expect(revisions.map((r) => [r.revision, r.parentRevision])).toEqual([[3, 2], [2, 1]]);

    revisions[0]!.state.world.tick += 1; // alteração que a soma de verificação percebe
    const found = await saves.load("manual");
    expect(found.ok && [found.recovered, found.snapshot.revision]).toEqual([true, 2]);

    // Gravar de novo mantém como anterior a válida, não a danificada.
    await saves.save("manual", line);
    expect(data.get("manual")!.revisions.map((r) => r.revision)).toEqual([4, 2]);
  });

  it("recusa estado incoerente mesmo com a soma correta", async () => {
    const s = setup();
    const { data, store } = memory();
    const saves = createSaves(store, s.game);
    await saves.save("auto", lineage());
    const snapshot = data.get("auto")!.revisions[0]!;
    snapshot.state.economy!.stock["serraria"]!["tabua"] = 99;
    snapshot.checksum = checksum(snapshot.state);
    const found = await saves.load("auto");
    expect(found.ok).toBe(false);
    expect(!found.ok && found.reason).toMatch(/não confere/);
  });

  it("não carrega outra versão e não a descarta ao salvar por cima", async () => {
    const s = setup();
    const { data, store } = memory();
    const saves = createSaves(store, s.game);
    await saves.save("manual", lineage());
    data.get("manual")!.revisions[0]!.schema = 99;
    const found = await saves.load("manual");
    expect(!found.ok && found.reason).toMatch(/outra versão/);
    await saves.save("manual", lineage());
    expect(data.get("manual:outra-versao")!.revisions[0]!.schema).toBe(99);
    expect((await saves.load("manual")).ok).toBe(true);
  });

  it("falha de gravação é informada e preserva o que havia", async () => {
    const s = setup();
    const db = memory();
    const saves = createSaves(db.store, s.game);
    await saves.save("manual", lineage());
    const before = JSON.stringify(db.data.get("manual"));
    db.fail(true);
    s.run(600);
    await expect(saves.save("manual", lineage())).rejects.toThrow("sem espaço");
    expect(JSON.stringify(db.data.get("manual"))).toBe(before);
    db.fail(false);
    await expect(saves.save("manual", lineage())).resolves.toBeDefined();
  });

  it("espaço vazio é informado sem erro", async () => {
    const found = await createSaves(memory().store, setup().game).load("auto");
    expect(found).toEqual({ ok: false, reason: "não há jogo salvo" });
  });
});
