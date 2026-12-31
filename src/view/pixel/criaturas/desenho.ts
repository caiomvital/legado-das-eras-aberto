/** Quadros das criaturas: um desenho por corpo; o movimento desloca linhas e pés dele. */
import type { Body } from "../../../content/criaturas";
import { CRIATURAS } from "./grade";
import type { CreaturePalette, Ink } from "./paletas";

/** Folga em volta do desenho, para o salto e o bote caberem na célula. */
const SIDE = 5;
const TOP = 5;
/** Linhas vazias sob os pés. */
export const BOTTOM = 1;

/** respirar: segundo tempo do parado; armar e bater: os dois tempos do ataque. */
export type Frame = "parado" | "respirar" | "passo1" | "passo2" | "armar" | "bater";
export const FRAMES: Frame[] = ["parado", "respirar", "passo1", "passo2", "armar", "bater"];

/** Quem não anda com as pernas: salta ou flutua. O resto alterna os pés. */
const HOPS = new Set<Body>(["gosma", "sapo", "planta", "cogumelo", "peixe", "serpente"]);
const FLOATS = new Set<Body>(["morcego", "espirito"]);
/** Altura do voo, em pixels do desenho. */
const FLIGHT = 3;

export type CreatureGrid = (Ink | undefined)[][];

export function cellOf(body: Body): { w: number; h: number } {
  const rows = CRIATURAS[body];
  return { w: rows[0]!.length + SIDE * 2, h: rows.length + TOP + BOTTOM };
}

export function paintCreature(body: Body, frame: Frame, left = false): CreatureGrid {
  const rows = CRIATURAS[body];
  const { w, h } = cellOf(body);
  const tall = rows.length;
  const wide = rows[0]!.length;
  const grid: CreatureGrid = Array.from({ length: h }, () => new Array<Ink | undefined>(w));
  const floats = FLOATS.has(body);
  const hops = HOPS.has(body);

  let squash = 0;
  let lift = floats ? FLIGHT : 0;
  if (frame === "respirar") floats ? (lift -= 1) : (squash = 1);
  if (frame === "armar") squash = 1;
  if (hops && frame === "passo1") squash = 2;
  if (hops && frame === "passo2") lift = 3;
  if (floats && frame === "passo1") lift -= 1;
  if (floats && frame === "passo2") lift += 2;
  /** Achatar tira linhas do meio do corpo, abaixo do rosto. */
  const cut = Math.floor(tall * 0.72);
  /** Inclina o corpo: para trás ao armar, para a frente ao bater. */
  const lean = frame === "armar" ? -2 : frame === "bater" ? 2 : 0;
  const lunge = frame === "bater" ? 3 : 0;
  const raised = !hops && !floats ? (frame === "passo1" ? 0 : frame === "passo2" ? 1 : -1) : -1;

  // O meio entre os pés, que nem sempre é o meio do corpo.
  const feet = rows.slice(-4).flatMap((row) => [row.search(/[^.]/), row.search(/\.*$/) - 1]).filter((x) => x >= 0);
  const middle = (Math.min(...feet) + Math.max(...feet)) / 2;

  rows.forEach((row, y) => {
    if (y >= cut && y < cut + squash) return;
    const down = y < cut ? squash : 0;
    const shift = lunge + Math.round(lean * (1 - y / (tall - 1)));
    for (let x = 0; x < wide; x++) {
      const ink = row[x];
      if (ink === ".") continue;
      // O pé erguido sobe 1 px e cobre a linha de cima.
      const foot = y >= tall - 4 && (x < middle ? 0 : 1) === raised ? 1 : 0;
      const column = SIDE + x + shift;
      grid[TOP + y + down - lift - foot]![left ? w - 1 - column : column] = ink as Ink;
    }
  });
  return grid;
}

export function drawCreature(
  ctx: CanvasRenderingContext2D, grid: CreatureGrid, palette: CreaturePalette, scale: number, x0 = 0, y0 = 0,
): void {
  grid.forEach((row, y) =>
    row.forEach((ink, x) => {
      if (!ink) return;
      ctx.fillStyle = palette[ink];
      ctx.fillRect(x0 + x * scale, y0 + y * scale, scale, scale);
    }),
  );
}
