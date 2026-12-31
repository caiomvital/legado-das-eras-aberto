import { REGIONS } from "../content/regioes";
import { hasHorse } from "./ware";
import { gearBonus, rankOf, vigorHp } from "./battle";
import { bodyOf, practice, stopWork } from "./person";
import { createAdventure, deliverItem, endEncounter, foeOf, stepAdventure, type Adventure, type AdventureData, type Outcome } from "./adventure";
import { advanceClock, createClock, setPause, TICK, TICKS_PER_DAY, timeOfDay, type Clock } from "./clock";
import { away } from "./expedition";
import { dismiss } from "./dungeon";
import { shape } from "./nature";
import { injure, injuredDays, INJURY, perish } from "./survival";
import { tickRivals } from "./rivals";
import { createEconomy, HERO_ACCOUNT, tickEconomy, type Economy, type EconomyContext, type Stocks } from "./economy";
import type { Grid, Point } from "./grid";
import { pay } from "./money";
import { observe } from "./knowledge";
import { commandMoveTo, createHero, STEP, stepHero, type Hero } from "./hero";
import { createWorld, tickWorld, type Routine, type World } from "./world";

export const HERO_ID = "heroi";

export interface Game {
  clock: Clock;
  hero: Hero;
  world: World;
  /** Quantas tarefas tem a rotina de cada pessoa, para conferir salvamentos. */
  routineSteps: Record<string, number>;
  /** Posição do herói no passo anterior e tempo ainda não simulado. */
  heroPrev: Point;
  heroPending: number;
  economy: { context: EconomyContext; state: Economy } | null;
  adventure: { data: AdventureData; state: Adventure } | null;
}

export function createGame(
  spawn: Point,
  routines: Routine[],
  seed: number,
  economy?: { context: EconomyContext; initial?: Stocks },
  adventure?: AdventureData,
): Game {
  return {
    clock: createClock(),
    hero: { ...createHero(spawn), pace: 0 },
    world: createWorld(routines, seed, economy?.context.grid.road?.ends[0]),
    routineSteps: Object.fromEntries(routines.map((r) => [r.id, r.work.length])),
    heroPrev: { x: spawn.x, z: spawn.z },
    heroPending: 0,
    adventure: adventure ? { data: adventure, state: createAdventure(adventure, seed) } : null,
    economy: economy ? { context: economy.context, state: createEconomy(economy.context.data, economy.initial, seed) } : null,
  };
}

/** Leva ao herói o que o corpo dele permite. */
function applyBody(game: Game): void {
  const person = game.economy?.state.person;
  const { adventure, hero } = game;
  if (!person || !adventure) return;
  const body = bodyOf(person, adventure.data.hero.hp);
  const hurt = injuredDays(adventure.state, timeOfDay(game.world.tick).day) > 0;
  // O que se aprende em batalha também dá fôlego de vida.
  const full = body.maxHp + vigorHp(rankOf(game.economy!.state.realm?.arts.vigor ?? 0));
  const maxHp = hurt ? Math.round(full * (1 - INJURY.hpLoss)) : full;
  adventure.state.maxHp = maxHp;
  // Nos combates da vila e das ruínas, a arma pesa menos que nos campos, onde as criaturas aguentam mais.
  const gear = game.economy!.state.realm ? gearBonus(game.economy!.state.realm) : null;
  adventure.state.bonus = body.damage - (hurt ? INJURY.damageLoss : 0) + Math.ceil((gear?.power ?? 0) / 2);
  adventure.state.armor = Math.ceil((gear?.armor ?? 0) / 2);
  adventure.state.hp = Math.min(adventure.state.hp, maxHp);
  hero.speed = body.speed;
  // Nas ruínas e nos lugares distantes, vai-se a pé.
  hero.horse = hasHorse(game.economy!.state) && !away(game.economy!.state) && hero.x < REGIONS.arquivo.x0;
}

