/**
 * Combate por turnos contra grupos de criaturas do bestiário. Regras puras;
 * o estado é serializável e todo sorteio usa `realm.rng`. Cada ação do herói
 * resolve uma rodada inteira, na ordem da velocidade.
 */
import { BESTIARY, creaturesOf } from "../content/bestiario";
import { ARTS, COMBAT, HEAL_SHARE, MAGIC, SKILLS, STARTER_GEAR, STEAL, type Art, type Skill } from "../content/combate";
import type { Biome, Creature, Element, Move } from "../content/criaturas";
import { ITEMS, type AdventureItem } from "../content/itens";
import { mastery } from "./deeds";
import type { Ally } from "./dungeon";
import { gain, has, lose, noArts, type Realm } from "./realm";
import { nextRandom, type Rng } from "./rng";

export type BattleAction =
  | { kind: "atacar"; target?: number }
  | { kind: "habilidade"; skill: string; target?: number }
  | { kind: "item"; item: string }
  | { kind: "defender" }
  | { kind: "fugir" };
export type BattleOutcome = "vitoria" | "derrota" | "fuga";

/** Uma criatura na luta. A posição em `foes` é o alvo; a vida é só dela. */
export interface Foe {
  creature: Creature;
  name: string;
  hp: number;
  guarding: boolean;
  poison: number;
  stunned: boolean;
  /** Rodadas em que não pode ser atordoada de novo. */
  steady: number;
  robbed: boolean;
}

/** O que aconteceu na última ação, na ordem, para a tela mostrar. */
export interface BattleEvent {
  /** "heroi", "aliado0", "criatura2". */
  actor: string;
  target?: string;
  /** Dano, ou cura quando `heal`. */
  amount?: number;
  heal?: boolean;
  /** Fraqueza ou resistência, para o destaque. */
  hit?: "fraqueza" | "resistencia";
  /** Reforço que acaba de chegar em `target`. */
  arrives?: true;
  text: string;
}

export interface BattleReward {
  outcome: BattleOutcome;
  /** Vida ao sair, para quem chama aplicar. */
  hp: number;
  /** Vida máxima já com o vigor ganho aqui. */
  maxHp: number;
  /** Habilidades que melhoraram, de 0 a 100. */
  grew: { art: Art; from: number; to: number }[];
  learned: string[];
  drops: Record<string, number>;
}

export interface Battle {
  biome: Biome;
  night?: true;
  round: number;
  /** Sobe a cada ação aceita. */
  serial: number;
  boss: boolean;
  hero: {
    hp: number; maxHp: number;
    /** Grau de técnica: decide o que se sabe fazer. */
    technique: number;
    /** Soma fixa ao golpe e às habilidades: corpo, prática e arma. */
    power: number; craft: number; armor: number; speed: number; luck: number; antidote: boolean;
    breath: number; maxBreath: number;
    guarding: boolean; poison: number; stunned: boolean; steady: number;
    invincible: boolean;
    /** Rodadas com metade do dano. */
    shield: number;
    /** Vida no começo de cada rodada. */
    past: number[];
  };
  allies: Ally[];
  foes: Foe[];
  echo: boolean;
  echoed: boolean;
  /** Magias das ruínas: as que se sabe e as já usadas nesta luta. */
  magics: string[];
  cast: string[];
  calls: number;
  fleeTries: number;
  /** Ids das criaturas vencidas. */
  fallen: string[];
  /** Prática que as vencidas valem. */
  xp: number;
  /** O que o herói fez, para saber o que melhora. */
  used: Record<Art, number>;
  /** O que as vencidas soltaram; só vai para a sacola na vitória. */
  loot: Record<string, number>;
  /** O que a Mão Leve tirou; já está na sacola. */
  stolen: Record<string, number>;
  /** Curas da sacola, para a tela. */
  cures: { id: string; n: number }[];
  log: string[];
  events: BattleEvent[];
  outcome: BattleOutcome | null;
  reward?: BattleReward;
}

