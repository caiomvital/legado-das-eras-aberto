/** Navios, gente do mar e o que há além do porto. Valores provisórios. */
export const SEA = {
  ships: {
    barco: { name: "Barco", price: 30, hold: 6, speed: 1, crew: 2 },
    nau: { name: "Nau", price: 70, hold: 14, speed: 0.75, crew: 3 },
  },
  goods: { perola: "pérolas", coral: "coral", canela: "canela", ambar: "âmbar" } as Record<string, string>,
  isleNames: ["Ilha do Sino", "Os Três Dentes", "Ponta Branca", "Ilha das Garças", "Recife Mudo", "A Sentinela", "Ilha do Sal Vermelho", "Baixio Verde"],
  isles: 5,
  sailors: ["Anselmo", "Brites", "Duarte", "Iolanda", "Mendo", "Nuno", "Sancha", "Tristão", "Urraca", "Vasco"],
  traits: ["leal", "corajoso", "prudente", "ganancioso"],
  /** Por marinheiro e por dia de mar. */
  wage: 1,
  food: 1,
  maxFood: 20,
  buy: 4,
  portPrice: 12,
  homePrice: 8,
  explore: 3,
  repair: 1,
  seaworthy: 30,
  /** Carta náutica: base e por dia de distância. */
  chart: { base: 10, perDay: 3 },
};
