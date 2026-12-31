/** A história de cada peça que o herói veste: de onde veio e o que já fez. */
import { ITEMS } from "../content/itens";
import type { Battle } from "./battle";
import type { Realm } from "./realm";

export interface Tale { day: number; from: string; wins: number; foes: string[] }

/** Vitórias até a peça ficar melhor na mão de quem a usa. Provisório. */
export const DEEDS = { steps: [20, 60], foes: 5 };

/** Quanto o costume soma ao poder da arma e da armadura. */
export const mastery = (realm: Realm, item: string | undefined): number => {
  const wins = (item && realm.tales?.[item]?.wins) || 0;
  return DEEDS.steps.filter((n) => wins >= n).length;
};

/** Depois de uma vitória, cada peça vestida lembra o lugar e quem caiu de importante. */
export function recordDeeds(realm: Realm, battle: Battle, day: number, place: string): void {
  if (battle.outcome !== "vitoria") return;
  const names = battle.foes.filter((f) => f.creature.rank).map((f) => f.creature.name);
  for (const item of Object.values(realm.gear)) {
    if (!item) continue;
    const tale = ((realm.tales ??= {})[item] ??= { day, from: place, wins: 0, foes: [] });
    tale.wins++;
    tale.foes = [...new Set([...tale.foes, ...names])].slice(-DEEDS.foes);
  }
}

/** O que se conta da peça; null se ainda não há nada. */
export function storyOf(realm: Realm, id: string): string | null {
  const tale = realm.tales?.[id];
  const parts = [ITEMS[id]?.story];
  if (tale) {
    parts.push(`Com você desde o dia ${tale.day}, em ${tale.from}: ${tale.wins} vitória${tale.wins > 1 ? "s" : ""}.`);
    if (tale.foes.length) parts.push(`Derrubou ${tale.foes.join(", ")}.`);
  }
  return parts.filter(Boolean).join(" ") || null;
}
