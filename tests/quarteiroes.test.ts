import { describe, expect, it } from "vitest";
import { QUARTERS } from "../src/content/quarteiroes";
import { REGIONS, RESERVED, MINE_VAU, CARAVAN, ARCHIVE_GATE } from "../src/content/regioes";
import { TICKS_PER_DAY } from "../src/sim/clock";
import { isWalkable } from "../src/sim/grid";
import { emit } from "../src/sim/money";
import { finishLand, landGround, markQuarter, openError, quarterCost, quarterState, tickQuarters, treesLeft, useError } from "../src/sim/quarters";
import { captureState, restoreState, validateState } from "../src/sim/save";
import { setup } from "./povoado-apoio";

type Setup = ReturnType<typeof setup>;
const founded = () => {
  const s = setup();
  s.found();
  emit(s.state.money, 1, "heroi", 300, "moedas de fora");
  return s;
};
const mark = (s: Setup, id: string, use: string) => markQuarter(s.context, s.state, s.game.world, id, use);
/** Abre o quarteirão até o fim e devolve os dias gastos. */
const finish = (s: Setup, id: string, days = 12) => {
  for (let n = 0; n < days * 20; n++) {
    if (quarterState(s.state, id)!.phase === "pronto") return n / 20;
    s.run(TICKS_PER_DAY / 20);
  }
  throw new Error(`${id} parou em ${JSON.stringify(quarterState(s.state, id))}`);
};

