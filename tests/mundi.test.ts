import { describe, expect, it } from "vitest";
import { COIN, COINLESS, NODES, PLANE, START, TRAILS } from "../src/content/mundi";
import { canEnter, height, hereOf, hoursText, landNodes, nodeOfMap, placeLands, reachable, routeTo, statusOf, terrainAt, trailPoints, tripTo } from "../src/sim/mundi";
import { generate } from "../src/sim/atlas";
import { landsOf, newAtlas, portOf } from "../src/sim/expedition";
import { newRealm, type Realm } from "../src/sim/realm";
import { isles } from "../src/sim/sea";

const FIELDS = NODES.filter((n) => n.kind === "campo").map((n) => n.id);
const realmWith = (...ids: string[]): Realm => ({ ...newRealm(1), fields: Object.fromEntries(ids.map((id) => [id, { wins: 3, conquered: true }])) });
const far = (a: { x: number; z: number }, b: { x: number; z: number }) => Math.hypot(a.x - b.x, a.z - b.z);
const SEEDS = Array.from({ length: 25 }, (_, i) => i * 7919 + 1);

describe("mapa-múndi: caminhos", () => {
  it("tem os lugares combinados, com campo em cada bioma", () => {
    const ids = NODES.map((n) => n.id);
    for (const id of ["capital", "cedro", "vau", "semmoeda"]) expect(ids).toContain(id);
    for (const biome of ["planicie", "floresta", "costa", "pantano", "caverna", "montanha", "deserto", "neve"]) {
      expect(NODES.find((n) => n.id === `campo_${biome}`)?.biome).toBe(biome);
    }
    for (const t of TRAILS) expect(ids).toEqual(expect.arrayContaining([t.a, t.b]));
    // Os nomes saem de um lugar só.
    expect(NODES.find((n) => n.id === "semmoeda")!.name).toBe(COINLESS.capital);
    expect(NODES.find((n) => n.id === "capital")!.name).toBe(COIN.capital);
  });

  it("no começo a vila, o vau e a capital são livres, e nada além do primeiro campo", () => {
    const realm = newRealm(1);
    const open = reachable(realm, START);
    expect([...open].sort()).toEqual(["campo_costa", "campo_floresta", "campo_planicie", "cedro", "vau"]);
    expect(routeTo(realm, "capital", "cedro")).toEqual({ path: ["capital", "cedro"], hours: 6 });
    expect(canEnter(realm, "campo_planicie")).toBeNull();
    expect(canEnter(realm, "campo_pantano")).toBe("Caminho fechado. Antes, conquiste: Campos do Trigo-Bravo");
    expect(canEnter(realm, "semmoeda")).toMatch(/conquiste/);
    expect(canEnter(realm, "nada")).toMatch(/não está/);
  });

  it("em qualquer combinação, nenhum caminho atravessa campo por conquistar", () => {
    for (let mask = 0; mask < 1 << FIELDS.length; mask++) {
      const won = FIELDS.filter((_, i) => mask & (1 << i));
      const realm = realmWith(...won);
      const open = reachable(realm, START);
      for (const id of open) {
        const route = routeTo(realm, START, id)!;
        for (const step of route.path.slice(1, -1)) expect(!FIELDS.includes(step) || won.includes(step), `${step} em ${id}`).toBe(true);
        expect(canEnter(realm, id, START)).toBeNull();
      }
      for (const n of NODES) if (n.id !== START && !open.has(n.id)) expect(canEnter(realm, n.id, START)).toMatch(/conquiste/);
    }
  });

  it("de dentro de um campo fechado só se volta", () => {
    const realm = newRealm(1);
    realm.at = "campo_planicie";
    expect(canEnter(realm, "campo_caverna")).toMatch(/Trigo-Bravo/);
    expect(canEnter(realm, "campo_pantano")).toMatch(/Trigo-Bravo/);
    expect(routeTo(realm, "campo_planicie", "vau")!.path).toEqual(["campo_planicie", "capital", "cedro", "vau"]);
    realm.fields["campo_planicie"] = { wins: 3, conquered: true };
    expect(canEnter(realm, "campo_pantano")).toBeNull();
  });

  it("conquistados os campos, chega-se a tudo, de qualquer lugar", () => {
    const realm = realmWith(...FIELDS);
    for (const n of NODES) expect(reachable(realm, n.id).size).toBe(NODES.length - 1);
    const route = routeTo(realm, START, "semmoeda")!;
    expect(route.path.filter((id) => FIELDS.includes(id)).length).toBeGreaterThanOrEqual(3);
    // O caminho escolhido é o mais curto e as trilhas não passam de dois dias.
    expect(route.hours).toBe(4 + 10 + 24 + 30);
    for (const t of TRAILS) expect(t.hours).toBeLessThanOrEqual(48);
  });

  it("liga cada mapa ao seu lugar", () => {
    expect(nodeOfMap("capital")).toBe("capital");
    expect(nodeOfMap("capital_feira")).toBe("capital");
    expect(nodeOfMap("campo_neve_2")).toBe("campo_neve");
    expect(nodeOfMap("capitalista")).toBeNull();
    expect(hereOf(newRealm(1), undefined, "vau")).toBe("vau");
    expect(hoursText(30)).toBe("1 dia e 6 horas");
    expect(hoursText(48)).toBe("2 dias");
  });
});

