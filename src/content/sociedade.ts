/** Como os moradores se dão, o que sonham e o que acontece sem o herói. Valores provisórios. */
import type { SocietyRules } from "../sim/society";
import { town } from "./vila";

export const SOCIETY: SocietyRules = {
  reach: 2.5,
  friend: 35,
  rival: -25,
  square: town(15, 16.5),
  loan: { need: 6, amount: 10, spare: 25, trust: 15, spareToPay: 12, due: 10, forget: 25 },
  business: {
    essential: ["patio", "roca", "padaria", "estalagem", "serraria"],
    broke: 8, saleAfter: 4, closeAfter: 8, reopenDays: 7, reopenCoins: 35, reopenPut: 15,
    minPrice: 45, years: 3, discount: 0.6, keep: 10, gap: 15, rest: 14, opening: 9,
  },
  sick: { chance: 0.006, hungry: 0.012, days: [2, 4] },
  theft: { mood: 35, coins: 8, crooked: 0.35, chance: 0.15, caught: 0.5, amount: [6, 10], till: 30 },
  festival: { dayOfSeason: 5, from: 18.5, until: 21.5, names: ["Festa das Flores", "Festa do Sol", "Festa da Colheita", "Festa das Fogueiras"] },
  drought: { chance: 0.2, days: 5, seasons: ["Primavera", "Verão", "Outono"] },
  goals: { save: [40, 90], lesson: 10, lessonDays: 6, giveUp: 56, startCoins: 30, furniture: "cama" },
  fire: { chance: 0.03, places: ["padaria", "ferraria", "estalagem", "restaurante", "marcenaria", "serraria", "acougue", "curtume", "fundicao", "estabulo", "adega"], help: 6 },
  leave: { mood: 30, days: 8 },
};
