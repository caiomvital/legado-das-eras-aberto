import { TICK, TICKS_PER_SECOND, timeOfDay } from "./clock";
import { sideOf, type Grid, type Point } from "./grid";
import { advanceAlong, findPath, segmentClear, type Walker } from "./path";
import { nextRandom, type Rng } from "./rng";

export const VILLAGER_RADIUS = 0.3;
export const VILLAGER_SPEED = 2;
const RETRY_TICKS = 2 * TICKS_PER_SECOND;

export interface Task {
  spot: Point;
  /** Segundos de jogo no local. */
  seconds: number;
  /** Texto enquanto trabalha no local. */
  doing: string;
  /** Texto enquanto vai até o local. */
  going: string;
  /** Carrega um fardo no caminho até este local. */
  carry?: boolean;
  /** Para onde olhar ao chegar. */
  look?: Point;
  /** Feito dentro de um prédio, e o que se faz lá. Do lado de fora, a pessoa está à porta. */
  indoors?: { place: string; as: "cozinha" | "atende" | "mesa" };
}

export interface Routine {
  id: string;
  work: Task[];
  lunch: Task;
  home: Task;
  /** Passos de caminhada até o trabalho: sai de casa esse tanto antes da hora. */
  early?: number;
  /** Ainda não chegou à vila. */
  away?: boolean;
}

export type Period = "trabalho" | "almoco" | "descanso";
export type Activity = "andando" | "trabalhando" | "descansando" | "esperando";

export interface Villager extends Walker {
  id: string;
  /** Posição no passo anterior, para interpolar o desenho. */
  prevX: number;
  prevZ: number;
  period: Period;
  /** Índice da tarefa de trabalho atual. */
  step: number;
  activity: Activity;
  remaining: number;
  retry: number;
  /** Tarefa dada de fora (trabalho da economia); suspende a rotina. */
  errand: Task | null;
  /** Fica em outro lugar no tempo livre, ou o dia todo se está doente. */
  stay?: Task;
  /** Porta da casa que ganhou, no lugar da que a rotina prevê. */
  home?: Point;
  /** Fora do mundo até ser chamado. */
  away?: boolean;
  /** Passos que faltam para atravessar a estrada. */
  travel?: number;
}

export interface World {
  tick: number;
  /** Passos que a estrada leva hoje; calçada, fica mais curta. */
  roadTicks?: number;
  rng: Rng;
  villagers: Villager[];
}

export function periodAt(hour: number): Period {
  if (hour === 12) return "almoco";
  return hour >= 6 && hour < 18 ? "trabalho" : "descanso";
}

/** O período de cada um: de manhã, quem mora longe põe-se a caminho mais cedo. */
const periodOf = (routine: Routine, tick: number): Period => {
  const { hour } = timeOfDay(tick), now = periodAt(hour);
  return now === "descanso" && hour < 6 && routine.early ? periodAt(timeOfDay(tick + routine.early).hour) : now;
};

export function currentTask(routine: Routine, v: Villager): Task {
  if (v.errand) return v.errand;
  if (v.stay) return v.stay;
  if (v.period === "almoco") return routine.lunch;
  if (v.period === "descanso") return v.home ? { ...routine.home, spot: v.home, doing: "Descansando em casa" } : routine.home;
  return routine.work[v.step]!;
}

export function taskText(routine: Routine, v: Villager): string {
  const task = currentTask(routine, v);
  if (v.travel) return `Na estrada: ${task.going.toLowerCase()}`;
  if (v.activity === "esperando") return `Esperando: caminho bloqueado (${task.going.toLowerCase()})`;
  return v.activity === "andando" ? task.going : task.doing;
}

export function createWorld(routines: Routine[], seed: number, gate: Point = { x: 0.5, z: 0.5 }): World {
  const period = periodAt(timeOfDay(0).hour);
  return {
    tick: 0,
    rng: { state: seed >>> 0 },
    villagers: routines.map((r) => {
      // Quem ainda não chegou fica guardado na ponta da estrada da vila.
      // Os outros já estão no serviço, se a partida começa em hora de trabalho.
      const { x, z } = r.away ? gate : r.early && period === "trabalho" ? r.work[0]!.spot : r.home.spot;
      return {
        ...(r.away ? { away: true } : {}),
        id: r.id, x, z, prevX: x, prevZ: z, dirX: 0.707, dirZ: 0.707, path: [], travelled: 0,
        period, step: 0, activity: "andando", remaining: 0, retry: 0, errand: null,
      };
    }),
  };
}

