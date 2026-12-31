import { describe, expect, it } from "vitest";
import { NODES } from "../src/content/mundi";
import { ERRANDS, INNS, itemById, REALM_MAPS, REALM_START, realmMap, realmName, SHOPS } from "../src/content/reino";
import { MAP_SIZE } from "../src/content/vila";
import { isWalkable, type Point } from "../src/sim/grid";
import { HERO_RADIUS } from "../src/sim/hero";
import { findPath, reachableCells } from "../src/sim/path";
import { gain, newRealm } from "../src/sim/realm";
import { acceptErrand, completeErrand, createTown, errandAt, lineOf, placeAt, shopOffer, stepTown } from "../src/sim/town";
import { stepVisit } from "../src/sim/visit";
import { REALM_LOOKS } from "../src/view/looks-reino";

const maps = REALM_MAPS.map((id) => ({ id, map: realmMap(id)! }));
const folk = maps.flatMap(({ map }) => map.folk);
const key = (p: Point) => Math.floor(p.z) * MAP_SIZE + Math.floor(p.x);
const gap = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.z - b.z);

/** Células cobertas andando com um corpo de 2x2: por onde se passa sem corredor de uma célula. */
function wide(map: (typeof maps)[number]["map"], from: Point): Set<number> {
  const fits = (i: number, j: number) => [0, 1].every((a) => [0, 1].every((b) => isWalkable(map.grid, i + a, j + b)));
  const seen = new Set<number>(), cells = new Set<number>();
  const x = Math.floor(from.x), z = Math.floor(from.z);
  const stack = [[x, z], [x - 1, z], [x, z - 1], [x - 1, z - 1]].filter(([i, j]) => fits(i!, j!)).slice(0, 1);
  while (stack.length) {
    const [i, j] = stack.pop() as [number, number];
    if (seen.has(j * MAP_SIZE + i) || !fits(i, j)) continue;
    seen.add(j * MAP_SIZE + i);
    for (const a of [0, 1]) for (const b of [0, 1]) cells.add((j + b) * MAP_SIZE + i + a);
    stack.push([i + 1, j], [i - 1, j], [i, j + 1], [i, j - 1]);
  }
  return cells;
}

