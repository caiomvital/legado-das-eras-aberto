/**
 * O primeiro Arquivo: a masmorra sob o Vau. Coordenadas locais, somadas a
 * ARCHIVE_X.
 */
import type { DungeonData } from "../sim/dungeon";
import { createGrid, setBlocked, type Point } from "../sim/grid";
import { MAP_SIZE, type Ground, type Village } from "./vila";

export const ARCHIVE_X = 248;
/** Salas e corredores: x, z, largura, profundidade. */
const FLOOR: [number, number, number, number][] = [
  [13, 25, 6, 5], [14, 21, 4, 4], [10, 16, 12, 5], [14, 12, 4, 4], [10, 7, 12, 5], [14, 5, 4, 2], [11, 1, 10, 4],
];
/** Onde se entra e sai, dentro do Arquivo. */
export const ARCHIVE_DOOR: Point = { x: ARCHIVE_X + 16, z: 28.5 };

export function createArchive(): Village {
  const grid = createGrid(MAP_SIZE, MAP_SIZE);
  const ground: Ground[] = new Array<Ground>(MAP_SIZE * MAP_SIZE).fill("grass");
  const floor = (x: number, z: number) => FLOOR.some(([a, b, w, d]) => x >= a && x < a + w && z >= b && z < b + d);
  const props: Village["props"] = [];
  for (let z = 0; z < MAP_SIZE; z++) {
    for (let x = 0; x < MAP_SIZE; x++) {
      if (floor(x, z)) {
        ground[z * MAP_SIZE + x] = "plaza";
        continue;
      }
      setBlocked(grid, x, z, true);
      let edge = false;
      for (let b = z - 1; b <= z + 1; b++) for (let a = x - 1; a <= x + 1; a++) edge ||= floor(a, b);
      if (edge) props.push({ kind: "wall", x, z, w: 1, d: 1 });
    }
  }
  return { grid, ground, buildings: [], props, trees: [], spawn: { x: 16, z: 28.5 }, clearing: { x: 13, z: 25, w: 6, d: 5 }, dark: true };
}

const at = (x: number, z: number): Point => ({ x: ARCHIVE_X + x, z });

export const DUNGEON: DungeonData = {
  contact: 1.7,
  rearm: 3.5,
  guardians: [
    { id: "sentinela1", name: "Sentinela de barro", at: at(16, 22.5), hp: 30, damage: [5, 8], verb: "golpeia" },
    { id: "sentinela2", name: "Sentinela de bronze", at: at(16, 13.5), hp: 46, damage: [7, 10], verb: "golpeia" },
    { id: "sentinela3", name: "Guardião do acervo", at: at(16, 6), hp: 64, damage: [8, 12], verb: "esmaga" },
  ],
  tablets: [
    {
      id: "arquivo", guardian: "sentinela1", at: at(12, 18), title: "Primeira inscrição",
      text: "Fileiras de sinais que você nunca viu. Não se parecem com a escrita de povo nenhum. Você não entende uma linha.",
    },
    {
      id: "objetivo", guardian: "sentinela2", at: at(20, 9), title: "Segunda inscrição",
      text: "Os mesmos sinais, mais fundos. Você não sabe lê-los, mas ao tocar a pedra ela esquenta, e algo em você responde.",
    },
    {
      id: "prova", guardian: "sentinela3", at: at(16, 2), title: "Terceira inscrição",
      text: "Uma parede inteira de sinais, gastos de tanto serem tocados. Quem os fez queria muito dizer alguma coisa. Você não sabe o quê.",
    },
  ],
  maxParty: 2,
  hireCoins: 10,
  companionHit: { forte: [4, 7], comum: [2, 4] },
  strong: ["ferreiro", "construtor", "lenhador", "minerador"],
  echo: [10, 14],
  relic: { name: "Lâmina das Pedras", bonus: 3, after: "prova" },
  echoAfter: "objetivo",
  noRest: [ARCHIVE_X, ARCHIVE_X + 32],
  tales: [
    { id: "arquivo", text: "Minha avó não deixava ninguém dormir perto da porta de pedra. Dizia que dá sonho ruim." },
    { id: "objetivo", text: "Um pastor encostou nas pedras de lá e passou o dia com as mãos quentes. Depois disso, ninguém quis tentar." },
    { id: "prova", text: "Já veio estudioso da capital copiar os riscos das paredes. Foi embora sem entender nada, e bem zangado." },
  ],
  rival: {
    after: "arquivo", campDays: 2, enterDays: 4,
    leader: { id: "cinzento", name: "Líder dos Cinzentos", at: { x: 180.5, z: 36.5 }, hp: 40, damage: [6, 9], verb: "corta" },
    rumor: "Gente de capa cinzenta anda perguntando pela porta de pedra do Vau.",
    camped: "Os Cinzentos acamparam no Vau, perto da porta. Se ninguém os barrar, entram em poucos dias.",
    took: "Os Cinzentos entraram, quebraram as sentinelas e saíram com uma arma antiga. As pedras escritas ficaram.",
    late: "Os Cinzentos entraram e saíram de mãos quase vazias. As pedras escritas continuam lá.",
    beaten: "Os Cinzentos levantaram acampamento e não voltam.",
  },
};

/** Diários de partidas antigas contavam o que hoje ninguém sabe; ao carregar, passam a dizer o que se vê. */
const OLD_NOTES: [start: string, now: string][] = [
  ["Isto é um arquivo.", DUNGEON.tablets[0]!.text],
  ["Refazemos ", DUNGEON.tablets[1]!.text],
  ["Não julgamos reis.", DUNGEON.tablets[2]!.text],
  ["Minha avó dizia que a porta de pedra", DUNGEON.tales![0]!.text],
  ["Os velhos diziam que quem fez", DUNGEON.tales![1]!.text],
  ["Ouvi que ninguém lá embaixo", DUNGEON.tales![2]!.text],
];

export function sealNotes<T extends { source: string; text: string }>(journal: T[]): T[] {
  return journal.map((n) => {
    const old = OLD_NOTES.find(([start]) => n.text.startsWith(start));
    return old ? { ...n, source: n.source.replace("Arquivo: ", "Salões de Pedra: "), text: old[1] } : n;
  });
}