export interface BattleHero { hp: number; maxHp: number; bonus?: number }
export interface BattleOptions {
  biome?: Biome; echo?: boolean;
  /** Fôlego a mais ou a menos no começo, por coragem ou medo. */
  nerve?: number;
  night?: boolean;
}

// ---------- equipamento e prática ----------

const itemOf = (id: string | undefined): AdventureItem | undefined => (id ? ITEMS[id] ?? STARTER_GEAR.find((g) => g.id === id) : undefined);

export interface GearBonus {
  power: number;
  armor: number;
  speed: number;
  /** Soma à chance de drop: 0.2 é um quinto a mais. */
  luck: number;
  antidote: boolean;
  /** Multiplica a frequência de batalhas no campo. */
  encounters: number;
}

export function gearBonus(realm: Realm): GearBonus {
  const charm = itemOf(realm.gear.amuleto);
  const value = (effect: AdventureItem["effect"]) => (charm?.effect === effect ? charm?.power ?? 0 : 0);
  return {
    power: (itemOf(realm.gear.arma)?.power ?? 0) + mastery(realm, realm.gear.arma),
    armor: (itemOf(realm.gear.armadura)?.power ?? 0) + mastery(realm, realm.gear.armadura),
    speed: value("agilidade"),
    luck: value("sorte") / 100,
    antidote: charm?.effect === "veneno",
    encounters: Math.max(0, 1 - value("encontros") / 100),
  };
}

/** Veste um item da sacola; o que estava no lugar volta para ela. Devolve o motivo da recusa. */
export function equip(realm: Realm, itemId: string): string | null {
  const item = itemOf(itemId);
  if (!item || (item.kind !== "arma" && item.kind !== "armadura" && item.kind !== "amuleto")) return "Isso não se veste";
  if (!lose(realm, { [itemId]: 1 })) return "Não está na sacola";
  const old = realm.gear[item.kind];
  if (old) gain(realm, old);
  realm.gear[item.kind] = itemId;
  return null;
}

/** Prática acumulada que cada grau pede; o primeiro não pede nada. */
const NEED = Array.from({ length: COMBAT.maxRank }, (_, n) => Array.from({ length: n }, (_, r) => COMBAT.practiceNext(r + 1)).reduce((a, x) => a + x, 0));
/** Prática que põe uma habilidade exatamente neste grau. */
export const practiceFor = (rank: number) => NEED[Math.min(COMBAT.maxRank, Math.max(1, rank)) - 1]!;
export const rankOf = (practice: number) => NEED.filter((n) => n <= practice).length;

/** A habilidade de 0 a 100, como aparece na tela. */
export function artValue(practice: number): number {
  const rank = rankOf(practice);
  const part = rank < COMBAT.maxRank ? (practice - NEED[rank - 1]!) / COMBAT.practiceNext(rank) : 0;
  return Math.floor(((rank - 1 + part) / (COMBAT.maxRank - 1)) * 100);
}

export const ranksOf = (realm: Realm): Record<Art, number> => ({
  golpe: rankOf(realm.arts.golpe), vigor: rankOf(realm.arts.vigor), tecnica: rankOf(realm.arts.tecnica),
});

/** Preparo para um lugar: só uma estimativa, para avisar do perigo. */
export function readiness(realm: Realm): number {
  const { golpe, vigor, tecnica } = ranksOf(realm);
  return Math.round((Math.max(golpe, tecnica) + vigor) / 2);
}

/** Quanto um lugar assusta quem tem este preparo. */
export function dangerOf(realm: Realm, level: number): string {
  const gap = level - readiness(realm);
  return gap > 4 ? "mortal" : gap > 2 ? "perigoso" : gap >= -2 ? "à sua altura" : "tranquilo";
}

/** Vida que o vigor soma à do corpo. Quem calcula a vida máxima do herói soma isto. */
export const vigorHp = (rank: number) => COMBAT.perRank.hp * (rank - 1);

