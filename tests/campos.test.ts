import { describe, expect, it } from "vitest";
import { chestsOf, FIELD_IDS, FIELD_MAP_IDS, FIELD_RULES, fieldMap, plantsOf, SAFE, type FieldMap } from "../src/content/campos";
import { ITEMS } from "../src/content/itens";
import { FOLK } from "../src/content/lugares";
import { NODES } from "../src/content/mundi";
import { MAP_SIZE } from "../src/content/vila";
import { bossSpot, fieldCard, fieldLevel, findNear, gather, openChest, setCalm, stepField, usedFinds, winField, winsNeeded } from "../src/sim/field";
import { isFree, type Point } from "../src/sim/grid";
import { findPath, reachableCells } from "../src/sim/path";
import { newRealm, type Realm } from "../src/sim/realm";

const maps = FIELD_MAP_IDS.map((id) => fieldMap(id)!);
const cell = (p: Point) => Math.floor(p.z) * MAP_SIZE + Math.floor(p.x);
const integers = (realm: Realm) => [realm.flags, realm.bag].every((r) => Object.values(r).every((n) => Number.isInteger(n) && n >= 0))
  && Object.values(realm.fields).every((f) => Number.isInteger(f.wins) && f.wins >= 0);

/** Ponto de grama ou de estrada para andar em círculo sobre o mesmo chão. */
const spotOn = (map: FieldMap, road: boolean): Point => {
  const i = map.ground.findIndex((g, n) => SAFE.has(g) === road && !map.grid.blocked[n]);
  return { x: (i % MAP_SIZE) + 0.5, z: Math.floor(i / MAP_SIZE) + 0.5 };
};
/** Distância entre encontros, andando `cells` células de vaivém no mesmo chão. */
function gaps(realm: Realm, id: string, cells: number, road = false, step = 0.1): number[] {
  const a = spotOn(fieldMap(id)!, road), b = { x: a.x + step, z: a.z };
  const out: number[] = [];
  let walked = 0;
  for (let n = 0; n < cells / step; n++) {
    walked += step;
    if (stepField(realm, id, n % 2 ? b : a, n % 2 ? a : b)) { out.push(walked); walked = 0; }
  }
  return out;
}
const mean = (list: number[]) => list.reduce((n, v) => n + v, 0) / list.length;

