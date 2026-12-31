/**
 * Monta a folha de ícones do jogo. Uso: node arte/externos/gerador/gerar.mjs
 * Lê os originais CC0 e os desenhos por código; grava em src/assets/icones.
 */
import { readFileSync, writeFileSync } from "node:fs";
import { DESENHOS } from "./desenhos.mjs";
import { EXTERNOS } from "./externos.mjs";
import { CELL, INK, icon } from "./pincel.mjs";
import { decode, encode } from "./png.mjs";

const COLUMNS = 10;
const here = (path) => new URL(path, import.meta.url);

/** Original: contorno de um pixel só, tintas do jogo, centrado na célula. */
function external([file, swap]) {
  const { width, height, data } = decode(readFileSync(here(`../superpowers/${file}.png`)));
  const at = (x, y) => {
    if (x < 0 || y < 0 || x >= width || y >= height || data[(y * width + x) * 4 + 3] < 128) return null;
    const i = (y * width + x) * 4;
    return data[i] + data[i + 1] + data[i + 2] < 110 ? INK : "#" + data.toString("hex", i, i + 3);
  };
  const near = (x, y) => [at(x + 1, y), at(x - 1, y), at(x, y + 1), at(x, y - 1)];
  const dots = [];
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
    // Vão interno: transparente, mas com desenho dos quatro lados.
    const inside = () => [[1, 0], [-1, 0], [0, 1], [0, -1]].every(([dx, dy]) => { for (let k = 1; k < CELL; k++) if (at(x + dx * k, y + dy * k)) return true; return false; });
    const c = at(x, y) ?? (swap.furo && inside() ? "furo" : null);
    const spare = c === INK && near(x, y).includes(null) && near(x, y).every((n) => n === null || n === INK);
    if (c && !spare) dots.push([x, y, swap[c] ?? c]);
  }
  const xs = dots.map((d) => d[0]), ys = dots.map((d) => d[1]);
  const left = Math.min(...xs), top = Math.min(...ys), w = Math.max(...xs) - left + 1, h = Math.max(...ys) - top + 1;
  // Sobra de um pixel: some a linha ou coluna do meio, para o contorno ficar inteiro.
  if (h === CELL + 1) return fit(dots.filter((d) => d[1] !== top + 16).map(([x, y, c]) => [x, y > top + 16 ? y - 1 : y, c]), left, top, w, CELL);
  if (w > CELL || h > CELL) throw new Error(`${file} não cabe: ${w}x${h}`);
  return fit(dots, left, top, w, h);
}

function fit(dots, left, top, w, h) {
  const px = Array(CELL * CELL).fill(null);
  for (const [x, y, c] of dots) px[(y - top + ((CELL - h) >> 1)) * CELL + x - left + ((CELL - w) >> 1)] = c;
  return px;
}

const icons = { ...Object.fromEntries(Object.entries(EXTERNOS).map(([id, e]) => [id, external(e)])), ...Object.fromEntries(Object.entries(DESENHOS).map(([id, d]) => [id, icon(d)])) };
const ids = Object.keys(icons).sort();
const width = COLUMNS * CELL, height = Math.ceil(ids.length / COLUMNS) * CELL, data = Buffer.alloc(width * height * 4);
ids.forEach((id, n) => icons[id].forEach((c, i) => {
  if (!c) return;
  const x = (n % COLUMNS) * CELL + (i % CELL), y = Math.floor(n / COLUMNS) * CELL + Math.floor(i / CELL);
  data.writeUInt32BE(parseInt(c.slice(1) + "ff", 16), (y * width + x) * 4);
}));
writeFileSync(here("../../../src/assets/icones/icones.png"), encode({ width, height, data }));
const index = { cell: CELL, width, height, at: Object.fromEntries(ids.map((id, n) => [id, [n % COLUMNS, Math.floor(n / COLUMNS)]])) };
writeFileSync(here("../../../src/assets/icones/icones.json"), JSON.stringify(index) + "\n");
console.log(`${ids.length} ícones, ${width}x${height}`);