/** Divide a prática de uma luta entre o que se fez nela. */
export function practiceArts(realm: Realm, amount: number, used: Record<Art, number>): void {
  const arts = Object.keys(ARTS) as Art[];
  // Um pouco para todas, para nenhuma ficar parada numa luta curta.
  const weight = (art: Art) => 1 + used[art] * COMBAT.use[art];
  const total = arts.reduce((n, art) => n + weight(art), 0);
  for (const art of arts) {
    const share = Math.min(COMBAT.focus, weight(art) / total);
    realm.arts[art] = Math.min(practiceFor(COMBAT.maxRank), realm.arts[art] + Math.round(amount * arts.length * share));
  }
}

/** Habilidades que o herói conhece nesta luta. */
export const skillsOf = (battle: Battle): Skill[] => SKILLS.filter((s) => (s.magic ? (s.id === "eco" ? battle.echo : battle.magics.includes(s.id)) : s.rank <= battle.hero.technique));

/** Motivo pelo qual a habilidade não pode ser usada agora. */
export function skillBlock(battle: Battle, skill: Skill): string | null {
  if (skill.id === "eco" && battle.echoed) return "O eco só responde uma vez por luta";
  if (battle.cast.includes(skill.id)) return "Só responde uma vez por luta";
  if (skill.toll && battle.hero.hp <= Math.ceil(battle.hero.maxHp * skill.toll)) return "Falta vida para pagar";
  if (skill.effect === "lembrar" && remembered(battle) <= battle.hero.hp) return "Não há vida a lembrar";
  if (battle.hero.breath < skill.cost) return "Falta fôlego";
  if (skill.effect === "curar" && battle.hero.hp >= battle.hero.maxHp && !battle.hero.poison) return "A vida já está cheia";
  return null;
}

/** A vida de duas rodadas atrás, ou a do começo. */
const remembered = ({ hero }: Battle): number => hero.past[Math.max(0, hero.past.length - MAGIC.back)] ?? hero.hp;

// ---------- luta ----------

const roll = (rng: Rng, [min, max]: [number, number]) => min + Math.floor(nextRandom(rng) * (max - min + 1));
const chance = (rng: Rng, p: number) => nextRandom(rng) < p;
const HERO = "heroi";
const foeKey = (n: number) => `criatura${n}`;

const newFoe = (creature: Creature, name: string): Foe => ({
  creature, name, hp: creature.hp, guarding: false, poison: 0, stunned: false, steady: 0, robbed: false,
});

function refreshCures(battle: Battle, realm: Realm): void {
  battle.cures = Object.keys(realm.bag).filter((id) => itemOf(id)?.kind === "cura" && has(realm, id))
    .sort((a, b) => itemOf(a)!.power! - itemOf(b)!.power!).map((id) => ({ id, n: realm.bag[id]! }));
}