describe("mapas da capital", () => {
  it("são cinco, de 32 por 32, com nome e sempre o mesmo objeto", () => {
    expect(REALM_MAPS).toEqual(["capital", "capital_oficios", "capital_baixa", "capital_porta", "capital_castelo"]);
    for (const { id, map } of maps) {
      expect([map.grid.width, map.grid.depth, map.ground.length], id).toEqual([MAP_SIZE, MAP_SIZE, MAP_SIZE ** 2]);
      expect(realmMap(id)).toBe(map);
      expect(realmName(id)).toBeTruthy();
      expect(new Set(map.spots.map((s) => s.id)).size, id).toBe(map.spots.length);
      for (const a of [...map.houses, ...map.things]) expect(a.x >= 0 && a.z >= 0 && a.x + a.w <= MAP_SIZE + 0.1 && a.z + a.d <= MAP_SIZE, `${id}: ${JSON.stringify(a)}`).toBe(true);
    }
    expect(realmMap("cedro")).toBeNull();
    expect(realmMap("toString")).toBeNull();
    expect(NODES.some((n) => n.id === REALM_START)).toBe(true);
  });

  it("todo serviço, porta e morador é alcançável em todas as horas, sem corredor de uma célula", () => {
    const bad: string[] = [];
    for (const { id, map } of maps) {
      const open = wide(map, map.spawn);
      const reachable = reachableCells(map.grid, map.spawn);
      for (const s of map.spots) {
        expect(open.has(key(s.access)), `${id}: ${s.name}`).toBe(true);
        const path = findPath(map.grid, map.spawn, s.access, HERO_RADIUS);
        expect(gap(path[path.length - 1] ?? map.spawn, s.access), `${id}: ${s.name}`).toBeLessThan(0.01);
      }
      for (const h of map.houses.filter((h) => h.style !== "sede")) expect(reachable.has((h.z + h.d) * MAP_SIZE + h.x + Math.floor(h.w / 2)), `${id}: porta em ${h.x},${h.z}`).toBe(true);
      for (let hour = 0; hour < 24; hour++) {
        const at = map.folk.map((p) => placeAt(p, hour));
        at.forEach((p, i) => {
          if (!open.has(key(p))) bad.push(`${id}: ${map.folk[i]!.name} às ${hour}h fora do caminho`);
          const near = at.findIndex((q, j) => j > i && gap(p, q) < 0.9);
          if (near >= 0) bad.push(`${id}: ${map.folk[i]!.name} em cima de ${map.folk[near]!.name} às ${hour}h`);
        });
      }
    }
    expect(bad).toEqual([]);
  });

  it("toda passagem chega em chão livre, longe da volta, e tem volta", () => {
    const seen = new Set<string>(), queue = [REALM_START];
    while (queue.length) {
      const id = queue.pop()!;
      if (seen.has(id)) continue;
      seen.add(id);
      for (const s of realmMap(id)!.spots.filter((s) => s.service === "passagem")) {
        const target = realmMap(s.to!.map)!;
        expect(target, s.name).not.toBeNull();
        expect(reachableCells(target.grid, target.spawn).has(key(s.to!.at)), `${id} > ${s.to!.map}`).toBe(true);
        const back = target.spots.find((b) => b.to?.map === id)!;
        expect(back, `volta de ${s.to!.map} para ${id}`).toBeDefined();
        const far = gap(back.access, s.to!.at);
        expect(far, `${id} > ${s.to!.map}`).toBeGreaterThanOrEqual(2);
        expect(far, `${id} > ${s.to!.map}`).toBeLessThanOrEqual(5);
        queue.push(s.to!.map);
      }
    }
    expect([...seen].sort()).toEqual([...REALM_MAPS].sort());
    expect(realmMap("capital")!.spots.filter((s) => s.service === "mundi")).toHaveLength(1);
  });
});

describe("gente da capital", () => {
  it("cerca de quarenta moradores com função, falas, rotina e aparência próprias", () => {
    expect(folk.length).toBeGreaterThanOrEqual(38);
    expect(new Set(folk.map((p) => p.id)).size).toBe(folk.length);
    expect(new Set(folk.map((p) => p.name)).size).toBe(folk.length);
    expect(Object.keys(REALM_LOOKS).sort()).toEqual(folk.map((p) => p.id).sort());
    expect(new Set(Object.values(REALM_LOOKS).map((l) => JSON.stringify(l))).size).toBe(folk.length);
    for (const p of folk) {
      expect(p.id).toMatch(/^r_[a-z]+$/);
      expect(p.role, p.id).toBeTruthy();
      expect(new Set([p.line, ...p.lines!]).size, p.id).toBeGreaterThanOrEqual(3);
      const hours = p.routine!.map((r) => r.from);
      expect(hours, p.id).toEqual([...new Set(hours)].sort((a, b) => a - b));
      expect(new Set([10, 18, 23].map((h) => key(placeAt(p, h)))).size, p.id).toBeGreaterThan(1);
    }
  });

  it("antes da primeira parada vale a última, e a hora dá a volta", () => {
    const p = folk.find((p) => p.id === "r_tadeu")!;
    expect(placeAt(p, 2)).toEqual(p.routine![1]!.at);
    expect(placeAt(p, 26)).toEqual(placeAt(p, 2));
    expect(placeAt(p, 6)).toEqual(p.routine![0]!.at);
  });

  it("na virada da hora todos andam até a nova parada", () => {
    for (const { id, map } of maps) {
      const visit = createTown(map, 12, map.spawn);
      visit.folk.forEach((w, i) => expect(gap(w.body, placeAt(map.folk[i]!, 12))).toBe(0));
      for (let n = 0; n < 60 * 60; n++) {
        stepTown(visit, 23);
        stepVisit(visit, null, 1 / 60);
      }
      visit.folk.forEach((w, i) => expect(gap(w.body, placeAt(map.folk[i]!, 23)), `${id}: ${map.folk[i]!.name}`).toBeLessThan(6));
      expect(map.folk.every((p, i) => p === realmMap(id)!.folk[i])).toBe(true);
    }
  });

  it("ninguém conta o que não sabe", () => {
    const texts = [
      ...folk.flatMap((p) => [p.role!, p.line, ...p.lines!]),
      ...maps.flatMap(({ map }) => map.spots.flatMap((s) => [s.name, s.text ?? ""])),
      ...ERRANDS.flatMap((e) => [e.title, e.text, e.reminder, e.thanks]),
    ].join("\n");
    expect(texts).not.toMatch(/sétim|mundos? anterior|outros? mundos?|refeit|recriad|recome[çc]|feito de novo|deus(es)?\b|profecia|simula|arquivista|fim do mundo/i);
  });
});