describe("campos: mapas", () => {
  it("são oito campos do mapa-múndi, com dois mapas de 32x32", () => {
    expect([...FIELD_IDS].sort()).toEqual(NODES.filter((n) => n.kind === "campo").map((n) => n.id).sort());
    for (const map of maps) {
      expect([map.grid.width, map.grid.depth, map.ground.length]).toEqual([32, 32, 1024]);
      expect(map.biome).toBe(NODES.find((n) => n.id === map.field)!.biome);
      expect(map.boss !== null, map.id).toBe(map.deep);
    }
  });

  it("tudo o que serve para algo está ao alcance de quem entra", () => {
    for (const map of maps) {
      const open = reachableCells(map.grid, map.spawn);
      expect(isFree(map.grid, map.spawn.x, map.spawn.z, 0.3), map.id).toBe(true);
      for (const s of map.spots) {
        expect(isFree(map.grid, s.access.x, s.access.z, 0.3), `${map.id} ${s.id}`).toBe(true);
        const end = findPath(map.grid, map.spawn, s.access, 0.3).at(-1) ?? map.spawn;
        expect(Math.hypot(end.x - s.access.x, end.z - s.access.z), `${map.id} ${s.id}`).toBeLessThan(0.8);
      }
      for (const p of [...map.folk.map((f) => f.at), ...map.plants.map((p) => p.at), ...(map.boss ? [map.boss] : [])]) expect(open.has(cell(p)), `${map.id} ${JSON.stringify(p)}`).toBe(true);
      for (const c of map.chests) {
        expect(map.grid.blocked[cell(c.at)]).toBe(1);
        expect([[1, 0], [-1, 0], [0, 1], [0, -1]].some(([x, z]) => open.has(cell({ x: c.at.x + x!, z: c.at.z + z! }))), c.id).toBe(true);
      }
      // Nenhum canto solto, e bastante mato para andar fora da estrada.
      expect(open.size, map.id).toBe(map.grid.blocked.filter((b) => !b).length);
      expect([...open].filter((n) => !SAFE.has(map.ground[n]!)).length, map.id).toBeGreaterThan(150);
    }
  });

  it("a estrada leva de uma saída à outra, e as passagens têm volta", () => {
    for (const map of maps) {
      const road = { ...map.grid, blocked: map.grid.blocked.map((b, n) => (b || !SAFE.has(map.ground[n]!) ? 1 : 0)) };
      // Nada tapa a estrada.
      expect(map.ground.flatMap((g, n) => (SAFE.has(g) && map.grid.blocked[n] ? [`${map.id} ${n % MAP_SIZE},${Math.floor(n / MAP_SIZE)}`] : []))).toEqual([]);
      const paved = reachableCells(road, map.spawn);
      const exits = map.spots.filter((s) => s.service === "passagem" || s.service === "mundi");
      expect(exits.map((s) => s.service).sort(), map.id).toEqual(["mundi", "passagem"]);
      for (const s of exits) expect(paved.has(cell(s.access)), `${map.id} ${s.id}`).toBe(true);
      const door = map.spots.find((s) => s.service === "passagem")!, other = fieldMap(door.to!.map)!;
      const back = other.spots.find((s) => s.service === "passagem")!;
      expect(back.to!.map).toBe(map.id);
      expect(isFree(other.grid, door.to!.at.x, door.to!.at.z, 0.3), map.id).toBe(true);
      // Chega perto da porta de volta, mas não em cima dela.
      const far = Math.hypot(back.access.x - door.to!.at.x, back.access.z - door.to!.at.z);
      expect(far).toBeGreaterThan(1.5);
      expect(far).toBeLessThan(4);
    }
  });

  it("todo mapa tem baú, colheita e placa; alguns têm gente", () => {
    for (const map of maps) {
      expect(map.chests.length, map.id).toBeGreaterThanOrEqual(2);
      expect(map.plants.length, map.id).toBeGreaterThanOrEqual(3);
      expect(map.spots.some((s) => s.service === "marco" && s.text), map.id).toBe(true);
      for (const p of map.folk) expect(FOLK).toContain(p.id);
    }
    expect(maps.filter((m) => m.folk.length).length).toBeGreaterThanOrEqual(6);
    const finds = [...chestsOf(), ...plantsOf()];
    expect(new Set(finds.map((f) => f.id)).size).toBe(finds.length);
    for (const f of finds) expect(ITEMS[f.item], f.item).toBeDefined();
  });
});

describe("campos: encontros", () => {
  it("em média a cada 14 a 18 células, nunca em menos de 6", () => {
    const list = gaps(newRealm(3), "campo_floresta", 40000);
    expect(mean(list)).toBeGreaterThan(14);
    expect(mean(list)).toBeLessThan(18);
    expect(Math.min(...list)).toBeGreaterThan(5.9);
  });

  it("a estrada quase não tem perigo, e parado não acontece nada", () => {
    expect(mean(gaps(newRealm(3), "campo_floresta", 40000, true))).toBeGreaterThan(70);
    const realm = newRealm(3), p = { x: 8.5, z: 8.5 };
    for (let n = 0; n < 5000; n++) expect(stepField(realm, "campo_neve", p, p)).toBeNull();
    // Trocar de lugar não é andar.
    expect(stepField(realm, "campo_neve", p, { x: 25, z: 25 })).toBeNull();
    expect(realm.flags).toEqual({});
  });

  it("o amuleto corta pela metade; o campo conquistado, para um terço ou nada", () => {
    ITEMS.amuleto_de_teste = { id: "amuleto_de_teste", name: "Teste", kind: "amuleto", tier: 1, effect: "encontros", power: 50, value: 1 };
    const base = mean(gaps(newRealm(5), "campo_costa", 40000));
    const charmed = newRealm(5);
    charmed.gear.amuleto = "amuleto_de_teste";
    expect(mean(gaps(charmed, "campo_costa", 60000)) / base).toBeCloseTo(2, 0);
    delete ITEMS.amuleto_de_teste;
    const done = newRealm(5);
    expect(setCalm(done, "campo_costa", true)).toBe(false);
    done.fields.campo_costa = { wins: 6, conquered: true };
    expect(mean(gaps(done, "campo_costa", 80000)) / base).toBeCloseTo(3, 0);
    expect(setCalm(done, "campo_costa", true)).toBe(true);
    expect(gaps(done, "campo_costa_2", 5000)).toEqual([]);
    setCalm(done, "campo_costa", false);
    expect(gaps(done, "campo_costa", 5000).length).toBeGreaterThan(0);
  });

  it("a mesma semente dá os mesmos encontros, com qualquer tamanho de passo", () => {
    const run = (step: number) => { const realm = newRealm(11); return [gaps(realm, "campo_pantano_2", 2000, false, step).map((g) => Math.round(g)), realm]; };
    expect(run(0.1)).toEqual(run(0.1));
    expect(run(0.1)).toEqual(run(0.25));
  });

  it("quem aparece é do bioma, e o segundo mapa é mais fundo", () => {
    for (const map of maps) {
      const realm = newRealm(7), a = spotOn(map, false), b = { x: a.x + 0.5, z: a.z };
      let group = null;
      while (!group) group = stepField(realm, map.id, a, b);
      expect(group[0]!.biomes).toContain(map.biome);
      expect(group[0]!.rank).not.toBe("chefe");
    }
    expect(fieldLevel("campo_neve_2")).toBeGreaterThan(fieldLevel("campo_neve"));
  });
});