export function startBattle(realm: Realm, hero: BattleHero, allies: Ally[], group: Creature[], opts: BattleOptions = {}): Battle {
  const crowd = group.slice(0, COMBAT.maxFoes);
  if (!crowd.length) throw new Error("Batalha sem criaturas");
  const gear = gearBonus(realm);
  const ranks = ranksOf(realm);
  const might = (rank: number) => (hero.bonus ?? 0) + Math.floor(COMBAT.perRank.damage * (rank - 1)) + gear.power;
  const maxBreath = COMBAT.breath.base + Math.floor(ranks.vigor / COMBAT.breath.ranksPerPoint);
  // Um grupo da mesma espécie se distingue por letra.
  const repeated = (c: Creature) => crowd.filter((o) => o.id === c.id).length > 1;
  const count: Record<string, number> = {};
  const foes = crowd.map((c) => {
    const n = (count[c.id] = (count[c.id] ?? 0) + 1);
    return newFoe(c, repeated(c) ? `${c.name} ${"ABCD"[n - 1]}` : c.name);
  });
  const battle: Battle = {
    biome: opts.biome ?? crowd[0]!.biomes[0]!, ...(opts.night && { night: true as const }), round: 1, serial: 0, boss: crowd.some((c) => c.rank === "chefe"),
    hero: {
      hp: Math.min(hero.maxHp, Math.max(1, hero.hp)), maxHp: hero.maxHp, technique: ranks.tecnica,
      power: might(ranks.golpe), craft: might(ranks.tecnica),
      armor: gear.armor, speed: COMBAT.speed + gear.speed, luck: gear.luck, antidote: gear.antidote,
      breath: Math.max(1, Math.min(maxBreath + 1, maxBreath + (opts.nerve ?? 0))), maxBreath, guarding: false, poison: 0, stunned: false, steady: 0, invincible: !!realm.invincible, shield: 0, past: [],
    },
    allies: allies.slice(0, COMBAT.maxAllies).map((a) => ({ id: a.id, name: a.name, hit: [...a.hit] })),
    foes, echo: !!opts.echo, echoed: false, magics: SKILLS.filter((s) => realm.flags[`magia:${s.id}`]).map((s) => s.id), cast: [], calls: 0, fleeTries: 0, fallen: [], xp: 0, used: noArts(), loot: {}, stolen: {}, cures: [],
    log: [crowd.length > 1 ? `${crowd.length} criaturas aparecem!` : `${crowd[0]!.name} aparece!`], events: [], outcome: null,
  };
  refreshCures(battle, realm);
  return battle;
}

const alive = (battle: Battle) => battle.foes.flatMap((f, n) => (f.hp > 0 ? [n] : []));

function tell(battle: Battle, event: BattleEvent): void {
  battle.events.push(event);
  battle.log.push(event.text);
}

/** Tira vida de uma criatura; se cair, conta a prática e sorteia o que ela solta. */
function hurtFoe(battle: Battle, rng: Rng, n: number, amount: number): void {
  const foe = battle.foes[n]!;
  foe.hp = Math.max(0, foe.hp - amount);
  if (foe.hp > 0) return;
  const { creature } = foe;
  Object.assign(foe, { poison: 0, stunned: false, guarding: false });
  battle.fallen.push(creature.id);
  battle.xp += creature.xp;
  for (const d of creature.drops) if (chance(rng, d.chance * (1 + battle.hero.luck))) battle.loot[d.item] = (battle.loot[d.item] ?? 0) + 1;
  battle.log.push(`${foe.name} foi derrotado.`);
  if (!alive(battle).length) battle.outcome = "vitoria";
}

function strike(battle: Battle, rng: Rng, actor: string, n: number, blow: number, label: string, element?: Element, pierce = false): void {
  const foe = battle.foes[n]!;
  const { weak, resists, guard } = foe.creature;
  const hit = element && element === weak ? "fraqueza" : element && element === resists ? "resistencia" : undefined;
  let damage = blow * (hit === "fraqueza" ? COMBAT.weak : hit ? COMBAT.resist : 1) - (pierce ? 0 : guard);
  if (foe.guarding && !pierce) damage *= COMBAT.defend;
  const amount = Math.max(1, Math.round(damage));
  const extra = hit === "fraqueza" ? " Ponto fraco!" : hit ? " Quase não sente." : "";
  tell(battle, { actor, target: foeKey(n), amount, ...(hit && { hit }), text: `${label}: ${amount} de dano em ${foe.name}.${extra}` });
  hurtFoe(battle, rng, n, amount);
}

function heal(battle: Battle, amount: number, label: string): void {
  const { hero } = battle;
  const healed = Math.min(amount, hero.maxHp - hero.hp);
  hero.hp += healed;
  hero.poison = 0;
  tell(battle, { actor: HERO, target: HERO, amount: healed, heal: true, text: `${label}: recupera ${healed} de vida.` });
}

