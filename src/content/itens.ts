/**
 * O que se carrega na sacola de aventura. Os materiais saem das criaturas e
 * alimentam as trocas; nada disto entra no estoque da vila.
 * Lista comum a bestiário, combate e escambo: só acrescente, não renomeie ids.
 */
import { BARTER_LIST } from "./itens-escambo";
import { STARTER_GEAR } from "./combate";
import { VILLAGE_GEAR } from "./compras";
import { RELICS } from "./reliquias";

export type ItemKind = "material" | "cura" | "arma" | "armadura" | "amuleto";

export interface AdventureItem {
  id: string;
  name: string;
  kind: ItemKind;
  /** Material: 1 comum, 2 incomum, 3 raro. Equipamento: degrau na linha. */
  tier: number;
  /** Cura: vida devolvida. Arma: dano extra. Armadura: dano evitado. Amuleto: ver `effect`. */
  power?: number;
  effect?: "sorte" | "veneno" | "agilidade" | "encontros";
  /** Preço de referência em moedas, onde a moeda vale. */
  value: number;
  /** O que se conta da peça. */
  story?: string;
}

const list: AdventureItem[] = [
  ...([
    ["couro", "Couro cru", 1, 2], ["presa", "Presa", 1, 2], ["pena", "Pena", 1, 2], ["erva", "Erva de campo", 1, 2],
    ["gosma", "Gosma", 1, 1], ["casca", "Casca dura", 1, 3], ["osso", "Osso", 1, 2], ["fibra", "Fibra", 1, 2],
    ["cogumelo", "Cogumelo", 1, 2], ["sal_bruto", "Sal bruto", 1, 3], ["mel", "Favo de mel", 2, 5], ["escama", "Escama", 2, 6],
    ["veneno", "Bolsa de veneno", 2, 6], ["chifre", "Chifre", 2, 7], ["seda", "Seda bruta", 2, 7], ["argila", "Argila azul", 2, 5],
    ["ferro_velho", "Ferro velho", 2, 6], ["ambar", "Âmbar", 3, 15], ["perola", "Pérola", 3, 18], ["cristal", "Cristal frio", 3, 18],
    ["brasa", "Brasa viva", 3, 18], ["pluma_rara", "Pluma dourada", 3, 20],
  ] as const).map(([id, name, tier, value]) => ({ id, name, kind: "material" as const, tier, value })),
  { id: "infusao", name: "Infusão", kind: "cura", tier: 1, power: 12, value: 6 },
  { id: "unguento", name: "Unguento", kind: "cura", tier: 2, power: 25, value: 14 },
  { id: "elixir", name: "Elixir", kind: "cura", tier: 3, power: 60, value: 35 },
  { id: "curativo", name: "Curativo", kind: "cura", tier: 1, power: 16, value: 6 },
  ...STARTER_GEAR,
  ...VILLAGE_GEAR,
  ...RELICS,
  ...BARTER_LIST,
];

export const ITEMS: Record<string, AdventureItem> = Object.fromEntries(list.map((i) => [i.id, i]));
