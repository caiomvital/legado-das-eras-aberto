/** Abertura: textos, opções de aparência, onde se começa e os quadros da chegada. */
import { COIN } from "./mundi";
import type { PersonRules } from "../sim/person";
import { PERSON } from "./pessoa";
import { TRAITS } from "../sim/nature";

export const NAME_MAX = 16;
export const DEFAULT_NAME = "Viajante";
export const NAME_IDEAS = [...PERSON.names, "Anahí", "Benício", "Cauã", "Estela", "Inácio", "Lázaro", "Marina", "Noel", "Olívia", "Perpétua", "Quirino", "Tainá", "Ubirajara", "Zélia"];

/** Deixa letras, números, espaço, hífen e apóstrofo; `typing` preserva o espaço que ainda está sendo escrito. */
export function cleanName(text: string, typing = false): string {
  const kept = text.normalize("NFC").replace(/[^\p{L}\p{M}\p{N}' -]/gu, "").replace(/ +/g, " ").trimStart();
  const short = [...kept].slice(0, NAME_MAX).join("");
  return typing ? short : short.trim();
}

/**
 * Peças da aparência. As cores ficam em view/hero-look.ts, pelos mesmos ids.
 * A posição na lista vai para o salvamento: a primeira é a do herói padrão e
 * opções novas entram só no fim.
 */
export const LOOK_PARTS = {
  hair: { name: "Cabelo", options: [["castanho", "Castanho"], ["preto", "Preto"], ["ruivo", "Ruivo"], ["loiro", "Loiro"], ["grisalho", "Grisalho"], ["mel", "Mel"], ["vinho", "Vinho"], ["azulado", "Azulado"]] },
  tunic: { name: "Roupa", options: [["azul", "Azul"], ["verde", "Verde"], ["telha", "Telha"], ["roxa", "Roxa"], ["mostarda", "Mostarda"], ["turquesa", "Turquesa"], ["rosa", "Rosa"], ["linho", "Linho"]] },
  pants: { name: "Calça", options: [["ameixa", "Ameixa"], ["marrom", "Marrom"], ["cinza", "Cinza"], ["musgo", "Musgo"], ["marinho", "Marinho"], ["areia", "Areia"]] },
  hat: { name: "Cabeça", options: [["nada", "Nada"], ["faixa_vermelha", "Faixa vermelha"], ["faixa_dourada", "Faixa dourada"], ["palha", "Chapéu de palha"], ["boina_azul", "Boina azul"], ["boina_vinho", "Boina vinho"]] },
  scarf: { name: "Lenço", options: [["vermelho", "Vermelho"], ["nenhum", "Sem lenço"], ["amarelo", "Amarelo"], ["verde", "Verde"], ["branco", "Branco"], ["azul", "Azul"]] },
} as const satisfies Record<string, { name: string; options: readonly (readonly [id: string, name: string])[] }>;

export type LookPart = keyof typeof LOOK_PARTS;
export const PART_IDS = Object.keys(LOOK_PARTS) as LookPart[];

export type StartId = "capital" | "cedro";
export const STARTS: { id: StartId; name: string; note: string }[] = [
  { id: "capital", name: `${COIN.capital}, a capital`, note: "Feira cheia, muralha alta e gente para todo lado." },
  { id: "cedro", name: "Vila do Cedro", note: "Poucas casas em volta de um cedro antigo. Todos se conhecem." },
];

export type Origin = PersonRules["origins"][number];
export const ORIGINS = PERSON.origins;

/** O que a origem traz, em uma linha. */
export function originNote(origin: Origin): string {
  const plus = (names: Record<string, string>, values: Record<string, number>) => Object.entries(values).map(([id, n]) => `${names[id] ?? id} +${n}`);
  return [...plus(PERSON.attributes, origin.bonus), ...plus(PERSON.skills, origin.skills), `${origin.coins} moedas`].join(" · ");
}

export const CHILDHOODS = PERSON.childhoods;
export const childhoodNote = (c: (typeof CHILDHOODS)[number]) =>
  [...Object.entries(c.bonus).map(([id, n]) => `${PERSON.attributes[id]} +${n}`), TRAITS[c.trait].name].join(" · ");

export type SceneId = "estrada" | "pouso" | "portao" | "feira" | "trilha" | "vista" | "largo";
export interface Frame {
  scene: SceneId;
  text: string;
}

/** Por que saiu de casa: muda com a origem e com o lugar. */
const REASONS: Record<string, Record<StartId, string>> = {
  ferreiro: {
    capital: "Na forja da família sobrava ferreiro e faltava ferro. Você ganhou um martelo velho, um abraço e um conselho: na capital sempre tem alguma coisa quebrada.",
    cedro: "Na forja da família sobrava ferreiro e faltava ferro. Você ganhou um martelo velho, um abraço e uma notícia: em Cedro há uma ferraria com serviço de sobra.",
  },
  mercador: {
    capital: "Você cresceu atrás de um balcão, contando o troco dos outros. Agora leva uma bolsa de moedas só sua. Ela é pequena, mas faz um barulho animador.",
    cedro: "Você cresceu atrás de um balcão, ouvindo que o bom negócio começa em lugar pequeno. A bolsa de moedas também é pequena. Combina.",
  },
  campones: {
    capital: "A colheita foi boa, e a casa ficou cheia de irmãos. Você herdou um chapéu de palha e veio ver se a cidade é tão grande quanto dizem.",
    cedro: "A colheita foi boa, e a casa ficou cheia de irmãos. Você herdou um chapéu de palha e saiu atrás de terra boa e vizinho calmo.",
  },
};

/** Os quadros da chegada, na ordem. */
export function arrivalFrames(start: StartId, origin: string, name: string): Frame[] {
  const reason = (REASONS[origin] ?? REASONS["campones"]!)[start];
  return start === "capital"
    ? [
        { scene: "estrada", text: `Três dias de estrada, duas bolhas no pé e um pão que já foi macio. Quem vem lá, de mochila nas costas, é ${name}.` },
        { scene: "pouso", text: reason },
        { scene: "portao", text: `Na porta de ${COIN.capital}, o guarda olha para você, para a mochila e para o pão. “Pode entrar. O pão, só com escolta.”` },
        { scene: "feira", text: "A Praça da Feira cheira a fruta madura e pão quente. Todos falam ao mesmo tempo, e mesmo assim se entendem. Dá para começar por aqui." },
      ]
    : [
        { scene: "trilha", text: `A trilha é estreita, e os passarinhos têm opinião sobre tudo. Quem vem lá, conversando com eles, é ${name}.` },
        { scene: "pouso", text: reason },
        { scene: "vista", text: "Depois da última curva aparece a Vila do Cedro. Dá para contar as casas nos dedos e ainda sobra mão para acenar." },
        { scene: "largo", text: "Lia, da estalagem, para a vassoura no ar. “Gente nova! Entre, a sopa está no fogo.” Até o almoço, a vila inteira já vai saber." },
      ];
}

export interface OpeningOptions {
  /** Modo de teste: o herói não perde vida. */
  invincible: boolean;
  /** Animações reduzidas. */
  reduced: boolean;
  /** Construções feitas no Blender; desligada, voltam as antigas. */
  relief: boolean;
}

/** Lê as opções gravadas; o que faltar ou vier estragado fica no padrão. */
export function readOptions(text: string | null, fallback: OpeningOptions): OpeningOptions {
  try {
    const found = JSON.parse(text ?? "null") as Partial<Record<keyof OpeningOptions, unknown>> | null;
    const flag = (key: keyof OpeningOptions) => (typeof found?.[key] === "boolean" ? (found[key] as boolean) : fallback[key]);
    return { invincible: flag("invincible"), reduced: flag("reduced"), relief: flag("relief") };
  } catch {
    return { ...fallback };
  }
}
