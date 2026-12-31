import { describe, expect, it } from "vitest";
import { createVillage, doorCell, HILL, LAKE, QUARRY, riverAt, TOWN_SIZE as MAP_SIZE } from "../src/content/vila";
import { clampZoom, isDrag, screenToWorld, worldToScreen } from "../src/view/camera-math";
import { isFree, isWalkable, type Point } from "../src/sim/grid";
import { commandMoveTo, createHero, HERO_RADIUS, stepHero, type Hero } from "../src/sim/hero";
import { findPath, reachableCells } from "../src/sim/path";

const village = createVillage();
const { grid, spawn } = village;

/** Anda até o fim do caminho conferindo colisão em todo passo. */
function walk(hero: Hero, target: Point, dt = 1 / 60): Hero {
  commandMoveTo(grid, hero, target);
  for (let n = 0; n < 5000 && hero.path.length; n++) {
    stepHero(grid, hero, null, dt);
    expect(isFree(grid, hero.x, hero.z, HERO_RADIUS - 1e-6), `colisão em ${hero.x},${hero.z}`).toBe(true);
  }
  expect(hero.path).toHaveLength(0);
  return hero;
}

const reachable = reachableCells(grid, spawn);
const canReach = (p: Point) => reachable.has(Math.floor(p.z) * MAP_SIZE + Math.floor(p.x));

describe("mapa", () => {
  it("tem 144 × 144 células, doze construções, catorze casas e início livre", () => {
    expect([grid.width, grid.depth]).toEqual([144, 144]);
    expect(village.buildings).toHaveLength(26);
    expect(isFree(grid, spawn.x, spawn.z, HERO_RADIUS)).toBe(true);
  });

  it("deixa portas, clareira e margem leste alcançáveis", () => {
    for (const b of village.buildings) expect(canReach(doorCell(b)), b.name).toBe(true);
    const c = village.clearing;
    for (let j = c.z; j < c.z + c.d; j++) {
      for (let i = c.x; i < c.x + c.w; i++) expect(canReach({ x: i, z: j })).toBe(true);
    }
    expect(canReach({ x: 95.5, z: 65.5 })).toBe(true);
  });
});

describe("rotas", () => {
  it("atravessa a ponte e volta sem tocar água", () => {
    const hero = createHero(spawn);
    walk(hero, { x: 96.5, z: 72.5 });
    expect(hero.x).toBeCloseTo(96.5);
    walk(hero, spawn);
    expect(hero.x).toBeCloseTo(spawn.x);
    expect(hero.z).toBeCloseTo(spawn.z);
  });

  it("só se cruza o rio pelas pontes", () => {
    const closed = { ...grid, blocked: grid.blocked.slice() };
    village.ground.forEach((kind, n) => { if (kind === "bridge") closed.blocked[n] = 1; });
    const west = reachableCells(closed, spawn);
    expect([...west].some((key) => key % MAP_SIZE > 110)).toBe(false);
    expect(village.bridges).toHaveLength(2);
  });

  it("as estradas saem pelos quatro lados e levam à pedreira, aos campos e ao lago", () => {
    for (const p of [{ x: 0.5, z: 72 }, { x: 143.5, z: 72 }, { x: 83, z: 0.5 }, { x: 84, z: 143.5 }, { x: QUARRY.x + 2.5, z: QUARRY.z + 3.5 }, { x: 57, z: 98.5 }]) {
      expect(canReach(p), `${p.x},${p.z}`).toBe(true);
    }
    const shore = [...reachable].some((key) => village.ground[key + 1] === "water" && Math.floor(key / MAP_SIZE) === LAKE.z);
    expect(shore).toBe(true);
    expect(canReach({ x: HILL.x, z: HILL.z })).toBe(false);
  });

  it("chega a todas as portas e à clareira", () => {
    for (const b of village.buildings) {
      const hero = walk(createHero(spawn), doorCell(b));
      expect(Math.hypot(hero.x - doorCell(b).x, hero.z - doorCell(b).z)).toBeLessThan(0.01);
    }
    walk(createHero(spawn), { x: 72.5, z: 80.5 });
  });

  it("clique em água, parede ou fora do mapa leva a um ponto livre próximo", () => {
    for (const target of [
      { x: riverAt(64).x + 0.5, z: 64.5 },
      { x: 77.5, z: 64.5 },
      { x: -10, z: 152 },
      { x: 152, z: 72.2 },
    ]) {
      const hero = walk(createHero(spawn), target);
      expect(isWalkable(grid, Math.floor(hero.x), Math.floor(hero.z))).toBe(true);
    }
  });

  it("nenhuma rota entre células alcançáveis colide (amostra ampla)", () => {
    const cells = [...reachable].filter((_, n) => n % 211 === 0);
    let hero = createHero(spawn);
    for (const key of cells) {
      hero = walk(hero, { x: (key % MAP_SIZE) + 0.5, z: Math.floor(key / MAP_SIZE) + 0.5 });
    }
  });

  it("encontra caminho vazio quando a partida está bloqueada", () => {
    expect(findPath(grid, { x: 77.5, z: 64.5 }, spawn, HERO_RADIUS)).toEqual([]);
  });
});

describe("teclado", () => {
  it("não cruza água nem paredes insistindo em qualquer direção", () => {
    for (let angle = 0; angle < Math.PI * 2; angle += Math.PI / 12) {
      for (const origin of [spawn, { x: 88.5, z: 67.5 }, { x: 81.5, z: 66.5 }]) {
        const hero = createHero(origin);
        for (let n = 0; n < 600; n++) {
          stepHero(grid, hero, { x: Math.cos(angle), z: Math.sin(angle) });
          expect(isFree(grid, hero.x, hero.z, HERO_RADIUS - 1e-6)).toBe(true);
        }
      }
    }
  });

  it("cancela o caminho do clique", () => {
    const hero = createHero(spawn);
    commandMoveTo(grid, hero, { x: 96.5, z: 72.5 });
    stepHero(grid, hero, { x: -1, z: 0 });
    expect(hero.path).toEqual([]);
    expect(hero.x).toBeLessThan(spawn.x);
  });

  it("chega ao mesmo lugar com passos de tamanhos diferentes", () => {
    const a = createHero(spawn);
    const b = createHero(spawn);
    for (let n = 0; n < 60; n++) stepHero(grid, a, { x: 0, z: 1 }, 1 / 60);
    for (let n = 0; n < 30; n++) stepHero(grid, b, { x: 0, z: 1 }, 1 / 30);
    expect(a.z).toBeCloseTo(b.z, 6);
  });

  it("é relativo à tela em todos os giros", () => {
    for (let turn = 0; turn < 4; turn++) {
      const yaw = Math.PI / 4 + (turn * Math.PI) / 2;
      const world = screenToWorld(1, 0, yaw);
      const screen = worldToScreen(world.x, world.z, yaw);
      expect(screen.right).toBeCloseTo(1);
      expect(screen.up).toBeCloseTo(0);
    }
    const up = screenToWorld(0, 1, Math.PI / 4);
    expect(up.x).toBeLessThan(0);
    expect(up.z).toBeLessThan(0);
  });
});

describe("câmera", () => {
  it("limita o zoom entre 0,35x e 4x", () => {
    expect([clampZoom(0.1), clampZoom(2), clampZoom(9)]).toEqual([0.35, 2, 4]);
  });

  it("distingue clique de arrasto", () => {
    expect(isDrag(2, 2)).toBe(false);
    expect(isDrag(8, 0)).toBe(true);
  });
});
