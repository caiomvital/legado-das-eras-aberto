/** Saber recuperado: vive em quem aprendeu, ou num livro. Sem nenhum dos dois, some de novo. */
import { BOOK_PRICE, TECHNIQUES } from "../content/tecnicas";
import { timeOfDay } from "./clock";
import { HERO_ACCOUNT, tradesOf, type Economy, type EconomyContext } from "./economy";
import { note } from "./knowledge";
import { pay } from "./money";
import type { World } from "./world";

export interface Learned { holder: string; written: boolean }

export const techniqueOf = (id: string) => TECHNIQUES.find((t) => t.id === id)!;

/** Vale enquanto houver livro, ou enquanto quem aprendeu estiver na vila. */
export function active(state: Economy, world: World, id: string): boolean {
  const learned = state.techniques?.[id];
  if (!learned) return false;
  return learned.written || world.villagers.some((v) => v.id === learned.holder && !v.away);
}

/** O que o herói tem anotado e esta pessoa conseguiria aprender. */
export function teachable(ctx: EconomyContext, state: Economy, world: World, worker: string) {
  const professions = tradesOf(ctx.data, state, worker);
  if (!world.villagers.some((v) => v.id === worker && !v.away)) return [];
  return TECHNIQUES.filter((t) => state.notes?.includes(t.id) && !active(state, world, t.id) && professions.includes(t.holder));
}

export function teach(ctx: EconomyContext, state: Economy, world: World, worker: string, id: string): boolean {
  if (!teachable(ctx, state, world, worker).some((t) => t.id === id)) return false;
  (state.techniques ??= {})[id] = { holder: worker, written: false };
  note(state, world.tick, "Ensinado", `${state.names?.[worker] ?? ctx.data.workers.find((w) => w.id === worker)!.name} aprendeu ${techniqueOf(id).name}: ${techniqueOf(id).effect}.`);
  return true;
}

/** O livro fica na estalagem e não depende de ninguém continuar na vila. */
export function writeBook(state: Economy, world: World, id: string, inn: string): string | null {
  const learned = state.techniques?.[id];
  if (!learned || learned.written || !active(state, world, id)) return "Não há quem ditar";
  if (!pay(state.money, timeOfDay(world.tick).day, HERO_ACCOUNT, inn, BOOK_PRICE, "cópia de livro")) return "Faltam moedas";
  learned.written = true;
  return null;
}
