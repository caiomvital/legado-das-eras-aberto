/** Pincel de ícones 32x32: formas com contorno escuro e luz vinda do alto à esquerda, como nas criaturas. */
export const CELL = 32;
export const INK = "#0c0a14";

/** Rampas das criaturas (paletas.ts): sombra funda, sombra, base, luz, brilho. */
export const T = {
  verde: ["#1b4c2c", "#2f8030", "#5cc040", "#98e050", "#dcffb0"],
  azul: ["#152c68", "#2458b0", "#3090e8", "#70c4fc", "#d0f4ff"],
  turquesa: ["#0c4450", "#14807c", "#28bcac", "#70ecd0", "#dcfff4"],
  roxo: ["#381060", "#5c2c98", "#8c4cd0", "#c07cf8", "#ecc8ff"],
  rosa: ["#7a1c54", "#c44484", "#f47cb0", "#ffacd0", "#ffe4f0"],
  vermelho: ["#4c0c24", "#981830", "#dc3834", "#f87050", "#ffc8a8"],
  laranja: ["#6a240c", "#b84c14", "#f08024", "#ffac48", "#ffe4a8"],
  dourado: ["#7a4a0c", "#c8820c", "#f8c820", "#ffe860", "#fffac8"],
  ambar: ["#54280c", "#945018", "#cc8424", "#ecb044", "#ffe49c"],
  areia: ["#6c5038", "#a88458", "#d8b880", "#f0d8a4", "#fff4d4"],
  marrom: ["#34180c", "#5c3018", "#8c5028", "#b47844", "#e4b880"],
  cinza: ["#343844", "#5c6474", "#8c98a8", "#b8c4d0", "#ecf4f8"],
  branco: ["#68708c", "#a4b0cc", "#e4ecf8", "#f4f8ff", "#ffffff"],
  preto: ["#1c1a2c", "#2c2a40", "#44425c", "#646484", "#a4a8cc"],
};

const dist = (px, py, [x1, y1], [x2, y2]) => {
  const dx = x2 - x1, dy = y2 - y1, n = dx * dx + dy * dy;
  const t = n ? Math.max(0, Math.min(1, ((px - x1) * dx + (py - y1) * dy) / n)) : 0;
  return Math.hypot(px - x1 - t * dx, py - y1 - t * dy);
};
/** Formas: funções que dizem se o centro do pixel está dentro. */
export const ell = (cx, cy, rx, ry = rx) => (x, y) => ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 <= 1;
export const line = (w, ...pts) => (x, y) => pts.slice(1).some((p, i) => dist(x, y, pts[i], p) <= w / 2);
export const poly = (...pts) => (x, y) => {
  let inside = false;
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
    const [xi, yi] = pts[i], [xj, yj] = pts[j];
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
};
export const box = (x1, y1, x2, y2) => (x, y) => x >= x1 && x <= x2 && y >= y1 && y <= y2;
export const or = (...f) => (x, y) => f.some((g) => g(x, y));
export const and = (...f) => (x, y) => f.every((g) => g(x, y));
export const not = (f) => (x, y) => !f(x, y);
/** Gira 45° em torno do centro: desenha-se em pé (y de -3 a 35), sai na diagonal. */
export const tilt = (f) => (x, y) => { const u = x - 16, v = y - 16, r = Math.SQRT1_2; return f(16 + (u + v) * r, 16 + (v - u) * r); };

export function icon(draw) {
  const px = Array(CELL * CELL).fill(null);
  const each = (fn) => { for (let y = 0; y < CELL; y++) for (let x = 0; x < CELL; x++) fn(x, y, y * CELL + x); };
  const pen = {
    /** Peça com volume e contorno próprio. */
    form(f, t) {
      const at = (x, y) => x >= 0 && y >= 0 && x < CELL && y < CELL && f(x + 0.5, y + 0.5);
      each((x, y, i) => {
        if (at(x, y)) px[i] = !at(x + 1, y + 1) || !at(x + 1, y + 2) || !at(x + 2, y + 1) ? t[1] : !at(x - 1, y - 1) || !at(x, y - 1) ? t[3] : t[2];
        else if (at(x + 1, y) || at(x - 1, y) || at(x, y + 1) || at(x, y - 1)) px[i] = INK;
      });
    },
    /** Marca lisa, só sobre o que já foi pintado (nunca sobre o contorno). */
    mark(f, color) { each((x, y, i) => { if (px[i] && px[i] !== INK && f(x + 0.5, y + 0.5)) px[i] = color; }); },
    /** Troca a rampa dentro da forma, mantendo a luz. */
    dye(f, from, to) { each((x, y, i) => { const k = from.indexOf(px[i]); if (k >= 0 && f(x + 0.5, y + 0.5)) px[i] = to[k]; }); },
    dots(color, ...pts) { for (const [x, y] of pts) px[y * CELL + x] = color; },
    erase(f) { each((x, y, i) => { if (f(x + 0.5, y + 0.5)) px[i] = null; }); },
  };
  draw(pen);
  return px;
}
