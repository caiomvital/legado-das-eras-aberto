/** Habilidades, equipamento inicial e números do combate de campo. Tudo provisório. */
import type { Element } from "./criaturas";
import type { AdventureItem } from "./itens";

export const COMBAT = {
  /** Golpe do herói sem prática; a média é a régua do bestiário. */
  damage: [7, 11] as [number, number],
  /** O que cada grau soma: dano (golpe e técnica) e vida (vigor). */
  perRank: { damage: 1.5, hp: 6 },
  /** Graus internos de cada habilidade; na tela, vão de 0 a 100. */
  maxRank: 20,
  /** Prática para o próximo grau: tantos encontros comuns do grau atual. */
  practiceNext: (rank: number) => Math.round((8 + 4 * rank) * (4.5 + rank * 0.35)),
  /** Quanto cada coisa feita na luta puxa a prática para a sua habilidade. */
  use: { golpe: 2, tecnica: 2, vigor: 1 },
  /** Parte máxima da prática de uma luta que vai para uma habilidade só. */
  focus: 0.5,
  speed: 5,
  /** Fôlego: cheio no começo da luta, volta um pouco por rodada. */
  breath: { base: 6, ranksPerPoint: 10, regen: 1, defend: 2 },
  weak: 1.5,
  resist: 0.5,
  defend: 0.5,
  /** Parte da vida máxima por rodada. No herói nunca passa de 1 de vida. */
  poison: { hero: 0.03, foe: 0.06, bossFoe: 0.02, rounds: 3, chance: 0.6 },
  /** Depois de atordoado, ninguém é atordoado de novo por algumas rodadas. */
  stun: { hero: 0.35, foe: 0.8, boss: 0.4, steady: 3 },
  /** Cura de criatura: parte da vida máxima, ou do dano quando o golpe também fere. */
  heal: { alone: 0.15, drain: 0.5 },
  /** Quantas vezes o chamado funciona em uma luta. */
  calls: { comum: 1, chefe: 2 },
  maxFoes: 4,
  maxAllies: 2,
  /** Chance de cada companheiro segurar um golpe no lugar do herói. */
  cover: 0.2,
  /** À noite estas criaturas batem mais forte. */
  night: { power: 1.2, bodies: ["lobo", "morcego", "espirito", "aranha"] },
  flee: { base: 0.6, perSpeed: 0.08, retry: 0.15, min: 0.3, max: 0.95 },
};

/** Habilidades de combate: cada uma melhora com o uso, sem um nível geral. */
export const ARTS = {
  golpe: { name: "Golpe", note: "dano dos ataques" },
  vigor: { name: "Vigor", note: "vida máxima" },
  tecnica: { name: "Técnica", note: "dano e número de habilidades" },
} as const;
export type Art = keyof typeof ARTS;

/** Roubo: quanto a chance do material cresce com a Mão leve. */
export const STEAL = { ease: 1.4, max: 0.9, easy: { seda: 2.5, mel: 2.5, ambar: 2.5, perola: 2.5, pluma_rara: 3, veneno: 2 } as Record<string, number> };

export interface Skill {
  id: string;
  name: string;
  /** Grau de técnica em que se aprende. */
  rank: number;
  /** Fôlego gasto. */
  cost: number;
  target: "um" | "todos" | "eu";
  /** Multiplica o golpe; 0 quando não fere. */
  power: number;
  element?: Element;
  effect?: "veneno" | "atordoar" | "roubar" | "curar" | "ouro" | "jura" | "lembrar" | "avos";
  /** Magia: ignora a guarda e responde uma vez por luta. O Eco vem das pedras; as outras, das ruínas. */
  magic?: true;
  /** Parte da vida máxima que custa. */
  toll?: number;
  note: string;
}

