import * as THREE from "three";
import type { Ground } from "../content/vila";

/** Faixa decorativa fora do mapa jogável, em células. */
export const MARGIN = 20;

/** Lado de um mapa quadrado a partir do chão dele. */
export const sizeOf = (map: { ground: readonly unknown[] }): number => Math.sqrt(map.ground.length);

/** O chão de uma célula; fora do mapa, estradas e rios seguem em frente e o resto é grama. */
export function groundAt(map: { ground: readonly Ground[] }, i: number, j: number): Ground {
  const size = sizeOf(map);
  const inside = i >= 0 && j >= 0 && i < size && j < size;
  const clamp = (n: number) => Math.max(0, Math.min(size - 1, n));
  const kind = map.ground[clamp(j) * size + clamp(i)]!;
  return inside || kind === "road" || kind === "water" ? kind : "grass";
}

export function canvasTexture(
  width: number,
  height: number,
  draw: (ctx: CanvasRenderingContext2D) => void,
): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  draw(canvas.getContext("2d")!);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.magFilter = THREE.NearestFilter;
  texture.anisotropy = 4;
  return texture;
}

/** Textura sem mipmaps, para os pixels não borrarem de longe. */
export function pixelTexture(width: number, height: number, draw: (ctx: CanvasRenderingContext2D) => void): THREE.CanvasTexture {
  const texture = canvasTexture(width, height, draw);
  texture.generateMipmaps = false;
  texture.minFilter = THREE.LinearFilter;
  return texture;
}
