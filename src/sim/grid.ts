export interface Point {
  x: number;
  z: number;
}

/** Grade de colisão. A célula (i, j) ocupa [i, i+1) × [j, j+1) no plano xz. */
export interface Grid {
  readonly width: number;
  readonly depth: number;
  readonly blocked: Uint8Array;
  road?: Road;
  /** Conta as mudanças de colisão, para descartar rotas guardadas. */
  version?: number;
}

/** Estrada que liga duas regiões da grade sem ligação a pé. */
export interface Road {
  /** Ponta na primeira região e ponta na segunda. */
  ends: [Point, Point];
  /** Primeira coluna da segunda região. */
  split: number;
  /** Colunas de cada região onde se pode construir: da primeira até antes da última. */
  land: [number, number][];
  /** Passos do mundo para atravessar. */
  ticks: number;
}

/** Região do ponto: 0 ou 1. Sem estrada, tudo é uma região só. */
export const sideOf = (grid: Grid, p: Point): 0 | 1 => (grid.road && p.x >= grid.road.split ? 1 : 0);

export function createGrid(width: number, depth: number): Grid {
  return { width, depth, blocked: new Uint8Array(width * depth) };
}

export function inBounds(grid: Grid, i: number, j: number): boolean {
  return i >= 0 && j >= 0 && i < grid.width && j < grid.depth;
}

export function isWalkable(grid: Grid, i: number, j: number): boolean {
  return inBounds(grid, i, j) && grid.blocked[j * grid.width + i] === 0;
}

export function setBlocked(grid: Grid, i: number, j: number, value: boolean): void {
  if (!inBounds(grid, i, j)) return;
  grid.blocked[j * grid.width + i] = value ? 1 : 0;
  grid.version = (grid.version ?? 0) + 1;
}

/** Um círculo de raio `r` cabe nesta posição sem tocar célula bloqueada ou borda? */
export function isFree(grid: Grid, x: number, z: number, r: number): boolean {
  if (x - r < 0 || z - r < 0 || x + r > grid.width || z + r > grid.depth) return false;
  for (let j = Math.floor(z - r); j <= Math.floor(z + r); j++) {
    for (let i = Math.floor(x - r); i <= Math.floor(x + r); i++) {
      if (isWalkable(grid, i, j)) continue;
      const dx = x - Math.max(i, Math.min(x, i + 1));
      const dz = z - Math.max(j, Math.min(z, j + 1));
      if (dx * dx + dz * dz < r * r) return false;
    }
  }
  return true;
}
