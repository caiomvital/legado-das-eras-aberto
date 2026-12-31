/**
 * O que os povos caídos sabiam. A ordem é a mesma que o mundo sorteia: não
 * reordene, ou as ruínas de partidas salvas mudam de saber.
 */
export interface Technique { id: string; name: string; holder: string; effect: string }

export const TECHNIQUES: Technique[] = [
  { id: "vidro", name: "o vidro azul", holder: "feirante", effect: "cada mercadoria vendida rende 2 a mais" },
  { id: "irrigacao", name: "a irrigação em degraus", holder: "lavrador", effect: "o trigo cresce mais depressa e não sente a seca" },
  { id: "aco", name: "o aço dobrado", holder: "ferreiro", effect: "as ferramentas duram o dobro" },
  { id: "estrelas", name: "os mapas de estrelas", holder: "carregador", effect: "cada viagem encurta 1 dia" },
  { id: "cimento", name: "o cimento que seca sob a água", holder: "construtor", effect: "as obras saem na metade do tempo" },
];
export const BOOK_PRICE = 8;
