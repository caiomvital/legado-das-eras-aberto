/**
 * Bens de troca e equipamentos do reino sem moeda. `value` é a régua das trocas:
 * nenhuma devolve mais do que recebe, então não existe volta que dê lucro.
 * Números provisórios.
 */
import type { AdventureItem, ItemKind } from "./itens";

const GOODS = ([
  ["fita", "Fita de linho", 1, 5], ["sabao", "Sabão de erva", 1, 8], ["corda", "Corda trançada", 1, 8], ["sal_lavado", "Sal lavado", 1, 9],
  ["queijo", "Queijo de cinza", 1, 10], ["tinta", "Tinta de panela", 2, 11], ["curtido", "Couro curtido", 2, 12], ["pano", "Pano de canal", 2, 14],
  ["louca", "Louça azul", 2, 15], ["ferro_batido", "Ferro batido", 2, 22], ["vidro", "Vidro de areia", 3, 24], ["agua_flor", "Água de flor", 3, 26],
  ["tapete", "Tapete de três mãos", 3, 52],
] as const).map(([id, name, tier, value]): AdventureItem => ({ id, name, kind: "material", tier, value }));

/** Todo equipamento do mesmo degrau vale o mesmo: a roda de trocas não dá lucro a ninguém. */
export const GEAR_VALUE = [24, 60, 120, 220];

export interface GearLine {
  id: string;
  name: string;
  kind: Extract<ItemKind, "arma" | "armadura" | "amuleto">;
  /** Do primeiro degrau ao último. */
  steps: string[];
}

const items: AdventureItem[] = [];
function line(id: string, name: string, kind: GearLine["kind"], steps: [id: string, name: string, power: number][], effect?: AdventureItem["effect"]): GearLine {
  steps.forEach(([item, label, power], i) => items.push({ id: item, name: label, kind, tier: i + 1, power, value: GEAR_VALUE[i]!, ...(effect && { effect }) }));
  return { id, name, kind, steps: steps.map((s) => s[0]) };
}

/** Cada linha cresce num ritmo: umas começam melhor, outras terminam melhor. */
export const GEAR_LINES: GearLine[] = [
  line("lanca", "Lanças", "arma", [["vara_junco", "Vara de Junco", 5], ["lanca_canal", "Lança de Canal", 8], ["lanca_salina", "Lança Salina", 11], ["lanca_palmar", "Lança do Palmar", 15]]),
  line("bastao", "Bastões", "arma", [["bastao_fita", "Bastão de Fita", 5], ["bastao_sinos", "Bastão de Sinos", 9], ["bastao_ambar", "Bastão de Âmbar", 12], ["bastao_palavra", "Bastão da Boa Palavra", 14]]),
  line("lamina", "Lâminas", "arma", [["faca_casca", "Faca de Casca", 6], ["facao_feira", "Facão de Feira", 8], ["sabre_vidro", "Sabre de Vidro", 11], ["sabre_claro", "Sabre Água-Clara", 14]]),
  line("malho", "Malhos", "arma", [["malho_osso", "Malho de Osso", 4], ["malho_oleiro", "Malho de Oleiro", 7], ["malho_chifre", "Malho de Chifre", 11], ["malho_brasa", "Malho de Brasa", 16]]),
  line("manto", "Mantos", "armadura", [["manto_linho", "Manto de Linho", 1], ["manto_tingido", "Manto Tingido", 3], ["manto_mare", "Manto de Pérola", 5], ["manto_tres_maos", "Manto de Três Mãos", 6]]),
  line("gibao", "Gibões", "armadura", [["gibao_curtido", "Gibão Curtido", 2], ["gibao_escama", "Gibão de Escama", 3], ["gibao_ferrado", "Gibão Ferrado", 4], ["gibao_estrada", "Gibão da Longa Estrada", 6]]),
  line("couraca", "Couraças", "armadura", [["couraca_casca", "Couraça de Casca", 1], ["couraca_louca", "Couraça de Louça", 2], ["couraca_cristal", "Couraça de Cristal", 4], ["couraca_forno", "Couraça de Forno", 7]]),
  line("sorte", "Broches", "amuleto", [["no_fita", "Nó de Fita", 25], ["conta_ambar", "Conta de Âmbar", 40], ["broche_pluma", "Broche de Pluma", 60]], "sorte"),
  line("passo", "Passos leves", "amuleto", [["sineta_louca", "Sineta de Louça", 1], ["tornozeleira", "Tornozeleira de Corda", 2], ["fivela_vidro", "Fivela de Vidro", 3]], "agilidade"),
  line("cheiro", "Cheiros", "amuleto", [["saquinho_cheiro", "Saquinho de Cheiro", 25], ["frasco_manso", "Frasco Manso", 40], ["veu_fumaca", "Véu de Fumaça", 60]], "encontros"),
];

/** Para somar a `ITEMS`. */
export const BARTER_LIST: AdventureItem[] = [...GOODS, ...items];
export const BARTER_ITEMS: Record<string, AdventureItem> = Object.fromEntries(BARTER_LIST.map((i) => [i.id, i]));
/** Só os bens da terra, sem os equipamentos. */
export const BARTER_GOODS: string[] = GOODS.map((g) => g.id);
