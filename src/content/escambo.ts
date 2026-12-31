/** A capital do reino sem moeda: mapas, gente, trocas e história. */
import { folkOf } from "./escambo/gente";
import { COINLESS_PLANS } from "./escambo/mapas";
import type { Ending } from "./escambo/trocas";
import type { PlaceMap } from "./lugares";

export { STORY, type Choice, type StoryStep } from "./escambo/historia";
export * from "./escambo/trocas";

export const COINLESS_MAPS = Object.keys(COINLESS_PLANS);

const made = new Map<string, PlaceMap>();

/** Nome para mostrar ao entrar. */
export const coinlessName = (id: string): string | null => (Object.hasOwn(COINLESS_PLANS, id) ? COINLESS_PLANS[id]!.name : null);

/** O mapa pronto, com a gente dentro. Muda depois da assembleia; o mesmo desfecho devolve o mesmo objeto. */
export function coinlessMap(id: string, ending: Ending | null = null): PlaceMap | null {
  if (!Object.hasOwn(COINLESS_PLANS, id)) return null;
  const key = `${id}:${ending ?? ""}`;
  let map = made.get(key);
  if (!map) made.set(key, map = { ...COINLESS_PLANS[id]!.create(ending), folk: folkOf(id, ending) });
  return map;
}
