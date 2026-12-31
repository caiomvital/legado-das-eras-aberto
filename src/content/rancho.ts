/** A vida sozinho no Vau: o rancho, a cabana, a horta e o riacho. Valores provisórios. */
import type { HomeRules } from "../sim/homestead";
import type { HuntRules } from "../sim/hunt";
import { isWalkable } from "../sim/grid";
import { createValley, GARDEN_VAU, RANCH_AT, REGIONS } from "./regioes";
import type { Village } from "./vila";

export const RANCH = "rancho";
export const CABIN = "cabana";

/** Mata e campo longe da clareira, com espaço em volta para o bicho andar. */
const wilds = ({ grid, ground }: Village, x0: number, size: number) =>
  ground.flatMap((kind, n) => {
    const x = n % size, z = Math.floor(n / size);
    if (kind !== "grass" || !isWalkable(grid, x, z) || Math.hypot(x - RANCH_AT.x, z - RANCH_AT.z) < 9) return [];
    const open = [-1, 0, 1].flatMap((i) => [-1, 0, 1].filter((j) => isWalkable(grid, x + i, z + j))).length;
    return open >= 6 ? [{ x: x0 + x + 0.5, z: z + 0.5 }] : [];
  });

const createGame = (land: HuntRules["land"]): HuntRules => ({
  kinds: {
    // O coelho tem cria o ano quase todo e não tem defeso; os grandes só na primavera.
    coelho: { name: "coelho", walk: 1.1, run: 5.2, hears: 2, meat: 1, hide: 0, start: 16, cap: 30, births: 0.22, breeds: ["Primavera", "Verão", "Outono"], closed: null },
    veado: { name: "veado", walk: 1, run: 6.4, hears: 3.1, meat: 4, hide: 2, start: 8, cap: 16, births: 0.16, breeds: ["Primavera"], closed: "Primavera" },
    javali: { name: "javali", walk: 0.9, run: 4.8, hears: 2.4, meat: 3, hide: 1, start: 6, cap: 12, births: 0.18, breeds: ["Primavera"], closed: "Primavera" },
    perdiz: { name: "perdiz", walk: 0.8, run: 6, hears: 2.3, meat: 1, hide: 0, flies: true, start: 9, cap: 18, births: 0.24, breeds: ["Primavera", "Verão"], closed: "Primavera" },
    lobo: { name: "lobo", walk: 1.3, run: 5.8, hears: 4, meat: 0, hide: 1, start: 2, cap: 3, births: 0.04, breeds: ["Primavera"], closed: null },
  },
  wolf: { hungry: 5, gone: 14, sees: 9, catches: 0.6, odds: 0.6, raid: 8 },
  fine: { coins: 12, wood: 6, refuse: 8, approval: 10 },
  range: 4.6, loud: 2,
  aim: { base: 0.4, skill: 0.4, close: 0.3 },
  quiet: 3, seen: 14, shame: 12,
  wanders: 0.12, grows: 5,
  land,
});

export function createHome(): HomeRules {
  const valley = createValley(), { x0, size } = REGIONS.vau;
  return {
    place: RANCH, cabin: CABIN,
    from: x0, until: x0 + size,
    garden: { ...GARDEN_VAU, x: x0 + GARDEN_VAU.x },
    trees: valley.trees.map((t) => ({ x: x0 + t.x, z: t.z })),
    water: valley.ground.flatMap((kind, n) => (kind === "water" ? [{ x: x0 + (n % size), z: Math.floor(n / size) }] : [])),
    wood: "tora", fish: "peixe", crop: "legume",
    logs: 2, harvest: 2,
    seconds: { derrubar: 14, pescar: 18, horta: 7, cacar: 2, defumar: 12, costurar: 16 },
    lake: { full: 30, grow: 0.5, rest: 4, spawn: "Verão", harm: 3 },
    // O que estraga vem primeiro; a provisão fica para o fim.
    food: ["carne", "peixe", "legume", "defumado"],
    winter: "Inverno", warm: 1, exposed: 2,
    skills: { derrubar: "lenha", pescar: "pesca", horta: "lavoura", erguer: "marcenaria", cacar: "caca", defumar: "cozinha", costurar: "marcenaria" },
    hunt: createGame(wilds(valley, x0, size)),
    hide: "couro", cloak: 4,
    meat: "carne", smoked: "defumado", batch: 4, rots: 0.34,
    neighbor: { who: "iara", nights: 4, food: 4, from: 9, until: 18, again: 7, coins: 20, logs: 6, patience: 3 },
  };
}
