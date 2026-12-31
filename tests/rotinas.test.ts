import { describe, expect, it } from "vitest";
import { createRoutines, PEOPLE } from "../src/content/moradores";
import { createVillage, TOWN_SIZE } from "../src/content/vila";
import { advanceClock, createClock, setPause, TICKS_PER_DAY, timeOfDay, type Speed } from "../src/sim/clock";
import { isFree, setBlocked, type Grid, type Point } from "../src/sim/grid";
import { reachableCells } from "../src/sim/path";
import { createWorld, periodAt, taskText, tickWorld, VILLAGER_RADIUS, type World } from "../src/sim/world";

const village = createVillage();
const routines = createRoutines(village);
const copyGrid = (): Grid => ({ ...village.grid, blocked: village.grid.blocked.slice() });

/** Roda o mundo pelo relógio, em quadros de duração dada, até o passo pedido. */
function runFrames(seed: number, frame: number, ticks: number, speed: Speed): World {
  const world = createWorld(routines, seed);
  const clock = createClock();
  clock.speed = speed;
  while (world.tick < ticks) {
    const due = advanceClock(clock, frame).ticks;
    for (let n = 0; n < due && world.tick < ticks; n++) tickWorld(village.grid, world, routines);
  }
  return world;
}

describe("relógio", () => {
  it("converte o mesmo tempo real nos mesmos passos a qualquer taxa de quadros", () => {
    for (const fps of [30, 60, 144]) {
      for (const speed of [1, 2, 4] as const) {
        const clock = createClock();
        clock.speed = speed;
        let ticks = 0;
        for (let n = 0; n < fps * 10; n++) ticks += advanceClock(clock, 1 / fps).ticks;
        expect(ticks, `${fps} qps ${speed}x`).toBe(100 * speed);
      }
    }
  });

  it("não avança nem compensa tempo pausado, com motivos separados", () => {
    const clock = createClock();
    setPause(clock, "manual", true);
    setPause(clock, "oculta", true);
    expect(advanceClock(clock, 100)).toEqual({ gameSeconds: 0, ticks: 0 });
    setPause(clock, "oculta", false);
    expect(advanceClock(clock, 1).ticks).toBe(0);
    setPause(clock, "manual", false);
    expect(advanceClock(clock, 1).ticks).toBe(10);
  });

  it("começa no dia 1 às 08:00 e vira o dia", () => {
    expect(timeOfDay(0)).toEqual({ day: 1, hour: 8, minute: 0 });
    expect(timeOfDay((TICKS_PER_DAY * 16) / 24)).toEqual({ day: 2, hour: 0, minute: 0 });
    expect([periodAt(5), periodAt(6), periodAt(12), periodAt(17), periodAt(18)]).toEqual([
      "descanso", "trabalho", "almoco", "trabalho", "descanso",
    ]);
  });
});

describe("moradores", () => {
  it("são nove, identificáveis, incluindo lenhador, carregadora e pescador", () => {
    expect(new Set(PEOPLE.map((p) => p.id)).size).toBe(16);
    expect(routines.map((r) => r.id)).toEqual(PEOPLE.map((p) => p.id));
    expect(PEOPLE.map((p) => p.role)).toEqual(expect.arrayContaining(["Lenhador", "Carregadora", "Pescador"]));
  });

  it("têm todos os destinos livres e alcançáveis", () => {
    const reachable = reachableCells(village.grid, village.spawn);
    for (const r of routines) {
      for (const task of [...r.work, r.lunch, r.home]) {
        const { x, z } = task.spot;
        expect(isFree(village.grid, x, z, VILLAGER_RADIUS), `${r.id}: ${task.going}`).toBe(true);
        expect(reachable.has(Math.floor(z) * TOWN_SIZE + Math.floor(x)), `${r.id}: ${task.going}`).toBe(true);
      }
    }
  });

  it("cumprem dois dias sem atravessar obstáculos nem ficar presos", () => {
    const world = createWorld(routines, 1);
    const done = new Map<string, Set<string>>();
    for (let n = 0; n < TICKS_PER_DAY * 2; n++) {
      tickWorld(village.grid, world, routines);
      for (const v of world.villagers) {
        expect(isFree(village.grid, v.x, v.z, VILLAGER_RADIUS - 0.02)).toBe(true);
        expect(v.activity).not.toBe("esperando");
        if (v.activity === "andando") continue;
        const set = done.get(v.id) ?? new Set<string>();
        set.add(taskText(routines.find((r) => r.id === v.id)!, v));
        done.set(v.id, set);
      }
    }
    for (const r of routines) {
      const expected = new Set([...r.work, r.lunch, r.home].map((t) => t.doing));
      expect([...done.get(r.id)!].sort(), r.id).toEqual([...expected].sort());
    }
  });

  it("mesma semente dá o mesmo estado em ritmos de desenho e velocidades distintos", () => {
    const a = runFrames(42, 1 / 30, 3000, 1);
    expect(runFrames(42, 1 / 144, 3000, 1)).toEqual(a);
    expect(runFrames(42, 1 / 60, 3000, 4)).toEqual(a);
    expect(runFrames(43, 1 / 30, 3000, 1)).not.toEqual(a);
  });
});

describe("rota bloqueada", () => {
  const bento = (world: World) => world.villagers[0]!;
  const routine = routines[0]!;
  const goal = routine.work[0]!.spot;
  const arrived = (p: Point) => Math.hypot(p.x - goal.x, p.z - goal.z) < 0.01;
  /** A partida começa com todos já no serviço; aqui, ele ainda está saindo de casa. */
  const leaving = (): World => {
    const world = createWorld(routines, 1), { x, z } = routine.home.spot;
    Object.assign(bento(world), { x, z, prevX: x, prevZ: z });
    return world;
  };
  const run = (grid: Grid, world: World, ticks: number) => {
    for (let n = 0; n < ticks && !(bento(world).activity === "trabalhando"); n++) tickWorld(grid, world, routines);
  };

  it("contorna um obstáculo que surge no caminho", () => {
    const grid = copyGrid();
    const world = leaving();
    run(grid, world, 20);
    const next = bento(world).path[0]!;
    const mid = { x: (bento(world).x + next.x) / 2, z: (bento(world).z + next.z) / 2 };
    setBlocked(grid, Math.floor(mid.x), Math.floor(mid.z), true);
    for (let n = 0; n < 600 && bento(world).activity !== "trabalhando"; n++) {
      tickWorld(grid, world, routines);
      expect(isFree(grid, bento(world).x, bento(world).z, VILLAGER_RADIUS - 0.02)).toBe(true);
    }
    expect(arrived(bento(world))).toBe(true);
  });

  it("espera sem teletransporte e retoma quando libera", () => {
    const grid = copyGrid();
    setBlocked(grid, Math.floor(goal.x), Math.floor(goal.z), true);
    const world = leaving();
    run(grid, world, 100);
    expect(bento(world).activity).toBe("esperando");
    expect(taskText(routine, bento(world))).toContain("caminho bloqueado");
    expect([bento(world).x, bento(world).z]).toEqual([routine.home.spot.x, routine.home.spot.z]);
    setBlocked(grid, Math.floor(goal.x), Math.floor(goal.z), false);
    run(grid, world, 600);
    expect(arrived(bento(world))).toBe(true);
  });
});
