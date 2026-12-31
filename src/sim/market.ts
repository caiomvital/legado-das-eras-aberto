/** Vender muito no mesmo lugar derruba o preço ali; os dias o devolvem. */
import { MARKET } from "../content/mercado";
import type { Atlas } from "./expedition";

const key = (place: string | null, good: string) => `${place ?? "casa"}:${good}`;

export function glutOf(atlas: Atlas, place: string | null, good: string, day: number): number {
  const entry = atlas.glut?.[key(place, good)];
  return entry ? Math.max(0, entry.units - (day - entry.day) * MARKET.recover) : 0;
}

export const afterGlut = (price: number, atlas: Atlas, place: string | null, good: string, day: number) =>
  Math.max(Math.min(price, Math.ceil(price * MARKET.floor)), price - Math.floor(glutOf(atlas, place, good, day) / MARKET.step));

export function sold(atlas: Atlas, place: string | null, good: string, day: number): void {
  (atlas.glut ??= {})[key(place, good)] = { units: glutOf(atlas, place, good, day) + 1, day };
}
