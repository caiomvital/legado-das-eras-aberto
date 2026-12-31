/** Quem pode governar o Vau, e o que cada um tende a ser. Valores provisórios. */
import type { Government } from "../sim/mayor";
import type { Routine, Task } from "../sim/world";
import type { Point } from "../sim/grid";
import type { Person } from "./moradores";
import { HOUSE_LOT, REGIONS, ROAD_SPOTS, VAU_AT } from "./regioes";

/** `honest` e `inherit` são chances; o jogador só conhece a reputação. */
const CANDIDATES = [
  { id: "amaro", name: "Amaro", reputation: "Antigo coletor; todos o acham sério", honest: 0.7, inherit: 0.3 },
  { id: "celina", name: "Celina", reputation: "Comerciante esperta, resolve tudo depressa", honest: 0.5, inherit: 0.3 },
  { id: "bras", name: "Brás", reputation: "Chegou há pouco; fala muito bem", honest: 0.35, inherit: 0.3 },
];

export const MAYORS: Person[] = CANDIDATES.map((c) => ({
  id: c.id, name: c.name, role: "Prefeitura do Vau", professions: [], aux: [],
}));

export const GOVERNMENT: Government = {
  candidates: CANDIDATES,
  treasury: "vau",
  salary: 2,
  arrival: 20,
  inheritance: 40,
  skim: [8, 12],
  deposit: 5,
  road: { blueprint: "trecho", spots: ROAD_SPOTS.map((p) => ({ x: REGIONS.vau.x0 + p.x, z: p.z })) },
  house: { blueprint: "sobrado", x: REGIONS.vau.x0 + HOUSE_LOT.x, z: HOUSE_LOT.z, savings: 44 },
};

const at = (x: number, z: number): Point => ({ x: REGIONS.vau.x0 + VAU_AT + x, z: VAU_AT + z });
const task = (spot: Point, seconds: number, going: string, doing: string): Task => ({ spot, seconds, going, doing });

export function createMayorRoutines(): Routine[] {
  return CANDIDATES.map(({ id }) => ({
    id,
    away: true,
    work: [
      task(at(13.5, 12.5), 25, "Indo ao abrigo", "Cuidando das contas"),
      task(at(9.5, 17.5), 15, "Indo olhar a estrada", "Olhando a estrada"),
    ],
    lunch: task(at(15.5, 13.5), 0, "Indo almoçar no abrigo", "Almoçando"),
    home: task(at(11.5, 14.5), 0, "Indo descansar", "Descansando no Vau"),
  }));
}
