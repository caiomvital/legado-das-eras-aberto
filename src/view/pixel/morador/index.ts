/**
 * Moradores e herói: um só corpo, com cores e peças trocadas por pessoa.
 */
import * as THREE from "three";
import { LOOKS, type Look } from "../../appearance";
import type { CharacterArt, Pose } from "../../assets";
import { CELL_H, CELL_W, drawFigure, type Palette } from "./desenho";

const UPSCALE = 5;
/** Altura da célula no mundo: a figura ocupa cerca de 30 das 35 linhas. */
const HEIGHT = 1.73;
/** Trocas de pose por ladrilho andado. */
const STEPS_PER_TILE = 1;

const shade = (hex: string, amount: number) => {
  const hsl = new THREE.Color(hex).getHSL({ h: 0, s: 0, l: 0 }, THREE.SRGBColorSpace);
  return `#${new THREE.Color().setHSL(hsl.h, hsl.s, hsl.l * (1 + amount * 2.5), THREE.SRGBColorSpace).getHexString()}`;
};
/** Cabelo e calça quase pretos sumiriam no contorno. */
const lift = (hex: string) => {
  const color = new THREE.Color(hex);
  const hsl = color.getHSL({ h: 0, s: 0, l: 0 }, THREE.SRGBColorSpace);
  return `#${color.setHSL(hsl.h, hsl.s, Math.max(hsl.l, 0.24), THREE.SRGBColorSpace).getHexString()}`;
};

export function paletteOf(look: Look, load?: string): Palette {
  const hat = look.hatColor ?? "#e9c46a";
  return {
    o: "#140a0c", h: lift(look.hair), d: shade(lift(look.hair), -0.09), D: shade(lift(look.hair), -0.15),
    s: "#fccc9d", S: "#dd8353", t: look.tunic, T: shade(look.tunic, -0.17),
    p: lift(look.pants), P: shade(lift(look.pants), -0.09), Q: shade(lift(look.pants), -0.17),
    b: look.scarf ?? look.tunic, a: look.apron ?? "#f2dfb8", y: hat, Y: shade(hat, -0.18),
    w: "#fff8ee", n: load ?? "#a8682f", g: "#c8d0e0",
  };
}

function pixelTexture(width: number, height: number, draw: (ctx: CanvasRenderingContext2D) => void): THREE.CanvasTexture {
  const canvas = Object.assign(document.createElement("canvas"), { width, height });
  draw(canvas.getContext("2d")!);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.generateMipmaps = false;
  texture.minFilter = THREE.LinearFilter;
  return texture;
}

const LOADS: Record<string, string> = { tora: "#8a5a2c", tabua: "#d8a860", trigo: "#f0c840", pao: "#e0903c", minerio: "#7a86a0", pedra: "#a8a4b0", ovo: "#fff0d8", peixe: "#7ab0c8", porta: "#a8622c", mesa: "#c8843c", cama: "#d8c8a8", ferramenta: "#b8c0d0" };

export function figure(id: string): CharacterArt {
  const look = LOOKS[id]!;
  const made = new Map<string, THREE.CanvasTexture>();
  /** Cada quadro é desenhado na primeira vez em que aparece. */
  const textureOf = (front: boolean, left: boolean, frame: number, carrying: string | null) => {
    const key = `${front}${left}${frame}${carrying}${JSON.stringify(look)}`;
    let texture = made.get(key);
    if (!texture) {
      const spec = { front, left, frame, hat: look.hat, apron: !!look.apron, scarf: !!look.scarf, load: !!carrying };
      const palette = paletteOf(look, carrying ? LOADS[carrying] : undefined);
      texture = pixelTexture(CELL_W * UPSCALE, CELL_H * UPSCALE, (ctx) => drawFigure(ctx, spec, palette, UPSCALE));
      made.set(key, texture);
    }
    return texture;
  };
  const first = textureOf(true, false, 0, null);
  const make = (material: THREE.SpriteMaterialParameters, order: number) => {
    const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: first, ...material }));
    // Os pés ficam duas linhas acima da borda de baixo da célula.
    sprite.center.set(0.5, 2 / CELL_H);
    sprite.scale.set((HEIGHT * CELL_W) / CELL_H, HEIGHT, 1);
    sprite.renderOrder = order;
    return sprite;
  };
  const object = make({ alphaTest: 0.5 }, 3);
  const ghost = make({ opacity: 0.45, transparent: true, depthWrite: false, depthFunc: THREE.GreaterDepth }, 2);
  return {
    object,
    ghost,
    update(pose: Pose) {
      let frame = 0;
      if (pose.action === "walk") frame = [1, 0, 2, 0][Math.floor(pose.phase * STEPS_PER_TILE) % 4]!;
      else if (pose.action === "work" && look.tool !== "vara") frame = 3 + (Math.floor(pose.phase * 2.5) % 2);
      // Quatro diagonais: para baixo ou para cima, para a direita ou para a esquerda.
      const texture = textureOf(pose.up <= 0.2, pose.right < -0.2, frame, pose.carrying);
      object.material.map = texture;
      ghost.material.map = texture;
    },
  };
}