describe("quarteirões do Vau", () => {
  it("são doze, dentro do mapa, com ruas entre eles e sem cobrir o que já existe", () => {
    expect(QUARTERS).toHaveLength(12);
    const apart = (a: { x: number; z: number; w: number; d: number }, b: typeof a, gap: number) =>
      a.x >= b.x + b.w + gap || b.x >= a.x + a.w + gap || a.z >= b.z + b.d + gap || b.z >= a.z + a.d + gap;
    QUARTERS.forEach((q, n) => {
      expect(q.x >= 1 && q.z >= 1 && q.x + q.w < REGIONS.vau.size && q.z + q.d < REGIONS.vau.size, q.id).toBe(true);
      for (const o of QUARTERS.slice(n + 1)) expect(apart(q, o, 2), `${q.id} e ${o.id}`).toBe(true);
      for (const o of [...RESERVED, MINE_VAU, CARAVAN, ARCHIVE_GATE]) expect(apart(q, o, 1), `${q.id} sobre ${JSON.stringify(o)}`).toBe(true);
    });
  });

  it("só abrem depois do abrigo, um por vez, junto do que já existe e com moedas", () => {
    const s = setup();
    expect(openError(s.context, s.state, "q1")).toMatch(/abrigo/);
    s.found();
    expect(openError(s.context, s.state, "q9")).toMatch(/vizinho/);
    expect(useError(s.context, s.state, "q1", "roca")).toMatch(/Faltam moedas/);
    emit(s.state.money, 1, "heroi", 100, "moedas de fora");
    expect(mark(s, "q1", "moradia")).toBeNull();
    expect(openError(s.context, s.state, "q2")).toMatch(/Termine/);
  });

  it("a mata cai de verdade, a lenha é recolhida, o chão muda e as contas fecham", () => {
    const s = founded();
    const total = treesLeft(s.context, s.state, "q2");
    expect(total).toBeGreaterThan(0);
    const cost = quarterCost(s.context, "q2", "moradia");
    expect(mark(s, "q2", "moradia")).toBeNull();
    finish(s, "q2");
    expect(s.state.cleared).toHaveLength(total);
    const paid = s.state.money.ledger.filter((t) => t.from === "heroi" && t.reason === "salário").reduce((n, t) => n + t.amount, 0);
    expect(paid).toBeGreaterThanOrEqual(cost);
    // O prazo depende de quando o pátio do Vau tem lugar.
    for (let d = 0; d < 18 && s.state.sites.some((o) => o.quarter); d++) s.run(TICKS_PER_DAY);
    expect(s.state.sites.filter((o) => o.quarter)).toEqual([]);
    expect(s.state.money.ledger.some((t) => t.to === "heroi" && t.reason === "devolução de tora")).toBe(true);
    s.conserved();
    // Não volta a crescer.
    for (const key of s.state.cleared!) {
      const [i, j] = key.split(",").map(Number) as [number, number];
      expect(isWalkable(s.grid, i, j)).toBe(true);
    }
    const q = QUARTERS.find((o) => o.id === "q2")!;
    const ground = landGround(s.context.data.land!, s.state, s.valley.ground);
    expect(ground[q.z * REGIONS.vau.size + q.x]).toBe("clearing");
    expect(ground[(q.z - 1) * REGIONS.vau.size + q.x]).toBe("road");
  });

  it("um bosque é plantado, cresce e dá madeira de novo", () => {
    const s = founded();
    expect(mark(s, "q1", "bosque")).toBeNull();
    finish(s, "q1");
    const keys = s.context.data.land!.groves["q1"]!.map((g) => `${Math.floor(g.tree.x)},${Math.floor(g.tree.z)}`);
    expect(keys.length).toBeGreaterThan(4);
    const up = () => keys.filter((k) => s.state.felled?.[k]?.day === undefined).length;
    expect(up()).toBe(0);
    const planted = s.state.felled![keys[0]!]!.day!;
    s.run(9 * TICKS_PER_DAY);
    expect(up()).toBeGreaterThan(0);
    // O corte só recomeça quando a lenha da derrubada acaba; aí o bosque é o primeiro.
    const recut = () => keys.some((k) => (s.state.felled?.[k]?.day ?? 0) > planted);
    for (let d = 0; d < 16 && !recut(); d++) s.run(TICKS_PER_DAY);
    expect(recut()).toBe(true);
    s.conserved();
  });

  it("o plano inteiro cabe no limite, alcança cada árvore e não aceita uma cidade só de casas", () => {
    const s = founded();
    emit(s.state.money, 1, "heroi", 500, "moedas de fora");
    /** Faz os serviços na hora: a ordem e o acesso são os do jogo, só não se espera quem trabalha. */
    const hurry = (id: string) => {
      s.game.world.tick -= s.game.world.tick % 10;
      for (let n = 0; n < 80 && quarterState(s.state, id)!.phase !== "pronto"; n++) {
        tickQuarters(s.context, s.state, s.game.world);
        const site = s.state.sites.find((o) => o.quarter === id && o.state === "obra");
        expect(site, `${id} sem serviço em ${quarterState(s.state, id)!.phase}`).toBeDefined();
        expect(isWalkable(s.grid, Math.floor(site!.at!.x), Math.floor(site!.at!.z)), id).toBe(true);
        finishLand(s.context, s.state, site!, 2);
        s.state.sites = s.state.sites.filter((o) => !o.quarter);
      }
      expect(quarterState(s.state, id)!.phase).toBe("pronto");
      expect(treesLeft(s.context, s.state, id)).toBe(0);
    };
    expect(mark(s, "q2", "moradia")).toBeNull();
    hurry("q2");
    expect(useError(s.context, s.state, "q1", "moradia")).toMatch(/roça/);
    const uses = ["roca", "moradia", "oficios", "praca", "bosque", "roca", "moradia", "oficios", "bosque", "roca", "moradia"];
    for (const id of ["q1", "q3", "q4", "q5", "q9", "q8", "q10", "q7", "q6", "q11", "q12"]) {
      expect(mark(s, id, uses.shift()!), id).toBeNull();
      hurry(id);
    }
    expect(s.state.quarters).toHaveLength(12);
  });

  it("salva no meio da obra e volta igual, com a mesma colisão", () => {
    const s = founded();
    mark(s, "q2", "roca");
    finish(s, "q2");
    mark(s, "q1", "bosque");
    finish(s, "q1");
    mark(s, "q3", "moradia");
    s.run(TICKS_PER_DAY / 2);
    const saved = captureState(s.game);
    expect(validateState(s.game, saved)).toBeNull();
    const fresh = setup();
    const blank = fresh.grid.blocked.slice();
    const start = captureState(fresh.game);
    restoreState(fresh.game, saved);
    expect([...fresh.grid.blocked]).toEqual([...s.grid.blocked]);
    expect(captureState(fresh.game)).toEqual(saved);
    restoreState(fresh.game, start);
    expect([...fresh.grid.blocked]).toEqual([...blank]);
    const broken = structuredClone(saved);
    broken.economy!.cleared!.push("3,3");
    expect(validateState(s.game, broken)).toBe("mata inválida");
  });
});
