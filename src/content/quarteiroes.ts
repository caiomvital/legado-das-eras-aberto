/** O plano do Vau: doze quarteirões, com ruas entre eles. Fora dele a mata fica. */
import type { LandRules, Quarter } from "../sim/quarters";
import { isWalkable } from "../sim/grid";
import { REGIONS, VAU_AT, createValley } from "./regioes";

const W = 7, D = 6;
const at = (id: string, name: string, x: number, z: number, start = false): Quarter => ({ id, name, x: x + VAU_AT, z: z + VAU_AT, w: W, d: D, ...(start ? { start } : {}) });

/** Contados do canto do miolo do Vau. A rua ocupa uma célula em volta de cada um. */
export const QUARTERS: Quarter[] = [
  at("q1", "Quarteirão da Estrada", 19, 8, true),
  at("q2", "Quarteirão do Meio", 28, 8, true),
  at("q3", "Quarteirão da Entrada", 37, 8, true),
  at("q4", "Quarteirão do Largo", 28, 18, true),
  at("q5", "Quarteirão do Portão", 37, 18, true),
  at("q6", "Quarteirão do Poente", 1, 26),
  at("q7", "Quarteirão da Mina", 10, 26),
  at("q8", "Quarteirão do Vale", 19, 26),
  at("q9", "Quarteirão do Sol", 28, 26),
  at("q10", "Quarteirão do Nascente", 37, 26),
  at("q11", "Quarteirão da Baixada", 10, 34),
  at("q12", "Quarteirão do Fundo", 19, 34),
];

export function createLand(): LandRules {
  const valley = createValley();
  const { x0, size } = REGIONS.vau;
  const trees: LandRules["trees"] = {}, groves: LandRules["groves"] = {};
  for (const q of QUARTERS) {
    trees[q.id] = valley.trees
      .filter((t) => t.x >= q.x - 1 && t.x <= q.x + q.w && t.z >= q.z - 1 && t.z <= q.z + q.d)
      .map((t) => ({ x: x0 + t.x, z: t.z }));
    // Mudas em fileiras espaçadas: sempre se passa entre elas.
    const wild = new Set(trees[q.id]!.map((t) => `${t.x},${t.z}`));
    groves[q.id] = [0, 2, 4].flatMap((dz) => [1, 3, 5].map((dx) => {
      const x = x0 + q.x + dx, z = q.z + dz;
      return { tree: { x: x + 0.5, z: z + 0.5 }, spot: { x: x + 1.5, z: z + 0.5 } };
    })).filter((g) => !wild.has(`${Math.floor(g.tree.x)},${Math.floor(g.tree.z)}`));
  }
  if (!isWalkable(valley.grid, size - 1, VAU_AT + 16)) throw new Error("estrada do Vau fechada");
  return {
    x0, quarters: QUARTERS, trees, groves,
    uses: [
      { id: "moradia", name: "Moradia", about: "duas casas; cada uma traz alguém para morar", max: 4, after: "roca" },
      { id: "roca", name: "Roça", about: "quinze canteiros e um celeiro", max: 3 },
      { id: "oficios", name: "Ofícios", about: "uma oficina: moinho com padaria, serraria ou casa de caça", max: 3, after: "moradia" },
      { id: "praca", name: "Praça", about: "o ponto de encontro", max: 1, others: 3 },
      { id: "bosque", name: "Bosque", about: "mata plantada, que volta depois do corte", max: 3 },
    ],
    fell: "derrubada", level: "aplainar", plant: "plantio", wood: { item: "tora", amount: 2 },
    farmCoins: 15, house: "casinha", lots: [{ x: 0, z: 1 }, { x: 4, z: 1 }], familyCoins: 20,
    shops: ["moinho", "serra", "caca"], shopLot: { x: 1, z: 1 }, shopCoins: 40,
  };
}
