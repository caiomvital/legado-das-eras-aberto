/** Estações, filhos, casais e velhice. Valores provisórios. */
import type { LifeRules } from "../sim/life";
import { town } from "./vila";

export const LIFE: LifeRules = {
  seasons: ["Primavera", "Verão", "Outono", "Inverno"],
  daysPerSeason: 7,
  childChance: 0.04,
  maxChildren: 3,
  coupleChance: 0.02,
  childNames: ["Bia", "Caio Neto", "Duda", "Enzo", "Flora", "Gil", "Helô", "Ian", "Jade", "Luan", "Mel", "Noa"],
  oldAge: 60,
  deathChance: 0.01,
  /** Vagas para protagonistas que continuam vivendo depois de passar a vez. */
  veterans: ["veterano1", "veterano2", "veterano3"],
  adult: 18,
  fertile: 45,
  partChance: 0.0008,
  ages: { bento: 46, dora: 24, rosa: 38, tome: 54, lia: 29, nilo: 33, zeca: 42, olivia: 36, marta: 31, ivo: 27, gilda: 44, selma: 35, lauro: 39, otilia: 48, braulio: 57, dirce: 25, iara: 26, davi: 31, celeste: 34, jonas: 28, tiao: 41, nair: 25, breno: 22, quiteria: 37, ramiro: 45, lidia: 30 },
  youths: [1, 2, 3, 4, 5, 6, 7, 8].map((n) => `jovem${n}`),
  trades: ["lenhador", "serrador", "lavrador", "padeiro", "estalajadeiro", "ferreiro", "construtor", "feirante", "pescador", "cozinheiro", "marceneiro", "criador", "acougueiro", "curtidor", "mineiro", "fundidor", "vinhateiro", "cavalarico", "carregador"],
  newcomers: ["Alba", "Cosme", "Diná", "Elói", "Firmina", "Galdino", "Hilda", "Jonas"],
  newcomerCoins: 15,
  dowry: 10,
  childTrust: 45,
  birthplace: town(14.5, 17.5),
  tradeSkill: { lenhador: "lenha", serrador: "serra", lavrador: "lavoura", padeiro: "cozinha", estalajadeiro: "cozinha", ferreiro: "ferraria", minerador: "mineracao", pescador: "pesca", cacador: "caca", cozinheiro: "cozinha", marceneiro: "marcenaria", criador: "lavoura", acougueiro: "cozinha", curtidor: "marcenaria", mineiro: "mineracao", fundidor: "ferraria", vinhateiro: "lavoura", cavalarico: "lavoura" },
  tradeLevel: 30,
  /** A padeira dá a missão: precisa continuar na vila. */
  keep: ["rosa"],
};