function steal(battle: Battle, realm: Realm, n: number, sure = false): void {
  const foe = battle.foes[n]!;
  const drops = [...foe.creature.drops].sort((a, b) => a.chance - b.chance);
  const got = foe.robbed ? undefined : drops.find((d) =>
    sure || chance(realm.rng, Math.min(STEAL.max, d.chance * (STEAL.easy[d.item] ?? STEAL.ease) * (1 + battle.hero.luck))));
  if (!got) return tell(battle, { actor: HERO, text: foe.robbed ? `${foe.name} não tem mais nada.` : "A mão volta vazia." });
  foe.robbed = true;
  gain(realm, got.item);
  battle.stolen[got.item] = (battle.stolen[got.item] ?? 0) + 1;
  tell(battle, { actor: HERO, text: `Você pega ${itemOf(got.item)?.name ?? got.item}!` });
}

function useSkill(battle: Battle, realm: Realm, skill: Skill, target: number): void {
  const { hero } = battle;
  const { rng } = realm;
  hero.breath -= skill.cost;
  if (skill.id === "eco") battle.echoed = true;
  else if (skill.magic) battle.cast.push(skill.id);
  if (skill.toll && !hero.invincible) {
    const paid = Math.ceil(hero.maxHp * skill.toll);
    hero.hp -= paid;
    tell(battle, { actor: HERO, target: HERO, amount: paid, text: `${skill.name} cobra ${paid} de vida.` });
  }
  if (skill.effect === "lembrar") return heal(battle, Math.max(0, remembered(battle) - hero.hp), skill.name);
  if (skill.effect === "avos") {
    heal(battle, Math.round(hero.maxHp * MAGIC.avos), skill.name);
    battle.allies.forEach((_, n) => { if (!battle.outcome) allyTurn(battle, rng, n, target); });
    return;
  }
  if (skill.effect === "jura") hero.shield = MAGIC.shield;
  if (skill.effect === "ouro") steal(battle, realm, target, true);
  if (skill.effect === "curar") return heal(battle, Math.round(hero.maxHp * HEAL_SHARE), skill.name);
  for (const n of skill.target === "todos" ? alive(battle) : [target]) {
    const foe = battle.foes[n]!;
    // A mão vai antes do golpe: quem cai também pode ser roubado.
    if (skill.effect === "roubar") steal(battle, realm, n);
    strike(battle, rng, HERO, n, (roll(rng, COMBAT.damage) + hero.craft) * skill.power, skill.name, skill.element, skill.magic);
    if (foe.hp <= 0) continue;
    if (skill.effect === "veneno" && foe.creature.resists !== "veneno") {
      foe.poison = COMBAT.poison.rounds;
      tell(battle, { actor: HERO, target: foeKey(n), text: `${foe.name} está envenenado.` });
    }
    if (skill.effect === "atordoar" && !foe.steady && chance(rng, foe.creature.rank === "chefe" ? COMBAT.stun.boss : COMBAT.stun.foe)) {
      foe.stunned = true;
      tell(battle, { actor: HERO, target: foeKey(n), text: `${foe.name} fica atordoado.` });
    }
  }
}

function heroTurn(battle: Battle, realm: Realm, action: BattleAction | null): void {
  const { hero } = battle;
  const { rng } = realm;
  if (hero.stunned || !action) {
    hero.stunned = false;
    hero.guarding = false;
    hero.steady = COMBAT.stun.steady;
    return tell(battle, { actor: HERO, text: "Você está atordoado e perde a vez." });
  }
  const living = alive(battle);
  const wanted = "target" in action ? action.target : undefined;
  const target = wanted !== undefined && living.includes(wanted) ? wanted : living[0]!;
  if (action.kind === "atacar") battle.used.golpe++;
  else if (action.kind === "habilidade") battle.used.tecnica++;
  if (action.kind === "atacar") strike(battle, rng, HERO, target, roll(rng, COMBAT.damage) + hero.power, "Você ataca");
  else if (action.kind === "habilidade") useSkill(battle, realm, SKILLS.find((s) => s.id === action.skill)!, target);
  else if (action.kind === "item") {
    lose(realm, { [action.item]: 1 });
    const item = itemOf(action.item)!;
    heal(battle, item.power ?? 0, item.name);
  } else if (action.kind === "defender") {
    hero.breath = Math.min(hero.maxBreath, hero.breath + COMBAT.breath.defend);
    tell(battle, { actor: HERO, text: "Você se defende e toma fôlego." });
  } else {
    const { base, perSpeed, retry, min, max } = COMBAT.flee;
    const fastest = Math.max(...living.map((n) => battle.foes[n]!.creature.speed));
    const odds = Math.min(max, Math.max(min, base + (hero.speed - fastest) * perSpeed + battle.fleeTries++ * retry));
    const escaped = chance(rng, odds);
    if (escaped) battle.outcome = "fuga";
    tell(battle, { actor: HERO, text: escaped ? "Você escapa." : "Você tenta fugir, mas não consegue." });
  }
}

