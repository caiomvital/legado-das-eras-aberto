/**
 * O que o herói sabe, separado do que acontece. Longe de um lugar, só restam o
 * que ele viu ao sair de lá, as cartas que chegaram e o que lhe contaram.
 */
import { housemate, smallTalk } from "./neighbor";
import { timeOfDay } from "./clock";
import type { Economy, EconomyContext } from "./economy";
import { sideOf, type Point } from "./grid";
import { balanceOf } from "./money";
import { roadDone } from "./mayor";
import { amounts, personReport } from "./report";
import { taskText, type Routine, type World } from "./world";

export interface Note {
  /** Quando foi visto, escrito ou contado. */
  tick: number;
  source: string;
  text: string;
}

export interface Memory {
  tick: number;
  rows: [string, string][];
}

const KEPT = 40;

export function note(state: Economy, tick: number, source: string, text: string): void {
  state.journal = [{ tick, source, text }, ...(state.journal ?? [])].slice(0, KEPT);
}

export const when = (tick: number) => {
  const { day, hour, minute } = timeOfDay(tick);
  return `dia ${day}, ${String(hour).padStart(2, "0")}:${String(minute - (minute % 10)).padStart(2, "0")}`;
};

/** O que se vê do povoado estando lá: nada sobre de onde veio o dinheiro. */
export function townRows(ctx: EconomyContext, state: Economy): [string, string][] {
  const gov = ctx.data.government!;
  const mayor = ctx.data.workers.find((w) => w.id === state.mayor?.id);
  const house = state.sites.find((s) => s.blueprint === gov.house.blueprint);
  return [
    ["Prefeito", mayor?.name ?? "ninguém"],
    ["Tesouro do povoado", `${balanceOf(state.money, gov.treasury)} moedas`],
    ...(state.mayor?.plan ? [["Plano do prefeito", state.mayor.next ?? "decide amanhã cedo"] as [string, string]] : []),
    ["Estrada", `${roadDone(ctx, state)} de ${gov.road.spots.length} trechos`],
    ...(house ? [["Sobrado do prefeito", house.state === "pronta" ? "erguido" : "em obra"] as [string, string]] : []),
  ];
}

/** Guarda a última visão de quem está na região do herói. */
export function observe(ctx: EconomyContext, state: Economy, world: World, routines: Routine[], hero: Point): void {
  const side = sideOf(ctx.grid, hero);
  const seen = (state.seen ??= {});
  for (const v of world.villagers) {
    if (v.away || sideOf(ctx.grid, v) !== side) continue;
    seen[v.id] = {
      tick: world.tick,
      rows: [
        ["Fazia", taskText(routines.find((r) => r.id === v.id)!, v)],
        ["Carregava", amounts(ctx.data, state.cargo[v.id] ?? {})],
        ...personReport(ctx.data, state, v.id),
      ],
    };
  }
  if (side === 1 && ctx.data.government) state.town = { tick: world.tick, rows: townRows(ctx, state) };
}

/** Ao partir do povoado, fica anotado o que se viu. */
export function noteDeparture(ctx: EconomyContext, state: Economy, world: World, hero: Point): void {
  if (sideOf(ctx.grid, hero) !== 1 || !state.town) return;
  note(state, world.tick, "Você viu", state.town.rows.map(([k, v]) => `${k}: ${v}`).join(" · "));
}

const SPEAK_REACH = 1.8;

/** Morador do povoado ao alcance da conversa; o prefeito tem prioridade. */
export function listener(ctx: EconomyContext, state: Economy, world: World, hero: Point): string | null {
  if (!ctx.data.government || sideOf(ctx.grid, hero) !== 1) return null;
  const near = world.villagers.filter((v) => !v.away && !v.travel && Math.hypot(v.x - hero.x, v.z - hero.z) <= SPEAK_REACH);
  return (near.find((v) => v.id === state.mayor?.id) ?? near[0])?.id ?? null;
}

/** O que cada um responde. O prefeito fala por si; os outros, pelo que viram. */
export function talkTo(ctx: EconomyContext, state: Economy, world: World, id: string): string {
  const gov = ctx.data.government!;
  const name = (who: string) => state.names?.[who] ?? ctx.data.workers.find((w) => w.id === who)!.name;
  const mayor = state.mayor;
  const house = state.sites.some((s) => s.blueprint === gov.house.blueprint);
  const treasury = balanceOf(state.money, gov.treasury);
  let text: string;
  if (housemate(state)?.id === id) return smallTalk(ctx, state);
  if (!mayor) text = "Falta alguém cuidando das contas daqui.";
  else if (id === mayor.id) {
    if (mayor.honest) {
      const spent = state.money.ledger.filter((t) => t.from === gov.treasury);
      const salary = spent.filter((t) => t.reason === "salário do prefeito").reduce((n, t) => n + t.amount, 0);
      const works = spent.reduce((n, t) => n + t.amount, 0) - salary;
      text = `De salário levei ${salary}; material e obra custaram ${works}. No cofre restam ${treasury}.` +
        (mayor.inherited ? " A casa vem de uma herança que recebi." : "");
    } else {
      text = `Gastos miúdos, coisa de obra. No cofre restam ${treasury}, pode conferir.` +
        (house ? (mayor.inherited ? " A casa? Herança." : " A casa? Economias de uma vida.") : "");
    }
  } else if (mayor.inherited) text = `Um mensageiro trouxe um baú para ${name(mayor.id)}. Vi com estes olhos.`;
  else if (house) text = "Esse sobrado subiu depressa. Mensageiro nenhum passou por aqui.";
  // Só um dos colonos dorme perto do cofre.
  else if (!mayor.honest && (mayor.diverted ?? 0) > 0 && id === ctx.data.settlers?.[0]) text = `Vi ${name(mayor.id)} mexer no cofre tarde da noite.`;
  else text = "Nada de estranho por aqui, que eu tenha visto.";
  // Ouvir a mesma coisa de novo no mesmo dia não vira outra anotação.
  const source = `${name(id)} contou`;
  if (!state.journal?.some((n) => n.source === source && n.text === text)) note(state, world.tick, source, text);
  return text;
}
