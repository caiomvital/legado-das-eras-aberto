/** Quem se enfrenta fora dos campos, com a cara que tem na tela de batalha. */
import type { Biome, Body, Creature } from "./criaturas";

interface Look { body: Body; palette: string; size: Creature["size"]; level: number; biome: Biome; blow: string }
const LOOKS: Record<string, Look> = {
  lobo: { body: "lobo", palette: "cinza", size: "medio", level: 1, biome: "floresta", blow: "Mordida" },
  sentinela1: { body: "golem", palette: "marrom", size: "medio", level: 2, biome: "caverna", blow: "Golpe de barro" },
  sentinela2: { body: "golem", palette: "ambar", size: "medio", level: 4, biome: "caverna", blow: "Golpe de bronze" },
  sentinela3: { body: "golem", palette: "azul", size: "grande", level: 6, biome: "caverna", blow: "Esmagar" },
  cinzento: { body: "humanoide", palette: "cinza", size: "medio", level: 3, biome: "planicie", blow: "Corte" },
};

export function duelCreature(foe: { id: string; name: string; hp: number; damage: [number, number] }): Creature {
  const { biome, blow, ...look } = LOOKS[foe.id] ?? LOOKS.lobo!;
  return {
    ...look, id: foe.id, name: foe.name, hp: foe.hp, damage: [...foe.damage], biomes: [biome], guard: 0, speed: 5,
    moves: [{ name: blow, power: 1, weight: 1 }], drops: [], xp: 8 + 4 * look.level, group: [1, 1], note: "",
  };
}