function allyTurn(battle: Battle, rng: Rng, n: number, focus: number | undefined): void {
  const living = alive(battle);
  const target = focus !== undefined && living.includes(focus) ? focus : living[0]!;
  const ally = battle.allies[n]!;
  strike(battle, rng, `aliado${n}`, target, roll(rng, ally.hit), `${ally.name} ataca`);
}

/** Quem atende ao chamado: a própria espécie ou, no chefe, um comum parecido do bioma. */
function helperOf(battle: Battle, { creature }: Foe): Creature {
  if (creature.rank !== "chefe") return creature;
  const kin = BESTIARY.filter((c) => !c.rank && c.biomes.includes(battle.biome) && c.body === creature.body);
  return kin.at(-1) ?? creaturesOf(battle.biome, creature.level - 4).find((c) => !c.rank)!;
}

const canCall = (battle: Battle) => battle.calls < COMBAT.calls[battle.boss ? "chefe" : "comum"] && alive(battle).length < COMBAT.maxFoes;

/** Golpes que fazem sentido agora: ninguém se cura cheio nem chama sem lugar. */
function pickMove(battle: Battle, rng: Rng, foe: Foe, guarded: boolean): Move {
  const useful = foe.creature.moves.filter((m) =>
    m.power > 0 || (m.effect === "curar" ? foe.hp < foe.creature.hp : m.effect === "chamar" ? canCall(battle) : m.effect !== "defender" || !guarded));
  const moves = useful.length ? useful : foe.creature.moves;
  let ticket = nextRandom(rng) * moves.reduce((sum, m) => sum + m.weight, 0);
  return moves.find((m) => (ticket -= m.weight) < 0) ?? moves[0]!;
}

function healFoe(battle: Battle, n: number, amount: number, label: string): void {
  const foe = battle.foes[n]!;
  const healed = Math.min(amount, foe.creature.hp - foe.hp);
  if (healed <= 0) return;
  foe.hp += healed;
  tell(battle, { actor: foeKey(n), target: foeKey(n), amount: healed, heal: true, text: `${label}: recupera ${healed}.` });
}

