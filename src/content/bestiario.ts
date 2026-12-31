/**
 * Criaturas de campo. Cada linha diz quem é a criatura; vida, dano, guarda e
 * experiência saem do nível e do tamanho do grupo, para o equilíbrio ser
 * ajustado em um lugar só (`BALANCE`). Números provisórios.
 */
import { nextRandom, type Rng } from "../sim/rng";
import type { Biome, Body, Creature, Element, Move } from "./criaturas";

/** Nomes de cor; quem desenha decide o tom. */
export const PALETTES = [
  "verde", "azul", "turquesa", "roxo", "rosa", "vermelho", "laranja",
  "ambar", "dourado", "areia", "marrom", "cinza", "branco", "preto",
] as const;
export type Palette = (typeof PALETTES)[number];

/** Herói sem equipamento em cada nível: a régua do bestiário. */
export const heroAt = (level: number) => ({ hp: 40 + 6 * (level - 1), damage: 9 + 1.5 * (level - 1) });

export const BALANCE = {
  /** Parte da vida do herói que um encontro do mesmo nível tira, só atacando. */
  loss: { comum: 0.32, raro: 0.5, chefe: 1.3 },
  /** Golpes do herói para derrubar uma criatura, pela média do grupo. */
  blows: { 1: 3.4, 1.5: 2.3, 2: 1.6, 2.5: 1.5 } as Record<number, number>,
  /** No chefe a guarda soma-se a estes golpes, para a vida sempre crescer com o nível. */
  bossBlows: 7,
  xp: { comum: 1, raro: 2.5, chefe: 5 },
  build: {
    normal: { blows: 1, guard: (l: number) => Math.floor(l / 6), speed: 5 },
    agil: { blows: 0.9, guard: () => 0, speed: 8 },
    duro: { blows: 1.2, guard: (l: number) => 1 + Math.floor(l / 4), speed: 3 },
  },
  /** Um raro aparece uma vez para cada tantas de um comum. */
  rareWeight: 0.1,
  /** Diferença de nível aceita no sorteio. */
  levelWindow: 2,
};

const move = (name: string, power: number, weight: number, element?: Element, effect?: Move["effect"]): Move => ({
  name, power, weight, ...(element && { element }), ...(effect && { effect }),
});

/** Golpes repetidos entre criaturas de mesmo corpo. */
const M = {
  tapa: move("Tapa mole", 1, 6),
  grude: move("Abraço grudento", 0.7, 2, undefined, "atordoar"),
  mordida: move("Mordida", 1, 6),
  bote: move("Bote", 1.4, 2),
  uivo: move("Uivo", 0, 1, undefined, "chamar"),
  investida: move("Investida", 1.4, 3),
  cabecada: move("Cabeçada", 1, 5),
  pisao: move("Pisão", 1.2, 2, "terra", "atordoar"),
  bicada: move("Bicada", 1, 6),
  rasante: move("Rasante", 1.4, 2),
  guincho: move("Guincho", 0.6, 2, undefined, "atordoar"),
  sugar: move("Beliscar e beber", 0.8, 2, undefined, "curar"),
  presas: move("Presas com veneno", 0.8, 3, "veneno", "veneno"),
  aperto: move("Aperto", 1.2, 2),
  teia: move("Jato de teia", 0.5, 2, undefined, "atordoar"),
  casca: move("Fechar a casca", 0, 2, undefined, "defender"),
  chifrada: move("Chifrada", 1, 6),
  lingua: move("Linguada", 1, 6),
  salto: move("Salto de barriga", 1.4, 2),
  pinca: move("Pinça", 1, 6),
  folha: move("Folha cortante", 1, 5),
  raiz: move("Beber pela raiz", 0, 1, undefined, "curar"),
  esporos: move("Nuvem de esporos", 0.6, 3, "veneno", "veneno"),
  chapelada: move("Chapelada", 1, 5),
  soco: move("Soco de pedra", 1, 5, "terra"),
  sopro: move("Sopro frio", 1, 5, "gelo"),
  garra: move("Garra", 1, 6),
  rabo: move("Rabada", 1.2, 3),
  porrete: move("Porrete", 1, 6),
  poeira: move("Poeira nos olhos", 0.5, 2, "terra", "atordoar"),
  assobio: move("Assobio combinado", 0, 1, undefined, "chamar"),
  ferrao: move("Ferrão", 0.9, 4, "veneno", "veneno"),
};

