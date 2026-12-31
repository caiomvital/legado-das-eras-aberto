/** A ficha das cotas: um material por vez, com quem o disputa. */
import { byQuota, disputed, FULL, quotaOf, rivals } from "../../sim/quotas";
import type { Economy, EconomyContext } from "../../sim/economy";
import type { HudState } from "../hud";

/** `id` é "região/material"; sem material, começa pelo primeiro disputado. */
export function quotaCard(ctx: EconomyContext, economy: Economy, id: string): HudState["card"] {
  const [side, wanted] = id.split("/") as [string, string];
  const items = disputed(ctx, economy, Number(side));
  const item = items.includes(wanted) ? wanted : items[0];
  const base = { id, title: "Quem recebe primeiro", subtitle: side === "0" ? "Vila do Cedro" : "Vau das Pedras", follow: false, cancel: false };
  if (!item) return { ...base, rows: [["Materiais", "ninguém disputa nada por aqui ainda"]], actions: [] };
  const places = rivals(ctx, economy, Number(side), item);
  const next = items[(items.indexOf(item) + 1) % items.length]!;
  const name = (i: string) => ctx.data.items[i]!.name.toLowerCase();
  const order = byQuota(economy, places.map((p) => ({ kind: "place", id: p.id }))).map((e) => places.find((p) => p.id === e.id)!);
  return {
    ...base,
    rows: [
      ["Material", name(item)],
      ...order.map((p): [string, string] => [p.name, `cota ${quotaOf(economy, p.id, item)} de ${FULL} · tem ${economy.stock[p.id]?.[item] ?? 0} de ${p.capacity[item] ?? 0}`]),
      ["Como funciona", "cota menor guarda menos e recebe depois; zero não recebe"],
    ],
    actions: [
      ...places.map((p) => ({ id: `quota:${side}/${item}/${p.id}`, label: `${p.name}: ${quotaOf(economy, p.id, item) || "nada"}` })),
      ...(items.length > 1 ? [{ id: `quotas:${side}/${next}`, label: `Ver ${name(next)}` }] : []),
    ],
  };
}
