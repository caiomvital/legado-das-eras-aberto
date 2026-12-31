/** Lojas, pouso e pequenas missões da capital. Preços e prêmios provisórios. */
import { STARTER_GEAR } from "../combate";
import { ITEMS, type AdventureItem, type ItemKind } from "../itens";

export interface Shop {
  name: string;
  /** Quem atende. */
  keeper: string;
  sells: { item: string; price: number }[];
  /** Tipos que compra e a fração do valor de referência que paga. */
  buys: { kinds: ItemKind[]; share: number };
}

/** Item da sacola, esteja ele na lista comum ou no equipamento inicial. */
export const itemById = (id: string): AdventureItem | undefined => ITEMS[id] ?? STARTER_GEAR.find((g) => g.id === id);

const MATERIALS = ["erva", "fibra", "couro", "pena", "osso", "casca", "cogumelo", "sal_bruto"];
/** Comprar sai um pouco mais caro que o valor; vender rende metade. */
const priced = (ids: string[], markup: number) => ids.map((item) => ({ item, price: Math.ceil(itemById(item)!.value * markup) }));

export const SHOPS: Record<string, Shop> = {
  botica: { name: "Botica do Ciro", keeper: "r_ciro", sells: priced(["infusao", "unguento", "elixir", "mel"], 1), buys: { kinds: ["cura"], share: 0.5 } },
  // Vende tudo o que estiver em STARTER_GEAR.
  ferraria: { name: "Ferraria da Úrsula", keeper: "r_ursula", sells: priced(STARTER_GEAR.map((g) => g.id), 1), buys: { kinds: ["arma", "armadura", "amuleto"], share: 0.5 } },
  armazem: { name: "Armazém da Quitéria", keeper: "r_quiteria", sells: priced(MATERIALS, 1.5), buys: { kinds: ["material"], share: 0.5 } },
};

/** Onde se dorme: o ponto "descanso" aponta para cá. */
export const INNS: Record<string, { name: string; keeper: string; price: number }> = {
  galo_de_cobre: { name: "Estalagem Galo de Cobre", keeper: "r_odete", price: 5 },
};

export interface Errand {
  id: string;
  /** Quem pede e a quem se volta. */
  person: string;
  title: string;
  text: string;
  /** Materiais entregues ou vitórias somadas em um campo do mapa-múndi. */
  wants: { items?: Record<string, number>; wins?: { field: string; count: number } };
  reward: { coins?: number; items?: Record<string, number> };
  reminder: string;
  thanks: string;
}

export const ERRANDS: Errand[] = [
  {
    id: "canteiro", person: "r_jurema", title: "Chá para o canteiro",
    text: "As lagartas estão comendo minha horta. Chá de erva de campo resolve. Me traz quatro?",
    wants: { items: { erva: 4 } }, reward: { coins: 16 },
    reminder: "Quatro ervas de campo. As lagartas já estão na segunda fileira.",
    thanks: "As lagartas foram embora de cara amarrada. Obrigada, viu?",
  },
  {
    id: "caldo", person: "r_eulalia", title: "O caldo da rainha",
    text: "A rainha pediu caldo de cogumelo e a despensa está vazia. Três cogumelos, firmes, sem mordida.",
    wants: { items: { cogumelo: 3 } }, reward: { items: { unguento: 2 } },
    reminder: "Três cogumelos, lembra? A panela já está no fogo.",
    thanks: "A rainha repetiu o caldo. Repetiu! Lavei a panela sorrindo.",
  },
  {
    id: "estrada_trigo", person: "r_brites", title: "A estrada do trigo",
    text: "Os bichos dos Campos do Trigo-Bravo espantam os carroceiros. Vença três encontros por lá e a guarda paga.",
    wants: { wins: { field: "campo_planicie", count: 3 } }, reward: { coins: 25 },
    reminder: "Três vitórias nos Campos do Trigo-Bravo. Eu conto direito.",
    thanks: "Passaram duas carroças de trigo hoje. Bom trabalho. Pode descansar, soldado. Digo, visitante.",
  },
  {
    id: "papel_branco", person: "r_lenora", title: "Um canto do mapa",
    text: "Preciso medir a Mata do Musgo Alto, mas ninguém fica lá tempo bastante. Vença dois encontros e me conte por onde andou.",
    wants: { wins: { field: "campo_floresta", count: 2 } }, reward: { items: { trevo_prensado: 1 } },
    reminder: "Duas vitórias na Mata do Musgo Alto. Repare onde as trilhas se dividem.",
    thanks: "Sua trilha já está no mapa. Pus o seu nome numa curva, bem pequeno.",
  },
];
