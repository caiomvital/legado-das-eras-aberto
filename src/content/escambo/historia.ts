/**
 * A questão da moeda, em cinco conversas. O jogador pode ficar com o povo, com
 * os mercadores ou ganhar dos dois; a assembleia decide como a cidade fica.
 */
import { COIN } from "../mundi";
import type { Ending } from "./trocas";

export interface Choice {
  id: string;
  label: string;
  /** Resposta de quem ouve. */
  reply: string;
  /** Quanto pende para cada lado. */
  povo?: number;
  moeda?: number;
  /** Muda a confiança; pode ser negativo. */
  trust?: number;
  needs?: Record<string, number>;
  gains?: Record<string, number>;
  ending?: Ending;
  /** Peso mínimo de cada lado para a opção aparecer. */
  asks?: { povo?: number; moeda?: number };
}

export interface StoryStep {
  id: string;
  title: string;
  /** Com quem se fala. */
  who: string;
  /** Onde procurar. */
  hint: string;
  text: string;
  choices: Choice[];
}

export const STORY: StoryStep[] = [
  {
    id: "inverno", title: "O inverno da moeda falsa", who: "s_firmina", hint: "Dona Firmina conversa no alto da cidade.",
    text: "Vi você apalpar a bolsa. Guarde as moedas e escute. Faz gerações, um rei pagou suas dívidas com moeda falsa. Num só inverno o dinheiro perdeu o valor. Quem tinha trigo trancou a porta. Quem tinha moeda passou fome com o bolso cheio. O povo jurou nunca mais aceitar nenhuma. Minha avó contava isso tremendo.",
    choices: [
      { id: "respeitar", label: "Eu respeito o juramento.", reply: "Então já entendeu mais que muito viajante.", povo: 1, trust: 2 },
      { id: "duvidar", label: "Mas e se a moeda de hoje for boa?", reply: "A daquele rei também parecia boa. Pergunte, perguntar não ofende.", moeda: 1, trust: 1 },
    ],
  },
  {
    id: "amostras", title: "Uma caixa de amostras", who: "s_leandra", hint: "Leandra, a mercadora de fora, montou banca na praça.",
    text: `Enfim alguém que já viu uma moeda! Vim de ${COIN.capital} para trazer o dinheiro de volta, com calma. Leve estas amostras aos artesãos. Só para olharem. Seu trabalho não fica de graça.`,
    choices: [
      { id: "levar", label: "Eu levo as amostras.", reply: "Combinado. Aqui está um âmbar, já que moeda você não teria onde gastar.", moeda: 1, gains: { ambar: 1 } },
      { id: "recusar", label: "Não. O povo já respondeu.", reply: "O povo respondeu a um rei morto. Eu estou viva. Mas entendi.", povo: 1, trust: 2 },
      { id: "dois_lados", label: "Eu levo. (E avisar o conselho.)", reply: "Ótimo! Por que esse sorriso?", povo: 1, moeda: 1, gains: { ambar: 1 } },
    ],
  },
  {
    id: "celeiro", title: "O celeiro comum", who: "s_abel", hint: "Seu Abel cuida do celeiro, no alto da cidade.",
    text: "A colheita foi curta. O celeiro alimenta quem não tem o que trocar, e está pela metade. A tal Leandra ofereceu enchê-lo, se a gente ouvir a proposta dela. Não gosto. De barriga vazia, gosto menos ainda.",
    choices: [
      { id: "encher", label: "Trago eu mesmo a comida.", reply: "Queijo de verdade, sem conversa junto. Vou lembrar disso.", povo: 1, trust: 4, needs: { queijo: 3 } },
      { id: "aceitar", label: "Aceite a ajuda dela e ouça.", reply: "Ouvir não é assinar. Está bem. Que venha o trigo.", moeda: 1, trust: 1 },
      { id: "cobrar", label: "Trago um pouco, e ela me paga pelo resto.", reply: "Você é esperto. Não sei se isso foi um elogio.", povo: 1, moeda: 1, needs: { queijo: 1 }, gains: { perola: 1 } },
      { id: "esperar", label: "Melhor repartir o que há.", reply: "Repartir a gente sabe. Aperta o cinto, mas ninguém fica de fora.", povo: 1 },
    ],
  },
  {
    id: "raspada", title: "A moeda raspada", who: "s_gaspar", hint: "Gaspar, o ajudante da mercadora, anda nervoso pela praça.",
    text: "Preciso contar a alguém. Pesei as amostras. Uma está raspada na borda, falta prata. Leandra não sabe, eu juro. Se isso aparece na praça agora, acabou a viagem. Se aparece depois, é pior.",
    choices: [
      { id: "praca", label: "Mostrar a moeda na praça.", reply: "Eu sabia que era você quem ia fazer o certo. Que pena para mim.", povo: 1, trust: 2 },
      { id: "calar", label: "Devolver a Leandra, em silêncio.", reply: "Ela trocou a caixa inteira e mandou isto. Fica entre nós.", moeda: 1, trust: -3, gains: { cristal: 1 } },
      { id: "balanca", label: "Pôr uma balança à vista de todos.", reply: "Pesar na frente de quem duvida. Ninguém tinha pensado nisso?", povo: 1, moeda: 1, trust: 1 },
    ],
  },
  {
    id: "assembleia", title: "A assembleia", who: "s_firmina", hint: "O conselho se reúne no alto da cidade. Dona Firmina espera por você.",
    text: "Todos falaram, menos você. Andou pelas oficinas, ouviu os de casa e os de fora. O que dizemos à cidade?",
    choices: [
      { id: "povo", label: "O juramento fica de pé.", reply: "Então amanhã a mesa é comprida e a porta fica aberta. Só a bolsa fica fechada.", ending: "povo", trust: 5, asks: { povo: 2 } },
      { id: "feira", label: "Uma feira cercada, onde a moeda vale.", reply: "Dentro da cerca, moeda. Fora dela, palavra. Vamos ver qual pesa mais.", ending: "feira", trust: 3, asks: { povo: 1, moeda: 1 } },
      { id: "moeda", label: "É hora de a moeda voltar.", reply: "Minha avó ia chorar. Meus netos talvez não. Que seja pesada na frente de todos.", ending: "moeda", asks: { moeda: 2 } },
    ],
  },
];
