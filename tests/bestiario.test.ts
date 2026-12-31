import { BARTER_GOODS } from "../src/content/itens-escambo";
import { describe, expect, it } from "vitest";
import { BALANCE, BESTIARY, bossOf, creatureOf, creaturesOf, heroAt, PALETTES, rollGroup } from "../src/content/bestiario";
import { BIOMES, type Body, type Creature } from "../src/content/criaturas";
import { ITEMS } from "../src/content/itens";
import { nextRandom, type Rng } from "../src/sim/rng";

const BODIES: Record<Body, true> = {
  gosma: true, lobo: true, javali: true, ave: true, morcego: true, serpente: true, aranha: true, besouro: true, sapo: true, caranguejo: true,
  planta: true, cogumelo: true, golem: true, espirito: true, lagarto: true, felino: true, peixe: true, humanoide: true, touro: true, escorpiao: true,
};
const mean = (values: number[]) => values.reduce((a, b) => a + b, 0) / values.length;
const between = (rng: Rng, [min, max]: [number, number]) => min + Math.floor(nextRandom(rng) * (max - min + 1));

/** Parte da vida perdida pelo herói de referência, que só ataca e bate primeiro. */
function lossAgainst(c: Creature, rng: Rng): number {
  const hero = heroAt(c.level);
  const foes = Array.from({ length: between(rng, c.group) }, () => c.hp);
  const total = c.moves.reduce((sum, m) => sum + m.weight, 0);
  let taken = 0;
  while (foes.length) {
    foes[0]! -= Math.max(1, hero.damage - 2 + nextRandom(rng) * 4 - c.guard);
    if (foes[0]! <= 0) foes.shift();
    for (let n = 0; n < foes.length; n++) {
      let ticket = nextRandom(rng) * total;
      const used = c.moves.find((m) => (ticket -= m.weight) < 0)!;
      taken += between(rng, c.damage) * used.power;
    }
  }
  return taken / hero.hp;
}
const meanLoss = (c: Creature) => {
  const rng = { state: 7 };
  return mean(Array.from({ length: 600 }, () => lossAgainst(c, rng)));
};

