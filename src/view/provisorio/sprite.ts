import * as THREE from "three";
import type { Look } from "../appearance";
import { canvasTexture } from "./textures";

/** Sprites provisórios originais, desenhados por código. */
export type Facing = "down" | "up" | "left" | "right";

const W = 20;
const H = 28;
const INK = "#2b1b22";
const SKIN = "#f4c197";
const BOOT = "#5b341f";

/** Quadros: 0 parado, 1 e 2 passo, 3 e 4 trabalho. */
function draw(ctx: CanvasRenderingContext2D, look: Look, facing: Facing, frame: number, carry: string | null) {
  const box = (x: number, y: number, w: number, h: number, fill: string) => {
    ctx.fillStyle = INK;
    ctx.fillRect(x - 1, y - 1, w + 2, h + 2);
    ctx.fillStyle = fill;
    ctx.fillRect(x, y, w, h);
  };
  const dot = (x: number, y: number, w: number, h: number, fill: string) => {
    ctx.fillStyle = fill;
    ctx.fillRect(x, y, w, h);
  };
  const liftA = frame === 1 ? 2 : 0;
  const liftB = frame === 2 ? 2 : 0;
  const bob = frame === 1 || frame === 2 || frame === 4 ? -1 : 0;
  const side = facing === "left" || facing === "right";
  // pernas
  box(side ? 7 : 6, 22 - liftA, 3, 3, look.pants);
  box(11, 22 - liftB, 3, 3, look.pants);
  dot(side ? 7 : 6, 25 - liftA, 4, 2, BOOT);
  dot(11, 25 - liftB, side ? 4 : 3, 2, BOOT);
  // tronco e braços
  box(6, 15 + bob, 8, 7, look.tunic);
  dot(6, 20 + bob, 8, 1, "#c9a23a");
  if (look.apron && facing !== "up") dot(side ? 10 : 7, 17 + bob, side ? 4 : 6, 5, look.apron);
  if (!side) {
    box(4, 16 + bob + (liftA ? 1 : 0), 1, 4, SKIN);
    box(15, 16 + bob + (liftB ? 1 : 0), 1, 4, SKIN);
  } else {
    box(9 + (frame === 1 ? 2 : frame === 2 ? -2 : 0), 16 + bob, 2, 5, SKIN);
  }
  // cabeça grande
  box(4, 4 + bob, 12, 10, SKIN);
  dot(4, 4 + bob, 12, 3, look.hair);
  if (facing === "up") {
    dot(4, 4 + bob, 12, 9, look.hair);
  } else if (facing === "down") {
    dot(4, 7 + bob, 2, 4, look.hair);
    dot(14, 7 + bob, 2, 3, look.hair);
    dot(7, 9 + bob, 2, 2, INK);
    dot(11, 9 + bob, 2, 2, INK);
    dot(9, 12 + bob, 2, 1, "#b5654f");
  } else {
    // desenhado olhando para a direita; a esquerda é espelhada
    dot(4, 7 + bob, 5, 6, look.hair);
    dot(13, 9 + bob, 2, 2, INK);
  }
  const hat = look.hatColor ?? look.hair;
  if (look.hat === "chef") {
    box(6, 0 + bob + 1, 8, 4, hat);
  } else if (look.hat === "palha") {
    box(2, 5 + bob, 16, 1, hat);
    box(6, 2 + bob, 8, 3, hat);
    dot(6, 4 + bob, 8, 1, "#8a5a30");
  } else if (look.hat === "boina") {
    box(5, 2 + bob, 10, 4, hat);
  } else {
    for (const [x, y] of [[5, 2], [8, 1], [11, 2], [14, 3]] as const) dot(x, y + bob, 2, 3, look.hair);
    if (look.hat === "faixa") dot(4, 6 + bob, 12, 2, hat);
  }
  if (look.scarf) {
    box(6, 14 + bob, 8, 2, look.scarf);
    if (facing === "up") dot(7, 15 + bob, 4, 6, look.scarf);
    if (side) dot(3, 15 + bob, 4, 3, look.scarf);
  }
  // Carga nos braços, desenhada por último para nunca ficar escondida.
  if (carry) {
    const x = side ? 8 : 2;
    const w = side ? 11 : 16;
    const y = 16 + bob;
    if (carry === "tabua") {
      box(x, y + 1, w, 3, "#f6d79a");
      dot(x, y + 2, w, 1, "#c99a56");
    } else if (carry === "trigo") {
      box(x + 2, y - 2, w - 4, 6, "#f0cc4e");
      dot(x + 2, y + 1, w - 4, 1, "#9a6535");
    } else if (carry === "ceia") {
      box(x + 4, y, w - 8, 4, "#8a5030");
      dot(x + 5, y, w - 10, 1, "#e59a3c");
    } else if (carry === "ferramenta") {
      box(x + 2, y + 1, w - 4, 2, "#9a6535");
      box(x + w - 6, y - 1, 4, 5, "#8d949c");
    } else if (carry === "pao") {
      box(x + 3, y, w - 6, 4, "#d99249");
      dot(x + 5, y + 1, 2, 1, "#f3c27c");
    } else {
      box(x, y, w, 5, "#8a5a30");
      dot(x, y + 2, w, 1, "#4a2c18");
      dot(x, y, 2, 5, "#e3b97c");
      dot(x + w - 2, y, 2, 5, "#e3b97c");
    }
  }

  if (frame >= 3 && look.tool) {
    const raised = frame === 3;
    if (look.tool === "vassoura") {
      const x = raised ? 15 : 17;
      dot(x, 12, 1, 12, "#8a5a30");
      box(x - 1, 23, 3, 3, "#e9c46a");
    } else {
      const y = raised ? 9 : 19;
      dot(15, y + 1, 4, 2, "#8a5a30");
      box(17, y - (look.tool === "machado" ? 1 : 0), 2, look.tool === "machado" ? 5 : 3, "#c9ced8");
    }
  }
}

export type CharacterTextures = Record<Facing, THREE.CanvasTexture[]>;

export function characterTextures(look: Look, carry: string | null = null): CharacterTextures {
  const make = (facing: Facing) =>
    [0, 1, 2, 3, 4].map((frame) => {
      const texture = canvasTexture(W, H, (ctx) => {
        if (facing === "left") {
          ctx.translate(W, 0);
          ctx.scale(-1, 1);
        }
        draw(ctx, look, facing, frame, carry);
      });
      texture.minFilter = THREE.NearestFilter;
      texture.generateMipmaps = false;
      return texture;
    });
  return { down: make("down"), up: make("up"), left: make("left"), right: make("right") };
}

export const CHARACTER_HEIGHT = 1.6;
export const CHARACTER_WIDTH = (CHARACTER_HEIGHT * W) / H;
