/** Missão, criatura e combate por turnos. Não depende do desenho. */
import type { Point } from "./grid";
import { nextRandom, type Rng } from "./rng";
import { guardianAt, knowsEcho, newDungeon, relicBonus, type Dungeon, type DungeonData } from "./dungeon";

type Range = [number, number];

export interface AdventureData {
  quest: {
    id: string; name: string;
    /** Profissão de quem faz o pedido. */
    giver: string;
    item: string; itemAt: Point; reward: number;
    text: { offer: string; reminder: string; thanks: string };
  };
  creature: { id: string; name: string; at: Point; hp: number; damage: Range };
  hero: { hp: number; damage: Range; bandages: number; heal: number; guardBonus: number; regenSeconds: number };
  /** Distâncias em células. */
  reach: { contact: number; guard: number; rearm: number; talk: number; pickUp: number };
  rescueAt: Point;
  dungeon?: DungeonData;
}

export type CombatAction = "atacar" | "defender" | "curativo" | "fugir" | "eco";
export type Outcome = "vitoria" | "derrota" | "fuga";

export interface Encounter {
  creatureHp: number;
  round: number;
  guarding: boolean;
  log: string[];
  outcome: Outcome | null;
  /** Onde o herói estava ao ser alcançado. */
  from: Point;
  /** Guardião do Arquivo; sem ele, é a criatura da missão. */
  foe?: string;
  echoed?: boolean;
}

/** Estado serializável. */
export interface Adventure {
  /** Do corpo do herói; sem eles valem os números da aventura. */
  maxHp?: number;
  dungeon?: Dungeon;
  bonus?: number;
  /** Quanto a armadura tira de cada golpe. */
  armor?: number;
  rng: Rng;
  hp: number;
  bandages: number;
  quest: "disponivel" | "aceita" | "com_item" | "concluida";
  creatureAlive: boolean;
  /** Falso depois de um encontro, até o herói tomar distância. */
  creatureArmed: boolean;
  encounter: Encounter | null;
  /** Dia até o qual dura a ferida. */
  hurt?: number;
  /** Pães na mochila. */
  provisions?: number;
  /** Só para teste: o herói não perde vida. */
  invincible?: boolean;
  /** Tempo acumulado para recuperar vida. */
  rest: number;
}

export function createAdventure(data: AdventureData, seed: number): Adventure {
  return {
    rng: { state: seed >>> 0 }, hp: data.hero.hp, bandages: data.hero.bandages,     quest: "disponivel", creatureAlive: true, creatureArmed: true, encounter: null, rest: 0,
  };
}

/** Quem se enfrenta no encontro atual. */
export function foeOf(data: AdventureData, fight: Encounter | null): { id: string; name: string; at: Point; hp: number; damage: Range; verb?: string } {
  const d = data.dungeon;
  const all = d ? [...d.guardians, ...(d.rival ? [d.rival.leader] : [])] : [];
  return all.find((g) => g.id === fight?.foe) ?? data.creature;
}

const distance = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.z - b.z);
const roll = (rng: Rng, [min, max]: Range) => min + Math.floor(nextRandom(rng) * (max - min + 1));

/**
 * Um passo de mundo perto do herói: recupera vida e verifica o contato.
 * Devolve true quando um combate começa.
 */
export function stepAdventure(data: AdventureData, state: Adventure, hero: Point, seconds: number): boolean {
  if (state.encounter) return false;
  const area = data.dungeon?.noRest;
  if (!area || hero.x < area[0] || hero.x >= area[1]) state.rest += seconds;
  while (state.rest >= data.hero.regenSeconds - 1e-9) {
    state.rest -= data.hero.regenSeconds;
    state.hp = Math.min(state.maxHp ?? data.hero.hp, state.hp + 1);
  }
  if (data.dungeon) {
    const dungeon = (state.dungeon ??= newDungeon());
    const guardian = guardianAt(data.dungeon, dungeon, hero);
    if (guardian) {
      state.encounter = {
        creatureHp: guardian.hp, round: 1, guarding: false, outcome: null, foe: guardian.id,
        log: [`${guardian.name} desperta!`], from: { x: hero.x, z: hero.z },
      };
      return true;
    }
  }
  if (!state.creatureAlive) return false;
  const toCreature = distance(hero, data.creature.at);
  const toItem = distance(hero, data.quest.itemAt);
  if (!state.creatureArmed) {
    state.creatureArmed = toCreature > data.reach.rearm && toItem > data.reach.rearm;
    return false;
  }
  // O lobo também vigia a sacola, para não ser contornado.
  if (toCreature > data.reach.contact && toItem > data.reach.guard) return false;
  state.encounter = {
    creatureHp: data.creature.hp, round: 1, guarding: false, outcome: null,
    log: [`${data.creature.name} avança sobre você!`], from: { x: hero.x, z: hero.z },
  };
  return true;
}