/** Um passo do mundo com o herói presente. */
export function stepWorld(grid: Grid, game: Game, routines: Routine[]): void {
  tickWorld(grid, game.world, routines);
  if (!game.economy) return;
  const { context, state } = game.economy;
  // Fora da vila, o herói não come aqui nem vê o que acontece.
  const gone = away(state);
  state.heroAt = gone ? undefined : { x: game.hero.x, z: game.hero.z };
  applyBody(game);
  tickEconomy(context, state, game.world);
  const dungeon = game.adventure?.state.dungeon;
  if (dungeon && game.adventure!.data.dungeon) tickRivals(game.adventure!.data.dungeon, dungeon, state, game.world);
  // A cada hora de jogo, o herói repara no que está à volta.
  if (!gone && game.world.tick % (TICKS_PER_DAY / 24) === 0) observe(context, state, game.world, routines, game.hero);
}

/** Avança a partida pelo tempo real decorrido. `manual` é a direção do teclado no mundo. */
export function advanceGame(
  grid: Grid,
  game: Game,
  routines: Routine[],
  realSeconds: number,
  manual: Point | null,
): void {
  const before = game.clock.pending;
  const { gameSeconds, ticks } = advanceClock(game.clock, realSeconds);
  let done = 0;
  const tick = () => {
    stepWorld(grid, game, routines);
    done++;
  };

  // O herói usa o mesmo relógio, em passos menores para responder ao teclado.
  // Os dois avançam em ordem de tempo; no empate, o mundo vai primeiro.
  game.heroPending += gameSeconds;
  while (game.heroPending >= STEP - 1e-9) {
    /** Instante deste passo do herói, contado do começo do quadro. */
    const at = gameSeconds - game.heroPending + STEP;
    while (done < ticks && TICK - before + done * TICK <= at + 1e-9) tick();
    game.heroPrev = { x: game.hero.x, z: game.hero.z };
    stepHero(grid, game.hero, manual);
    // Quem anda larga o que estava fazendo.
    if (game.economy && game.hero.moving) stopWork(game.economy.state);
    game.heroPending -= STEP;
    const { adventure } = game;
    // No reino o corpo do herói não está na vila: nada o encontra lá.
    const realmAt = game.economy?.state.realm?.at;
    if (adventure && !/^(campo|ruina)_/.test(realmAt ?? "") && stepAdventure(adventure.data, adventure.state, game.hero, STEP)) {
      // O mundo para no instante do encontro; o resto do quadro não acontece.
      setPause(game.clock, "combate", true);
      game.clock.pending = Math.max(0, before + at - done * TICK);
      game.hero.path = [];
      game.hero.moving = false;
      game.heroPrev = { x: game.hero.x, z: game.hero.z };
      game.heroPending = 0;
      return;
    }
  }
  while (done < ticks) tick();
}

/** Encerra um combate decidido, aplica recuo ou resgate e solta o mundo. */
export function finishCombat(grid: Grid, game: Game): Outcome | null {
  const { adventure, hero } = game;
  if (!adventure) return null;
  const from = adventure.state.encounter?.from;
  const foe = foeOf(adventure.data, adventure.state.encounter);
  const hpBefore = adventure.state.hp;
  const outcome = endEncounter(adventure.data, adventure.state);
  if (!outcome) return null;
  const person = game.economy?.state.person;
  if (person && outcome !== "fuga") practice(person, "espada", outcome === "vitoria" ? 8 : 4);
  const maxHp = adventure.state.maxHp ?? adventure.data.hero.hp;
  // A derrota já devolveu a vida; a ferida olha como se saiu da luta.
  const left = { ...adventure.state, hp: hpBefore };
  if (outcome === "derrota" && game.economy) perish(game.economy.state, adventure.state, timeOfDay(game.world.tick).day);
  if (outcome !== "fuga") shape(person, "coragem", outcome === "vitoria" ? 2 : -2);
  if (injure(left, timeOfDay(game.world.tick).day, outcome === "derrota", maxHp)) adventure.state.hurt = left.hurt;
  if (outcome === "derrota") {
    Object.assign(hero, adventure.data.rescueAt);
    hero.path = [];
    // Depois de uma derrota, cada um volta para casa.
    const dungeon = adventure.state.dungeon;
    for (const ally of [...(dungeon?.party ?? [])]) dismiss(dungeon!, game.world, ally.id, adventure.data.rescueAt);
  } else if (outcome === "fuga" && from) {
    // Recua andando na direção oposta à criatura.
    const at = foe.at;
    const length = Math.hypot(from.x - at.x, from.z - at.z) || 1;
    const far = adventure.data.reach.rearm + 1;
    commandMoveTo(grid, hero, { x: at.x + ((from.x - at.x) / length) * far, z: at.z + ((from.z - at.z) / length) * far });
  }
  game.heroPrev = { x: hero.x, z: hero.z };
  setPause(game.clock, "combate", false);
  return outcome;
}

