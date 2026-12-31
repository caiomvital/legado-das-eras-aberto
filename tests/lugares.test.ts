import { describe, expect, it } from "vitest";
import { createPlace, type PlaceInfo, type PlaceMap } from "../src/content/lugares";
import { MAP_SIZE } from "../src/content/vila";
import { generate } from "../src/sim/atlas";
import { isles } from "../src/sim/sea";
import { findPath } from "../src/sim/path";
import { HERO_RADIUS } from "../src/sim/hero";
import { createVisit, stepVisit } from "../src/sim/visit";

const infos = (seed: number): PlaceInfo[] => [
  ...generate(seed).lands.map((l) => ({ ...l, seed, pop: 40 + seed * 17, faith: seed % 2 ? "a chama" : undefined, war: seed % 3 ? "Longe" : undefined })),
  ...isles(seed).map((i) => ({ id: i.id, name: i.name, kind: "ilha" as const, seed, history: "Uma ilha.", isle: true })),
];
const reaches = (map: PlaceMap, to: { x: number; z: number }) => {
  const path = findPath(map.grid, map.spawn, to, HERO_RADIUS);
  const end = path[path.length - 1] ?? map.spawn;
  return Math.hypot(end.x - to.x, end.z - to.z) < 0.01;
};

describe("lugares distantes", () => {
  it("todo serviço e toda pessoa podem ser alcançados a pé da entrada", () => {
    for (let seed = 1; seed <= 25; seed++) {
      for (const info of infos(seed)) {
        const map = createPlace(info);
        const where = `semente ${seed}, ${info.kind} ${info.id}`;
        expect(map.spots.length, where).toBeGreaterThan(1);
        for (const spot of map.spots) expect(reaches(map, spot.access), `${where}: ${spot.name}`).toBe(true);
        for (const p of map.folk) expect(reaches(map, p.at), `${where}: ${p.name}`).toBe(true);
      }
    }
  });

  it("cada tipo oferece os seus serviços", () => {
    const services = (info: PlaceInfo) => new Set(createPlace(info).spots.map((s) => s.service));
    const of = (kind: string) => infos(4).find((i) => i.kind === kind && !i.isle)!;
    expect([...services(of("cidade"))].sort()).toEqual(["cartografo", "mercado", "saida", "sede"]);
    expect(services(of("porto")).has("estaleiro")).toBe(true);
    expect(services(of("ruina")).has("ruina")).toBe(true);
    expect([...services(infos(4).find((i) => i.isle)!)].sort()).toEqual(["cais", "carga"]);
  });

  it("o mesmo lugar sai sempre igual, e a cidade caída vira outra coisa", () => {
    const city = infos(4)[0]!;
    expect(createPlace(city)).toEqual(createPlace(city));
    expect(createPlace({ ...city, kind: "ruina" }).folk).toEqual([]);
    expect(createPlace({ ...city, pop: 300 }).houses.length).toBeGreaterThan(createPlace({ ...city, pop: 30 }).houses.length);
  });

  it("anda pelo lugar sem sair do mapa nem atravessar paredes", () => {
    const visit = createVisit(createPlace(infos(4)[0]!));
    const start = { ...visit.hero };
    for (let n = 0; n < 600; n++) stepVisit(visit, { x: 1, z: 0 }, 1 / 30);
    expect(visit.hero.x).toBeGreaterThan(start.x + 1);
    for (const body of [visit.hero, ...visit.folk.map((w) => w.body)]) {
      expect(visit.map.grid.blocked[Math.floor(body.z) * MAP_SIZE + Math.floor(body.x)]).toBe(0);
    }
  });
});