/** Turno do herói seguido do turno da criatura. Devolve o motivo se a ação for recusada. */
export function combatAction(data: AdventureData, state: Adventure, action: CombatAction): string | null {
  const fight = state.encounter;
  if (!fight || fight.outcome) return "Não há combate em andamento";
  const foe = foeOf(data, fight);
  const { name } = foe;
  if (action === "curativo") {
    if (!state.bandages) return "Sem curativos";
    if (state.hp >= (state.maxHp ?? data.hero.hp)) return "A vida já está cheia";
    state.bandages--;
    const healed = Math.min(data.hero.heal, (state.maxHp ?? data.hero.hp) - state.hp);
    state.hp += healed;
    fight.log.push(`Você usa um curativo e recupera ${healed}.`);
  } else if (action === "eco") {
    if (!data.dungeon || !knowsEcho(data.dungeon, state.dungeon)) return "Você ainda não sabe fazer isso";
    if (fight.echoed) return "O eco só responde uma vez por combate";
    fight.echoed = true;
    const damage = roll(state.rng, data.dungeon.echo);
    fight.creatureHp = Math.max(0, fight.creatureHp - damage);
    fight.log.push(`O eco responde: ${damage} de dano.`);
  } else if (action === "atacar") {
    const relic = data.dungeon ? relicBonus(data.dungeon, state.dungeon) : 0;
    const damage = roll(state.rng, data.hero.damage) + (state.bonus ?? 0) + relic + (fight.guarding ? data.hero.guardBonus : 0);
    fight.creatureHp = Math.max(0, fight.creatureHp - damage);
    fight.log.push(`Você ataca: ${damage} de dano.`);
  } else if (action === "fugir") {
    fight.outcome = "fuga";
    fight.log.push("Você foge.");
    return null;
  }
  fight.guarding = action === "defender";
  for (const ally of state.dungeon?.party ?? []) {
    if (fight.creatureHp === 0) break;
    const damage = roll(state.rng, ally.hit);
    fight.creatureHp = Math.max(0, fight.creatureHp - damage);
    fight.log.push(`${ally.name} ataca: ${damage} de dano.`);
  }
  if (fight.creatureHp === 0) {
    fight.outcome = "vitoria";
    if (fight.foe) state.dungeon!.defeated.push(fight.foe);
    else state.creatureAlive = false;
    fight.log.push(`${name} foi derrotado.`);
    return null;
  }
  const hit = Math.max(1, roll(state.rng, foe.damage) - (state.armor ?? 0));
  const party = state.dungeon?.party ?? [];
  // Companheiros também recebem golpes no lugar do herói.
  const who = party.length ? Math.floor(nextRandom(state.rng) * (party.length + 1)) : 0;
  if (who > 0) fight.log.push(`${party[who - 1]!.name} segura o golpe.`);
  else {
    const taken = state.invincible ? 0 : fight.guarding ? Math.ceil(hit / 2) : hit;
    state.hp = Math.max(0, state.hp - taken);
    fight.log.push(`${name} ${foe.verb ?? "morde"}: ${taken} de dano${fight.guarding ? " (você se defende)" : ""}.`);
  }
  fight.round++;
  if (state.hp === 0) {
    fight.outcome = "derrota";
    fight.log.push("Você desmaia.");
  }
  return null;
}

/** Traz para cá o que a tela de batalha decidiu: mesma luta, mesmas consequências. */
export function mirrorDuel(state: Adventure, duel: { foeHp: number; hp: number; bandages: number; outcome: Outcome | null }): void {
  const fight = state.encounter;
  if (!fight || fight.outcome) return;
  fight.creatureHp = duel.foeHp;
  state.hp = duel.hp;
  state.bandages = duel.bandages;
  fight.outcome = duel.outcome;
  if (duel.outcome !== "vitoria") return;
  if (fight.foe) state.dungeon!.defeated.push(fight.foe);
  else state.creatureAlive = false;
}

/** Fecha um combate decidido e devolve o resultado para quem move o herói. */
export function endEncounter(data: AdventureData, state: Adventure): Outcome | null {
  const outcome = state.encounter?.outcome ?? null;
  if (!outcome) return null;
  const guardian = state.encounter?.foe;
  state.encounter = null;
  if (guardian) state.dungeon!.armed = false;
  else state.creatureArmed = false;
  state.rest = 0;
  if (outcome === "derrota") {
    // Resgate provisório: vida e curativos voltam na vila.
    state.hp = state.maxHp ?? data.hero.hp;
    state.bandages = data.hero.bandages;
  }
  return outcome;
}

export type Interaction =
  | { kind: "pedido" | "lembrete" | "entrega"; person: string }
  | { kind: "item" };

/** O que o herói pode fazer onde está. */
export function interactionAt(
  data: AdventureData,
  state: Adventure,
  hero: Point,
  givers: { id: string; x: number; z: number }[],
): Interaction | null {
  if (state.encounter) return null;
  if (state.quest === "aceita" && !state.creatureAlive && distance(hero, data.quest.itemAt) <= data.reach.pickUp) {
    return { kind: "item" };
  }
  const person = givers.find((p) => distance(hero, p) <= data.reach.talk);
  if (!person || state.quest === "concluida") return null;
  const kind = state.quest === "disponivel" ? "pedido" : state.quest === "aceita" ? "lembrete" : "entrega";
  return { kind, person: person.id };
}

export function acceptQuest(state: Adventure): void {
  if (state.quest === "disponivel") state.quest = "aceita";
}

export function pickUpItem(state: Adventure): void {
  if (state.quest === "aceita" && !state.creatureAlive) state.quest = "com_item";
}

/** A entrega vale uma única vez. Devolve false se não havia o que entregar. */
export function deliverItem(state: Adventure): boolean {
  if (state.quest !== "com_item") return false;
  state.quest = "concluida";
  return true;
}
