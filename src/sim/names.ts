/** O nome de um morador hoje: partidas com herdeiros trocam alguns. */
import type { Economy, EconomyContext } from "./economy";
import type { World } from "./world";

export const nameIn = (ctx: EconomyContext, state: Economy, id: string) =>
  state.names?.[id] ?? ctx.data.workers.find((w) => w.id === id)?.name ?? id;

/** O primeiro nome da lista, a partir de `from`, que ninguém vivo na vila usa. */
export function freshName(ctx: EconomyContext, state: Economy, world: World, list: string[], from: number): string {
  const used = new Set([
    ...(state.person ? [state.person.name] : []),
    ...world.villagers.filter((v) => !v.away).map((v) => nameIn(ctx, state, v.id)),
    ...(state.children ?? []).filter((c) => !c.left).map((c) => c.name),
  ]);
  const order = list.map((_, i) => list[(from + i) % list.length]!);
  return order.find((n) => !used.has(n)) ?? `${order[0]!} ${["II", "III", "IV", "V"].find((n) => !used.has(`${order[0]!} ${n}`)) ?? "VI"}`;
}
