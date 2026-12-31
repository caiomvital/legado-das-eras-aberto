import { describe, expect, it } from "vitest";
import { arrivalFrames, cleanName, LOOK_PARTS, NAME_IDEAS, NAME_MAX, ORIGINS, originNote, PART_IDS, readOptions, STARTS } from "../src/content/abertura";
import { LOOKS } from "../src/view/appearance";
import { DEFAULT_LOOK, lookOf, readLook, swatch, toLook, wearLook, writeLook } from "../src/view/hero-look";

const HERO = structuredClone(LOOKS["heroi"]!);

describe("aparência do herói", () => {
  it("sem marcas é o herói de sempre", () => {
    expect(lookOf({})).toEqual(HERO);
    expect(lookOf(undefined)).toEqual(HERO);
    expect(toLook(DEFAULT_LOOK)).toEqual(HERO);
  });

  it("toda opção vai e volta das marcas como inteiro não negativo", () => {
    for (const part of PART_IDS) {
      LOOK_PARTS[part].options.forEach((_, n) => {
        const choice = { ...DEFAULT_LOOK, [part]: n };
        const flags: Record<string, number> = { outra: 3 };
        writeLook(flags, choice);
        expect(Object.values(flags).every((v) => Number.isInteger(v) && v >= 0)).toBe(true);
        expect(readLook(JSON.parse(JSON.stringify(flags)))).toEqual(choice);
        expect(flags["outra"]).toBe(3);
        const look = lookOf(flags);
        for (const color of [look.hair, look.tunic, look.pants, look.scarf, look.hatColor]) if (color) expect(color).toMatch(/^#[0-9a-f]{6}$/);
        expect(!!look.hat).toBe(!!look.hatColor);
      });
      const looks = LOOK_PARTS[part].options.map((_, n) => JSON.stringify(toLook({ ...DEFAULT_LOOK, [part]: n })));
      expect(new Set(looks).size, part).toBe(looks.length);
    }
  });

  it("marca estragada volta ao padrão", () => {
    for (const bad of [-1, 99, 1.5, NaN]) {
      expect(lookOf({ "visual:cabelo": bad, "visual:chapeu": bad })).toEqual(HERO);
      const flags = {};
      writeLook(flags, { ...DEFAULT_LOOK, tunic: bad });
      expect(readLook(flags)).toEqual(DEFAULT_LOOK);
    }
    expect(swatch("hat", 0)).toBeNull();
  });

  it("veste e desveste sem deixar sobras", () => {
    const same = LOOKS["heroi"];
    const flags = {};
    writeLook(flags, { hair: 1, tunic: 2, pants: 3, hat: 3, scarf: 1 });
    wearLook(flags);
    expect(LOOKS["heroi"]).toBe(same);
    expect(LOOKS["heroi"]).toEqual(lookOf(flags));
    expect(LOOKS["heroi"]!.scarf).toBeUndefined();
    wearLook({});
    expect(LOOKS["heroi"]).toEqual(HERO);
  });
});

describe("nome", () => {
  it("tem limite, sem símbolos nem espaços sobrando", () => {
    expect(cleanName("  Ana   Júlia ")).toBe("Ana Júlia");
    expect(cleanName("Ana ", true)).toBe("Ana ");
    expect(cleanName("<b>Zé</b>&\n")).toBe("bZéb");
    expect(cleanName("D'Ávila-Sá")).toBe("D'Ávila-Sá");
    expect(cleanName("   ")).toBe("");
    expect([...cleanName("á".repeat(40))]).toHaveLength(NAME_MAX);
    for (const name of NAME_IDEAS) expect(cleanName(name)).toBe(name);
    expect(new Set(NAME_IDEAS).size).toBe(NAME_IDEAS.length);
  });
});

describe("textos da abertura", () => {
  const forbidden = /s[ée]tim|tentativa|mundos?\b|refeit|de novo|outra vez|destin|profec|escolhid|lenda|er(a|as) (passad|anterior)|desperta/i;

  it("cada lugar e origem tem seus quadros, curtos e sem o segredo", () => {
    for (const { id } of STARTS) {
      const reasons = new Set<string>();
      for (const origin of ORIGINS) {
        const frames = arrivalFrames(id, origin.id, "Sol");
        expect(frames.length).toBeGreaterThanOrEqual(3);
        expect(frames.length).toBeLessThanOrEqual(5);
        for (const { text } of frames) {
          expect(text).not.toMatch(forbidden);
          expect(text.length).toBeLessThanOrEqual(190);
        }
        expect(frames.some((f) => f.text.includes("Sol"))).toBe(true);
        reasons.add(frames[1]!.text);
      }
      expect(reasons.size).toBe(ORIGINS.length);
    }
    for (const s of STARTS) expect(s.name + s.note).not.toMatch(forbidden);
  });

  it("a origem mostra o que traz", () => {
    expect(originNote(ORIGINS[0]!)).toBe("Força +10 · Ferraria +20 · 5 moedas");
    expect(STARTS[0]!.id).toBe("capital");
  });
});

describe("opções", () => {
  it("aceita o gravado e ignora o estragado", () => {
    const base = { invincible: false, reduced: true, relief: false };
    expect(readOptions(null, base)).toEqual(base);
    expect(readOptions("{quebrado", base)).toEqual(base);
    expect(readOptions('{"invincible":true,"reduced":"sim"}', base)).toEqual({ invincible: true, reduced: true, relief: false });
    expect(readOptions('{"invincible":true,"reduced":false}', base)).toEqual({ invincible: true, reduced: false, relief: false });
  });
});
