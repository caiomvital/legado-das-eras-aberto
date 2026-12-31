/** A capital do reino das moedas: cinco mapas ligados, a gente que vive neles e os serviços. */
import type { PlaceMap } from "./lugares";
import { TOWNSFOLK } from "./reino/gente";
import { PLANS } from "./reino/mapas";

export { ERRANDS, INNS, itemById, SHOPS, type Errand, type Shop } from "./reino/servicos";

/** Onde a partida começa. */
export const REALM_START = "capital";
export const REALM_MAPS = Object.keys(PLANS);

const made = new Map<string, PlaceMap>();

/** Nome para mostrar ao entrar. */
export const realmName = (id: string): string | null => PLANS[id]?.name ?? null;

/** O mapa pronto, com a gente dentro; sempre o mesmo objeto. Null para ids de fora do reino. */
export function realmMap(id: string): PlaceMap | null {
  const plan = Object.hasOwn(PLANS, id) ? PLANS[id] : undefined;
  if (!plan) return null;
  let map = made.get(id);
  if (!map) made.set(id, map = { ...plan.create(), folk: TOWNSFOLK[id] ?? [] });
  return map;
}
