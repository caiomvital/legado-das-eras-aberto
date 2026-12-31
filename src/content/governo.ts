/** O que o herói pode fazer governando a vila. Valores provisórios. */
export const RULE = {
  /** Apoios para se eleger: cada amigo vale 1; a missão da padeira, 2. */
  support: 3,
  questSupport: 2,
  approval: 60,
  /** Dias entre uma avaliação e outra, e o mínimo para continuar. */
  term: 14,
  keep: 35,
  taxes: [
    { name: "nenhum", share: 0, mood: 1 },
    { name: "leve", share: 0.15, mood: 0 },
    { name: "pesado", share: 0.35, mood: -3 },
  ],
  /** Salário diário do governante, pago pelo cofre. */
  stipends: [
    { coins: 0, mood: 1 },
    { coins: 3, mood: 0 },
    { coins: 8, mood: -3 },
  ],
  /** Compras diárias do cofre: criam procura para as lojas e trabalho para quem produz. */
  services: {
    lampioes: { name: "Lampiões nas ruas", buys: { tora: 3 }, mood: 1 },
    reparos: { name: "Conservar as ruas", buys: { tabua: 1, ferramenta: 1 }, mood: 1 },
    sopa: { name: "Sopa para quem ficou sem comer", buys: {}, mood: 1 },
  } as Record<string, { name: string; buys: Record<string, number>; mood: number }>,
  feast: { cost: 20, mood: 10, every: 7 },
  /** Obras da vila: o cofre compra o material aos poucos, e o efeito fica para sempre. */
  works: {
    praca: { name: "Praça com bancos", cost: { tabua: 6, ferramenta: 1 }, effect: "a aprovação sobe um pouco todo dia" },
    mercado: { name: "Mercado coberto", cost: { tabua: 8, tora: 6 }, effect: "o imposto rende um quarto a mais" },
    torre: { name: "Torre de vigia", cost: { tora: 10, ferramenta: 2 }, effect: "menos casos a julgar" },
  } as Record<string, { name: string; cost: Record<string, number>; effect: string }>,
  /** Unidades compradas por dia em cada obra. */
  pace: 2,
  laws: {
    feira: { name: "Feira livre", effect: "o imposto rende menos e o povo gosta", mood: 1, tax: 0.7 },
    toque: { name: "Toque de recolher", effect: "menos casos a julgar e o povo reclama", mood: -1, tax: 1 },
  } as Record<string, { name: string; effect: string; mood: number; tax: number }>,
  /** Dias entre um caso e outro; a torre e o toque de recolher dobram o intervalo. */
  docket: 6,
  ignored: -4,
  cases: {
    pao: {
      text: "foi pego levando pão sem pagar.",
      choices: {
        perdoar: { label: "Perdoar", mood: 2, trust: 10, fine: 0 },
        multar: { label: "Multar", mood: 0, trust: -8, fine: 4 },
        expor: { label: "Deixar um dia na praça", mood: -2, trust: -20, fine: 0 },
      },
    },
    briga: {
      text: "começou uma briga na estalagem.",
      choices: {
        perdoar: { label: "Mandar para casa", mood: -1, trust: 8, fine: 0 },
        multar: { label: "Multar", mood: 3, trust: -8, fine: 6 },
        expor: { label: "Deixar um dia na praça", mood: 0, trust: -20, fine: 0 },
      },
    },
    divida: {
      text: "deve a um vizinho e não paga.",
      choices: {
        perdoar: { label: "Dar mais prazo", mood: 0, trust: 10, fine: 0 },
        multar: { label: "Cobrar com multa", mood: 2, trust: -10, fine: 8 },
        expor: { label: "Cobrar em público", mood: -1, trust: -15, fine: 0 },
      },
    },
  } as Record<string, { text: string; choices: Record<string, { label: string; mood: number; trust: number; fine: number }> }>,
  /** Rival nas avaliações: a força que você precisa superar, e o que a campanha tira dela. */
  rival: { from: 36, spread: 18, campaign: 10, cut: 10 },
  pact: 30,
};
