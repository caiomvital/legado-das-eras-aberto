/**
 * Cotas de material: quem recebe primeiro o que falta. Cada estabelecimento tem
 * de 0 a 5 por material; 5 é o que sempre foi. A ideia vem de Knights and Merchants.
 */
import { isDormant, recipesOf, type Economy, type EconomyContext, type PlaceDef } from "./economy";
import { sideOf } from "./grid";

export const FULL = 5;

export const quotaOf = (state: Economy, place: string, item: string): number => state.quotas?.[`${place}/${item}`] ?? FULL;

/** Até quanto a casa enche o estoque deste material. */
export const allowed = (state: Economy, place: PlaceDef, item: string): number =>
  Math.ceil(((place.capacity[item] ?? 0) * quotaOf(state, place.id, item)) / FULL);

/** Quem disputa um material na região. */
export const rivals = (ctx: EconomyContext, state: Economy, side: number, item: string): PlaceDef[] =>
  ctx.data.places.filter((p) => !p.own && !p.trade && sideOf(ctx.grid, p.access) === side && !isDormant(state, p) && recipesOf(ctx.data, p).some((r) => item in r.inputs));

/** Materiais com mais de um interessado: só neles a cota decide algo. */
export const disputed = (ctx: EconomyContext, state: Economy, side: number): string[] =>
  Object.keys(ctx.data.items).filter((item) => rivals(ctx, state, side, item).length > 1);

/** Baixa um ponto; depois do zero, volta ao máximo. */
export function turnQuota(state: Economy, place: string, item: string): void {
  const next = (quotaOf(state, place, item) + FULL) % (FULL + 1);
  const quotas = (state.quotas ??= {});
  if (next === FULL) delete quotas[`${place}/${item}`];
  else quotas[`${place}/${item}`] = next;
}

/** Quem tem cota maior é abastecido antes. Sem cotas mexidas, a ordem não muda. */
export function byQuota(state: Economy, ends: { kind: string; id: string }[]): typeof ends {
  const quotas = state.quotas;
  if (!quotas || !Object.keys(quotas).length) return ends;
  const lowest = (id: string) => Math.min(FULL, ...Object.entries(quotas).flatMap(([key, n]) => (key.startsWith(`${id}/`) ? [n] : [])));
  return [...ends].sort((a, b) => lowest(b.id) - lowest(a.id));
}

export const quotasValid = (state: Economy, places: string[], items: Set<string>): boolean =>
  Object.entries(state.quotas ?? {}).every(([key, n]) => {
    const [place, item] = key.split("/");
    return places.includes(place!) && items.has(item!) && Number.isInteger(n) && n >= 0 && n < FULL;
  });
