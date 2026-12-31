/** O mundo além da vila: de que ele é feito. Valores provisórios. */
export const WORLD = {
  names: { start: ["Al", "Ber", "Cal", "Dor", "Es", "Fal", "Gar", "Ilm", "Mar", "Nor", "Or", "Sel", "Tar", "Val"], end: ["ba", "den", "eira", "gar", "ia", "mira", "nor", "ra", "soa", "tel", "une", "vas"] },
  peoples: ["os Teares", "os Mareantes", "os de Pedra Alta", "os Lavradores do Sul", "os Sineiros"],
  causes: ["uma guerra longa", "três anos de fome", "uma peste", "o rio que mudou de leito", "a partida dos jovens"],
  goods: { sal: "sal", tecido: "tecido", vinho: "vinho", especiaria: "especiarias" } as Record<string, string>,
  price: { base: 5, cheap: 3, dear: 10, margin: 1 },
  /** O que a vila do Cedro paga por qualquer mercadoria de fora. */
  homePrice: 4,
  mounts: {
    cavalo: { name: "Cavalo", price: 40, speed: 0.5, cargo: 4, food: 6 },
    carroca: { name: "Carroça", price: 25, speed: 0.75, cargo: 10, food: 10 },
  },
  onFoot: { cargo: 2, food: 3 },
  passage: 6,
  mapPrice: 10,
  loot: [10, 20] as [number, number],
  danger: 0.4,
};
