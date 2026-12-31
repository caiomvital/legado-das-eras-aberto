/** Quem passa pela Vila do Cedro. Valores ajustáveis. */
import type { TravelRules } from "../sim/travelers";
import { town, TOWN_SIZE, WEST_ROAD } from "./vila";

const square = [
  { spot: town(12.5, 14.5), look: town(14, 13), doing: "Bebendo água do poço" },
  { spot: town(11.5, 19.5), look: town(10, 18.5), doing: "Olhando a banca" },
  { spot: town(17.5, 18.5), look: town(17.5, 19.5), doing: "Descansando na praça" },
];

/** Onde o mercador expõe o que trouxe. */
export const MARKET = { id: "feira", name: "Mercador de passagem", ...town(16, 14), w: 2, d: 1, access: town(16.5, 15.5) };

export const TRAVEL: TravelRules = {
  gates: [{ x: 0.5, z: WEST_ROAD - 0.5 }, { x: TOWN_SIZE - 0.5, z: WEST_ROAD + 0.5 }, { x: town(14.5, 0).x, z: 0.5 }, { x: town(16.5, 0).x, z: TOWN_SIZE - 0.5 }],
  names: ["Anselmo", "Berta", "Caetano", "Delfina", "Eliseu", "Firmina", "Gaspar", "Hilda", "Inácio", "Jacira", "Leandro", "Mirela", "Norberto", "Odete", "Plínio", "Quitéria"],
  kinds: [
    {
      id: "peregrino", role: "Peregrino", slots: ["viajante1", "viajante2", "viajante3"], chance: 0.45, purse: [18, 27],
      buys: [{ item: "pao", chance: 0.8 }, { item: "linguica", chance: 0.5 }],
      strolls: [...square, { spot: town(14.5, 17.5), doing: "Contando a viagem" }],
    },
    {
      id: "cacador", role: "Caçador", slots: ["viajante4"], chance: 0.5, purse: [40, 75],
      buys: [{ item: "ferramenta", chance: 0.8 }, { item: "espada", chance: 0.45 }, { item: "roupa", chance: 0.4 }, { item: "linguica", chance: 0.6 }],
      strolls: [...square, { spot: town(4.5, 18.5), look: town(3, 18), doing: "Olhando a mata" }],
    },
    {
      id: "trovador", role: "Trovador", slots: ["viajante5"], chance: 0.35, purse: [20, 28],
      buys: [{ item: "pao", chance: 0.7 }],
      strolls: [{ spot: town(14.5, 16.5), look: town(14.5, 18), doing: "Cantando na praça" }, { spot: town(15.5, 18.5), look: town(14, 17), doing: "Afinando o alaúde" }],
    },
    {
      id: "mercador", role: "Mercador", slots: ["viajante6"], every: 3, purse: [110, 160],
      buys: [{ item: "espada", chance: 0.6 }, { item: "cota", chance: 0.6 }, { item: "cavalo", chance: 0.4 }, { item: "cama", chance: 0.5 }, { item: "mesa", chance: 0.8 }, { item: "porta", chance: 0.6 }, { item: "roupa", chance: 0.8 }, { item: "tabua", chance: 0.5 }, { item: "ferramenta", chance: 0.6 }],
      strolls: square, stall: { place: MARKET.id, goods: { tecido: 6, vinho: 3 } },
    },
  ],
  inn: { place: "estalagem", supper: "ceia", bed: 5, price: 3 },
  dinner: { item: "prato", spare: 5, chance: 0.6, lunch: { from: 11.5, until: 15 } },
  arrive: { from: 8.3, until: 14 },
  shops: { from: 8, until: 17 },
  supper: { from: 18, until: 21 },
  sleep: { from: 21, until: 7 },
  mealFrom: 13,
};
export const TRAVELER_IDS = TRAVEL.kinds.flatMap((k) => k.slots);
