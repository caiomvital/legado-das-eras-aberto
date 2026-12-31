/** Quanto o mercado aguenta antes de pagar menos. Valores provisórios. */
export const MARKET = {
  /** Unidades vendidas para o preço cair 1 moeda. */
  step: 4,
  /** Unidades que o mercado absorve por dia. */
  recover: 3,
  /** O preço nunca cai abaixo desta fração. */
  floor: 0.6,
  /** Parte do lucro que o capitão guarda, conforme o temperamento. */
  captainShare: { leal: 0.25, corajoso: 0.4, prudente: 0.4, ganancioso: 0.6 } as Record<string, number>,
};