describe("campos: conquista e achados", () => {
  it("cada campo se conquista: vitórias, chefe no segundo mapa, passagem livre", () => {
    const realm = newRealm(1);
    for (const id of FIELD_IDS) {
      const needed = winsNeeded(id);
      expect(needed).toBeGreaterThanOrEqual(4);
      expect(needed).toBeLessThanOrEqual(8);
      for (let n = 1; n <= needed; n++) {
        expect(bossSpot(realm, `${id}_2`)).toBeNull();
        // Antes da hora, dizer que era o chefe não conquista nada.
        expect(winField(realm, n % 2 ? id : `${id}_2`, n === 1)).toEqual({ wins: n, needed, bossAppeared: n === needed, conquered: false });
      }
      expect(bossSpot(realm, id)).toBeNull();
      expect(bossSpot(realm, `${id}_2`)!.creature.rank).toBe("chefe");
      expect(fieldCard(realm, id).find(([label]) => label === "Falta")![1]).toContain(bossSpot(realm, `${id}_2`)!.creature.name);
      expect(winField(realm, id)!.conquered).toBe(false);
      expect(winField(realm, `${id}_2`, true)!.conquered).toBe(true);
      expect(realm.fields[id]!.conquered).toBe(true);
      expect(realm.fields[`${id}_2`]).toBeUndefined();
      expect(bossSpot(realm, `${id}_2`)).toBeNull();
    }
    expect(FIELD_IDS.map(winsNeeded)[0]).toBe(4);
    expect(winsNeeded("campo_neve")).toBe(8);
    expect(integers(realm)).toBe(true);
  });

  it("baú rende uma vez; a planta volta depois de alguns dias", () => {
    const realm = newRealm(1);
    const chest = chestsOf("campo_planicie")[0]!, plant = plantsOf("campo_planicie")[0]!;
    expect(findNear(realm, "campo_planicie", chest.at, 0)!.id).toBe(chest.id);
    expect(openChest(realm, chest.id)).toMatchObject({ item: chest.item, n: chest.n });
    expect(openChest(realm, chest.id)).toBeNull();
    expect(realm.bag[chest.item]).toBe(chest.n);
    expect(findNear(realm, "campo_planicie", chest.at, 0)).toBeNull();
    expect(gather(realm, plant.id, 0)).toMatchObject({ item: plant.item });
    expect(gather(realm, plant.id, FIELD_RULES.regrow - 1)).toBeNull();
    expect(usedFinds(realm, "campo_planicie", 1)).toEqual(new Set([chest.id, plant.id]));
    expect(gather(realm, plant.id, FIELD_RULES.regrow)).not.toBeNull();
    expect(openChest(realm, "bau:nada")).toBeNull();
    expect(gather(realm, "planta:nada", 9)).toBeNull();
  });

  it("depois de muito andar, o estado segue em inteiros e sobrevive ao salvamento", () => {
    const realm = newRealm(9);
    for (const id of FIELD_MAP_IDS) gaps(realm, id, 300, false, 0.0731);
    for (const f of chestsOf()) openChest(realm, f.id);
    for (const f of plantsOf()) gather(realm, f.id, 12);
    expect(integers(realm)).toBe(true);
    const copy = JSON.parse(JSON.stringify(realm)) as Realm;
    expect(gaps(copy, "campo_neve", 500)).toEqual(gaps(realm, "campo_neve", 500));
  });
});