export const SKILLS: Skill[] = [
  { id: "eco", name: "Eco", rank: 1, cost: 0, target: "um", power: 1.4, magic: true, note: "Magia. Ignora a guarda, uma vez por luta." },
  { id: "mao_leve", name: "Mão Leve", rank: 1, cost: 2, target: "um", power: 0.5, effect: "roubar", note: "Tenta tirar um material da criatura." },
  { id: "tocha", name: "Golpe de Tocha", rank: 2, cost: 4, target: "um", power: 1.4, element: "fogo", note: "Fogo de perto." },
  { id: "folego", name: "Respirar Fundo", rank: 3, cost: 4, target: "eu", power: 0, effect: "curar", note: "Recupera um quarto da vida e limpa o veneno." },
  { id: "sereno", name: "Balde de Sereno", rank: 4, cost: 4, target: "um", power: 1.4, element: "gelo", note: "Água da madrugada, gelada." },
  { id: "giro", name: "Giro Largo", rank: 5, cost: 5, target: "todos", power: 0.75, note: "Acerta o grupo inteiro." },
  { id: "ponta_amarga", name: "Ponta Amarga", rank: 6, cost: 3, target: "um", power: 0.9, element: "veneno", effect: "veneno", note: "Envenena por três rodadas." },
  { id: "martelo", name: "Martelo Faísca", rank: 8, cost: 5, target: "um", power: 1.4, element: "raio", effect: "atordoar", note: "Raio que pode atordoar." },
  { id: "cascalho", name: "Chuva de Cascalho", rank: 10, cost: 6, target: "todos", power: 0.9, element: "terra", note: "Terra em todo o grupo." },
  { id: "espelho", name: "Espelho ao Sol", rank: 12, cost: 6, target: "todos", power: 0.9, element: "luz", note: "Luz em todo o grupo." },
  { id: "arremate", name: "Arremate", rank: 14, cost: 6, target: "um", power: 2.3, note: "Um golpe só, com tudo." },
  { id: "voz_mare", name: "Voz da Maré", rank: 1, cost: 4, target: "todos", power: 0.8, effect: "atordoar", magic: true, note: "Magia. Uma onda de som em todo o grupo; pode atordoar." },
  { id: "voz_avos", name: "Voz dos Avós", rank: 1, cost: 4, target: "eu", power: 0, effect: "avos", magic: true, note: "Magia. Recupera vida, e o grupo todo ataca na hora." },
  { id: "mao_ouro", name: "Mão de Ouro", rank: 1, cost: 3, target: "um", power: 0.8, effect: "ouro", magic: true, note: "Magia. Tira da criatura o que ela tem de mais raro." },
  { id: "lembranca", name: "Lembrança", rank: 1, cost: 4, target: "eu", power: 0, effect: "lembrar", magic: true, note: "Magia. A vida volta a ser a de duas rodadas atrás." },
  { id: "chama_paga", name: "Chama Paga", rank: 1, cost: 2, target: "um", power: 2.8, element: "fogo", toll: 0.12, magic: true, note: "Magia. Fogo enorme, pago com a sua vida." },
  { id: "palavra_gelo", name: "Palavra de Gelo", rank: 1, cost: 4, target: "um", power: 1.2, element: "gelo", effect: "jura", magic: true, note: "Magia. Gelo no inimigo e metade do dano em você por três rodadas." },
];
/** Números das magias das ruínas. */
export const MAGIC = { avos: 0.3, shield: 3, back: 2 };
export const HEAL_SHARE = 0.25;

/** Amuleto: `power` é porcentagem (sorte, encontros) ou pontos de velocidade (agilidade). */
export const STARTER_GEAR: AdventureItem[] = [
  { id: "cajado_freixo", name: "Cajado de Freixo", kind: "arma", tier: 1, power: 2, value: 12 },
  { id: "faca_trilha", name: "Faca de Trilha", kind: "arma", tier: 2, power: 4, value: 30 },
  { id: "colete_couro", name: "Colete de Couro", kind: "armadura", tier: 1, power: 1, value: 14 },
  { id: "trevo_prensado", name: "Trevo Prensado", kind: "amuleto", tier: 1, power: 20, effect: "sorte", value: 20 },
];