type Drops = Record<string, number>;
interface Row {
  id: string; name: string; body: Body; palette: Palette; size: Creature["size"];
  level: number; group: [number, number];
  build?: keyof typeof BALANCE.build;
  weak?: Element; resists?: Element;
  moves: Move[]; drops: Drops; note: string;
  rank?: Creature["rank"];
  /** Outros biomas onde também vive. */
  also?: Biome[];
  /** Números fixos, no lugar da conta. */
  fixed?: { hp: number; damage: [number, number] };
}

const field: Record<Biome, Row[]> = {
  planicie: [
    { id: "pingolino", name: "Pingolino", body: "gosma", palette: "verde", size: "pequeno", level: 1, group: [1, 3], weak: "fogo", also: ["floresta"],
      moves: [M.tapa], drops: { gosma: 0.6, erva: 0.2 }, note: "Segue quem passa, mas esquece o motivo no meio do caminho." },
    { id: "cascudinho", name: "Cascudinho", body: "besouro", palette: "marrom", size: "pequeno", level: 1, group: [1, 2], build: "duro", weak: "gelo",
      moves: [M.cabecada, M.casca], drops: { casca: 0.5, fibra: 0.2 }, note: "Dá cabeçadas em pedras e parece satisfeito com o resultado." },
    { id: "bicareta", name: "Bicareta", body: "ave", palette: "marrom", size: "pequeno", level: 2, group: [1, 3], build: "agil", weak: "raio",
      moves: [M.bicada], drops: { pena: 0.6, osso: 0.1 }, note: "Rouba sementes, botões e, uma vez, um chapéu inteiro." },
    { id: "lobo", name: "Lobo de Estrada", body: "lobo", palette: "cinza", size: "medio", level: 3, group: [1, 1], weak: "fogo", also: ["floresta"],
      moves: [M.mordida, M.bote], drops: { couro: 0.6, presa: 0.4 }, fixed: { hp: 34, damage: [7, 10] },
      note: "Acompanha viajantes de longe e finge que é coincidência." },
    { id: "javardo", name: "Javardo", body: "javali", palette: "marrom", size: "medio", level: 4, group: [1, 1], build: "duro", weak: "gelo", also: ["floresta"],
      moves: [M.cabecada, M.investida], drops: { couro: 0.5, presa: 0.4, osso: 0.2 }, note: "Só sabe andar em linha reta. A cerca que se cuide." },
    { id: "cordoleta", name: "Cordoleta", body: "serpente", palette: "verde", size: "pequeno", level: 5, group: [1, 2], build: "agil", weak: "gelo", resists: "veneno",
      moves: [M.mordida, M.presas], drops: { escama: 0.25, veneno: 0.15 }, note: "Já foi recolhida três vezes por gente que procurava corda." },
    { id: "pena_de_festa", name: "Pena-de-Festa", body: "ave", palette: "dourado", size: "pequeno", level: 4, group: [1, 1], build: "agil", weak: "terra", resists: "luz", rank: "raro",
      moves: [M.bicada, M.rasante], drops: { pena: 0.8, pluma_rara: 0.25 }, note: "Anda empinada como quem sabe quanto vale cada pena." },
    { id: "seu_trovoada", name: "Seu Trovoada", body: "touro", palette: "marrom", size: "grande", level: 7, group: [1, 1], build: "duro", weak: "terra", resists: "raio", rank: "chefe",
      moves: [M.chifrada, M.investida, M.pisao, move("Estouro do casco", 1.6, 1, "raio")], drops: { chifre: 1, couro: 1, osso: 0.5 },
      note: "O pasto é dele. As cercas, os carroceiros e a sombra também." },
  ],
  floresta: [
    { id: "chapelito", name: "Chapelito", body: "cogumelo", palette: "vermelho", size: "pequeno", level: 1, group: [1, 3], weak: "fogo",
      moves: [M.chapelada], drops: { cogumelo: 0.6, fibra: 0.1 }, note: "Tira o chapéu para cumprimentar e depois bate com ele." },
    { id: "broto_bravo", name: "Broto Bravo", body: "planta", palette: "verde", size: "pequeno", level: 2, group: [1, 2], weak: "fogo", resists: "terra",
      moves: [M.folha, M.raiz], drops: { erva: 0.5, fibra: 0.4 }, note: "Regar ajuda. Conversar, por enquanto, não." },
    { id: "tecelina", name: "Tecelina", body: "aranha", palette: "marrom", size: "pequeno", level: 3, group: [1, 2], build: "agil", weak: "fogo",
      moves: [M.mordida, M.teia], drops: { seda: 0.25, fibra: 0.4 }, note: "Refaz a teia toda vez que alguém elogia a da vizinha." },
    { id: "zunzum", name: "Zunzum", body: "besouro", palette: "ambar", size: "pequeno", level: 5, group: [2, 3], build: "agil", weak: "gelo",
      moves: [M.cabecada, move("Ferroada", 0.8, 2, "veneno", "veneno")], drops: { mel: 0.3, casca: 0.3 }, note: "Protege o mel com muito barulho e pouca pontaria." },
    { id: "miado_pardo", name: "Miado Pardo", body: "felino", palette: "marrom", size: "medio", level: 6, group: [1, 1], build: "agil", weak: "raio", also: ["montanha"],
      moves: [M.garra, M.bote], drops: { couro: 0.6, presa: 0.4 }, note: "Se você o viu, ele já cansou de esperar." },
    { id: "larapio", name: "Larápio de Moita", body: "humanoide", palette: "verde", size: "medio", level: 7, group: [1, 2], weak: "raio",
      moves: [M.porrete, M.poeira, M.assobio], drops: { ferro_velho: 0.3, couro: 0.3, fibra: 0.3 }, note: "A moita espirra com frequência suspeita." },
    { id: "vagalanterna", name: "Vagalanterna", body: "espirito", palette: "ambar", size: "pequeno", level: 6, group: [1, 1], build: "agil", weak: "terra", resists: "luz", rank: "raro",
      moves: [move("Clarão", 1, 5, "luz"), move("Pisca-pisca", 0.6, 2, "luz", "atordoar")], drops: { ambar: 0.25, mel: 0.4 },
      note: "Ilumina o caminho errado com a melhor das intenções." },
    { id: "vovo_presas", name: "Vovô Presas", body: "javali", palette: "cinza", size: "grande", level: 9, group: [1, 1], build: "duro", weak: "fogo", resists: "terra", rank: "chefe",
      moves: [M.cabecada, M.investida, M.pisao, M.uivo], drops: { presa: 1, couro: 1, ambar: 0.4 },
      note: "Ronca tão alto que as trilhas desviam da clareira onde dorme." },
  ],
  costa: [
    { id: "beliscao", name: "Beliscão", body: "caranguejo", palette: "vermelho", size: "pequeno", level: 4, group: [1, 2], build: "duro", weak: "raio",
      moves: [M.pinca, M.casca], drops: { casca: 0.5, sal_bruto: 0.4 }, note: "Anda de lado porque de frente ninguém o leva a sério." },
    { id: "gaivoteira", name: "Gaivoteira", body: "ave", palette: "branco", size: "pequeno", level: 5, group: [1, 3], build: "agil", weak: "raio",
      moves: [M.bicada, M.rasante], drops: { pena: 0.6, sal_bruto: 0.15 }, note: "Considera qualquer lanche aberto um convite." },
    { id: "palmadeiro", name: "Palmadeiro", body: "peixe", palette: "azul", size: "pequeno", level: 6, group: [1, 2], build: "agil", weak: "raio",
      moves: [move("Rabada molhada", 1, 6)], drops: { escama: 0.3, osso: 0.4 }, note: "Sai da água só para dar um tapa e voltar." },
    { id: "marelia", name: "Marélia", body: "gosma", palette: "azul", size: "medio", level: 7, group: [1, 2], weak: "raio", resists: "gelo",
      moves: [M.tapa, M.grude], drops: { gosma: 0.6, sal_bruto: 0.4 }, note: "Sobe a areia com a maré e reclama quando seca." },
    { id: "lagartoalha", name: "Lagartoalha", body: "lagarto", palette: "turquesa", size: "medio", level: 8, group: [1, 1], weak: "gelo",
      moves: [M.mordida, M.rabo], drops: { escama: 0.35, couro: 0.4 }, note: "Reserva a melhor pedra ao sol antes de todo mundo acordar." },
    { id: "catador_mare", name: "Catador da Maré", body: "humanoide", palette: "azul", size: "medio", level: 10, group: [1, 2], weak: "veneno",
      moves: [M.porrete, move("Rede no pé", 0.5, 2, undefined, "atordoar"), M.assobio], drops: { ferro_velho: 0.35, sal_bruto: 0.4, perola: 0.03 },
      note: "Tudo que chega à praia é dele, inclusive a sua bota." },
    { id: "concha_rica", name: "Concha-Rica", body: "caranguejo", palette: "rosa", size: "medio", level: 9, group: [1, 1], build: "duro", weak: "terra", resists: "gelo", rank: "raro",
      moves: [M.pinca, M.casca, move("Reflexo da concha", 1.2, 2, "luz")], drops: { perola: 0.25, casca: 0.8 }, note: "Lustra a concha todo dia e finge que não quer ser vista." },
    { id: "almirante_pinca", name: "Almirante Pinça", body: "caranguejo", palette: "azul", size: "grande", level: 11, group: [1, 1], build: "duro", weak: "raio", resists: "gelo", rank: "chefe",
      moves: [M.pinca, M.aperto, M.casca, M.pisao], drops: { casca: 1, sal_bruto: 1, perola: 0.5 }, note: "Nunca comandou um barco, mas já confiscou vários." },
  ],
  pantano: [
    { id: "coaxao", name: "Coaxão", body: "sapo", palette: "verde", size: "medio", level: 5, group: [1, 2], weak: "gelo",
      moves: [M.lingua, M.salto], drops: { gosma: 0.4, erva: 0.4 }, note: "Canta mal, canta alto e canta às quatro da manhã." },
    { id: "lodinho", name: "Lodinho", body: "gosma", palette: "roxo", size: "pequeno", level: 6, group: [2, 3], weak: "luz", resists: "veneno",
      moves: [M.tapa, move("Respingo azedo", 0.7, 2, "veneno", "veneno")], drops: { gosma: 0.5, argila: 0.2 }, note: "O cheiro chega antes e vai embora bem depois." },
    { id: "bocafolha", name: "Bocafolha", body: "planta", palette: "roxo", size: "medio", level: 8, group: [1, 1], build: "duro", weak: "fogo", resists: "veneno",
      moves: [M.mordida, M.presas, M.raiz], drops: { erva: 0.6, veneno: 0.3, fibra: 0.4 }, note: "Boceja o dia inteiro. Não confira os dentes." },
    { id: "fita_dagua", name: "Fita-d'Água", body: "serpente", palette: "turquesa", size: "medio", level: 9, group: [1, 2], build: "agil", weak: "raio", also: ["costa"],
      moves: [M.mordida, M.presas, M.aperto], drops: { escama: 0.35, veneno: 0.2 }, note: "Nada tão bonito que dá vontade de aplaudir de longe." },
    { id: "chapeu_mofo", name: "Chapéu-Mofo", body: "cogumelo", palette: "roxo", size: "medio", level: 10, group: [1, 2], weak: "fogo", resists: "veneno",
      moves: [M.chapelada, M.esporos], drops: { cogumelo: 0.7, veneno: 0.15 }, note: "Cresce em botas esquecidas e herda o cheiro." },
    { id: "dentuco", name: "Dentuço do Brejo", body: "peixe", palette: "verde", size: "medio", level: 12, group: [1, 1], weak: "raio",
      moves: [M.mordida, M.bote], drops: { escama: 0.4, presa: 0.5, argila: 0.3 }, note: "Sorri para todos. Não é simpatia, é falta de espaço." },
    { id: "sapo_barao", name: "Sapo Barão", body: "sapo", palette: "dourado", size: "medio", level: 11, group: [1, 1], weak: "gelo", resists: "veneno", rank: "raro",
      moves: [M.lingua, M.salto, move("Coaxo solene", 0.6, 2, undefined, "atordoar")], drops: { ambar: 0.25, argila: 0.7 },
      note: "Tem a vitória-régia mais alta e não recebe visitas sem aviso." },
    { id: "comadre_sucurona", name: "Comadre Sucurona", body: "serpente", palette: "preto", size: "grande", level: 13, group: [1, 1], weak: "gelo", resists: "veneno", rank: "chefe",
      moves: [M.mordida, M.presas, move("Abraço de comadre", 1.5, 2, undefined, "atordoar")], drops: { escama: 1, veneno: 1, ambar: 0.4 },
      note: "Dá abraços demorados. Ninguém pediu o segundo." },
  ],
  montanha: [
    { id: "cabritouro", name: "Cabritouro", body: "touro", palette: "branco", size: "pequeno", level: 8, group: [1, 2], weak: "raio",
      moves: [M.chifrada, M.investida], drops: { chifre: 0.25, couro: 0.5 }, note: "Equilibra-se onde não cabe nem a própria sombra." },
    { id: "pedrusco", name: "Pedrusco", body: "golem", palette: "cinza", size: "pequeno", level: 9, group: [1, 2], build: "duro", weak: "gelo", resists: "raio", also: ["caverna"],
      moves: [M.soco, M.casca], drops: { argila: 0.3, ferro_velho: 0.25 }, note: "Imita uma pedra muito bem, até alguém sentar nele." },
    { id: "asa_ventania", name: "Asa-Ventania", body: "ave", palette: "cinza", size: "medio", level: 10, group: [1, 2], build: "agil", weak: "raio",
      moves: [M.bicada, M.rasante, M.guincho], drops: { pena: 0.7, osso: 0.3, pluma_rara: 0.03 }, note: "Rouba chapéus para o ninho. Prefere os de aba larga." },
    { id: "rosnado", name: "Rosnado da Serra", body: "lobo", palette: "preto", size: "medio", level: 11, group: [2, 3], weak: "luz",
      moves: [M.mordida, M.bote, M.uivo], drops: { couro: 0.5, presa: 0.5 }, note: "O bando discute a rota aos rosnados e sempre se perde." },
    { id: "bigode_pedra", name: "Bigode-de-Pedra", body: "felino", palette: "cinza", size: "medio", level: 13, group: [1, 1], build: "agil", weak: "fogo",
      moves: [M.garra, M.bote], drops: { couro: 0.7, presa: 0.5, osso: 0.3 }, note: "Derruba pedras do penhasco só para vê-las cair." },
    { id: "cobrador", name: "Cobrador do Passo", body: "humanoide", palette: "marrom", size: "medio", level: 14, group: [1, 2], build: "duro", weak: "veneno",
      moves: [M.porrete, M.poeira, move("Levantar o escudo", 0, 1, undefined, "defender")], drops: { ferro_velho: 0.45, couro: 0.4 },
      note: "Cobra pedágio na ida, na volta e na dúvida." },
    { id: "geodino", name: "Geodino", body: "golem", palette: "turquesa", size: "pequeno", level: 12, group: [1, 1], build: "duro", weak: "terra", resists: "luz", rank: "raro", also: ["caverna"],
      moves: [M.soco, move("Faísca de cristal", 1.2, 2, "luz")], drops: { cristal: 0.25, argila: 0.6 }, note: "Por fora, pedra. Por dentro, vaidade." },
    { id: "velho_penhasco", name: "Velho Penhasco", body: "golem", palette: "marrom", size: "grande", level: 15, group: [1, 1], build: "duro", weak: "gelo", resists: "terra", rank: "chefe",
      moves: [M.soco, M.pisao, M.casca, move("Desabar em cima", 1.7, 1, "terra")], drops: { argila: 1, ferro_velho: 1, cristal: 0.4 },
      note: "Levanta uma vez por estação, reclama das costas e deita de novo." },
  ],
  caverna: [
    { id: "morcelo", name: "Morcelo", body: "morcego", palette: "preto", size: "pequeno", level: 9, group: [2, 3], build: "agil", weak: "luz",
      moves: [M.mordida, M.guincho], drops: { osso: 0.3, couro: 0.3 }, note: "Dorme de cabeça para baixo e acorda de mau humor." },
    { id: "fiandeira", name: "Fiandeira Pálida", body: "aranha", palette: "branco", size: "medio", level: 10, group: [1, 2], weak: "fogo",
      moves: [M.mordida, M.teia, M.presas], drops: { seda: 0.4, veneno: 0.2 }, note: "Tece no escuro e pergunta a opinião de quem fica preso." },
    { id: "luzicogu", name: "Luzicogu", body: "cogumelo", palette: "turquesa", size: "pequeno", level: 11, group: [1, 3], weak: "terra", resists: "luz",
      moves: [M.chapelada, M.esporos], drops: { cogumelo: 0.6, cristal: 0.03 }, note: "Boa luz para leitura, péssima companhia." },
    { id: "chiado_rubro", name: "Chiado Rubro", body: "morcego", palette: "vermelho", size: "medio", level: 13, group: [1, 2], build: "agil", weak: "luz",
      moves: [M.mordida, M.sugar, M.guincho], drops: { couro: 0.4, osso: 0.4, presa: 0.3 }, note: "Belisca, prova e faz cara de quem já bebeu melhor." },
    { id: "casca_ferro", name: "Casca-Ferro", body: "besouro", palette: "cinza", size: "medio", level: 14, group: [1, 1], build: "duro", weak: "raio", resists: "fogo",
      moves: [M.cabecada, M.casca, M.investida], drops: { casca: 0.7, ferro_velho: 0.5 }, note: "Come pregos no café e parafusos em dias de festa." },
    { id: "resmungo", name: "Resmungo", body: "espirito", palette: "roxo", size: "medio", level: 16, group: [1, 1], weak: "luz", resists: "terra",
      moves: [M.sopro, move("Reclamação ecoada", 0.7, 2, undefined, "atordoar")], drops: { osso: 0.6, seda: 0.3, cristal: 0.06 },
      note: "Reclama da umidade. É difícil não concordar." },
    { id: "brasinha", name: "Brasinha", body: "gosma", palette: "laranja", size: "pequeno", level: 15, group: [1, 1], build: "agil", weak: "gelo", resists: "fogo", rank: "raro", also: ["deserto"],
      moves: [move("Pingo quente", 1, 5, "fogo"), M.grude], drops: { brasa: 0.25, gosma: 0.8 }, note: "Quer colo. Não dê colo." },
    { id: "rainha_fusos", name: "Dona Oito-Fusos", body: "aranha", palette: "roxo", size: "grande", level: 17, group: [1, 1], weak: "fogo", resists: "veneno", rank: "chefe",
      moves: [M.mordida, M.presas, M.teia, move("Chamar as aprendizes", 0, 1, undefined, "chamar")], drops: { seda: 1, veneno: 1, cristal: 0.4 },
      note: "Mantém a caverna toda forrada e exige pés limpos." },
  ],
  deserto: [
    { id: "ferrolho", name: "Ferrolho", body: "escorpiao", palette: "areia", size: "pequeno", level: 10, group: [1, 2], weak: "gelo", resists: "veneno",
      moves: [M.pinca, M.ferrao], drops: { casca: 0.5, veneno: 0.25 }, note: "Mora em botas. Sacuda as suas antes de calçar." },
    { id: "frigilagarto", name: "Frigilagarto", body: "lagarto", palette: "laranja", size: "medio", level: 11, group: [1, 2], weak: "gelo", resists: "fogo",
      moves: [M.mordida, M.rabo, move("Bafo quente", 1.2, 2, "fogo")], drops: { escama: 0.35, couro: 0.3 }, note: "Troca de pata o tempo todo porque a areia queima até ele." },
    { id: "cacto_carente", name: "Cacto Carente", body: "planta", palette: "ambar", size: "medio", level: 12, group: [1, 1], build: "duro", weak: "fogo", resists: "terra",
      moves: [move("Abraço de espinhos", 1.1, 5), M.raiz], drops: { fibra: 0.7, erva: 0.4 }, note: "Só queria um abraço. Esse é o problema." },
    { id: "maracasca", name: "Maracasca", body: "serpente", palette: "areia", size: "medio", level: 14, group: [1, 2], build: "agil", weak: "gelo", resists: "terra",
      moves: [M.mordida, M.presas, M.bote], drops: { escama: 0.4, veneno: 0.35 }, note: "Balança o rabo no ritmo e erra sempre o final." },
    { id: "tremeluz", name: "Tremeluz", body: "espirito", palette: "areia", size: "medio", level: 15, group: [1, 1], build: "agil", weak: "gelo", resists: "fogo",
      moves: [move("Onda de calor", 1, 5, "fogo"), M.poeira], drops: { sal_bruto: 0.6, brasa: 0.05 }, note: "De longe parece um lago. De perto, parece ofendido." },
    { id: "rubroferrao", name: "Rubroferrão", body: "escorpiao", palette: "vermelho", size: "medio", level: 17, group: [1, 1], weak: "gelo", resists: "fogo",
      moves: [M.pinca, M.ferrao, M.aperto], drops: { casca: 0.7, veneno: 0.5, brasa: 0.05 }, note: "Abana o ferrão para cumprimentar. Acene de longe." },
    { id: "gato_solar", name: "Gato Solar", body: "felino", palette: "dourado", size: "medio", level: 16, group: [1, 1], build: "agil", weak: "gelo", resists: "fogo", rank: "raro",
      moves: [M.garra, M.bote, move("Pelo em chamas", 1.2, 2, "fogo")], drops: { brasa: 0.25, couro: 0.8 }, note: "Ocupa a única sombra do deserto e deita no sol mesmo assim." },
    { id: "grao_ferrao", name: "Grão-Ferrão", body: "escorpiao", palette: "preto", size: "grande", level: 18, group: [1, 1], build: "duro", weak: "gelo", resists: "veneno", rank: "chefe",
      moves: [M.pinca, M.ferrao, M.casca, move("Tempestade de areia", 1.3, 2, "terra", "atordoar")], drops: { casca: 1, veneno: 1, brasa: 0.5 },
      note: "As dunas mudam de lugar para não incomodar." },
  ],
  neve: [
    { id: "geladino", name: "Geladino", body: "gosma", palette: "branco", size: "pequeno", level: 13, group: [2, 3], weak: "fogo", resists: "gelo",
      moves: [M.tapa, move("Espirro gelado", 1, 2, "gelo")], drops: { gosma: 0.6, sal_bruto: 0.2 }, note: "Vive resfriado e não aceita cachecol." },
    { id: "uivo_branco", name: "Uivo Branco", body: "lobo", palette: "branco", size: "medio", level: 14, group: [2, 3], build: "agil", weak: "fogo", resists: "gelo",
      moves: [M.mordida, M.bote, M.uivo], drops: { couro: 0.6, presa: 0.5 }, note: "Some na neve, menos quando abana o rabo." },
    { id: "morcachecol", name: "Morcachecol", body: "morcego", palette: "azul", size: "pequeno", level: 15, group: [1, 3], build: "agil", weak: "luz", resists: "gelo",
      moves: [M.mordida, M.guincho], drops: { couro: 0.4, osso: 0.3, seda: 0.15 }, note: "O tufo no pescoço é pelo, mas ele agradece o elogio." },
    { id: "javala", name: "Javalã", body: "javali", palette: "branco", size: "medio", level: 16, group: [1, 1], build: "duro", weak: "fogo", resists: "gelo",
      moves: [M.cabecada, M.investida, M.pisao], drops: { couro: 0.8, fibra: 0.6, presa: 0.5 }, note: "Tosquiar é possível. Tosquiar duas vezes, ninguém tentou." },
    { id: "picolambari", name: "Picolambari", body: "peixe", palette: "branco", size: "medio", level: 17, group: [1, 1], weak: "fogo", resists: "gelo",
      moves: [M.mordida, move("Jato gelado", 1.2, 3, "gelo")], drops: { escama: 0.5, osso: 0.5, cristal: 0.05 }, note: "Nada dentro do gelo por teimosia." },
    { id: "emburrado", name: "Boneco Emburrado", body: "golem", palette: "branco", size: "medio", level: 19, group: [1, 1], build: "duro", weak: "fogo", resists: "gelo",
      moves: [move("Bola de neve", 1, 5, "gelo"), M.casca, M.pisao], drops: { argila: 0.5, chifre: 0.25, cristal: 0.06 }, note: "Trocaram o nariz dele por um nabo e ele ainda não superou." },
    { id: "sopro_prata", name: "Sopro-Prata", body: "espirito", palette: "azul", size: "medio", level: 18, group: [1, 1], build: "agil", weak: "fogo", resists: "gelo", rank: "raro",
      moves: [M.sopro, move("Rajada fina", 1.4, 2, "gelo")], drops: { cristal: 0.3, seda: 0.5 }, note: "Desenha flores nas janelas e assina no canto." },
    { id: "lagartao_nevasca", name: "Lagartão Nevasca", body: "lagarto", palette: "azul", size: "grande", level: 20, group: [1, 1], build: "duro", weak: "terra", resists: "gelo", rank: "chefe",
      moves: [M.mordida, M.rabo, M.pisao, move("Bocejo de nevasca", 1.6, 2, "gelo")], drops: { escama: 1, chifre: 0.7, cristal: 0.6, pluma_rara: 0.2 },
      note: "Quando boceja, a vila mais próxima fecha as janelas." },
  ],
};

