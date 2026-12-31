/** Minimapa em losango: gira com a câmera e leva a vista ao ponto tocado. */
import type { Ground } from "../content/vila";
import type { Point } from "../sim/grid";
import { screenToWorld, worldToScreen } from "../view/camera-math";

const COLORS: Partial<Record<Ground, string>> = {
  grass: "#5cc84a", road: "#f2c878", plaza: "#ecd29a", clearing: "#c8b46a", field: "#e0b83c", water: "#38a0ec", bridge: "#b4702e", stone: "#b0aabc", rock: "#94806e",
};
/** A vista é inclinada, então o mapa também é achatado. */
const SQUASH = 0.67;
const WIDTH = 168;
const KEY = "legado-minimapa";

export interface MiniMap {
  id: string;
  ground: readonly Ground[];
  trees: { x: number; z: number }[];
  buildings: { x: number; z: number; w: number; d: number }[];
}

export interface MiniState {
  /** Coordenadas da região, sem o deslocamento dela na grade comum. */
  people: Point[];
  hero: Point | null;
  center: Point;
  yaw: number;
  /** Metade do que a câmera mostra, em células: largura e altura. */
  half: { w: number; h: number };
}

export function createMinimap(root: HTMLElement, go: (point: Point) => void) {
  const frame = document.createElement("div");
  frame.className = "minimapa";
  const canvas = document.createElement("canvas");
  const ratio = Math.min(2, window.devicePixelRatio || 1);
  canvas.width = WIDTH * ratio;
  canvas.height = Math.round(WIDTH * SQUASH) * ratio;
  canvas.setAttribute("aria-label", "Minimapa: toque para levar a câmera");
  frame.append(canvas);
  root.append(frame);
  const ctx = canvas.getContext("2d")!;
  let on = (localStorage.getItem(KEY) ?? (matchMedia("(pointer: coarse)").matches ? "0" : "1")) === "1";
  let base: HTMLCanvasElement | null = null;
  let shown = "";
  let size = 0;
  let yaw = 0;
  let next = 0;

  const paint = (map: MiniMap) => {
    size = Math.sqrt(map.ground.length);
    base = document.createElement("canvas");
    base.width = base.height = size;
    const c = base.getContext("2d")!;
    map.ground.forEach((kind, n) => {
      c.fillStyle = COLORS[kind] ?? COLORS.grass!;
      c.fillRect(n % size, Math.floor(n / size), 1, 1);
    });
    c.fillStyle = "#1f7a33";
    for (const t of map.trees) c.fillRect(t.x, t.z, 1, 1);
    c.fillStyle = "#b8342c";
    for (const b of map.buildings) c.fillRect(b.x, b.z, b.w, b.d);
  };
  const scale = () => WIDTH / (size * Math.SQRT2);

  canvas.addEventListener("pointerdown", (event) => {
    if (!size) return;
    const rect = canvas.getBoundingClientRect();
    const right = (event.clientX - rect.left - rect.width / 2) / (rect.width / WIDTH) / scale();
    const up = -(event.clientY - rect.top - rect.height / 2) / (rect.width / WIDTH) / scale() / SQUASH;
    const p = screenToWorld(right, up, yaw);
    const inside = (n: number) => Math.max(0, Math.min(size, n + size / 2));
    go({ x: inside(p.x), z: inside(p.z) });
  });

  return {
    toggle() {
      on = !on;
      localStorage.setItem(KEY, on ? "1" : "0");
      next = 0;
    },
    /** `map` é null onde não há minimapa. */
    update(map: MiniMap | null, state: () => MiniState, now: number) {
      frame.hidden = !on || !map;
      if (frame.hidden || !map || now < next) return;
      next = now + 100;
      if (map.id !== shown) {
        shown = map.id;
        paint(map);
      }
      const s = state();
      yaw = s.yaw;
      const k = scale() * ratio;
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      const cos = Math.cos(yaw), sin = Math.sin(yaw);
      ctx.setTransform(k * cos, k * sin * SQUASH, -k * sin, k * cos * SQUASH, canvas.width / 2, canvas.height / 2);
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(base!, -size / 2, -size / 2);
      ctx.strokeStyle = "#2b1b22";
      ctx.lineWidth = 1.5;
      ctx.strokeRect(-size / 2, -size / 2, size, size);
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      const at = (p: Point) => {
        const v = worldToScreen(p.x - size / 2, p.z - size / 2, yaw);
        return [canvas.width / 2 + v.right * k, canvas.height / 2 - v.up * k * SQUASH] as const;
      };
      const dot = (p: Point, color: string, r: number) => {
        const [x, y] = at(p);
        ctx.fillStyle = "#2b1b22";
        ctx.fillRect(x - (r + 1) * ratio, y - (r + 1) * ratio, (r + 1) * 2 * ratio, (r + 1) * 2 * ratio);
        ctx.fillStyle = color;
        ctx.fillRect(x - r * ratio, y - r * ratio, r * 2 * ratio, r * 2 * ratio);
      };
      for (const p of s.people) dot(p, "#ffffff", 1);
      if (s.hero) dot(s.hero, "#ff4a3c", 2);
      const [cx, cy] = at(s.center);
      ctx.strokeStyle = "#ffffff";
      ctx.lineWidth = 1.5 * ratio;
      ctx.strokeRect(cx - s.half.w * k, cy - s.half.h * k, s.half.w * 2 * k, s.half.h * 2 * k);
    },
  };
}
