/** Cores das criaturas: o desenho guarda tintas, a paleta diz a cor de cada uma. */

/**
 * o contorno; S s b l h do tom mais escuro ao brilho do corpo; d D barriga, focinho e chifres;
 * e olho. As demais são iguais em toda paleta: w branco, a A bico e madeira, r R boca.
 */
export const INKS = ["o", "S", "s", "b", "l", "h", "d", "D", "e", "w", "a", "A", "r", "R"] as const;
export type Ink = (typeof INKS)[number];
export type CreaturePalette = Record<Ink, string>;

const make = (
  [S, s, b, l, h]: [string, string, string, string, string],
  [d, D]: [string, string] = ["#fbf2cc", "#d9ac70"],
  e = "#0c0a14",
): CreaturePalette => ({
  o: "#0c0a14", S, s, b, l, h, d, D, e,
  w: "#ffffff", a: "#e8962e", A: "#9a5224", r: "#f0707c", R: "#6a1834",
});

const dourado = make(["#7a4a0c", "#c8820c", "#f8c820", "#ffe860", "#fffac8"], ["#fffbe4", "#e0b468"]);

export const CREATURE_PALETTES: Record<string, CreaturePalette> = {
  verde: make(["#1b4c2c", "#2f8030", "#5cc040", "#98e050", "#dcffb0"]),
  azul: make(["#152c68", "#2458b0", "#3090e8", "#70c4fc", "#d0f4ff"]),
  turquesa: make(["#0c4450", "#14807c", "#28bcac", "#70ecd0", "#dcfff4"]),
  roxo: make(["#381060", "#5c2c98", "#8c4cd0", "#c07cf8", "#ecc8ff"]),
  rosa: make(["#7a1c54", "#c44484", "#f47cb0", "#ffacd0", "#ffe4f0"]),
  vermelho: make(["#4c0c24", "#981830", "#dc3834", "#f87050", "#ffc8a8"]),
  laranja: make(["#6a240c", "#b84c14", "#f08024", "#ffac48", "#ffe4a8"]),
  ambar: make(["#54280c", "#945018", "#cc8424", "#ecb044", "#ffe49c"]),
  dourado,
  amarelo: dourado,
  areia: make(["#6c5038", "#a88458", "#d8b880", "#f0d8a4", "#fff4d4"], ["#fffaea", "#c89c6c"]),
  marrom: make(["#34180c", "#5c3018", "#8c5028", "#b47844", "#e4b880"]),
  cinza: make(["#343844", "#5c6474", "#8c98a8", "#b8c4d0", "#ecf4f8"]),
  branco: make(["#68708c", "#a4b0cc", "#e4ecf8", "#f4f8ff", "#ffffff"], ["#fce4c0", "#d49c78"]),
  // No corpo quase preto o olho escuro sumiria.
  preto: make(["#1c1a2c", "#2c2a40", "#44425c", "#646484", "#a4a8cc"], ["#d4ccd0", "#90809c"], "#ffcc38"),
};

export const DEFAULT_PALETTE = "verde";
export const creaturePalette = (name: string): CreaturePalette =>
  Object.hasOwn(CREATURE_PALETTES, name) ? CREATURE_PALETTES[name]! : CREATURE_PALETTES[DEFAULT_PALETTE]!;