describe("bestiário", () => {
  it("tem ids, nomes e desenhos únicos, com dados válidos", () => {
    expect(BESTIARY.length).toBeGreaterThanOrEqual(56);
    for (const key of [(c: Creature) => c.id, (c: Creature) => c.name, (c: Creature) => `${c.body} ${c.palette} ${c.size}`]) {
      expect(new Set(BESTIARY.map(key)).size).toBe(BESTIARY.length);
    }
    expect(PALETTES.length).toBeLessThanOrEqual(14);
    expect(new Set(BESTIARY.map((c) => c.palette))).toEqual(new Set(PALETTES));
    for (const c of BESTIARY) {
      expect(creatureOf(c.id)).toBe(c);
      expect(c.level, c.id).toBeGreaterThanOrEqual(1);
      expect(c.level, c.id).toBeLessThanOrEqual(20);
      expect(c.damage[0], c.id).toBeLessThan(c.damage[1]);
      for (const n of [c.hp, c.xp, c.damage[0], c.speed]) expect(n > 0 && Number.isInteger(n), c.id).toBe(true);
      expect(c.moves.length >= 1 && c.moves.length <= 4, c.id).toBe(true);
      expect(c.moves.some((m) => m.power > 0), c.id).toBe(true);
      expect(new Set(c.moves.map((m) => m.name)).size, c.id).toBe(c.moves.length);
      if (c.weak) expect(c.weak, c.id).not.toBe(c.resists);
      expect(c.note, c.id).not.toMatch(/sétim|mundos? anterior|outro mundo|refeito|profecia/i);
    }
    expect(creatureOf("ninguem")).toBeUndefined();
  });

  it("solta só itens que existem e cobre todos os materiais", () => {
    const dropped = new Set<string>();
    for (const c of BESTIARY) {
      for (const d of c.drops) {
        const item = ITEMS[d.item];
        expect(item, `${c.id}: ${d.item}`).toBeDefined();
        expect(d.chance > 0 && d.chance <= 1, c.id).toBe(true);
        if (item!.tier === 3 && c.rank !== "chefe") expect(d.chance, c.id).toBeLessThanOrEqual(c.rank ? 0.3 : 0.06);
        dropped.add(d.item);
      }
    }
    for (const item of Object.values(ITEMS)) if (item.kind === "material" && !BARTER_GOODS.includes(item.id)) expect(dropped.has(item.id), item.id).toBe(true);
  });

  it("cobre biomas, corpos, raros e chefes", () => {
    for (const biome of BIOMES) {
      const here = BESTIARY.filter((c) => c.biomes.includes(biome));
      expect(here.length, biome).toBeGreaterThanOrEqual(7);
      expect(here.filter((c) => c.rank === "chefe"), biome).toEqual([bossOf(biome)]);
      expect(here.some((c) => c.rank === "raro"), biome).toBe(true);
      expect(Math.max(...here.map((c) => c.level)), biome).toBe(bossOf(biome).level);
    }
    for (const body of Object.keys(BODIES)) {
      const n = BESTIARY.filter((c) => c.body === body).length;
      expect(n >= 2 && n <= 5, `${body}: ${n}`).toBe(true);
    }
    const first = (biome: (typeof BIOMES)[number]) => Math.min(...BESTIARY.filter((c) => c.biomes.includes(biome)).map((c) => c.level));
    expect([first("planicie"), first("floresta")]).toEqual([1, 1]);
    expect(Math.max(...BIOMES.map(first))).toBe(first("neve"));
  });

  it("sorteia igual pela semente, respeita o grupo e nunca traz chefe", () => {
    const run = (seed: number) => {
      const rng = { state: seed };
      return Array.from({ length: 40 }, () => rollGroup(rng, "montanha", 11).map((c) => c.id));
    };
    expect(run(5)).toEqual(run(5));
    expect(run(5)).not.toEqual(run(6));
    const rng = { state: 99 };
    let rare = 0;
    let rolls = 0;
    for (const biome of BIOMES) {
      for (let level = 1; level <= 20; level++) {
        expect(creaturesOf(biome, level).some((c) => !c.rank), `${biome} ${level}`).toBe(true);
        for (let n = 0; n < 50; n++) {
          const group = rollGroup(rng, biome, level);
          const c = group[0]!;
          expect(group.every((o) => o === c) && c.biomes.includes(biome) && c.rank !== "chefe").toBe(true);
          expect(group.length >= c.group[0] && group.length <= c.group[1], c.id).toBe(true);
          rolls++;
          if (c.rank) rare++;
        }
      }
    }
    expect(rare).toBeGreaterThan(0);
    expect(rare / rolls).toBeLessThan(0.08);
  });

  it("vida, dano e experiência do encontro crescem com o nível", () => {
    const bands = [[1, 5], [6, 10], [11, 15], [16, 20]].map(([from, to]) => BESTIARY.filter((c) => !c.rank && c.level >= from! && c.level <= to!));
    const bosses = BIOMES.map(bossOf).sort((a, b) => a.level - b.level);
    const size = (c: Creature) => mean(c.group);
    for (const value of [(c: Creature) => c.hp * size(c), (c: Creature) => c.xp * size(c)]) {
      const steps = bands.map((b) => mean(b.map(value)));
      for (let n = 1; n < steps.length; n++) expect(steps[n]!).toBeGreaterThan(steps[n - 1]!);
    }
    // O dano por golpe só se compara entre grupos do mesmo tamanho.
    for (const count of [1, 1.5]) {
      const steps = bands.map((b) => b.filter((c) => size(c) === count).map((c) => mean(c.damage))).filter((v) => v.length).map(mean);
      expect(steps.length).toBeGreaterThanOrEqual(3);
      for (let n = 1; n < steps.length; n++) expect(steps[n]!).toBeGreaterThan(steps[n - 1]!);
    }
    for (let n = 1; n < bosses.length; n++) {
      expect(bosses[n]!.hp).toBeGreaterThan(bosses[n - 1]!.hp);
      expect(bosses[n]!.xp).toBeGreaterThan(bosses[n - 1]!.xp);
    }
  });

  it("um encontro do nível custa um terço da vida, e o chefe exige preparo", () => {
    for (const c of BESTIARY) {
      const loss = meanLoss(c);
      const label = `${c.id}: ${loss.toFixed(2)}`;
      if (c.rank === "chefe") expect(loss, label).toBeGreaterThan(1);
      else if (c.rank === "raro") expect(loss > 0.35 && loss < 0.7, label).toBe(true);
      else expect(loss > 0.22 && loss < 0.43, label).toBe(true);
    }
    expect(BALANCE.loss.comum).toBeLessThan(BALANCE.loss.raro);
  });
});
