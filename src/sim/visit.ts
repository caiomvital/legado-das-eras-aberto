/** O herói andando por um lugar distante. Não entra no salvamento: ao voltar, começa na entrada. */
import type { PlaceMap } from "../content/lugares";
import type { Point } from "./grid";
import { commandMoveTo, createHero, STEP, stepHero, type Hero } from "./hero";
import { nextRandom, type Rng } from "./rng";

export interface Walker { id: string; body: Hero; home: Point; wait: number }

export interface Visit {
  map: PlaceMap;
  hero: Hero;
  folk: Walker[];
  rng: Rng;
  spare: number;
}

export function createVisit(map: PlaceMap): Visit {
  const rng = { state: map.folk.length * 2654435761 >>> 0 };
  return {
    map,
    hero: { ...createHero(map.spawn), pace: 0 },
    folk: map.folk.map((p) => ({ id: p.id, home: p.at, wait: 1 + nextRandom(rng) * 5, body: { ...createHero(p.at), speed: 0.3 } })),
    rng,
    spare: 0,
  };
}

export function stepVisit(visit: Visit, manual: Point | null, dt: number): void {
  const { grid } = visit.map;
  visit.spare += dt;
  while (visit.spare >= STEP) {
    visit.spare -= STEP;
    stepHero(grid, visit.hero, manual);
    for (const walker of visit.folk) {
      // Cada um dá voltas perto de onde está e para um pouco.
      if (!walker.body.path.length && (walker.wait -= STEP) <= 0) {
        walker.wait = 2 + nextRandom(visit.rng) * 6;
        commandMoveTo(grid, walker.body, { x: walker.home.x + (nextRandom(visit.rng) - 0.5) * 6, z: walker.home.z + (nextRandom(visit.rng) - 0.5) * 6 });
      }
      stepHero(grid, walker.body, null);
    }
  }
}
