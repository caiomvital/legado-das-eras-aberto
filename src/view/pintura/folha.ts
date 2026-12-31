/** A folha de peças recortadas da imagem de referência e o que se sabe de cada uma. */
import * as THREE from "three";
import atlasUrl from "./pecas.png";
import sheet from "./pecas.json";

/** Pixels da imagem por célula. */
export const PX = 42;
/** Vista 2:1: a câmera fica a 30° do chão. */
export const UP = Math.cos(Math.PI / 6), SLOPE = 0.5, R = Math.SQRT1_2;

export interface Piece { x: number; y: number; w: number; h: number; u: number; v: number }
export const PIECES = sheet.pieces as Record<string, Piece>;
export const [SHEET_W, SHEET_H] = sheet.size as [number, number];

export const image = new Image();
image.src = atlasUrl;
export const atlas = new THREE.Texture(image);
atlas.colorSpace = THREE.SRGBColorSpace;
atlas.anisotropy = 4;
/** Resolve quando as peças podem ser desenhadas. */
export const ready = image.decode().then(() => {
  atlas.needsUpdate = true;
});
