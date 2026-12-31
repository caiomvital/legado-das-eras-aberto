/** O mapa-múndi: lugares fixos, trilhas e feitio do terreno. Números provisórios. */
import type { Biome } from "./criaturas";

export type NodeKind = "capital" | "vila" | "cidade" | "porto" | "reino" | "campo" | "marco" | "ruina" | "ilha";
export type Terrain = "mar" | "planicie" | "floresta" | "montanha" | "pantano" | "deserto" | "neve";

export interface MapNode {
  id: string;
  name: string;
  kind: NodeKind;
  /** Posição no plano do mapa. */
  x: number;
  z: number;
  /** Campos e ruínas: o bioma e o nível sugerido. */
  biome?: Biome;
  level?: number;
  /** Uma frase para a ficha. */
  note: string;
}

export interface Trail {
  a: string;
  b: string;
  hours: number;
  /** Quanto a trilha se curva para o lado, no plano. */
  bend: number;
}

/** Tamanho do plano. */
export const PLANE = { w: 160, d: 100 };

/** Provisório: Caio ainda vai aprovar os nomes do reino sem moeda. Mudar só aqui. */
export const COINLESS = { kingdom: "Reino de Dovária", capital: "Sendaluz", provisional: true };
/** O reino das moedas e a sua capital. */
export const COIN = { kingdom: "Reino de Valmoreda", capital: "Torredouro" };

/** Onde começa o caminho: daqui se mede o que está aberto. */
export const START = "capital";

export const NODES: MapNode[] = [
  { id: "capital", name: COIN.capital, kind: "capital", x: 45, z: 55, note: `Capital do ${COIN.kingdom}. Muralhas altas, feira cheia.` },
  { id: "cedro", name: "Vila do Cedro", kind: "vila", x: 28, z: 40, note: "Uma vila pequena em volta de um cedro antigo." },
  { id: "vau", name: "Vau das Pedras", kind: "vila", x: 15, z: 31, note: "Clareira a oeste da vila, depois do rio raso." },
  { id: "semmoeda", name: COINLESS.capital, kind: "reino", x: 143, z: 47, note: `Capital do ${COINLESS.kingdom}. Aqui tudo se troca, nada se paga em moeda.` },
  { id: "campo_planicie", name: "Campos do Trigo-Bravo", kind: "campo", biome: "planicie", level: 1, x: 65, z: 46, note: "Capim alto e vento. Bom para quem está começando." },
  { id: "campo_floresta", name: "Mata do Musgo Alto", kind: "campo", biome: "floresta", level: 3, x: 41, z: 22, note: "Troncos largos e pouca luz no chão." },
  { id: "campo_costa", name: "Praia das Conchas Partidas", kind: "campo", biome: "costa", level: 5, x: 54, z: 79, note: "Areia clara, pedras e bichos de casca dura." },
  { id: "campo_caverna", name: "Grutas da Goteira", kind: "campo", biome: "caverna", level: 7, x: 69, z: 21, note: "Túneis úmidos que passam por baixo do morro." },
  { id: "campo_pantano", name: "Brejo da Lanterna", kind: "campo", biome: "pantano", level: 9, x: 85, z: 65, note: "Água parada e luzes que enganam o passo." },
  { id: "campo_montanha", name: "Serra do Vento Partido", kind: "campo", biome: "montanha", level: 12, x: 96, z: 36, note: "Subida longa, com vento que derruba." },
  { id: "campo_deserto", name: "Areal do Meio-Dia", kind: "campo", biome: "deserto", level: 15, x: 116, z: 69, note: "Dunas sem sombra. Leve água." },
  { id: "campo_neve", name: "Planalto da Geada", kind: "campo", biome: "neve", level: 18, x: 122, z: 21, note: "Neve funda o ano inteiro." },
  { id: "ruina_aguas", name: "Templo Alagado", kind: "ruina", biome: "costa", level: 8, x: 43, z: 86, note: "Colunas que saem da água na maré baixa." },
  { id: "ruina_caminho", name: "Mata que Muda", kind: "ruina", biome: "floresta", level: 6, x: 28, z: 21, note: "Quem entra jura que as árvores trocam de lugar." },
  { id: "ruina_ouro", name: "Casa do Rei Farto", kind: "ruina", biome: "caverna", level: 10, x: 80, z: 14, note: "Uma porta dourada no pé do morro." },
  { id: "ruina_balanca", name: "Casa dos Nomes", kind: "ruina", biome: "pantano", level: 12, x: 72, z: 66, note: "Pedras com nomes, muitas mais do que casas." },
  { id: "ruina_sol", name: "Degraus do Meio-Dia", kind: "ruina", biome: "deserto", level: 16, x: 105, z: 76, note: "Uma escada enorme que não leva a nada, só ao sol." },
  { id: "ruina_inverno", name: "Salão da Palavra Dada", kind: "ruina", biome: "neve", level: 18, x: 111, z: 14, note: "Um telhado de gelo e uma porta alta demais." },
];

