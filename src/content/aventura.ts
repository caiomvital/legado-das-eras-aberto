/** Dados da primeira aventura. É um ensaio de mecânica; não fixa o prólogo. */
import type { AdventureData } from "../sim/adventure";
import type { Stocks } from "../sim/economy";
import { DUNGEON } from "./arquivo";
import { town } from "./vila";

export const ADVENTURE: AdventureData = {
  quest: {
    id: "sacola",
    name: "A sacola da padeira",
    giver: "padeiro",
    item: "sacola",
    itemAt: town(27, -5.4),
    reward: 25,
    text: {
      offer: "Deixei minha sacola na trilha além da ponte e um lobo apareceu. Você traria ela de volta? Pago 25 moedas.",
      reminder: "A sacola ficou no alto da trilha, depois da ponte. Cuidado com o lobo.",
      thanks: "Minha sacola! Muito obrigada. Aqui estão as suas moedas.",
    },
  },
  creature: { id: "lobo", name: "Lobo", at: town(27, -2), hp: 34, damage: [7, 10] },
  hero: { hp: 40, damage: [7, 11], bandages: 2, heal: 16, guardBonus: 4, regenSeconds: 2 },
  reach: { contact: 2, guard: 2, rearm: 4, talk: 2, pickUp: 1.2 },
  rescueAt: town(14.5, 17.5),
  dungeon: DUNGEON,
};

/** Cenários de teste do M4: abrir com ?cenario=nome. */
export const ADVENTURE_SCENARIOS: Record<string, { hp?: number; stocks?: Stocks }> = {
  "m4-ferido": { hp: 6 },
};
