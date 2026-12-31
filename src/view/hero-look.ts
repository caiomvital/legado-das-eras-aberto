/**
 * Aparência escolhida para o herói. No salvamento vão só posições das listas de
 * LOOK_PARTS, em realm.flags; aqui elas viram cores e peças.
 */
import { LOOK_PARTS, PART_IDS, type LookPart } from "../content/abertura";
import { LOOKS, type Look } from "./appearance";

/** Posição escolhida em cada lista; zero é o herói padrão. */
export type HeroLook = Record<LookPart, number>;
type Flags = Record<string, number>;

const FLAG: Record<LookPart, string> = {
  hair: "visual:cabelo", tunic: "visual:roupa", pants: "visual:calca", hat: "visual:chapeu", scarf: "visual:lenco",
};
export const DEFAULT_LOOK: Readonly<HeroLook> = { hair: 0, tunic: 0, pants: 0, hat: 0, scarf: 0 };

type Ids<P extends LookPart> = (typeof LOOK_PARTS)[P]["options"][number][0];
const HAIR: Record<Ids<"hair">, string> = {
  castanho: "#7a3f22", preto: "#241c28", ruivo: "#c4501f", loiro: "#e6b44a", grisalho: "#b4aca8", mel: "#a87038", vinho: "#7a2440", azulado: "#3a4a7c",
};
const TUNIC: Record<Ids<"tunic">, string> = {
  azul: "#2f56a8", verde: "#3f8a48", telha: "#c4522f", roxa: "#7a4ca8", mostarda: "#d79a2a", turquesa: "#1f9aa0", rosa: "#cc5684", linho: "#e4d8bc",
};
const PANTS: Record<Ids<"pants">, string> = {
  ameixa: "#4a3a55", marrom: "#6a4a30", cinza: "#565c68", musgo: "#4f5b34", marinho: "#2f4068", areia: "#b89a68",
};
const HAT: Record<Ids<"hat">, Pick<Look, "hat" | "hatColor">> = {
  nada: {},
  faixa_vermelha: { hat: "faixa", hatColor: "#d6362f" },
  faixa_dourada: { hat: "faixa", hatColor: "#f0c23c" },
  palha: { hat: "palha", hatColor: "#e2bd62" },
  boina_azul: { hat: "boina", hatColor: "#3458a0" },
  boina_vinho: { hat: "boina", hatColor: "#8c2c40" },
};
const SCARF: Record<Ids<"scarf">, string | undefined> = {
  vermelho: "#d6362f", nenhum: undefined, amarelo: "#f0c23c", verde: "#58a848", branco: "#f6efe0", azul: "#4a8cd8",
};

/** Marca que falta, fora da lista ou estragada vale zero. */
const valid = (part: LookPart, n: number | undefined) =>
  Number.isInteger(n) && n! >= 0 && n! < LOOK_PARTS[part].options.length ? n! : 0;
const each = (pick: (part: LookPart) => number) => Object.fromEntries(PART_IDS.map((p) => [p, pick(p)])) as HeroLook;

export const readLook = (flags: Flags | undefined): HeroLook => each((part) => valid(part, flags?.[FLAG[part]]));

export function writeLook(flags: Flags, choice: HeroLook): void {
  for (const part of PART_IDS) flags[FLAG[part]] = valid(part, choice[part]);
}

export function toLook(choice: HeroLook): Look {
  const id = <P extends LookPart>(part: P) => LOOK_PARTS[part].options[valid(part, choice[part])]![0] as Ids<P>;
  const scarf = SCARF[id("scarf")];
  return { hair: HAIR[id("hair")], tunic: TUNIC[id("tunic")], pants: PANTS[id("pants")], ...HAT[id("hat")], ...(scarf ? { scarf } : {}) };
}

export const lookOf = (flags: Flags | undefined): Look => toLook(readLook(flags));

/** Cor de amostra da opção, ou null quando ela é "nada". */
export function swatch(part: LookPart, n: number): string | null {
  const look = toLook({ ...DEFAULT_LOOK, [part]: n });
  return (part === "hat" ? look.hatColor : look[part]) ?? null;
}

/** Veste o herói no próprio LOOKS, para cena, retratos e batalha verem o mesmo. */
export function wearLook(flags: Flags | undefined): void {
  const look = LOOKS["heroi"]!;
  for (const key of Object.keys(look)) delete look[key as keyof Look];
  Object.assign(look, lookOf(flags));
}
