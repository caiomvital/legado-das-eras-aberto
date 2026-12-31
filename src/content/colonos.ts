/** Quem pode ser chamado para o Vau das Pedras, e onde vive e trabalha lá. */
import { town } from "./vila";
import type { Routine, Task } from "../sim/world";
import type { Point } from "../sim/grid";
import type { Person } from "./moradores";
import { REGIONS, VAU_AT } from "./regioes";
import { LIFE } from "./vida";

export const SETTLERS: Person[] = [
  { id: "iara", name: "Iara", role: "Lenhadora do Vau", professions: ["lenhador"], aux: ["carregador", "lavrador"] },
  { id: "davi", name: "Davi", role: "Minerador do Vau", professions: ["minerador"], aux: ["carregador", "lavrador", "lenhador"] },
];
/** Quem vem morar nas casas dos quarteirões, um por casa e nesta ordem. */
export const FAMILIES: Person[] = [
  { id: "celeste", name: "Celeste", role: "Padeira do Vau", professions: ["padeiro"], aux: ["carregador"] },
  { id: "jonas", name: "Jonas", role: "Lavrador do Vau", professions: ["lavrador"], aux: ["carregador"] },
  { id: "tiao", name: "Tião", role: "Construtor e serrador do Vau", professions: ["construtor", "serrador"], aux: ["carregador", "lavrador"] },
  { id: "nair", name: "Nair", role: "Lavradora do Vau", professions: ["lavrador"], aux: ["carregador", "lenhador"] },
  { id: "breno", name: "Breno", role: "Caçador do Vau", professions: ["cacador"], aux: ["carregador", "lavrador"] },
  { id: "quiteria", name: "Quitéria", role: "Lavradora do Vau", professions: ["lavrador"], aux: ["carregador"] },
  { id: "ramiro", name: "Ramiro", role: "Lenhador do Vau", professions: ["lenhador"], aux: ["carregador", "construtor"] },
  { id: "lidia", name: "Lídia", role: "Carregadora do Vau", professions: ["carregador"], aux: ["padeiro", "lavrador"] },
];
/** Moedas com que cada um chega, e o caixa de cada negócio deles. */
export const SETTLER_COINS = 20;
export const SETTLER_PLACE_COINS = 15;

const at = (x: number, z: number): Point => ({ x: REGIONS.vau.x0 + VAU_AT + x, z: VAU_AT + z });
const task = (spot: Point, seconds: number, going: string, doing: string): Task => ({ spot, seconds, going, doing });

/** Vagas para quem já foi protagonista e segue vivendo na vila. */
export const VETERANS: Person[] = [1, 2, 3].map((n) => ({
  id: `veterano${n}`, name: "Antigo herói", role: "Já viveu aventuras", professions: ["carregador"], aux: ["lenhador", "lavrador"],
}));

/** Vagas para filhos crescidos e recém-chegados. O ofício vem do salvamento. */
export const YOUTHS: Person[] = LIFE.youths.map((id) => ({
  id, name: "Gente nova", role: "Nova geração", professions: ["carregador"], aux: ["carregador", "lavrador"],
}));

export function createVeteranRoutines(): Routine[] {
  const spot = (x: number, z: number, going: string, doing: string): Task => ({ spot: town(x, z), seconds: 20, going, doing });
  return [...VETERANS, ...YOUTHS].map(({ id }) => ({
    id,
    away: true,
    work: [spot(14.5, 17.5, "Indo à praça", "Contando histórias"), spot(9.5, 17.5, "Indo olhar a estrada", "Olhando a estrada")],
    lunch: spot(14.5, 17.5, "Indo almoçar", "Almoçando"),
    home: { ...spot(14.5, 17.5, "Indo descansar", "Descansando"), seconds: 0 },
  }));
}

export function createSettlerRoutines(): Routine[] {
  const routine = (id: string, home: Point, work: Task[]): Routine => ({
    id,
    away: true,
    work,
    lunch: task(at(15.5, 13.5), 0, "Indo almoçar no abrigo", "Almoçando"),
    home: task(home, 0, "Indo descansar", "Descansando no Vau"),
  });
  return [
    routine("iara", at(14.5, 19.5), [
      task(at(10.5, 12.5), 20, "Indo ao pátio do Vau", "Empilhando lenha"),
      task(at(11.5, 13.5), 10, "Indo afiar o machado", "Afiando o machado"),
    ]),
    routine("davi", at(15.5, 19.5), [
      task(at(12.5, 21.5), 20, "Indo à mina", "Escorando a galeria"),
      task(at(12.5, 19.5), 10, "Indo à roça", "Capinando"),
    ]),
    // O descanso é na casa que cada um ganhar; o ponto daqui só vale até lá.
    ...FAMILIES.map(({ id }, n) => routine(id, at(18.5 + n, 16.5), [
      task(at(18.5 + n, 15.5), 20, "Indo à estrada do Vau", "Conversando na estrada"),
      task(at(26.5 - n, 16.5), 15, "Indo ver as obras", "Vendo o Vau crescer"),
    ])),
  ];
}
