/**
 * As seis ruínas: prova, guardião, magia, peça com história e o que o povo
 * conta. Cada povo conta de um jeito, e ninguém liga uma ruína à outra.
 * Nada aqui explica de onde elas vieram.
 */
import { build } from "./bestiario";
import type { Creature, Move } from "./criaturas";

export type TrialKind = "ouvir" | "trilhas" | "maos" | "nomes" | "oferta" | "jura";

export interface Ruin {
  id: string;
  name: string;
  trial: TrialKind;
  guardian: Creature;
  /** Id em `SKILLS`. */
  magic: string;
  /** Id em `ITEMS`. */
  relic: string;
  /** O que se vê quando o guardião cai. */
  ending: string;
  /** Versões que se contradizem, cada uma de um povo. */
  legends: { coin: string; coinless: string };
}

const move = (name: string, power: number, weight: number, element?: Move["element"], effect?: Move["effect"]): Move => ({ name, power, weight, ...(element && { element }), ...(effect && { effect }) });
type Row = Parameters<typeof build>[0];
const guardian = (row: Omit<Row, "rank" | "group" | "drops" | "size">, biome: Creature["biomes"][number], drops: Row["drops"]): Creature =>
  build({ ...row, size: "grande", group: [1, 1], rank: "chefe", drops }, biome);

export const RUINS: Ruin[] = [
  {
    id: "ruina_aguas", name: "Templo Alagado", trial: "ouvir", magic: "voz_mare", relic: "concha_rouca",
    guardian: guardian({
      id: "guarda_coro", name: "Coro Submerso", body: "espirito", palette: "turquesa", level: 8, weak: "raio", resists: "gelo",
      moves: [move("Mil vozes juntas", 1, 5), move("Maré que sobe", 1.4, 2, "gelo"), move("Grito sem resposta", 0.6, 2, undefined, "atordoar")],
      note: "Vozes demais em um corpo só. Cada uma fala por cima da outra.",
    }, "costa", { perola: 1, sal_bruto: 1 }),
    ending: "O coro se cala. Pela primeira vez dá para ouvir a água pingando.",
    legends: {
      coin: "Dizem que uma rainha mandou calar os sinos do Templo Alagado e o mar subiu para ouvir melhor.",
      coinless: "O mar é que pediu silêncio, e a rainha dos sinos não quis dar. Foi ela que errou, não ele.",
    },
  },
  {
    id: "ruina_caminho", name: "Mata que Muda", trial: "trilhas", magic: "voz_avos", relic: "cordao_avos",
    guardian: guardian({
      id: "guarda_guia", name: "Guia Sem Rosto", body: "planta", palette: "verde", level: 6, weak: "fogo", resists: "terra",
      moves: [move("Galho no caminho", 1, 5), move("Cipó que prende", 0.8, 2, undefined, "atordoar"), move("Beber da raiz", 0, 1, undefined, "curar")],
      note: "Aponta sempre para a frente. Atrás dele não sobrou ninguém.",
    }, "floresta", { mel: 1, seda: 1 }),
    ending: "O guia abaixa o braço. As árvores param de trocar de lugar.",
    legends: {
      coin: "Um herói abriu a trilha da Mata que Muda e levou a família toda. Mandou dizer que lá é bom.",
      coinless: "Ninguém mandou dizer nada. O herói da mata se perdeu, e a família foi atrás dele, um por um.",
    },
  },
  {
    id: "ruina_ouro", name: "Casa do Rei Farto", trial: "maos", magic: "mao_ouro", relic: "anel_fosco",
    guardian: guardian({
      id: "guarda_farto", name: "Rei Farto", body: "golem", palette: "dourado", level: 10, build: "duro", weak: "raio", resists: "fogo",
      moves: [move("Punho de ouro", 1, 5, "terra"), move("Chuva de taças", 1.3, 2), move("Vestir mais ouro", 0, 1, undefined, "defender")],
      note: "Uma coroa por cima da outra. Já não se vê quem está embaixo.",
    }, "caverna", { ambar: 1, ferro_velho: 1 }),
    ending: "As coroas rolam pelo chão. Embaixo delas não havia ninguém.",
    legends: {
      coin: "O Rei Farto foi o mais sábio de todos: guardou tanto que a casa afundou com o peso, e continua dele.",
      coinless: "Contam o Rei Farto às crianças que não querem dividir o pão. Ele morreu de fome à mesa.",
    },
  },
  {
    id: "ruina_balanca", name: "Casa dos Nomes", trial: "nomes", magic: "lembranca", relic: "pena_pesada",
    guardian: guardian({
      id: "guarda_pesador", name: "Pesador", body: "ave", palette: "preto", level: 12, weak: "luz", resists: "veneno",
      moves: [move("Bico que mede", 1, 5), move("Prato que desce", 1.4, 2, "terra"), move("Pó de lamparina", 0.6, 2, "veneno", "veneno")],
      note: "Pesa quem chega. Nunca achou ninguém do peso certo.",
    }, "pantano", { pluma_rara: 1, osso: 1 }),
    ending: "O Pesador fecha as asas. Os dois pratos ficam, enfim, na mesma altura.",
    legends: {
      coin: "Na Casa dos Nomes um juiz pesa cada um depois da morte. Quem deve moeda fica do lado de fora.",
      coinless: "O juiz de lá não pesa moeda, pesa lembrança. Quem ninguém recorda é que fica do lado de fora.",
    },
  },
  {
    id: "ruina_sol", name: "Degraus do Meio-Dia", trial: "oferta", magic: "chama_paga", relic: "lanca_meio_dia",
    guardian: guardian({
      id: "guarda_brasa", name: "Fome do Meio-Dia", body: "felino", palette: "laranja", level: 16, build: "agil", weak: "gelo", resists: "fogo",
      moves: [move("Garra em brasa", 1, 5, "fogo"), move("Salto do meio-dia", 1.4, 2, "fogo"), move("Lamber a ferida", 0.8, 2, undefined, "curar")],
      note: "Quanto mais se dá a ela, mais magra fica.",
    }, "deserto", { brasa: 1, presa: 1 }),
    ending: "O fogo encolhe até caber na mão. A sombra volta aos degraus.",
    legends: {
      coin: "Um guerreiro subiu os Degraus do Meio-Dia e deu o próprio coração para o sol nascer. Por isso há manhã.",
      coinless: "O sol nunca pediu nada. O guerreiro dos degraus é que gostava de ser visto lá em cima.",
    },
  },
  {
    id: "ruina_inverno", name: "Salão da Palavra Dada", trial: "jura", magic: "palavra_gelo", relic: "manto_jura",
    guardian: guardian({
      id: "guarda_perjuro", name: "Senhor Perjuro", body: "lobo", palette: "branco", level: 18, weak: "fogo", resists: "gelo",
      moves: [move("Mordida de gelo", 1, 5, "gelo"), move("Vingança antiga", 1.4, 2), move("Uivo no salão", 0.6, 2, "gelo", "atordoar")],
      note: "Preso por uma corda fina como fio de cabelo. Foi enganado, e enganou primeiro.",
    }, "neve", { cristal: 1, presa: 1 }),
    ending: "A corda arrebenta sem ruído. Ele olha para a porta e não sai.",
    legends: {
      coin: "O lobo do Salão era leal. Os senhores é que quebraram a promessa e o prenderam por medo.",
      coinless: "Foi o lobo que jurou não morder. Mordeu na primeira noite. Por isso aqui a palavra vale tanto.",
    },
  },
];