function foeTurn(battle: Battle, rng: Rng, n: number): void {
  const foe = battle.foes[n]!;
  const { hero } = battle;
  const actor = foeKey(n);
  const guarded = foe.guarding;
  foe.guarding = false;
  if (foe.stunned) {
    foe.stunned = false;
    foe.steady = COMBAT.stun.steady;
    return tell(battle, { actor, text: `${foe.name} está atordoado e perde a vez.` });
  }
  const move = pickMove(battle, rng, foe, guarded);
  const label = `${foe.name} usa ${move.name}`;
  let dealt = 0;
  if (move.power > 0) {
    const cover = Math.floor(nextRandom(rng) / COMBAT.cover);
    if (cover < battle.allies.length) return tell(battle, { actor, target: `aliado${cover}`, text: `${label}. ${battle.allies[cover]!.name} segura o golpe.` });
    const blow = Math.max(1, Math.round(roll(rng, foe.creature.damage) * move.power * (battle.night && COMBAT.night.bodies.includes(foe.creature.body) ? COMBAT.night.power : 1)) - hero.armor);
    dealt = hero.invincible ? 0 : Math.min(hero.hp, hero.guarding || hero.shield ? Math.ceil(blow * COMBAT.defend) : blow);
    hero.hp -= dealt;
    tell(battle, { actor, target: HERO, amount: dealt, text: `${label}: ${hero.invincible ? "você nem sente" : `${dealt} de dano`}.` });
    if (hero.hp <= 0) {
      battle.outcome = "derrota";
      battle.log.push("Você desmaia.");
      return;
    }
  }
  if (move.effect === "veneno" && !hero.poison && !hero.antidote && !hero.invincible && chance(rng, COMBAT.poison.chance)) {
    hero.poison = COMBAT.poison.rounds;
    tell(battle, { actor, target: HERO, text: "Você está envenenado." });
  } else if (move.effect === "atordoar" && !hero.guarding && !hero.steady && !hero.stunned && !hero.invincible && chance(rng, COMBAT.stun.hero)) {
    hero.stunned = true;
    tell(battle, { actor, target: HERO, text: "Você fica atordoado." });
  } else if (move.effect === "curar") {
    healFoe(battle, n, Math.round(move.power > 0 ? dealt * COMBAT.heal.drain : foe.creature.hp * COMBAT.heal.alone), move.power > 0 ? foe.name : label);
  } else if (move.effect === "defender") {
    foe.guarding = true;
    tell(battle, { actor, text: `${label} e se protege.` });
  } else if (move.effect === "chamar") {
    if (!canCall(battle)) return tell(battle, { actor, text: `${label}, mas ninguém vem.` });
    battle.calls++;
    const helper = helperOf(battle, foe);
    // Sem lugar livre, a que chega ocupa o de uma vencida.
    const slot = battle.foes.length < COMBAT.maxFoes ? battle.foes.length : battle.foes.findIndex((f) => f.hp <= 0);
    battle.foes[slot] = newFoe(helper, `${helper.name} (reforço)`);
    tell(battle, { actor, target: foeKey(slot), arrives: true, text: `${label}: chega ${helper.name}!` });
  }
}

/** Fim de rodada: veneno, fôlego e firmeza. */
function endRound(battle: Battle, rng: Rng): void {
  const { hero } = battle;
  const { poison } = COMBAT;
  for (const n of alive(battle)) {
    const foe = battle.foes[n]!;
    if (foe.steady) foe.steady--;
    if (!foe.poison) continue;
    foe.poison--;
    const amount = Math.max(1, Math.round(foe.creature.hp * (foe.creature.rank === "chefe" ? poison.bossFoe : poison.foe)));
    tell(battle, { actor: "veneno", target: foeKey(n), amount, text: `O veneno tira ${amount} de ${foe.name}.` });
    hurtFoe(battle, rng, n, amount);
  }
  if (hero.steady) hero.steady--;
  if (hero.shield) hero.shield--;
  if (hero.poison && !battle.outcome) {
    hero.poison--;
    const amount = hero.invincible ? 0 : Math.min(hero.hp - 1, Math.max(1, Math.round(hero.maxHp * poison.hero)));
    hero.hp -= amount;
    if (amount) tell(battle, { actor: "veneno", target: HERO, amount, text: `O veneno tira ${amount} de você.` });
  }
  hero.breath = Math.min(hero.maxBreath, hero.breath + COMBAT.breath.regen);
  battle.round++;
}

