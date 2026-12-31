/** Guildas, ordens e fés, e a vila que vira reino. Valores provisórios. */
export type OrderKind = "guilda" | "ordem" | "fe";
export const ORDERS = {
  /** Uma conta por organização: quando uma acaba, outra pode ocupar o lugar. */
  accounts: ["ordem1", "ordem2", "ordem3", "ordem4"],
  /** O que o herói põe no caixa ao fundar, e os amigos que o acompanham. */
  founding: 15, friends: 2, gift: 10,
  /** Dias entre uma reunião e outra. */
  every: 7,
  dues: [0, 1, 2],
  /** Moedas que ninguém entrega, para não passar fome. */
  spare: 8,
  max: 12, min: 2,
  /** Tábuas da sede e quantas se compram por reunião. */
  seat: { item: "tabua", amount: 6, pace: 2 },
  /** Simpatia para entrar: aberta aceita quase todos, exigente só quem tem amigo lá. */
  wish: { base: 0.62, friend: 0.2, rival: 0.35, open: 0.12 },
  quit: 0.35,
  split: { members: 5, chance: 0.3, apart: 14 },
  /** Chance por semana de moradores fundarem uma sem o herói, a partir deste dia. */
  born: { day: 14, guilda: 0.12, ordem: 0.08, fe: 0.02 },
  mood: 3, faithMood: 5,
  help: 5, needy: 10,
  /** Com uma ordem de guarda, furto fica raro e as equipes voltam mais. */
  guard: { theft: 0.4, chance: 0.06 },
  kinds: {
    guilda: { name: "Guilda", what: "socorre o sócio doente ou sem moedas", names: ["Guilda do Cedro", "Companhia da Ponte", "Irmandade do Martelo", "Mesa dos Mestres", "Guilda da Balança", "Casa das Três Chaves"] },
    ordem: { name: "Ordem", what: "vigia a vila à noite e ajuda as equipes", names: ["Ordem do Lampião", "Guarda da Trilha", "Ordem do Escudo Torto", "Vigias do Poço", "Ordem da Porta Aberta", "Lanças do Riacho"] },
    fe: { name: "Fé", what: "dá pão a quem ficou sem comer", names: ["Irmãos da Semente", "Fé da Mesa Posta", "Caminho da Água Clara", "Os do Primeiro Pão", "Fé da Chama Baixa", "Casa do Silêncio"] },
  } as Record<OrderKind, { name: string; what: string; names: string[] }>,
};

export type Form = "coroa" | "conselho" | "assembleia";
export const CROWN = {
  /** O que a vila precisa ter para virar reino. */
  needs: { approval: 70, coins: 100, works: 2, pacts: 1 },
  forms: {
    coroa: { name: "Coroa", what: "arrecada mais, não disputa o cargo, e as províncias se revoltam mais", tax: 1.25, mood: -1, keep: 20, rival: false, unrest: 1 },
    conselho: { name: "Conselho", what: "os líderes das organizações aconselham; mais equilíbrio", tax: 1, mood: 0, keep: 30, rival: false, unrest: 0 },
    assembleia: { name: "Assembleia", what: "o povo gosta e as províncias se acalmam, mas arrecada menos e há eleições", tax: 0.85, mood: 1, keep: 35, rival: true, unrest: -1 },
  } as Record<Form, { name: string; what: string; tax: number; mood: number; keep: number; rival: boolean; unrest: number }>,
  /** Dias de confusão depois de mudar a forma de governo. */
  change: { days: 28, stability: -15 },
  every: 7,
  stability: 60,
  /** Tributo: uma moeda a cada tantas de riqueza, com teto. */
  tribute: { per: 12, max: 8 },
  unrest: { revolt: 10, hungry: 2, tribute: 1, calm: 5, cost: 15, start: 3 },
  join: { chance: 0.2, helped: 3 },
  war: { chance: 0.05, weeks: 3, raid: 12, peace: 30, spoils: 40, base: 20, ally: 15, land: 10, guard: 4, band: 5, win: 15, lose: -20 },
  /** Estabilidade em que o reino se desfaz. */
  end: 10,
};
