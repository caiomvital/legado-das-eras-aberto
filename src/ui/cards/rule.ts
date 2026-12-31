/** A ficha do governo da vila. */
import { RULE } from "../../content/governo";
import { timeOfDay } from "../../sim/clock";
import type { Economy, EconomyData } from "../../sim/economy";
import { pactTargets } from "../../sim/expedition";
import { balanceOf } from "../../sim/money";
import type { World } from "../../sim/world";
import type { HudState } from "../hud";

export function ruleCard(data: EconomyData, economy: Economy, world: World): HudState["card"] {
  const rule = economy.rule;
  if (!rule) return null;
  const { day } = timeOfDay(world.tick);
  const rows: [string, string][] = [
    ["Cofre da vila", `${balanceOf(economy.money, data.money.treasury)} moedas`],
    ["Aprovação", `${rule.approval}% · abaixo de ${RULE.keep}% você perde o cargo`],
    ["Próxima avaliação", `em ${Math.max(0, rule.review - day)} dia(s)`],
    ...(rule.steward ? [["Regente", `${economy.names?.[rule.steward.id] ?? data.workers.find((w) => w.id === rule.steward!.id)?.name} decide por você desde o dia ${rule.steward.since}`] as [string, string]] : []),
    ["Imposto", `${RULE.taxes[rule.tax]!.name} (${Math.round(RULE.taxes[rule.tax]!.share * 100)}% das vendas do dia)`],
    ["Seu salário", `${RULE.stipends[rule.stipend]!.coins} por dia`],
    ["Serviços", rule.services.map((id) => RULE.services[id]!.name).join(" · ") || "nenhum"],
  ];
  const name = (id: string) => economy.names?.[id] ?? data.workers.find((w) => w.id === id)?.name ?? id;
  const laws = rule.laws ?? [];
  rows.push(["Leis", laws.map((id) => RULE.laws[id]!.name).join(" · ") || "nenhuma"]);
  for (const [id, work] of Object.entries(economy.works ?? {})) {
    const plan = RULE.works[id]!;
    const left = Object.entries(plan.cost).map(([item, n]) => `${data.items[item]!.name.toLowerCase()} ${work.bought[item] ?? 0}/${n}`).join(", ");
    rows.push([plan.name, work.done ? `pronta · ${plan.effect}` : `em obras · ${left}`]);
  }
  const open = rule.case;
  if (open) rows.push(["Para julgar", `${name(open.who)} ${RULE.cases[open.kind]!.text}`]);
  if (rule.rival) rows.push(["Disputa", `${name(rule.rival.id)} quer o cargo: fique com ${rule.rival.appeal}% ou mais até a avaliação`]);
  if (rule.last) rows.push(["Último fechamento", `entrou ${rule.last.taxes}, saiu ${rule.last.spent}${rule.last.short ? " · faltou dinheiro" : ""}`]);
  const actions = [
    { id: "quotas:0/", label: "Dividir os materiais" },
    { id: "crown:x", label: economy.crown?.name ?? "Virar um reino" },
    ...(rule.steward ? [{ id: "resume:x", label: "Reassumir o governo" }] : [{ id: "life:x", label: "Deixar com alguém" }]),
    ...(open ? Object.entries(RULE.cases[open.kind]!.choices).map(([id, c]) => ({ id: `judge:${id}`, label: c.fine ? `${c.label} (${c.fine})` : c.label })) : []),
    ...(rule.rival && !rule.rival.campaigned ? [{ id: "campaign:x", label: `Fazer campanha (${RULE.rival.campaign} suas)` }] : []),
    ...RULE.taxes.map((t, i) => ({ id: `tax:${i}`, label: `Imposto ${t.name}` })).filter((_, i) => i !== rule.tax),
    ...Object.entries(RULE.services).map(([id, s]) => ({ id: `service:${id}`, label: `${rule.services.includes(id) ? "Suspender" : "Pagar"}: ${s.name.toLowerCase()}` })),
    ...RULE.stipends.map((s, i) => ({ id: `stipend:${i}`, label: `Salário de ${s.coins}` })).filter((_, i) => i !== rule.stipend),
    ...Object.entries(RULE.laws).map(([id, l]) => ({ id: `law:${id}`, label: `${laws.includes(id) ? "Revogar" : "Decretar"}: ${l.name.toLowerCase()} (${l.effect})` })),
    ...Object.entries(RULE.works).filter(([id]) => !economy.works?.[id]).map(([id, w]) => ({ id: `build:${id}`, label: `Construir: ${w.name.toLowerCase()} (${w.effect})` })),
    ...(economy.atlas ? pactTargets(economy.atlas) : []).map((l) => ({ id: `pact:${l.id}`, label: `Acordo com ${l.name} (${RULE.pact} do cofre)` })),
    { id: "feast:x", label: `Dar uma festa (${RULE.feast.cost} do cofre)` },
  ];
  return { id: "governo", title: "Governo da vila", subtitle: "você", follow: false, cancel: false, rows, actions, bars: [["Aprovação", rule.approval]] };
}
