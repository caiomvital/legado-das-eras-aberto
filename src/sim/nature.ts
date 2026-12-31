/** A personalidade do protagonista: muda com o que ele faz, nunca decide por ele. */
import type { Person } from "./person";

export type Trait = "coragem" | "bondade" | "ambicao";
export const TRAITS: Record<Trait, { name: string; high: string; low: string }> = {
  coragem: { name: "Coragem", high: "não recua fácil", low: "pensa duas vezes" },
  bondade: { name: "Bondade", high: "repara nos outros", low: "cuida de si primeiro" },
  ambicao: { name: "Ambição", high: "quer ir longe", low: "contenta-se com pouco" },
};
/** A partir daqui o traço aparece e pesa. */
export const STRONG = 30;

export const traitOf = (person: Person | undefined, trait: Trait) => person?.nature?.[trait] ?? 0;
export const isStrong = (person: Person | undefined, trait: Trait) => traitOf(person, trait) >= STRONG;

/** Quanto mais forte o traço, menos cada gesto o aumenta. */
export function shape(person: Person | undefined, trait: Trait, amount: number): void {
  if (!person) return;
  const now = traitOf(person, trait);
  const room = 1 - Math.max(0, now * Math.sign(amount)) / 100;
  const step = Math.sign(amount) * Math.max(1, Math.round(Math.abs(amount) * room));
  (person.nature ??= {})[trait] = Math.max(-100, Math.min(100, now + step));
}

export function describe(person: Person): string {
  const parts = (Object.keys(TRAITS) as Trait[]).flatMap((t) => {
    const n = traitOf(person, t);
    return n >= STRONG ? [`${TRAITS[t].name}: ${TRAITS[t].high}`] : n <= -STRONG ? [`${TRAITS[t].name}: ${TRAITS[t].low}`] : [];
  });
  return parts.join(" · ") || "ainda se formando";
}

// ---------- medos ----------

/** Cair num lugar deixa medo dele, e só dele. */
export function scare(person: Person | undefined, biome: string): void {
  if (person && !person.fears?.includes(biome)) (person.fears ??= []).push(biome);
}

/** Vencer onde se tinha medo cura o medo e dá coragem. Devolve se foi o caso. */
export function face(person: Person | undefined, biome: string): boolean {
  if (!person?.fears?.includes(biome)) return false;
  person.fears = person.fears.filter((b) => b !== biome);
  shape(person, "coragem", 8);
  return true;
}

/** Fôlego a mais ou a menos no começo da luta. */
export const nerve = (person: Person | undefined, biome: string) =>
  (isStrong(person, "coragem") ? 1 : 0) - (person?.fears?.includes(biome) ? 1 : 0);
