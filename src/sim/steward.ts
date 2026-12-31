/** O regente governa a Vila do Cedro no lugar do herói, bem ou mal, até ser dispensado. */
import { STEWARD } from "../content/equipes";
import { RULE } from "../content/governo";
import { timeOfDay } from "./clock";
import { funds, type Economy, type EconomyContext } from "./economy";
import { note } from "./knowledge";
import { pay } from "./money";
import { nameIn } from "./names";
import { nextRandom } from "./rng";
import { judge, orderWork } from "./rule";
import { spouseOf } from "./social";
import type { World } from "./world";

export interface Steward { id: string; since: number; careful: boolean }

/** Amigos e cônjuge que moram na vila. */
export const stewards = (ctx: EconomyContext, state: Economy, world: World): string[] =>
  world.villagers.filter((v) => !v.away && !v.travel && !ctx.data.workers.find((w) => w.id === v.id)?.side &&
    ((state.person?.relations?.[v.id]?.trust ?? 0) >= ctx.data.social!.friend || v.id === spouseOf(state))).map((v) => v.id);

export function appointSteward(ctx: EconomyContext, state: Economy, world: World, id: string): string | null {
  if (!state.rule) return "Você não governa";
  if (!stewards(ctx, state, world).includes(id)) return "Só um amigo da vila aceitaria";
  const rng = { state: (state.chance.state ^ (timeOfDay(world.tick).day * 2654435761)) >>> 0 };
  for (const letter of id) rng.state = (rng.state + letter.charCodeAt(0) * 7919) >>> 0;
  state.rule.steward = { id, since: timeOfDay(world.tick).day, careful: nextRandom(rng) < STEWARD.careful };
  note(state, world.tick, "Governo", `${nameIn(ctx, state, id)} cuida da vila em seu nome.`);
  return null;
}
export function dismissSteward(state: Economy): void {
  if (state.rule) delete state.rule.steward;
}

/** Antes do fechamento do dia. */
export function stewardDay(ctx: EconomyContext, state: Economy, world: World): void {
  const rule = state.rule, steward = rule?.steward;
  if (!rule || !steward) return;
  const { day } = timeOfDay(world.tick), { treasury } = ctx.data.money;
  if (world.villagers.find((v) => v.id === steward.id)?.away !== undefined) return dismissSteward(state);
  pay(state.money, day, treasury, steward.id, Math.min(STEWARD.wage, funds(ctx.data, state, treasury)), "salário do regente");
  if (!steward.careful) pay(state.money, day, treasury, steward.id, Math.min(STEWARD.loose, Math.max(0, funds(ctx.data, state, treasury) - STEWARD.poor)), "despesas sem recibo");
  const coins = funds(ctx.data, state, treasury);
  if (rule.case) {
    const choices = Object.entries(RULE.cases[rule.case.kind]!.choices);
    judge(ctx, state, world, (steward.careful ? choices.sort((a, b) => b[1].mood - a[1].mood) : choices)[0]![0]);
  }
  rule.tax = rule.approval < RULE.keep + 10 ? 0 : 1;
  if (coins < STEWARD.poor) rule.services = [];
  else if (coins > STEWARD.easy) rule.services = steward.careful ? Object.keys(RULE.services) : ["sopa"];
  const works = Object.values(state.works ?? {});
  const next = Object.keys(RULE.works).find((id) => !state.works?.[id]);
  if (coins > STEWARD.rich && next && works.every((w) => w.done)) orderWork(state, next);
  if ((day - steward.since) % STEWARD.letter === 0 && day > steward.since) {
    note(state, world.tick, "Carta do regente", `${nameIn(ctx, state, steward.id)} escreve: a vila está ${rule.approval >= 60 ? "satisfeita" : rule.approval >= 45 ? "calma" : "inquieta"} e o cofre tem ${coins} moedas.`);
  }
}
