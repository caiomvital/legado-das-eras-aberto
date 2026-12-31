/** Peças guardadas nas ruínas. Cada uma chega com uma história e ganha outra nas mãos do herói. */
import type { AdventureItem } from "./itens";

export const RELICS: AdventureItem[] = [
  { id: "concha_rouca", name: "Concha Rouca", kind: "amuleto", tier: 3, power: 3, effect: "agilidade", value: 60, story: "Encostada no ouvido, não faz som de mar. Faz som de gente discutindo longe." },
  { id: "cordao_avos", name: "Cordão dos Avós", kind: "amuleto", tier: 3, power: 45, effect: "encontros", value: 60, story: "Um nó para cada pessoa que o usou. O último nó está pela metade." },
  { id: "anel_fosco", name: "Anel Fosco", kind: "amuleto", tier: 3, power: 60, effect: "sorte", value: 80, story: "Era a única coisa sem brilho na mesa do rei. Por dentro está gasto de tanto uso." },
  { id: "pena_pesada", name: "Pena Pesada", kind: "arma", tier: 3, power: 11, value: 90, story: "Uma pena de ferro, comprida como um braço. Só parece leve para quem não deve nada." },
  { id: "lanca_meio_dia", name: "Lança do Meio-Dia", kind: "arma", tier: 3, power: 14, value: 120, story: "Nunca esfria. O cabo tem a marca de muitas mãos, todas no mesmo lugar." },
  { id: "manto_jura", name: "Manto da Jura", kind: "armadura", tier: 3, power: 7, value: 120, story: "Pelo lado de dentro há nomes bordados, dois a dois. Todos foram riscados." },
];
