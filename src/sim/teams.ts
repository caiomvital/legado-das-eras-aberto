/** Aventureiros contratados: quem são, para onde vão e o que trazem ou perdem. */
import { rollGroup } from "../content/bestiario";
import { TEAMS } from "../content/equipes";
import { ITEMS } from "../content/itens";
import { NODES, type MapNode } from "../content/mundi";
import { timeOfDay } from "./clock";
import { funds, HERO_ACCOUNT, type Economy, type EconomyContext } from "./economy";
import { winsNeeded } from "./field";
import { note } from "./knowledge";
import { emit, pay, spend } from "./money";
import { gain, newRealm } from "./realm";
import { guards } from "./orders";
import { ORDERS } from "../content/ordens";
import { nextRandom, type Rng } from "./rng";
import type { World } from "./world";

export interface Fighter { id: number; name: string; craft: string; level: number; trips: number; restUntil?: number }
export interface Mission { field: string; who: number[]; back: number; payer: string }
export interface Teams { rng: Rng; next: number; band: Fighter[]; out: Mission[]; lost: string[] }

export const teamsOf = (state: Economy): Teams => (state.teams ??= { rng: { state: (state.chance.state ^ 0x7ea35) >>> 0 }, next: 0, band: [], out: [], lost: [] });
/** Quem governa manda com o cofre da vila; os outros, com o próprio bolso. */
export const patron = (ctx: EconomyContext, state: Economy) => (state.rule ? ctx.data.money.treasury : HERO_ACCOUNT);

const nameFor = (n: number) => TEAMS.names[n % TEAMS.names.length]! + (n >= TEAMS.names.length ? ` ${["II", "III", "IV", "V"][Math.floor(n / TEAMS.names.length) - 1] ?? "VI"}` : "");
export const nextRecruit = (state: Economy) => {
  const n = state.teams?.next ?? 0;
  return { name: nameFor(n), craft: TEAMS.crafts[n % TEAMS.crafts.length]! };
};

export function recruit(ctx: EconomyContext, state: Economy, world: World): string | null {
  const payer = patron(ctx, state), { day } = timeOfDay(world.tick);
  if ((state.teams?.band.length ?? 0) >= TEAMS.max) return "A companhia está completa";
  if (funds(ctx.data, state, payer) < TEAMS.sign) return `Faltam moedas: a contratação custa ${TEAMS.sign}`;
  const teams = teamsOf(state);
  spend(state.money, day, payer, TEAMS.sign, "contratação de aventureiro");
  teams.band.push({ id: teams.next, ...nextRecruit(state), level: 1, trips: 0 });
  teams.next++;
  return null;
}

const busy = (teams: Teams, id: number) => teams.out.some((m) => m.who.includes(id));
/** Os mais experientes que estão descansados. */
export const ready = (state: Economy, day: number): Fighter[] =>
  (state.teams?.band ?? []).filter((f) => !busy(state.teams!, f.id) && (f.restUntil ?? 0) <= day).sort((a, b) => b.level - a.level || a.id - b.id).slice(0, TEAMS.team);

export const missionCost = (team: Fighter[], field: MapNode) => team.length * (TEAMS.wage + field.level!);
/** Uma ordem de guarda treina e acompanha quem parte. */
export const helpOf = (state: Economy) => (guards(state) ? ORDERS.guard.chance : 0);
export function missionChance(team: Fighter[], field: MapNode, bonus = 0): number {
  const power = team.reduce((n, f) => n + f.level + 2, 0), { base, step, min, max } = TEAMS.chance;
  return Math.max(min, Math.min(max, base + (power - (3 + 2 * field.level!)) * step + bonus));
}
/** Lugares a que a equipe pronta aceita ir. */
export function targets(state: Economy, day: number): MapNode[] {
  const best = Math.max(0, ...ready(state, day).map((f) => f.level));
  return best ? NODES.filter((n) => n.kind === "campo" && n.level! <= best + TEAMS.reach && !state.teams!.out.some((m) => m.field === n.id)) : [];
}

