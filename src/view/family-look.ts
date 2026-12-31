/** Quem nasceu na vila, ou trocou de lugar com o herói, leva um rosto coerente. */
import type { Economy } from "../sim/economy";
import { HERO_ACCOUNT } from "../sim/economy";
import { LOOKS, type Look } from "./appearance";
import { lookOf } from "./hero-look";

/** O rosto com que cada um começa, antes de qualquer troca. */
const BASE: Record<string, Look> = Object.fromEntries(Object.entries(LOOKS).map(([id, look]) => [id, { ...look }]));

export function dressFamily(state: Economy): void {
  // O herói da criação continua sendo o das marcas do salvamento, vista quem vestir.
  const first = lookOf(state.realm?.flags);
  const base = (id: string): Look => (id === HERO_ACCOUNT ? first : BASE[id]!);
  /** Roupa de um, cabelo de quem ele puxou. */
  const face = (id: string): Look => {
    const hair = state.hair?.[id];
    return { ...base(state.wears?.[id] ?? id), ...(hair && { hair: base(hair).hair }) };
  };
  for (const id of Object.keys(BASE)) if (id !== HERO_ACCOUNT) LOOKS[id] = face(id);
  // O objeto do herói é partilhado por cena, retratos e batalha: muda por dentro.
  const hero = LOOKS[HERO_ACCOUNT]!;
  for (const key of Object.keys(hero)) delete hero[key as keyof Look];
  Object.assign(hero, face(HERO_ACCOUNT));
}
