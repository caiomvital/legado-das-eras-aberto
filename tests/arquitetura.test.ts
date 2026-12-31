import { createValley, worldGrid } from "../src/content/regioes";
import { describe, expect, it } from "vitest";
import { createEconomyData } from "../src/content/economia";
import { createRoutines, PEOPLE } from "../src/content/moradores";
import { createVillage, doorCell } from "../src/content/vila";
import { advanceGame, createGame, HERO_ID, personStates } from "../src/sim/game";
import { commandMoveTo } from "../src/sim/hero";
import { pickBox } from "../src/sim/pick";
import { BUILDING_STYLES, LOOKS } from "../src/view/appearance";

const sources = import.meta.glob<string>("../src/**/*.ts", { query: "?raw", import: "default", eager: true });
const under = (prefix: string) => Object.entries(sources).filter(([path]) => path.startsWith(prefix));
const imports = (code: string) => [...code.matchAll(/(?:from\s+|import\s*\(?\s*)"([^"]+)"/g)].map((m) => m[1]!);

describe("fronteira entre simulação e gráficos", () => {
  it("simulação e conteúdo não conhecem Three.js, DOM, desenho ou interface", () => {
    const files = [...under("../src/sim/"), ...under("../src/content/")];
    expect(files.length).toBeGreaterThan(5);
    for (const [path, code] of files) {
      for (const target of imports(code)) {
        // Resolve o caminho: subpastas de conteúdo usam "../" para o próprio conteúdo.
        expect(target, path).toMatch(/^\./);
        expect(new URL(target, `http://x/${path.slice(3)}`).pathname, path).toMatch(/^\/src\/(sim|content)\//);
      }
      expect(code, path).not.toMatch(/\b(document|window|HTMLElement|requestAnimationFrame)\b/);
      expect(code, `${path} tem cor`).not.toMatch(/0x[0-9a-fA-F]{6}\b|#[0-9a-fA-F]{6}\b/);
    }
  });

  it("só main.ts escolhe o conjunto de gráficos", () => {
    const users = Object.entries(sources)
      .filter(([path, code]) => !path.includes("/provisorio/") && imports(code).some((t) => t.includes("provisorio")))
      .map(([path]) => path);
    expect(users).toEqual(["../src/main.ts"]);
  });

  it("os gráficos provisórios cobrem todos os IDs do conteúdo", () => {
    for (const id of [HERO_ID, ...PEOPLE.map((p) => p.id)]) expect(LOOKS[id], id).toBeDefined();
    for (const b of createVillage().buildings) expect(BUILDING_STYLES[b.art], b.id).toBeDefined();
  });
});

describe("partida sem gráficos", () => {
  it("anda, roda rotinas e expõe estados usando só a simulação", () => {
    const village = createVillage();
    const routines = createRoutines(village);
    // A partida usa a grade com as duas regiões, como o jogo.
    village.grid = worldGrid(village.grid, createValley().grid);
    const context = { grid: village.grid, data: createEconomyData(village, routines) };
    const game = createGame(village.spawn, routines, 1, { context });
    const door = doorCell(village.buildings[0]!);
    commandMoveTo(village.grid, game.hero, door);
    let carried = false;
    for (let n = 0; n < 60 * 90; n++) {
      advanceGame(village.grid, game, routines, 1 / 60, null);
      carried ||= personStates(game).some((p) => p.carrying !== null);
    }
    expect(Math.hypot(game.hero.x - door.x, game.hero.z - door.z)).toBeLessThan(0.01);
    expect(game.world.tick).toBe(900);
    expect(carried).toBe(true);
    expect(personStates(game).map((p) => p.id).filter((id) => !id.startsWith("viajante"))).toEqual([HERO_ID, ...PEOPLE.map((p) => p.id)]);
  });

  it("escolhe o volume clicável mais próximo", () => {
    const boxes = [
      { id: "longe", min: { x: 0, y: 0, z: 0 }, max: { x: 2, y: 2, z: 2 } },
      { id: "perto", min: { x: 0, y: 0, z: 4 }, max: { x: 2, y: 2, z: 6 } },
    ];
    const down = { x: 0, y: 0, z: -1 };
    expect(pickBox({ x: 1, y: 1, z: 10 }, down, boxes)).toBe("perto");
    expect(pickBox({ x: 5, y: 1, z: 10 }, down, boxes)).toBeNull();
  });
});