describe("mapa-múndi: papel", () => {
  it("lugares e trilhas ficam em terra, no seu terreno, sem se encostar", () => {
    for (const n of NODES) {
      expect(height(n.x, n.z), n.id).toBeGreaterThan(0.02);
      for (const o of NODES) if (o !== n) expect(far(n, o), `${n.id} ${o.id}`).toBeGreaterThan(12);
    }
    for (const [id, terrain] of [["campo_floresta", "floresta"], ["campo_montanha", "montanha"], ["campo_pantano", "pantano"], ["campo_deserto", "deserto"], ["campo_neve", "neve"], ["capital", "planicie"]] as const) {
      const n = NODES.find((m) => m.id === id)!;
      expect(terrainAt(n.x, n.z), id).toBe(terrain);
    }
    for (const t of TRAILS) for (const p of trailPoints(t)) expect(height(p.x, p.z), `${t.a} ${t.b} ${p.x.toFixed()},${p.z.toFixed()}`).toBeGreaterThan(0);
  });

  it("os lugares da semente não se sobrepõem e repetem sempre a mesma posição", () => {
    for (const seed of SEEDS) {
      // Com as ilhas do mar junto, como o jogo faz.
      const lands = [...generate(seed).lands, ...isles(seed).map((i) => ({ id: i.id, name: i.name, kind: "ilha" as const, days: i.days + 3 }))];
      const placed = placeLands(lands);
      expect(placeLands([...lands].reverse())).toEqual(placed);
      for (const p of placed) {
        const land = lands.find((l) => l.id === p.id)!;
        expect(p.x > 0 && p.x < PLANE.w && p.z > 0 && p.z < PLANE.d).toBe(true);
        expect(height(p.x, p.z) > 0, `${seed} ${land.kind}`).toBe(land.kind !== "ilha");
        for (const o of [...NODES, ...placed]) if (o.id !== p.id) expect(far(p, o), `${seed} ${p.id} ${o.id}`).toBeGreaterThanOrEqual(10);
      }
    }
  });

  it("só aparece o que o herói conhece, como ele acredita, e no mesmo ponto", () => {
    const atlas = newAtlas(42);
    expect(landNodes(atlas)).toEqual([]);
    const lands = landsOf(atlas);
    const know = (i: number, kind = lands[i]!.kind) => (atlas.known[lands[i]!.id] = { kind, days: lands[i]!.days, source: "mapa antigo", day: 1 });
    know(3, "cidade");
    const [ruin] = landNodes(atlas);
    expect(ruin!.kind).toBe("cidade");
    for (let i = 0; i < lands.length; i++) if (i !== 3) know(i);
    const all = landNodes(atlas);
    expect(all).toHaveLength(lands.length);
    expect(all.find((n) => n.id === ruin!.id)).toEqual(ruin);
  });

  it("para os lugares da semente vale a viagem da vila", () => {
    const atlas = newAtlas(42);
    const realm = newRealm(1);
    for (const l of landsOf(atlas)) atlas.known[l.id] = { kind: l.kind, days: l.days, source: "mapa antigo", day: 1 };
    const city = landsOf(atlas).find((l) => l.kind === "cidade")!;
    const isle = landsOf(atlas).find((l) => l.kind === "ilha")!;
    expect(tripTo({ realm, atlas, here: "cedro" }, city.id)).toEqual({ hours: city.days * 24, reason: null, path: [] });
    expect(tripTo({ realm, atlas, here: "capital" }, city.id).reason).toMatch(/Vila do Cedro/);
    expect(tripTo({ realm, atlas, here: "cedro" }, isle.id).reason).toMatch(/porto/);
    atlas.known[portOf(atlas)]!.visited = true;
    expect(tripTo({ realm, atlas, here: "cedro" }, isle.id).reason).toBeNull();
    atlas.at = city.id;
    const here = hereOf(realm, atlas);
    expect(here).toBe(city.id);
    expect(tripTo({ realm, atlas, here }, "cedro").reason).toBeNull();
    expect(tripTo({ realm, atlas, here }, "capital").reason).toMatch(/volte/);
    expect(statusOf({ realm, atlas, here }, "campo_neve")).toBe("bloqueado");
    expect(statusOf({ realm, atlas, here }, city.id)).toBe("aqui");
  });
});