export function tickWorld(grid: Grid, world: World, routines: Routine[]): void {
  world.tick++;
  for (const v of world.villagers) {
    if (v.away) continue;
    const routine = routines.find((r) => r.id === v.id)!;
    const period = periodOf(routine, world.tick);
    v.prevX = v.x;
    v.prevZ = v.z;
    if (v.period !== period) {
      v.period = period;
      restart(v);
    }
    const task = currentTask(routine, v);

    if (v.errand && v.activity === "trabalhando") continue;
    if (v.activity === "trabalhando") {
      if (--v.remaining <= 0) {
        v.step = (v.step + 1) % routine.work.length;
        restart(v);
      }
    } else if (v.activity !== "descansando") {
      walk(grid, world, v, task);
    }
  }
}

export function restart(v: Villager): void {
  v.activity = "andando";
  v.path = [];
  v.retry = 0;
}

/** Trechos já conferidos: andando em linha reta, só uma mudança na colisão pode fechá-los. */
const checked = new WeakMap<Point, { grid: Grid; version: number }>();
function stillClear(grid: Grid, v: Villager): boolean {
  const next = v.path[0]!, version = grid.version ?? 0, known = checked.get(next);
  if (known?.grid === grid && known.version === version) return true;
  const clear = segmentClear(grid, v, next, VILLAGER_RADIUS - 0.01);
  if (clear) checked.set(next, { grid, version });
  return clear;
}

function walk(grid: Grid, world: World, v: Villager, task: Task): void {
  const { road } = grid;
  // Destino na outra região: primeiro vai até a ponta da estrada e atravessa.
  const crossing = !!road && sideOf(grid, v) !== sideOf(grid, task.spot);
  const spot = crossing ? road!.ends[sideOf(grid, v)] : task.spot;
  if (!crossing) delete v.travel;
  if (Math.hypot(v.x - spot.x, v.z - spot.z) < 0.01) {
    if (!crossing) return arrive(world, v, task);
    v.activity = "andando";
    v.path = [];
    v.travel ??= world.roadTicks ?? road!.ticks;
    if (--v.travel > 0) return;
    delete v.travel;
    const to = road!.ends[sideOf(grid, v) === 0 ? 1 : 0];
    Object.assign(v, { x: to.x, z: to.z, prevX: to.x, prevZ: to.z });
    return;
  }
  // Algo passou a ocupar o trecho à frente: planejar de novo.
  if (v.path.length && !stillClear(grid, v)) v.path = [];
  if (!v.path.length) {
    if (v.retry > 0) {
      v.retry--;
      return;
    }
    const path = findPath(grid, v, spot, VILLAGER_RADIUS);
    const end = path[path.length - 1];
    if (!end || Math.hypot(end.x - spot.x, end.z - spot.z) > 0.05) {
      // Sem teletransporte: aguarda e tenta de novo.
      v.activity = "esperando";
      v.retry = RETRY_TICKS;
      return;
    }
    v.path = path;
  }
  v.activity = "andando";
  advanceAlong(v, VILLAGER_SPEED * TICK);
  if (!v.path.length && !crossing) arrive(world, v, task);
}

function arrive(world: World, v: Villager, task: Task): void {
  v.path = [];
  v.activity = v.errand || (v.period === "trabalho" && !v.stay) ? "trabalhando" : "descansando";
  // Variação de até 25% vinda do gerador com semente.
  v.remaining = Math.round(task.seconds * TICKS_PER_SECOND * (0.75 + nextRandom(world.rng) * 0.5));
  if (task.look) {
    const d = Math.hypot(task.look.x - v.x, task.look.z - v.z) || 1;
    v.dirX = (task.look.x - v.x) / d;
    v.dirZ = (task.look.z - v.z) / d;
  }
}
