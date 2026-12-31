/** O chão das seis ruínas: dois mapas cada uma. Mesmo jeito dos campos de batalha. */
import type { Recipe } from "./campos";

const pit = ["n", 16] as const;

export const RUIN_RECIPES: Recipe[] = [
  {
    ruin: "ruina_aguas", biome: "costa", closed: true, fill: "sand", around: "rock", gate: ["s", 16], door: [...pit], back: ["s", 16],
    first(b) {
      b.pocket(16, 24, 5.4);
      b.pocket(16, 11, 6.4);
      b.pocket(5, 14, 3.2);
      b.pocket(27, 14, 3.2);
      b.pocket(6, 25, 2.8);
      b.blob("water", 11, 25, 1.8);
      b.blob("water", 21, 9, 1.8);
      b.road([16, 32], [16, 24], [15, 16], [16, 8], [16, 0]);
      b.trail(null, [15, 13], [5, 14]);
      b.trail(null, [15, 13], [27, 14]);
      b.trail(null, [16, 27], [6, 26]);
      b.sign(19, 26, "Templo Alagado. Na maré baixa dá para entrar. Escute antes de tocar.");
      b.trial(0, "Concha grande", 18, 19);
      b.trial(1, "Sino grave", 4, 12);
      b.trial(2, "Sino do meio", 12, 8);
      b.trial(3, "Sino agudo", 27, 12);
      b.chest(5, 25, "perola", 1);
      b.herb(28, 16, "sal_bruto", 3);
      b.herb(7, 24, "casca", 2);
      b.enclose();
    },
    second(b) {
      b.pocket(16, 24, 4);
      b.pocket(16, 10, 7.6);
      b.pocket(27, 23, 3);
      b.pocket(5, 23, 3);
      b.blob("water", 9, 9, 2);
      b.blob("water", 23, 9, 2);
      b.road([16, 32], [16, 24], [16, 16]);
      b.trail(null, [16, 24], [27, 23]);
      b.trail(null, [16, 24], [5, 23]);
      b.sign(19, 21, "Um coro de pedra, todos de boca aberta. Nenhum olha para o outro.");
      b.chest(28, 22, "elixir", 1);
      b.herb(5, 24, "sal_bruto", 3);
      b.boss(16, 9);
      b.enclose();
    },
  },
  {
    ruin: "ruina_caminho", biome: "floresta", closed: false, fill: "grass", around: "grass", gate: ["e", 16], door: ["w", 8], back: ["e", 8],
    first(b) {
      b.blob("clearing", 24, 17, 3);
      b.blob("clearing", 15, 23, 3);
      b.blob("clearing", 8, 14, 3);
      b.road([32, 16], [24, 16], [16, 22], [9, 15], [6, 9], [0, 8]);
      b.pocket(26, 6, 2.6);
      b.trail(null, [24, 15], [26, 6]);
      b.pocket(5, 27, 2.6);
      b.trail(null, [15, 23], [5, 27]);
      b.sign(27, 12, "Entalhado no tronco: primeiro a água que corre. Depois a ave que volta. Por fim, o vento nas costas.");
      b.trial(0, "Primeira encruzilhada", 22, 19);
      b.trial(1, "Segunda encruzilhada", 13, 24);
      b.trial(2, "Terceira encruzilhada", 7, 17);
      b.chest(27, 5, "mel", 3);
      b.herb(4, 27, "erva", 3);
      b.herb(17, 26, "cogumelo", 2);
      b.grow(0.2, 0.7, { grass: [0, 0, 0, 1, 2, 3], clearing: [3] }, 0.95);
    },
    second(b) {
      b.blob("clearing", 12, 14, 6);
      b.road([32, 8], [25, 9], [18, 12]);
      b.pocket(12, 14, 5.4);
      b.pocket(26, 24, 2.6);
      b.trail(null, [18, 13], [26, 24]);
      b.pocket(6, 27, 2.4);
      b.trail(null, [12, 18], [6, 27]);
      b.sign(22, 12, "Pegadas de muita gente, todas na mesma direção. Nenhuma volta.");
      b.chest(27, 24, "elixir", 1);
      b.herb(6, 28, "erva", 3);
      b.boss(11, 13);
      b.grow(0.2, 0.7, { grass: [0, 0, 0, 1, 2, 3], clearing: [3] }, 0.95);
    },
  },
  {
    ruin: "ruina_ouro", biome: "caverna", closed: true, fill: "rock", around: "rock", gate: ["w", 20], door: ["e", 10], back: ["w", 10],
    first(b) {
      b.pocket(7, 20, 4.4);
      b.pocket(17, 12, 7);
      b.pocket(18, 26, 3);
      b.pocket(27, 24, 2.6);
      b.road([0, 20], [7, 20], [13, 15], [22, 11], [32, 10]);
      b.trail(null, [8, 20], [18, 26], [27, 24]);
      b.sign(5, 16, "Casa do Rei Farto. Quem entra de mãos vazias sai do mesmo jeito. Quem entra com fome não sai.");
      b.trial(0, "Mesa das pérolas", 13, 8);
      b.trial(1, "Mesa do âmbar", 18, 6);
      b.trial(2, "Mesa das plumas", 18, 15);
      b.trial(3, "Porta dourada", 25, 7);
      b.chest(28, 23, "ferro_velho", 3);
      b.herb(18, 27, "cogumelo", 3);
      b.herb(6, 23, "argila", 2);
      b.enclose();
    },
    second(b) {
      b.pocket(8, 10, 4);
      b.pocket(22, 15, 7.4);
      b.pocket(7, 25, 3);
      b.road([0, 10], [8, 10], [14, 13]);
      b.trail(null, [14, 13], [20, 15]);
      b.trail(null, [8, 12], [7, 25]);
      b.sign(10, 6, "Pratos, taças, coroas. Tudo posto para um jantar a que ninguém veio.");
      b.chest(6, 25, "elixir", 1);
      b.herb(8, 27, "argila", 3);
      b.boss(23, 15);
      b.enclose();
    },
  },
  {
    ruin: "ruina_balanca", biome: "pantano", closed: true, fill: "clearing", around: "rock", gate: ["s", 8], door: ["n", 24], back: ["s", 24],
    first(b) {
      b.pocket(8, 24, 5);
      b.pocket(24, 22, 4.4);
      b.pocket(8, 9, 4.4);
      b.pocket(23, 9, 5);
      b.road([8, 32], [8, 24], [16, 16], [23, 10], [24, 0]);
      b.trail(null, [10, 23], [24, 22]);
      b.trail(null, [14, 17], [8, 9]);
      b.sign(11, 25, "Casa dos Nomes. Leia todos. Alguém vai perguntar.");
      b.trial(0, "Pedra do barqueiro", 5, 21);
      b.trial(1, "Pedra da tecelã", 24, 20);
      b.trial(2, "Pedra do menino", 7, 7);
      b.trial(3, "Balança", 20, 7);
      b.chest(27, 23, "ambar", 1);
      b.herb(5, 11, "cogumelo", 3);
      b.herb(26, 11, "erva", 2);
      b.enclose();
    },
    second(b) {
      b.pocket(24, 24, 4);
      b.pocket(14, 12, 7.6);
      b.pocket(8, 26, 3);
      b.road([24, 32], [24, 24], [19, 17]);
      b.trail(null, [19, 17], [14, 12]);
      b.trail(null, [22, 25], [8, 26]);
      b.sign(27, 21, "Mil lamparinas para os que se foram. As casas dos vivos, em volta, não têm telhado.");
      b.chest(7, 26, "elixir", 1);
      b.herb(9, 24, "cogumelo", 3);
      b.boss(14, 11);
      b.enclose();
    },
  },
  {
    ruin: "ruina_sol", biome: "deserto", closed: true, fill: "dune", around: "sand", gate: ["s", 16], door: [...pit], back: ["s", 16],
    first(b) {
      b.pocket(16, 25, 4.6);
      b.pocket(16, 10, 6);
      b.pocket(5, 17, 3.6);
      b.pocket(27, 17, 3.6);
      b.road([16, 32], [16, 24], [16, 16], [16, 8], [16, 0]);
      b.trail(null, [16, 18], [5, 17]);
      b.trail(null, [16, 18], [27, 17]);
      b.sign(19, 26, "Degraus do Meio-Dia. O fogo não aceita lenha.");
      b.trial(0, "Braseiro do oeste", 4, 14);
      b.trial(1, "Braseiro do leste", 27, 14);
      b.trial(2, "Braseiro do alto", 19, 8);
      b.chest(28, 18, "brasa", 1);
      b.herb(4, 19, "sal_bruto", 3);
      b.herb(12, 26, "fibra", 2);
      b.enclose();
    },
    second(b) {
      b.pocket(16, 24, 4);
      b.pocket(16, 11, 7.4);
      b.pocket(5, 25, 2.8);
      b.pocket(27, 25, 2.8);
      b.road([16, 32], [16, 24], [16, 17]);
      b.trail(null, [16, 25], [5, 25]);
      b.trail(null, [16, 25], [27, 25]);
      b.sign(19, 21, "Aqui se dava o que se tinha para o dia não acabar. No fim, não se tinha mais nada.");
      b.chest(28, 24, "elixir", 1);
      b.herb(5, 26, "sal_bruto", 3);
      b.boss(16, 10);
      b.enclose();
    },
  },
  {
    ruin: "ruina_inverno", biome: "neve", closed: true, fill: "snow", around: "snow", gate: ["s", 22], door: ["n", 12], back: ["s", 12],
    first(b) {
      b.pocket(22, 24, 5);
      b.pocket(13, 11, 7);
      b.pocket(6, 25, 3.4);
      b.pocket(27, 9, 3);
      b.road([22, 32], [22, 25], [17, 17], [13, 9], [12, 0]);
      b.trail(null, [20, 25], [6, 25]);
      b.trail(null, [15, 12], [27, 9]);
      b.sign(25, 26, "Salão da Palavra Dada. A porta só ouve quem promete.");
      b.trial(0, "Mesa do juramento", 9, 11);
      b.chest(28, 8, "cristal", 1);
      b.herb(5, 26, "osso", 3);
      b.herb(17, 7, "erva", 2);
      b.enclose();
    },
    second(b) {
      b.pocket(12, 25, 4);
      b.pocket(17, 11, 7.6);
      b.pocket(26, 26, 3);
      b.road([12, 32], [12, 25], [15, 17]);
      b.trail(null, [13, 25], [26, 26]);
      b.sign(8, 23, "Bancos virados, machados cravados uns nos escudos dos outros. Todos lutavam do mesmo lado.");
      b.chest(27, 27, "elixir", 1);
      b.herb(25, 25, "osso", 3);
      b.boss(18, 10);
      b.enclose();
    },
  },
];
