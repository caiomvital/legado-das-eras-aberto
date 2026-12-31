/** Como o herói está vivendo, e as portas para viver de outro jeito. Nada aqui é definitivo. */
import { TEAMS } from "../../content/equipes";
import { NODES } from "../../content/mundi";
import { timeOfDay } from "../../sim/clock";
import { HERO_ACCOUNT, type Economy, type EconomyContext } from "../../sim/economy";
import { orderOf, ordersOf } from "../../sim/orders";
import { balanceOf } from "../../sim/money";
import { nameIn } from "../../sim/names";
import { stewards } from "../../sim/steward";
import { helpOf, missionChance, missionCost, nextRecruit, patron, ready, targets } from "../../sim/teams";
import type { World } from "../../sim/world";
import type { HudState } from "../hud";

type Card = NonNullable<HudState["card"]>;

export function lifeCard(ctx: EconomyContext, economy: Economy, world: World): Card {
  const { rule, mayor, realm, home, teams, crown } = economy, order = orderOf(economy, HERO_ACCOUNT);
  const wins = Object.values(realm?.fields ?? {}).filter((f) => f.conquered).length;
  const rows: [string, string][] = [
    ["Aventurar-se", realm?.visited.length ? `${realm.visited.length} lugar(es) alcançado(s), ${wins} campo(s) conquistado(s)` : "saia pelo mapa, na estalagem"],
    ["Governar", rule ? `você governa a Vila do Cedro, com ${rule.approval}% de aprovação` : "candidate-se na estalagem, com o apoio dos amigos"],
    ["Mandar equipes", teams?.band.length ? `${teams.band.length} aventureiro(s) a seu serviço` : "contrate quem se arrisque por você"],
    ["Organizações", order ? `você ${order.leader === HERO_ACCOUNT ? "lidera" : "faz parte de"} ${order.name}` : ordersOf(economy).length ? `${ordersOf(economy).length} na vila` : "nenhuma na vila ainda"],
    ...(crown ? [["Reino", `${crown.name}, com ${Object.keys(crown.lands).length} província(s)`] as [string, string]] : []),
    ["Delegar", [rule?.steward && `${nameIn(ctx, economy, rule.steward.id)} cuida da Vila do Cedro`, mayor && `${nameIn(ctx, economy, mayor.id)} cuida do Vau`].filter(Boolean).join(" · ") || "deixe uma vila com alguém de confiança"],
    ["Viver sozinho", home?.nights ? `${home.nights} noite(s) na cabana do Vau` : "há mata e um riacho no Vau das Pedras"],
  ];
  const steward = rule && !rule.steward ? stewards(ctx, economy, world).slice(0, 4) : [];
  return {
    id: "viver", title: "Como viver", subtitle: "Mude quando quiser", follow: false, cancel: false, rows,
    actions: [
      { id: "teams:x", label: "Equipes de aventureiros" },
      { id: "orders:x", label: "Organizações da vila" },
      { id: "crown:x", label: crown?.name ?? "Virar um reino" },
      ...(rule ? [{ id: "govern:x", label: "Governo da vila" }] : []),
      ...steward.map((id) => ({ id: `steward:${id}`, label: `Deixar a vila com ${nameIn(ctx, economy, id)}` })),
      ...(rule?.steward ? [{ id: "resume:x", label: "Reassumir o governo" }] : []),
    ],
  };
}

const risk = (chance: number) => (chance >= 0.75 ? "risco baixo" : chance >= 0.5 ? "risco médio" : "risco alto");

export function teamsCard(ctx: EconomyContext, economy: Economy, world: World): Card {
  const { day } = timeOfDay(world.tick), { teams } = economy, team = ready(economy, day);
  const out = (id: number) => teams!.out.find((m) => m.who.includes(id));
  const rows: [string, string][] = [
    [economy.rule ? "Cofre da vila" : "Suas moedas", String(balanceOf(economy.money, patron(ctx, economy)))],
    ...(teams?.band ?? []).map((f): [string, string] => [f.name, `${f.craft}, nível ${f.level} · ${out(f.id) ? "fora" : (f.restUntil ?? 0) > day ? `ferido, ${f.restUntil! - day} dia(s)` : "pronto"}`]),
    ...(teams?.out ?? []).map((m): [string, string] => ["Em viagem", `${NODES.find((n) => n.id === m.field)!.name}, volta em ${Math.max(0, m.back - day)} dia(s)`]),
    ...(teams?.lost.length ? [["Não voltaram", teams.lost.join(", ")] as [string, string]] : []),
    ["Como funciona", `até ${TEAMS.team} partem juntos; o que acharem vai para a sua sacola`],
  ];
  const recruit = nextRecruit(economy);
  return {
    id: "equipes", title: "Equipes de aventureiros", subtitle: economy.rule ? "pagas pelo cofre" : "pagas por você", follow: false, cancel: false, rows,
    actions: [
      ...((teams?.band.length ?? 0) < TEAMS.max ? [{ id: "recruit:x", label: `Contratar ${recruit.name}, ${recruit.craft.toLowerCase()} (${TEAMS.sign})` }] : []),
      ...((teams?.out.length ?? 0) < TEAMS.away ? targets(economy, day).slice(-4).map((n) => ({ id: `send:${n.id}`, label: `Enviar a ${n.name} (${missionCost(team, n)}, ${risk(missionChance(team, n, helpOf(economy)))})` })) : []),
      { id: "life:x", label: "Voltar" },
    ],
  };
}