export const ruinOf = (id: string | null | undefined): Ruin | undefined => RUINS.find((r) => id === r.id || id === `${r.id}_2`);

/** Números das provas. Provisórios. */
export const TRIAL = {
  /** Vida que o sino errado tira, e parte da vida que cada braseiro pede. */
  echo: 4, offering: 0.2,
  /** Dias de maldição por jura quebrada, e o fôlego que ela tira no começo da luta. */
  curse: 3, curseBreath: 3,
};

export const SOUNDS = ["grave", "do meio", "agudo"];
/** O que está posto em cada mesa do Rei Farto. */
export const FEAST = ["perola", "ambar", "pluma_rara"];
export const SIGNS: { text: string; options: string[]; right: number }[] = [
  { text: "Três trilhas. De uma vem cheiro de fumaça, de outra um barulho de água, e a terceira está marcada de pegadas.", options: ["Seguir a fumaça", "Seguir a água", "Seguir as pegadas"], right: 1 },
  { text: "Uma ave voa para longe pela esquerda. Outra chega ao ninho, pela direita. No meio, a trilha é larga e limpa.", options: ["Ir pela esquerda", "Ir pelo meio", "Ir pela direita"], right: 2 },
  { text: "O vento sopra forte de leste para oeste.", options: ["Ir para o oeste", "Ir para o leste", "Esperar o vento parar"], right: 0 },
];
export const NAMES = [
  { who: "O barqueiro", text: "Aqui está Anselmo, que levava gente de uma margem à outra. Deixou o barco amarrado e uma rede por terminar." },
  { who: "A tecelã", text: "Aqui está Iracema, que fez a manta de cada criança da rua. Deixou uma, sem dono, dobrada na janela." },
  { who: "O menino", text: "Aqui está Bastião, de sete anos, que sabia o nome de todos os cachorros. Deixou um assobio." },
];
export const QUESTIONS = [
  { text: "Quem deixou uma rede por terminar?", right: 0 },
  { text: "De quem era a manta dobrada na janela?", right: 1 },
  { text: "Quem sabia o nome de todos os cachorros?", right: 2 },
  { text: "Quem levava os outros e um dia não voltou?", right: 0 },
  { text: "Quem trabalhou para crianças que não eram suas?", right: 1 },
  { text: "Quem deixou um assobio?", right: 2 },
];
export const VOWS = [
  { label: "Não vou usar remédio", broken: "Você jurou não usar remédio." },
  { label: "Não vou fugir", broken: "Você jurou não fugir." },
  { label: "Não vou me esconder atrás da guarda", broken: "Você jurou não se defender." },
];
