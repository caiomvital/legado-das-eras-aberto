/** Formato do bestiário. Os dados ficam em `bestiario.ts`. */
export type Biome = "planicie" | "floresta" | "montanha" | "pantano" | "deserto" | "neve" | "costa" | "caverna";
export const BIOME_NAMES: Record<Biome, string> = { planicie: "planície", floresta: "floresta", montanha: "montanha", pantano: "pântano", deserto: "deserto", neve: "neve", costa: "costa", caverna: "caverna" };
export const BIOMES: Biome[] = ["planicie", "floresta", "montanha", "pantano", "deserto", "neve", "costa", "caverna"];

/** Corpos-base: cada um é um desenho, e cor, tamanho e peças fazem as variações. */
export type Body =
  | "gosma" | "lobo" | "javali" | "ave" | "morcego" | "serpente" | "aranha" | "besouro" | "sapo" | "caranguejo"
  | "planta" | "cogumelo" | "golem" | "espirito" | "lagarto" | "felino" | "peixe" | "humanoide" | "touro" | "escorpiao";

export type Element = "fogo" | "gelo" | "raio" | "terra" | "veneno" | "luz";

export interface Move {
  name: string;
  /** Multiplica o dano-base; 0 para golpe que só tem efeito. */
  power: number;
  element?: Element;
  effect?: "veneno" | "atordoar" | "curar" | "defender" | "chamar";
  /** Peso no sorteio do golpe. */
  weight: number;
}

export interface Creature {
  id: string;
  name: string;
  body: Body;
  /** Chave de cores em `src/view`; o conteúdo não conhece cor. */
  palette: string;
  size: "pequeno" | "medio" | "grande";
  biomes: Biome[];
  /** De 1 a 20. */
  level: number;
  hp: number;
  damage: [number, number];
  guard: number;
  speed: number;
  weak?: Element;
  resists?: Element;
  moves: Move[];
  /** Id de `ITEMS` e chance de 0 a 1. */
  drops: { item: string; chance: number }[];
  xp: number;
  /** Quantos aparecem juntos. */
  group: [number, number];
  /** Raro ou chefe de campo. */
  rank?: "raro" | "chefe";
  /** Uma frase para o bestiário. Nada sobre mundos anteriores. */
  note: string;
}
