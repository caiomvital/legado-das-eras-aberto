/**
 * O morador: o corpo vem das quatro diagonais do PixelLab, guardadas como
 * materiais em grade.ts. Aqui se desenham os pés da caminhada, as peças de cada
 * ofício e as cores de cada pessoa, sem gerar imagens novas.
 */
import { MORADOR } from "./grade";

export const CELL_W = 32;
export const CELL_H = 35;
/** Folga em cima para os chapéus. */
const TOP = 3;
/** Primeira linha dos pés no desenho original; dali para baixo tudo é refeito. */
const FEET = 27;

export type Ink =
  | "o" | "h" | "d" | "D" | "s" | "S" | "t" | "T" | "p" | "P" | "Q"
  | "b" | "a" | "y" | "Y" | "w" | "n" | "g";
export type Palette = Record<Ink, string>;

export interface Figure {
  /** De frente (olhando para baixo na tela) ou de costas. */
  front: boolean;
  /** Olhando para a esquerda. */
  left: boolean;
  /** 0 parado, 1 e 2 os dois passos; 3 e 4 os dois tempos do trabalho. */
  frame: number;
  hat?: "palha" | "chef" | "boina" | "faixa";
  apron?: boolean;
  scarf?: boolean;
  /** Carregando um volume nos braços. */
  load?: boolean;
}

type Grid = (Ink | undefined)[][];

/** Onde ficam os dois pés em cada vista (coluna da esquerda de cada um). */
const STANCE = {
  "frente-direita": [12, 17],
  "frente-esquerda": [11, 17],
  "costas-direita": [12, 17],
  "costas-esquerda": [13, 18],
} as const;

export function viewOf(f: Pick<Figure, "front" | "left">): keyof typeof MORADOR {
  return `${f.front ? "frente" : "costas"}-${f.left ? "esquerda" : "direita"}`;
}

/** Monta a grade de um quadro. */
export function paintFigure(f: Figure): Grid {
  const grid: Grid = Array.from({ length: CELL_H }, () => new Array<Ink | undefined>(CELL_W));
  const view = viewOf(f);
  const side = f.left ? -1 : 1;
  /** Coordenadas no desenho original de 32 x 32. */
  const at = (x: number, y: number) => grid[y + TOP]?.[x];
  const dot = (x: number, y: number, ink: Ink) => {
    if (x >= 0 && x < CELL_W && y + TOP >= 0 && y + TOP < CELL_H) grid[y + TOP]![x] = ink;
  };

  MORADOR[view].slice(0, FEET).forEach((row, y) => [...row].forEach((ink, x) => ink !== "." && dot(x, y, ink as Ink)));

  // Pés: o corpo não se mexe; um fica plantado e o outro sobe 1 px e avança 1 px.
  const raised = f.frame === 1 ? 0 : f.frame === 2 ? 1 : -1;
  STANCE[view].forEach((column, foot) => {
    const up = raised === foot;
    const x = column + (up ? side : 0);
    const bottom = FEET + (up ? 0 : 1);
    for (let y = FEET; y <= bottom; y++) for (let i = 0; i < 3; i++) dot(x + i, y, y === bottom ? "S" : "s");
    for (let y = FEET; y <= bottom; y++) for (const i of [-1, 3]) if (!at(x + i, y)) dot(x + i, y, "o");
    for (let i = 0; i < 3; i++) dot(x + i, bottom + 1, "o");
  });

  /** Troca o material só onde já há roupa, sem mudar o contorno. */
  const dress = (x0: number, x1: number, y0: number, y1: number, only: string, ink: Ink) => {
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
      const current = at(x, y);
      if (current && only.includes(current)) dot(x, y, ink);
    }
  };
  if (f.apron && f.front) dress(13 + (side > 0 ? 1 : 0), 18 + (side > 0 ? 1 : 0), 19, 26, "tTpPQ", "a");
  if (f.scarf) dress(8, 24, 16, 17, "tT", "b");
  if (f.hat === "faixa") dress(5, 26, 6, 7, "hdD", "y");

  /** Peça solta: pinta a forma e contorna o que encostar no vazio ou abaixo dela. */
  const piece = (cells: [number, number, Ink][]) => {
    const own = new Set(cells.map(([x, y]) => `${x},${y}`));
    for (const [x, y, ink] of cells) dot(x, y, ink);
    for (const [x, y] of cells) {
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
        if (!own.has(`${x + dx},${y + dy}`) && (dy === 1 || !at(x + dx, y + dy))) dot(x + dx, y + dy, "o");
      }
    }
  };
  const box = (x: number, y: number, w: number, h: number, ink: Ink) =>
    Array.from({ length: w * h }, (_, n): [number, number, Ink] => [x + (n % w), y + Math.floor(n / w), ink]);
  const oval = (cx: number, cy: number, rx: number, ry: number, ink: Ink) =>
    box(Math.floor(cx - rx), Math.floor(cy - ry), Math.ceil(rx * 2) + 1, Math.ceil(ry * 2) + 1, ink).filter(
      ([x, y]) => ((x + 0.5 - cx) / rx) ** 2 + ((y + 0.5 - cy) / ry) ** 2 <= 1,
    );

  if (f.hat === "palha") piece([...oval(16, 2.5, 6.5, 3.5, "y"), ...box(10, 4, 12, 1, "Y"), ...oval(16, 6, 12, 2, "y")]);
  else if (f.hat === "chef") piece([...oval(16, 1.5, 6.5, 3, "w"), ...box(11, 3, 10, 3, "w"), ...box(11, 5, 10, 1, "Y")]);
  else if (f.hat === "boina") piece([...oval(16 - side, 3.5, 8.5, 3, "y"), ...box(9, 5, 14, 1, "Y")]);

  if (f.load) {
    // De costas o volume quase todo fica escondido pelo corpo.
    const x = f.front ? 11 + side : side > 0 ? 22 : 7;
    const w = f.front ? 10 : 3;
    piece([...box(x, 19, w, 6, "n"), ...box(x, 21, w, 1, "Y")]);
    if (f.front) piece([...box(x - 1, 22, 2, 2, "s"), ...box(x + w - 1, 22, 2, 2, "s")]);
  }
  if (f.frame >= 3) {
    // Ferramenta: erguida num tempo, batendo no outro.
    const low = f.frame === 4;
    const hand = 16 + side * 7;
    piece([...Array.from({ length: 6 }, (_, i): [number, number, Ink] => [hand + side * Math.floor(i * 0.7), low ? 21 + i : 20 - i, "n"])]);
    piece(box(hand + side * 3 - 1, low ? 26 : 12, 3, 3, "g"));
  }
  return grid;
}

export function paintColors(f: Figure, palette: Palette): (string | undefined)[][] {
  return paintFigure(f).map((row) => Array.from(row, (ink) => (ink ? palette[ink] : undefined)));
}

export function drawFigure(ctx: CanvasRenderingContext2D, f: Figure, palette: Palette, scale: number): void {
  paintColors(f, palette).forEach((row, y) =>
    row.forEach((color, x) => {
      if (!color) return;
      ctx.fillStyle = color;
      ctx.fillRect(x * scale, y * scale, scale, scale);
    }),
  );
}
