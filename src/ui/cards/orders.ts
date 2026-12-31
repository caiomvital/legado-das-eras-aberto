/** As fichas das organizações da vila e do reino. */
import { CROWN, ORDERS, type Form, type OrderKind } from "../../content/ordens";
import { generate } from "../../sim/atlas";
import { timeOfDay } from "../../sim/clock";
import { claims, strengths } from "../../sim/crown";
import { HERO_ACCOUNT, type Economy, type EconomyContext } from "../../sim/economy";
import { balanceOf } from "../../sim/money";
import { nameIn } from "../../sim/names";
import { foundError, hasSeat, orderOf, ordersOf } from "../../sim/orders";
import type { World } from "../../sim/world";
import type { HudState } from "../hud";

type Card = NonNullable<HudState["card"]>;
type Row = [string, string];
const DUES = ["sem contribuição", "1 moeda por semana", "2 moedas por semana"];

export function ordersCard(ctx: EconomyContext, economy: Economy, world: World, shown?: string): Card {
  const name = (id: string) => (id === HERO_ACCOUNT ? "você" : nameIn(ctx, economy, id));
  const base = { id: "organizacoes", follow: false, cancel: false };
  const order = ordersOf(economy).find((o) => o.id === shown), mine = orderOf(economy, HERO_ACCOUNT);
  if (order) {
    const { day } = timeOfDay(world.tick), kind = ORDERS.kinds[order.kind], led = order.leader === HERO_ACCOUNT;
    const rows: Row[] = [
      ["Fundação", `${order.founder}, no dia ${order.day} · ${day - order.day} dia(s) de vida`],
      ["Liderança", `${name(order.leader)}${order.past.length ? ` · antes: ${order.past.join(", ")}` : ""}`],
      ["Sócios", order.members.map(name).join(", ")],
      ["Caixa", `${balanceOf(economy.money, order.id)} moedas · ${DUES[order.dues]}`],
      ["Entrada", order.open ? "aberta a todos" : "só para quem tem amigo lá dentro"],
      ["Sede", hasSeat(order) ? "pronta" : `${order.seat} de ${ORDERS.seat.amount} tábuas`],
      ["Para que serve", kind.what],
    ];
    const act = (id: string, label: string) => ({ id: `order:${id}`, label });
    return {
      ...base, title: order.name, subtitle: kind.name, rows, bars: [["Sede", Math.round((100 * Math.min(order.seat, ORDERS.seat.amount)) / ORDERS.seat.amount)]],
      ...(order.leader !== HERO_ACCOUNT ? { face: order.leader } : {}),
      actions: [
        ...(mine === order ? [act("doar", `Doar ${ORDERS.gift} moedas`), ...(led ? [act("porta", order.open ? "Exigir um amigo para entrar" : "Abrir a todos"), act("taxa", "Mudar a contribuição")] : []), act("sair", "Sair")] : mine ? [] : [{ id: `joinorder:${order.id}`, label: "Pedir para entrar" }]),
        { id: "orders:x", label: "Voltar" },
      ],
    };
  }
  const problem = foundError(ctx, economy, world);
  return {
    ...base, title: "Organizações", subtitle: "da Vila do Cedro",
    rows: [
      ...(ordersOf(economy).length ? ordersOf(economy).map((o): Row => [o.name, `${ORDERS.kinds[o.kind].name.toLowerCase()} com ${o.members.length} sócio(s) · liderança de ${name(o.leader)}`]) : [["Nenhuma ainda", "Amigos podem se juntar a qualquer momento, com ou sem você"] as Row]),
      ...(economy.fallenOrders?.length ? [["Já acabaram", economy.fallenOrders.join(", ")] as Row] : []),
      ["Fundar", problem ?? `${ORDERS.founding} moedas para o caixa, e seus amigos entram com você`],
    ],
    actions: [
      ...ordersOf(economy).map((o) => ({ id: `orders:${o.id}`, label: `Ver ${o.name}` })),
      ...(problem ? [] : (Object.entries(ORDERS.kinds) as [OrderKind, { name: string; what: string }][]).map(([id, k]) => ({ id: `foundorder:${id}`, label: `Fundar uma ${k.name.toLowerCase()} (${k.what})` }))),
      { id: "life:x", label: "Voltar" },
    ],
  };
}

export function crownCard(ctx: EconomyContext, economy: Economy, world: World): Card {
  const { crown } = economy, { day } = timeOfDay(world.tick);
  const base = { id: "reino", follow: false, cancel: false };
  const forms = Object.entries(CROWN.forms) as [Form, (typeof CROWN.forms)[Form]][];
  if (!crown) {
    const list = claims(ctx, economy), ready = list.every(([, ok]) => ok);
    return {
      ...base, title: "Virar um reino", subtitle: "o que a vila precisa ter", rows: list.map(([what, ok]): Row => [ok ? "✓ Pronto" : "Falta", what]),
      actions: [...(ready ? forms.map(([id, f]) => ({ id: `proclaim:${id}`, label: `Fundar com ${f.name.toLowerCase()} (${f.what})` })) : []), { id: "life:x", label: "Voltar" }],
    };
  }
  const atlas = economy.atlas!, names = new Map(generate(atlas.seed).lands.map((l) => [l.id, l.name]));
  const mine = crown.ruler === HERO_ACCOUNT && !!economy.rule, [ours, theirs] = strengths(economy);
  const lands = Object.entries(crown.lands);
  return {
    ...base, title: crown.name, subtitle: CROWN.forms[crown.form].name, bars: [["Estabilidade", crown.stability], ...(economy.rule ? [["Aprovação", economy.rule.approval] as [string, number]] : [])],
    ...(mine ? {} : { face: crown.ruler }),
    rows: [
      ["Governo", `${mine ? "você" : nameIn(ctx, economy, crown.ruler)} · desde o dia ${crown.since}`],
      ["Forma", CROWN.forms[crown.form].what],
      ["Cofre", `${balanceOf(economy.money, ctx.data.money.treasury)} moedas`],
      ...(crown.war ? [["Guerra", `contra ${names.get(crown.war.city)}: força ${ours} contra ${theirs}, decide em ${Math.max(0, crown.war.since + CROWN.war.weeks * CROWN.every - day)} dia(s)`] as Row] : []),
      ...(crown.offer ? [["Pedido", `${names.get(crown.offer)} quer fazer parte do reino`] as Row] : []),
      ...(lands.length ? lands.map(([id, l]): Row => [names.get(id)!, `província · revolta ${l.unrest} de ${CROWN.unrest.revolt}`]) : [["Províncias", "nenhuma: cidades com acordo podem pedir para entrar"] as Row]),
    ],
    actions: [
      ...(mine ? [
        ...(crown.offer ? [{ id: "crown:aceitar", label: `Aceitar ${names.get(crown.offer)}` }, { id: "crown:recusar", label: "Recusar" }] : []),
        ...(crown.war ? [{ id: "crown:paz", label: `Comprar a paz (${CROWN.war.peace} do cofre)` }] : []),
        ...lands.flatMap(([id, l]) => [...(l.unrest ? [{ id: `crown:acalmar/${id}`, label: `Mandar auxílio a ${names.get(id)} (${CROWN.unrest.cost})` }] : []), { id: `crown:libertar/${id}`, label: `Libertar ${names.get(id)}` }]),
        ...forms.filter(([id]) => id !== crown.form).map(([id, f]) => ({ id: `form:${id}`, label: `Mudar para ${f.name.toLowerCase()} (${f.what})` })),
      ] : []),
      { id: "life:x", label: "Voltar" },
    ],
  };
}
