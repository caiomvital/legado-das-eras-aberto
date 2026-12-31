import type { Point } from "../sim/grid";

/** Converte direção de tela (direita, cima) em direção no plano do mundo. */
export function screenToWorld(right: number, up: number, yaw: number): Point {
  return {
    x: right * Math.cos(yaw) - up * Math.sin(yaw),
    z: -right * Math.sin(yaw) - up * Math.cos(yaw),
  };
}

/** Inverso de screenToWorld. */
export function worldToScreen(x: number, z: number, yaw: number): { right: number; up: number } {
  return {
    right: x * Math.cos(yaw) - z * Math.sin(yaw),
    up: -x * Math.sin(yaw) - z * Math.cos(yaw),
  };
}

export const ZOOM_MIN = 0.35;
export const ZOOM_MAX = 4;

export function clampZoom(zoom: number): number {
  return Math.min(ZOOM_MAX, Math.max(ZOOM_MIN, zoom));
}

/** Acima desta distância em pixels o gesto é arrasto, não clique. */
export const DRAG_THRESHOLD = 6;

export function isDrag(dx: number, dy: number): boolean {
  return Math.hypot(dx, dy) > DRAG_THRESHOLD;
}

/** Inclinação da câmera sobre o chão. */
export const PITCH = (42 * Math.PI) / 180;