export function build(row: Row, biome: Biome): Creature {
  const { build: kind = "normal", also = [], fixed, drops, group, level, rank, ...rest } = row;
  const hero = heroAt(level);
  const type = BALANCE.build[kind];
  const role = rank ?? "comum";
  const count = (group[0] + group[1]) / 2;
  const guard = type.guard(level);
  const reach = hero.damage - guard;
  const hp = Math.round(rank === "chefe" ? BALANCE.bossBlows * hero.damage : BALANCE.blows[count]! * type.blows * reach);
  const blows = hp / reach;
  // Golpes recebidos: enquanto uma cai, as outras batem. A última não revida.
  const sizes = group[1] - group[0] + 1;
  let hits = 0;
  for (let n = group[0]; n <= group[1]; n++) hits += ((blows + 0.45) * n * (n + 1)) / 2 - n;
  hits /= sizes;
  const weights = row.moves.reduce((sum, m) => sum + m.weight, 0);
  const power = row.moves.reduce((sum, m) => sum + m.power * m.weight, 0) / weights;
  const hit = (BALANCE.loss[role] * hero.hp) / hits / power;
  const low = Math.max(1, Math.round(hit * 0.8));
  return {
    ...rest, level, group, guard, hp, speed: type.speed, biomes: [biome, ...also],
    damage: [low, Math.max(low + 1, Math.round(hit * 1.2))],
    ...fixed,
    drops: Object.entries(drops).map(([item, chance]) => ({ item, chance })),
    xp: Math.max(1, Math.round(((8 + 4 * level) * BALANCE.xp[role]) / count)),
    ...(rank && { rank }),
  };
}

