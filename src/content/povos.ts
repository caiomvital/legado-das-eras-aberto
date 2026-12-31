/** Como as cidades vivem sozinhas. Valores provisórios. */
export const PEOPLES = {
  /** Dias entre uma virada e outra: uma estação. */
  every: 7,
  rulers: ["Aldo", "Berna", "Caio Velho", "Dária", "Evaristo", "Flora", "Gaspar", "Hilda", "Ivo", "Joana", "Lauro", "Mirta"],
  traits: { justo: 1, devoto: 2, ambicioso: 2, avarento: 3 } as Record<string, number>,
  faiths: ["o Culto das Pedras Escritas", "a Ordem do Pão Partido", "os Guardiões do Sino", "a Vigília da Água"],
  start: { pop: 100, food: 5, wealth: 50 },
  fallAt: 25,
  chance: { war: 0.07, peace: 0.35, succession: 0.05, faith: 0.03, resettle: 0.1 },
  guildPrice: 20,
};