export function send(ctx: EconomyContext, state: Economy, world: World, id: string): string | null {
  const { day } = timeOfDay(world.tick), payer = patron(ctx, state);
  const team = ready(state, day), field = targets(state, day).find((n) => n.id === id);
  if (!team.length) return "Ninguém está pronto para partir";
  if (!field) return "A equipe não vai para esse lugar agora";
  if (state.teams!.out.length >= TEAMS.away) return "Já há equipes demais fora";
  const cost = missionCost(team, field);
  if (funds(ctx.data, state, payer) < cost) return `Faltam moedas: a saída custa ${cost}`;
  const food = Math.floor(cost / 2);
  pay(state.money, day, payer, "estalagem", food, "provisões da equipe");
  spend(state.money, day, payer, cost - food, "soldo da equipe");
  state.teams!.out.push({ field: id, who: team.map((f) => f.id), back: day + TEAMS.days + Math.ceil(field.level! / TEAMS.slower), payer });
  return null;
}

/** Uma vez por dia: as equipes no prazo voltam e contam o que houve. */
export function tickTeams(state: Economy, world: World): void {
  const { teams } = state, { day } = timeOfDay(world.tick);
  if (!teams?.out.some((m) => m.back <= day)) return;
  for (const mission of teams.out.filter((m) => m.back <= day)) {
    const field = NODES.find((n) => n.id === mission.field)!, level = field.level!;
    const team = teams.band.filter((f) => mission.who.includes(f.id));
    const won = nextRandom(teams.rng) < missionChance(team, field, helpOf(state));
    const told: string[] = [];
    const realm = (state.realm ??= newRealm(state.chance.state));
    if (won) {
      const coins = TEAMS.prize.base + TEAMS.prize.level * level;
      emit(state.money, day, mission.payer, coins, "moedas de aventura");
      const found: Record<string, number> = {};
      for (const creature of rollGroup(teams.rng, field.biome!, level)) {
        for (const drop of creature.drops) if (nextRandom(teams.rng) < drop.chance) found[drop.item] = (found[drop.item] ?? 0) + 1;
      }
      for (const [item, n] of Object.entries(found)) gain(realm, item, n);
      told.push(`trouxe ${[`${coins} moedas`, ...Object.entries(found).map(([item, n]) => `${n} ${ITEMS[item]!.name.toLowerCase()}`)].join(", ")}`);
      // Abrem caminho, mas o chefe de cada lugar fica para o herói.
      const place = (realm.fields[field.id] ??= { wins: 0, conquered: false });
      if (place.wins < winsNeeded(field.id) && ++place.wins === winsNeeded(field.id)) told.push("viu lá uma fera que não ousou enfrentar");
    } else {
      told.push("voltou de mãos vazias");
      const victim = team[Math.floor(nextRandom(teams.rng) * team.length)]!;
      if (nextRandom(teams.rng) < TEAMS.death) {
        teams.band = teams.band.filter((f) => f !== victim);
        teams.lost.push(victim.name);
        told.push(`${victim.name} não voltou`);
      } else {
        victim.restUntil = day + TEAMS.hurtDays;
        told.push(`${victim.name} está ferido e precisa de descanso`);
      }
    }
    for (const f of team) if (++f.trips >= f.level * TEAMS.learn) {
      f.trips = 0;
      f.level++;
    }
    note(state, world.tick, "Equipe", `A equipe enviada a ${field.name} ${told.join("; ")}.`);
  }
  teams.out = teams.out.filter((m) => m.back > day);
}

export function teamsError(state: Economy, accounts: (id: string) => boolean): string | null {
  const { teams } = state;
  if (!teams) return null;
  const count = (n: unknown) => Number.isInteger(n) && (n as number) >= 0;
  const ids = teams.band.map((f) => f.id), out = teams.out.flatMap((m) => m.who);
  const ok = Number.isFinite(teams.rng.state) && count(teams.next) && ids.length <= TEAMS.max && new Set(ids).size === ids.length && new Set(out).size === out.length &&
    teams.band.every((f) => count(f.id) && f.id < teams.next && typeof f.name === "string" && typeof f.craft === "string" && count(f.level) && f.level > 0 && count(f.trips)) &&
    out.every((id) => ids.includes(id)) && teams.lost.every((n) => typeof n === "string") &&
    teams.out.every((m) => count(m.back) && accounts(m.payer) && NODES.some((n) => n.id === m.field && n.kind === "campo"));
  return ok ? null : "equipes inválidas";
}