export const BESTIARY: Creature[] = (Object.keys(field) as Biome[]).flatMap((biome) => field[biome].map((row) => build(row, biome)));

const byId = new Map(BESTIARY.map((c) => [c.id, c]));

export const creatureOf = (id: string): Creature | undefined => byId.get(id);

/**
 * Quem pode aparecer no bioma perto deste nível, sem chefes. Sempre há ao menos
 * uma criatura comum: fora da faixa do bioma, vale a de nível mais próximo.
 */
export function creaturesOf(biome: Biome, level: number): Creature[] {
  const all = BESTIARY.filter((c) => c.rank !== "chefe" && c.biomes.includes(biome));
  const away = (c: Creature) => Math.abs(c.level - level);
  const nearest = Math.min(...all.filter((c) => !c.rank).map(away));
  return all.filter((c) => away(c) <= BALANCE.levelWindow || (!c.rank && away(c) === nearest));
}

/** Sorteia um encontro: uma espécie, na quantidade do seu `group`. */
export function rollGroup(rng: Rng, biome: Biome, level: number): Creature[] {
  const pool = creaturesOf(biome, level);
  const weight = (c: Creature) => (c.rank === "raro" ? BALANCE.rareWeight : 1);
  let ticket = nextRandom(rng) * pool.reduce((sum, c) => sum + weight(c), 0);
  const chosen = pool.find((c) => (ticket -= weight(c)) < 0) ?? pool[0]!;
  const [min, max] = chosen.group;
  const count = min + Math.floor(nextRandom(rng) * (max - min + 1));
  return Array.from({ length: count }, () => chosen);
}

export const bossOf = (biome: Biome): Creature => BESTIARY.find((c) => c.rank === "chefe" && c.biomes.includes(biome))!;
