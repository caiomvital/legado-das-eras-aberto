/** O que cada morador pensa do herói: conversas, presentes, lembranças e pedidos. */
import { timeOfDay } from "./clock";
import { HERO_ACCOUNT, priceOf, sellersNear, type Economy, type EconomyContext } from "./economy";
import type { Point } from "./grid";
import { pay } from "./money";
import { related } from "./family";
import { isStrong, shape } from "./nature";
import { attribute } from "./person";
import { gossip } from "./society";
import type { World } from "./world";

export interface SocialRules {
  reach: number; talkTrust: number; gifts: string[];
  friend: number; dating: number; marriage: number; courtship: number;
  tastes: Record<string, { likes: string; dislikes: string; open: boolean }>;
}

export interface Relation {
  trust: number;
  talked: number;
  gifted: number;
  /** Dia em que o namoro começou. */
  dating?: number;
  married?: boolean;
  /** Último dia em que recusou um pedido. */
  refused?: number;
  memory: string[];
}

export const newRelation = (trust = 0): Relation => ({ trust, talked: 0, gifted: 0, memory: [] });

export function relationOf(state: Economy, id: string): Relation {
  const relations = (state.person!.relations ??= {});
  return (relations[id] ??= newRelation());
}

export function bondName(rules: SocialRules, relation: Relation): string {
  if (relation.married) return "Cônjuge";
  if (relation.dating) return "Namoro";
  if (relation.trust >= rules.friend) return "Amizade";
  return relation.trust > 0 ? "Conhecido" : relation.trust < 0 ? "Desconfiança" : "Estranho";
}

export const spouseOf = (state: Economy) => Object.entries(state.person?.relations ?? {}).find(([, r]) => r.married)?.[0] ?? null;

export function isNear(rules: SocialRules, world: World, hero: Point, id: string): boolean {
  const v = world.villagers.find((p) => p.id === id);
  return !!v && !v.away && !v.travel && Math.hypot(v.x - hero.x, v.z - hero.z) <= rules.reach;
}

function remember(relation: Relation, text: string): void {
  relation.memory = [text, ...relation.memory].slice(0, 3);
}

function gain(state: Economy, relation: Relation, amount: number): void {
  const charm = amount > 0 ? 1 + (attribute(state.person!, "carisma") - 40) / 100 : 1;
  relation.trust = Math.max(-20, Math.min(100, Math.round(relation.trust + amount * charm)));
}

/** Uma conversa por dia aproxima; as outras só repetem o assunto. */
export function chat(ctx: EconomyContext, state: Economy, world: World, id: string): string {
  const rules = ctx.data.social!;
  const relation = relationOf(state, id);
  const { day } = timeOfDay(world.tick);
  const meals = state.meals[id];
  const line = relation.married ? "Que bom que você passou por aqui. Sinto falta quando está longe."
    : relation.dating ? "Estava pensando em você."
    : relation.trust < 0 ? "O que você quer agora?"
    : meals?.trying ? "Hoje está difícil: nem almocei."
    : relation.trust >= rules.friend ? "Se precisar de mim, é só chamar."
    : "Bom dia. O trabalho não para.";
  if (relation.talked !== day) {
    relation.talked = day;
    gain(state, relation, rules.talkTrust + (isStrong(state.person, "bondade") ? 1 : 0));
    remember(relation, `Conversaram no dia ${day}`);
  }
  // Quem não tem queixa sua conta o que houve na vila.
  return relation.trust >= 0 ? gossip(ctx, state, world, id) ?? line : line;
}

/** Compra o presente onde houver e entrega; o gosto decide a reação. */
export function give(ctx: EconomyContext, state: Economy, world: World, hero: Point, id: string, item: string): string {
  const rules = ctx.data.social!;
  const relation = relationOf(state, id);
  const { day } = timeOfDay(world.tick);
  if (relation.gifted === day) return "Um presente por dia é o bastante.";
  const seller = sellersNear(ctx, state, item, hero)[0];
  if (!seller) return `Não há ${ctx.data.items[item]!.name} à venda por aqui.`;
  if (!pay(state.money, day, HERO_ACCOUNT, seller.id, priceOf(ctx.data, item), "presente")) return "Faltam moedas para o presente.";
  state.stock[seller.id]![item]!--;
  state.ledger.push({ tick: world.tick, item, amount: -1, reason: "consumo: presente" });
  relation.gifted = day;
  const taste = rules.tastes[id];
  const [change, reaction, mood] = taste?.likes === item ? [10, "Era justamente o que eu queria!", "adorou"]
    : taste?.dislikes === item ? [-5, "Ah... não precisava.", "não gostou"]
    : [3, "Obrigado pela lembrança.", "agradeceu"];
  gain(state, relation, change as number);
  shape(state.person, "bondade", 2);
  remember(relation, `Ganhou ${ctx.data.items[item]!.name} no dia ${day}: ${mood}`);
  return reaction as string;
}

export function canAskOut(rules: SocialRules, state: Economy, id: string, day: number): boolean {
  const relation = relationOf(state, id);
  return (
    !!rules.tastes[id] && !spouseOf(state) && !relation.dating && relation.trust >= rules.dating &&
    !taken(state, id) && !related(state, HERO_ACCOUNT, id) && !state.children?.some((c) => c.slot === id && c.parents.includes(HERO_ACCOUNT)) && !(relation.refused && day - relation.refused < 7)
  );
}

export const canPropose = (rules: SocialRules, state: Economy, id: string, day: number) => {
  const relation = relationOf(state, id);
  return !!relation.dating && !relation.married && !spouseOf(state) && relation.trust >= rules.marriage && day - relation.dating >= rules.courtship;
};

/** Quem já tem par entre os moradores. */
export const taken = (state: Economy, id: string) => !!state.couples?.some((c) => c.a === id || c.b === id);

/** Pode ser recusado: depende da disposição de quem ouve, não só da confiança. */
export function askOut(ctx: EconomyContext, state: Economy, world: World, id: string): string {
  const rules = ctx.data.social!;
  const { day } = timeOfDay(world.tick);
  if (!canAskOut(rules, state, id, day)) return "Ainda não é a hora.";
  const relation = relationOf(state, id);
  if (!rules.tastes[id]!.open) {
    relation.refused = day;
    remember(relation, `Recusou o namoro no dia ${day}`);
    return "Gosto de você, mas como amizade.";
  }
  relation.dating = day;
  remember(relation, `Começaram a namorar no dia ${day}`);
  return "Achei que você nunca ia perguntar. Sim.";
}

export function propose(ctx: EconomyContext, state: Economy, world: World, id: string): string {
  const rules = ctx.data.social!;
  const { day } = timeOfDay(world.tick);
  if (!canPropose(rules, state, id, day)) return "Ainda não é a hora.";
  const relation = relationOf(state, id);
  relation.married = true;
  remember(relation, `Casaram no dia ${day}`);
  return "Sim! Vamos construir uma vida juntos.";
}

/** Separar-se custa confiança, e os dois lembram. */
export function separate(state: Economy, world: World, id: string): string {
  const relation = relationOf(state, id);
  if (!relation.married && !relation.dating) return "Não há o que terminar.";
  const { day } = timeOfDay(world.tick);
  remember(relation, relation.married ? `Separaram-se no dia ${day}` : `Terminaram no dia ${day}`);
  relation.trust = Math.max(-20, relation.trust - 35);
  delete relation.married;
  delete relation.dating;
  relation.refused = day;
  return "Então é assim que acaba. Cuide-se.";
}