function playRound(battle: Battle, realm: Realm, action: BattleAction | null): void {
  const { hero } = battle;
  const { rng } = realm;
  const { hp } = hero;
  // Defender vale desde o começo da rodada, mesmo contra quem é mais rápido.
  hero.guarding = action?.kind === "defender" && !hero.stunned;
  const focus = action && "target" in action ? action.target : undefined;
  // Aguentar a rodada, de guarda ou não, é o que dá vigor.
  battle.used.vigor += hero.guarding ? 2 : 1;
  const order = [
    { speed: hero.speed, rank: 0, go: () => heroTurn(battle, realm, action) },
    ...battle.allies.map((_, n) => ({ speed: COMBAT.speed, rank: 1 + n, go: () => allyTurn(battle, rng, n, focus) })),
    ...alive(battle).map((n) => ({ speed: battle.foes[n]!.creature.speed, rank: 10 + n, go: () => {
      if (battle.foes[n]!.hp > 0) foeTurn(battle, rng, n);
    } })),
  ].sort((a, b) => b.speed - a.speed || a.rank - b.rank);
  // Reforço que ocupa o lugar de uma vencida só age na rodada seguinte.
  const present = [...battle.foes];
  for (const turn of order) {
    if (battle.outcome) return;
    if (turn.rank >= 10 && battle.foes[turn.rank - 10] !== present[turn.rank - 10]) continue;
    turn.go();
  }
  hero.past.push(hp);
  if (!battle.outcome) endRound(battle, rng);
}

/** Motivo pelo qual a ação não vale agora; null se vale. */
function refuse(battle: Battle, realm: Realm, action: BattleAction): string | null {
  if (battle.outcome) return "A luta já acabou";
  if (action.kind === "fugir" && battle.boss) return "Não dá para fugir deste adversário";
  if (action.kind === "item") {
    if (itemOf(action.item)?.kind !== "cura") return "Isso não se usa aqui";
    if (!has(realm, action.item)) return "Não está na sacola";
    if (battle.hero.hp >= battle.hero.maxHp && !battle.hero.poison) return "A vida já está cheia";
  }
  if (action.kind === "habilidade") {
    const skill = skillsOf(battle).find((s) => s.id === action.skill);
    return skill ? skillBlock(battle, skill) : "Você ainda não sabe fazer isso";
  }
  return null;
}

/** Joga a rodada com a ação do herói. Devolve o motivo se for recusada, sem gastar a vez. */
export function act(battle: Battle, realm: Realm, action: BattleAction): string | null {
  const reason = refuse(battle, realm, action);
  if (reason) return reason;
  battle.events = [];
  battle.serial++;
  battle.hero.invincible = !!realm.invincible;
  playRound(battle, realm, action);
  // Atordoado depois de agir: a próxima rodada passa sozinha, sem pedir uma escolha à toa.
  while (!battle.outcome && battle.hero.stunned) playRound(battle, realm, null);
  battle.log = battle.log.slice(-40);
  refreshCures(battle, realm);
  return null;
}

/**
 * Fecha a luta decidida: prática das vencidas em qualquer desfecho, drops só
 * na vitória. Chamar de novo devolve o mesmo resultado sem pagar duas vezes.
 */
export function finishBattle(battle: Battle, realm: Realm): BattleReward | null {
  if (!battle.outcome) return null;
  if (battle.reward) return battle.reward;
  const before = ranksOf(realm);
  const old = { ...realm.arts };
  practiceArts(realm, battle.xp, battle.used);
  const after = ranksOf(realm);
  for (const id of battle.fallen) realm.seen[id] = (realm.seen[id] ?? 0) + 1;
  const drops = battle.outcome === "vitoria" ? { ...battle.loot } : {};
  for (const [item, n] of Object.entries(drops)) gain(realm, item, n);
  const more = COMBAT.perRank.hp * (after.vigor - before.vigor);
  battle.reward = {
    outcome: battle.outcome, hp: battle.hero.hp > 0 ? battle.hero.hp + more : 0, maxHp: battle.hero.maxHp + more,
    drops,
    grew: (Object.keys(ARTS) as Art[]).map((art) => ({ art, from: artValue(old[art]), to: artValue(realm.arts[art]) })).filter((g) => g.to > g.from),
    learned: SKILLS.filter((s) => !s.magic && s.rank > before.tecnica && s.rank <= after.tecnica).map((s) => s.id),
  };
  return battle.reward;
}
