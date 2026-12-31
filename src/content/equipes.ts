/** Equipes de aventureiros que o herói contrata e envia no lugar dele. Valores provisórios. */
export const TEAMS = {
  /** Quem passa pela estalagem procurando serviço, na ordem em que aparece. */
  names: ["Aldo", "Berta", "Cirilo", "Delfina", "Eurico", "Fausta", "Gaspar", "Hermínia", "Inácio", "Joana", "Leandro", "Matilde"],
  crafts: ["Espadachim", "Arqueira", "Batedor", "Curandeira"],
  max: 6,
  team: 3,
  /** Equipes fora ao mesmo tempo. */
  away: 2,
  sign: 10,
  /** Soldo de cada um por saída, mais o nível do lugar. Metade são provisões compradas na estalagem. */
  wage: 3,
  /** Dias fora: os de caminho e os que o lugar pede. */
  days: 2,
  slower: 4,
  /** Vitórias pesam pela diferença entre a força da equipe e o perigo do lugar. */
  chance: { base: 0.45, step: 0.055, min: 0.08, max: 0.95 },
  prize: { base: 10, level: 6 },
  /** Saídas até subir de nível: o nível atual vezes isto. */
  learn: 2,
  hurtDays: 4,
  death: 0.12,
  /** Quanto acima do mais experiente um lugar ainda aceita equipe. */
  reach: 6,
};
/** O regente: quem governa a vila em nome do herói. */
export const STEWARD = {
  wage: 2,
  /** Cofre abaixo do qual corta serviços, e acima do qual encomenda uma obra. */
  poor: 12,
  easy: 30,
  rich: 60,
  /** Chance de ser zeloso; os outros julgam sem ouvir e gastam sem recibo. */
  careful: 0.65,
  loose: 3,
  letter: 7,
};