describe("serviços da capital", () => {
  it("lojas e pouso ligados a pontos, com itens que existem e sem lucro parado", () => {
    const spots = maps.flatMap(({ map }) => map.spots);
    expect(spots.filter((s) => s.service === "loja").map((s) => s.ref).sort()).toEqual(Object.keys(SHOPS).sort());
    expect(spots.filter((s) => s.service === "descanso").map((s) => s.ref)).toEqual(Object.keys(INNS));
    const ids = new Set(folk.map((p) => p.id));
    for (const inn of Object.values(INNS)) expect(ids.has(inn.keeper)).toBe(true);
    for (const [id, shop] of Object.entries(SHOPS)) {
      expect(ids.has(shop.keeper), id).toBe(true);
      expect(shop.sells.length, id).toBeGreaterThan(2);
      for (const { item, price } of shop.sells) {
        expect(itemById(item), item).toBeDefined();
        for (const other of Object.keys(SHOPS)) expect(shopOffer(other, item) ?? 0, item).toBeLessThan(price);
      }
    }
    expect(shopOffer("armazem", "couro")).toBe(1);
    expect(shopOffer("armazem", "elixir")).toBeNull();
    expect(shopOffer("nada", "couro")).toBeNull();
  });

  it("as quatro missões vão da oferta ao prêmio, uma vez só", () => {
    expect(ERRANDS).toHaveLength(4);
    for (const e of ERRANDS) {
      const realm = newRealm(1), who = folk.find((p) => p.id === e.person)!;
      expect(errandAt(realm, e.person)!.state).toBe("oferta");
      expect(completeErrand(realm, e.person)).toBeNull();
      expect(acceptErrand(realm, e.person)).toBe(true);
      expect(acceptErrand(realm, e.person)).toBe(false);
      expect(errandAt(realm, e.person)!.state).toBe("andamento");
      expect(lineOf(who, realm, 0)).toBe(e.reminder);
      expect(completeErrand(realm, e.person)).toBeNull();
      for (const [item, n] of Object.entries(e.wants.items ?? {})) { expect(itemById(item)).toBeDefined(); gain(realm, item, n + 1); }
      if (e.wants.wins) {
        expect(NODES.some((n) => n.id === e.wants.wins!.field && n.kind === "campo")).toBe(true);
        realm.fields[e.wants.wins.field] = { wins: e.wants.wins.count, conquered: false };
      }
      expect(errandAt(realm, e.person)!.state).toBe("pronta");
      expect(completeErrand(realm, e.person)).toEqual(e.reward);
      for (const item of Object.keys(e.wants.items ?? {})) expect(realm.bag[item]).toBe(1);
      for (const [item, n] of Object.entries(e.reward.items ?? {})) { expect(itemById(item)).toBeDefined(); expect(realm.bag[item]).toBe(n); }
      expect(lineOf(who, realm, 0)).toBe(e.thanks);
      expect(completeErrand(realm, e.person)).toBeNull();
    }
    expect(errandAt(newRealm(1), "r_zeca")).toBeNull();
  });

  it("as falas fazem rodízio", () => {
    const p = folk[0]!, realm = newRealm(1), all = [p.line, ...p.lines!];
    expect(all.map((_, n) => lineOf(p, realm, n))).toEqual(all);
    expect(lineOf(p, realm, all.length)).toBe(p.line);
  });
});
