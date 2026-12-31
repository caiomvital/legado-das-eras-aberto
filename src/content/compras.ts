/** O que o herói pode comprar pronto nas lojas da vila. Valores ajustáveis. */
import type { AdventureItem } from "./itens";

/** Artigo da vila e o que ele vira nas mãos do herói. */
export const WARES: Record<string, { gear: string } | { mount: string }> = {
  espada: { gear: "espada_ferro" },
  cota: { gear: "cota_ferro" },
  roupa: { gear: "roupa_couro" },
  cavalo: { mount: "cavalo" },
};

export const VILLAGE_GEAR: AdventureItem[] = [
  { id: "roupa_couro", name: "Roupa de Couro", kind: "armadura", tier: 1, power: 2, value: 20 },
  { id: "espada_ferro", name: "Espada de Ferro", kind: "arma", tier: 2, power: 7, value: 40 },
  { id: "cota_ferro", name: "Cota de Ferro", kind: "armadura", tier: 2, power: 4, value: 44 },
];