/** Entrega o item da missão e transfere a recompensa reservada, uma única vez. */
export function deliverQuest(game: Game): boolean {
  const { adventure, economy } = game;
  if (!adventure || !deliverItem(adventure.state)) return false;
  if (economy) {
    const { escrow } = economy.context.data.money;
    const day = timeOfDay(game.world.tick).day;
    pay(economy.state.money, day, escrow, HERO_ACCOUNT, adventure.data.quest.reward, "missão");
  }
  return true;
}

/** Instante do mundo em segundos de jogo, com a fração do passo atual. */
export function worldSeconds(game: Game): number {
  return (game.world.tick + Math.max(0, game.clock.pending / TICK)) * TICK;
}

/** O que uma pessoa está fazendo, sem nenhuma informação sobre como desenhá-la. */
export interface PersonState {
  id: string;
  position: Point;
  dirX: number;
  dirZ: number;
  moving: boolean;
  travelled: number;
  working: boolean;
  resting: boolean;
  /** Material nos braços, pelo ID do item. */
  carrying: string | null;
}

/** Estados de todas as pessoas, com a posição interpolada entre passos. */
export function personStates(game: Game): PersonState[] {
  const lerp = (a: Point, b: Point, t: number): Point => ({ x: a.x + (b.x - a.x) * t, z: a.z + (b.z - a.z) * t });
  const heroAlpha = Math.max(0, game.heroPending / STEP);
  const worldAlpha = Math.max(0, game.clock.pending / TICK);
  const { hero } = game;
  return [
    {
      id: HERO_ID,
      position: lerp(game.heroPrev, hero, heroAlpha),
      dirX: hero.dirX, dirZ: hero.dirZ, moving: hero.moving, travelled: hero.travelled,
      working: false, resting: false, carrying: null,
    },
    ...game.world.villagers.filter((v) => !v.away).map((v) => ({
      id: v.id,
      position: lerp({ x: v.prevX, z: v.prevZ }, v, worldAlpha),
      dirX: v.dirX, dirZ: v.dirZ, travelled: v.travelled,
      moving: v.x !== v.prevX || v.z !== v.prevZ,
      working: v.activity === "trabalhando",
      resting: v.activity === "descansando" && (v.stay ? !v.stay.look : v.period === "descanso"),
      carrying: Object.keys(game.economy?.state.cargo[v.id] ?? {})[0] ?? null,
    })),
    ...(game.economy?.state.travelers?.here ?? []).filter((t) => !t.inside).map((t) => ({
      id: t.id,
      position: lerp({ x: t.prevX, z: t.prevZ }, t, worldAlpha),
      dirX: t.dirX, dirZ: t.dirZ, travelled: t.travelled,
      moving: t.x !== t.prevX || t.z !== t.prevZ,
      working: false, resting: t.step?.goal === "dormir" && t.arrived, carrying: null,
    })),
  ];
}