export const TRAILS: Trail[] = [
  { a: "capital", b: "cedro", hours: 6, bend: 3 },
  { a: "cedro", b: "vau", hours: 2, bend: -2 },
  { a: "capital", b: "campo_planicie", hours: 4, bend: -3 },
  { a: "cedro", b: "campo_floresta", hours: 5, bend: 3 },
  { a: "capital", b: "campo_costa", hours: 7, bend: 4 },
  { a: "campo_floresta", b: "campo_caverna", hours: 9, bend: -4 },
  { a: "campo_planicie", b: "campo_caverna", hours: 8, bend: -4 },
  { a: "campo_planicie", b: "campo_pantano", hours: 10, bend: 4 },
  { a: "campo_costa", b: "campo_pantano", hours: 12, bend: 4 },
  { a: "campo_caverna", b: "campo_montanha", hours: 14, bend: -4 },
  { a: "campo_pantano", b: "campo_montanha", hours: 14, bend: 4 },
  { a: "campo_pantano", b: "campo_deserto", hours: 24, bend: -4 },
  { a: "campo_montanha", b: "campo_neve", hours: 24, bend: -4 },
  { a: "campo_neve", b: "semmoeda", hours: 36, bend: -5 },
  { a: "campo_deserto", b: "semmoeda", hours: 30, bend: 4 },
  { a: "campo_costa", b: "ruina_aguas", hours: 3, bend: 1 },
  { a: "campo_floresta", b: "ruina_caminho", hours: 3, bend: 1 },
  { a: "campo_caverna", b: "ruina_ouro", hours: 4, bend: 1 },
  { a: "campo_pantano", b: "ruina_balanca", hours: 5, bend: 1 },
  { a: "campo_deserto", b: "ruina_sol", hours: 6, bend: 1 },
  { a: "campo_neve", b: "ruina_inverno", hours: 6, bend: 1 },
];

/** Terra firme: manchas ovais somadas; as baías cortam por cima. */
export const LANDMASS = [
  { x: 36, z: 42, rx: 36, rz: 34 },
  { x: 56, z: 62, rx: 32, rz: 28 },
  { x: 84, z: 42, rx: 40, rz: 38 },
  { x: 122, z: 32, rx: 34, rz: 26 },
  { x: 118, z: 62, rx: 34, rz: 24 },
  { x: 140, z: 46, rx: 18, rz: 22 },
];
export const BAYS = [
  { x: 76, z: 92, rx: 13, rz: 13 },
  { x: 55, z: 2, rx: 9, rz: 9 },
  { x: 20, z: 72, rx: 13, rz: 10 },
  { x: 100, z: 1, rx: 12, rz: 11 },
];
/** Cada ponto de terra é do terreno do centro mais próximo; `pull` maior alcança mais longe. */
export const TERRAIN_SEEDS: { terrain: Exclude<Terrain, "mar">; x: number; z: number; pull: number }[] = [
  { terrain: "planicie", x: 45, z: 55, pull: 8 },
  { terrain: "planicie", x: 65, z: 46, pull: 5 },
  { terrain: "planicie", x: 25, z: 42, pull: 3 },
  { terrain: "planicie", x: 54, z: 79, pull: 0 },
  { terrain: "planicie", x: 143, z: 47, pull: 2 },
  { terrain: "floresta", x: 41, z: 21, pull: 5 },
  { terrain: "floresta", x: 12, z: 24, pull: 0 },
  { terrain: "floresta", x: 10, z: 54, pull: 0 },
  { terrain: "montanha", x: 70, z: 18, pull: 2 },
  { terrain: "montanha", x: 97, z: 33, pull: 6 },
  { terrain: "pantano", x: 85, z: 66, pull: 6 },
  { terrain: "deserto", x: 117, z: 70, pull: 6 },
  { terrain: "neve", x: 122, z: 18, pull: 9 },
];

/** Os lugares da semente: a que distância da Vila do Cedro cada dia os põe no papel. */
export const SCATTER = { base: 8, perDay: 9, fromNode: 13, fromLand: 13, fromTrail: 4, edge: 7 };
