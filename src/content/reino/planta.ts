/** Ferramentas para desenhar os mapas do reino à mão: chão, prédios, peças e serviços. */
import { createGrid, setBlocked, type Point } from "../../sim/grid";
import type { Area, HouseStyle, PlaceMap, Service, Spot, ThingKind } from "../lugares";
import { MAP_SIZE, seeded, type Ground } from "../vila";

/** Meio da célula. */
export const cell = (x: number, z: number): Point => ({ x: x + 0.5, z: z + 0.5 });

export function plan(spawn: Point) {
  const grid = createGrid(MAP_SIZE, MAP_SIZE);
  const map: PlaceMap = {
    grid, ground: new Array<Ground>(MAP_SIZE * MAP_SIZE).fill("grass"),
    houses: [], things: [], trees: [], around: "grass", spawn, spots: [], folk: [],
  };
  const each = (x: number, z: number, w: number, d: number, visit: (i: number, j: number) => void) => {
    for (let j = Math.max(0, z); j < Math.min(MAP_SIZE, z + d); j++) for (let i = Math.max(0, x); i < Math.min(MAP_SIZE, x + w); i++) visit(i, j);
  };
  const block = (x: number, z: number, w: number, d: number, value = true) => each(x, z, w, d, (i, j) => setBlocked(grid, i, j, value));
  const thing = (kind: ThingKind, x: number, z: number, w = 1, d = 1, solid = true) => {
    map.things.push({ kind, x, z, w, d });
    if (solid) block(x, z, w, d);
  };
  const spot = (service: Service, id: string, name: string, access: Point, area: Area, extra: Partial<Spot> = {}) => {
    map.spots.push({ id, service, name, access, area, height: 2.3, ...extra });
  };
  return {
    map, block, thing, spot,
    paint: (kind: Ground, x: number, z: number, w: number, d: number) => each(x, z, w, d, (i, j) => (map.ground[j * MAP_SIZE + i] = kind)),
    /** A mesma peça em vários lugares. */
    things(kind: ThingKind, at: readonly (readonly [number, number])[], w = 1, d = 1) {
      for (const [x, z] of at) thing(kind, x, z, w, d);
    },
    /** Prédio com porta ao sul; devolve o ponto em frente a ela. */
    house(style: HouseStyle, x: number, z: number, w: number, d: number, floors: 1 | 2 = 1): Point {
      map.houses.push({ x, z, w, d, style, floors, door: "south" });
      block(x, z, w, d);
      return cell(x + Math.floor(w / 2), z + d);
    },
    /** Muro de uma célula de grossura; as células de `gaps` ficam abertas. */
    wall(x: number, z: number, w: number, d: number, gaps: (i: number, j: number) => boolean = () => false) {
      each(x, z, w, d, (i, j) => { if (!gaps(i, j) && !grid.blocked[j * MAP_SIZE + i]) thing("muro", i, j); });
    },
    water(x: number, z: number, w: number, d: number) {
      this.paint("water", x, z, w, d);
      block(x, z, w, d);
    },
    /** Ponte por cima da água. */
    bridge(x: number, z: number, w: number, d: number) {
      this.paint("bridge", x, z, w, d);
      block(x, z, w, d, false);
      thing("pier", x, z, w, d, false);
    },
    /** Saída na beira do mapa, entre dois postes. A chegada fica dentro do outro mapa, longe da volta. */
    passage(id: string, name: string, access: Point, area: Area, to: { map: string; at: Point }) {
      spot("passagem", id, name, access, area, { to, height: 2.6 });
    },
    /** Árvores na grama que sobrou, longe de prédios, peças e serviços; mais densas na beira. */
    woods(seed: number, inner: number, edge = 0.6) {
      const random = seeded(seed);
      const taken = [...map.houses, ...map.things, ...map.spots.map((s) => s.area)];
      each(0, 0, MAP_SIZE, MAP_SIZE, (i, j) => {
        const roll = random(), variant = Math.floor(random() * 4);
        if (map.ground[j * MAP_SIZE + i] !== "grass" || grid.blocked[j * MAP_SIZE + i]) return;
        if (taken.some((a) => i >= a.x - 1 && i <= a.x + a.w && j >= a.z - 1 && j <= a.z + a.d + 1)) return;
        if (roll >= (Math.min(i, j, MAP_SIZE - 1 - i, MAP_SIZE - 1 - j) < 2 ? edge : inner)) return;
        map.trees.push({ x: i, z: j, variant });
        block(i, j, 1, 1);
      });
    },
    tree(x: number, z: number, variant = 0) {
      map.trees.push({ x, z, variant });
      block(x, z, 1, 1);
    },
  };
}
