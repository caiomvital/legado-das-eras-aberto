import { isFree, isWalkable, type Grid, type Point } from "./grid";

const NEIGHBORS = [
  [1, 0], [-1, 0], [0, 1], [0, -1],
  [1, 1], [1, -1], [-1, 1], [-1, -1],
] as const;

/** Vizinhos alcançáveis; diagonais não cortam quinas. */
function* neighbors(grid: Grid, i: number, j: number) {
  for (const [di, dj] of NEIGHBORS) {
    if (!isWalkable(grid, i + di, j + dj)) continue;
    if (di && dj && (!isWalkable(grid, i + di, j) || !isWalkable(grid, i, j + dj))) continue;
    yield { i: i + di, j: j + dj, cost: di && dj ? Math.SQRT2 : 1 };
  }
}

/** Índices de todas as células ligadas à célula de partida. */
export function reachableCells(grid: Grid, from: Point): Set<number> {
  const si = Math.floor(from.x);
  const sj = Math.floor(from.z);
  const seen = new Set<number>();
  if (!isWalkable(grid, si, sj)) return seen;
  const stack = [[si, sj] as const];
  seen.add(sj * grid.width + si);
  while (stack.length) {
    const [i, j] = stack.pop()!;
    for (const n of neighbors(grid, i, j)) {
      const key = n.j * grid.width + n.i;
      if (seen.has(key)) continue;
      seen.add(key);
      stack.push([n.i, n.j]);
    }
  }
  return seen;
}

/** O retângulo que contém todo o trecho está livre? Então não há o que conferir passo a passo. */
function openAround(grid: Grid, a: Point, b: Point, r: number): boolean {
  const x0 = Math.min(a.x, b.x) - r, x1 = Math.max(a.x, b.x) + r, z0 = Math.min(a.z, b.z) - r, z1 = Math.max(a.z, b.z) + r;
  if (x0 < 0 || z0 < 0 || x1 > grid.width || z1 > grid.depth) return false;
  for (let j = Math.floor(z0); j <= Math.floor(z1); j++) {
    for (let i = Math.floor(x0); i <= Math.floor(x1); i++) if (!isWalkable(grid, i, j)) return false;
  }
  return true;
}

/** Trecho reto percorrível por um corpo de raio `r`. */
export function segmentClear(grid: Grid, a: Point, b: Point, r: number): boolean {
  if (openAround(grid, a, b, r)) return true;
  const steps = Math.max(1, Math.ceil(Math.hypot(b.x - a.x, b.z - a.z) / 0.05));
  for (let s = 0; s <= steps; s++) {
    const t = s / steps;
    if (!isFree(grid, a.x + (b.x - a.x) * t, a.z + (b.z - a.z) * t, r)) return false;
  }
  return true;
}

/** Memória da busca, reaproveitada enquanto a grade tem o mesmo tamanho. */
let cost = new Float64Array(0);
let parent = new Int32Array(0);
let closed = new Uint8Array(0);

/** Fila das células a visitar: menor custo primeiro e, no empate, menor índice. */
class Queue {
  private readonly keys: number[] = [];
  private readonly costs: number[] = [];

  get size(): number {
    return this.keys.length;
  }

  private before(a: number, b: number): boolean {
    return this.costs[a]! < this.costs[b]! || (this.costs[a] === this.costs[b] && this.keys[a]! < this.keys[b]!);
  }

  private swap(a: number, b: number): void {
    [this.keys[a], this.keys[b]] = [this.keys[b]!, this.keys[a]!];
    [this.costs[a], this.costs[b]] = [this.costs[b]!, this.costs[a]!];
  }

  push(key: number, value: number): void {
    let n = this.keys.push(key) - 1;
    this.costs.push(value);
    while (n > 0) {
      const up = (n - 1) >> 1;
      if (!this.before(n, up)) break;
      this.swap(n, up);
      n = up;
    }
  }

  pop(): number {
    this.swap(0, this.keys.length - 1);
    const key = this.keys.pop()!;
    this.costs.pop();
    for (let n = 0; ; ) {
      let least = n;
      for (const child of [n * 2 + 1, n * 2 + 2]) if (child < this.keys.length && this.before(child, least)) least = child;
      if (least === n) return key;
      this.swap(n, least);
      n = least;
    }
  }
}

/**
 * Caminho de `from` até o ponto pedido ou, se ele não for alcançável,
 * até a célula alcançável mais próxima dele. Retorna pontos sem a partida.
 */
export function findPath(grid: Grid, from: Point, to: Point, r: number): Point[] {
  const w = grid.width;
  const start = Math.floor(from.z) * w + Math.floor(from.x);
  if (!isWalkable(grid, Math.floor(from.x), Math.floor(from.z))) return [];
  if (cost.length !== grid.blocked.length) {
    cost = new Float64Array(grid.blocked.length);
    parent = new Int32Array(grid.blocked.length);
    closed = new Uint8Array(grid.blocked.length);
  }
  cost.fill(Infinity);
  closed.fill(0);
  const gi = Math.floor(to.x), gj = Math.floor(to.z);
  const wanted = isWalkable(grid, gi, gj) ? gj * w + gi : -1;
  const heuristic = (key: number) => Math.hypot((key % w) - gi, Math.floor(key / w) - gj);

  const open = new Queue();
  cost[start] = 0;
  parent[start] = -1;
  open.push(start, heuristic(start));
  let goal = -1;
  let near = Infinity;
  while (open.size) {
    const current = open.pop();
    if (closed[current]) continue;
    closed[current] = 1;
    if (current === wanted) {
      goal = current;
      break;
    }
    // Se o destino não se alcança, a busca visita tudo e fica com o mais perto.
    const away = Math.hypot((current % w) + 0.5 - to.x, Math.floor(current / w) + 0.5 - to.z);
    if (away < near) {
      near = away;
      goal = current;
    }
    for (const n of neighbors(grid, current % w, Math.floor(current / w))) {
      const key = n.j * w + n.i;
      const g = cost[current]! + n.cost;
      if (g < cost[key]!) {
        cost[key] = g;
        parent[key] = current;
        open.push(key, g + heuristic(key));
      }
    }
  }
  const exact = goal === wanted;

  const points: Point[] = [];
  for (let key = goal; key >= 0; key = parent[key]!) {
    points.push({ x: (key % w) + 0.5, z: Math.floor(key / w) + 0.5 });
  }
  points.reverse();
  if (exact && isFree(grid, to.x, to.z, r)) {
    points.push({ x: to.x, z: to.z });
  }
  return smooth(grid, from, points, r);
}

/** Remove pontos intermediários quando há linha reta livre. */
function smooth(grid: Grid, from: Point, points: Point[], r: number): Point[] {
  const result: Point[] = [];
  let anchor = from;
  let index = 0;
  while (index < points.length) {
    let far = points.length - 1;
    while (far > index && !segmentClear(grid, anchor, points[far]!, r)) far--;
    anchor = points[far]!;
    result.push(anchor);
    index = far + 1;
  }
  return result;
}

export interface Walker {
  x: number;
  z: number;
  dirX: number;
  dirZ: number;
  path: Point[];
  /** Distância total andada, usada pela animação. */
  travelled: number;
}

/** Anda até `distance` células ao longo do caminho. */
export function advanceAlong(walker: Walker, distance: number): void {
  let left = distance;
  while (left > 0 && walker.path.length) {
    const next = walker.path[0]!;
    const dx = next.x - walker.x;
    const dz = next.z - walker.z;
    const length = Math.hypot(dx, dz);
    if (length > 1e-9) {
      walker.dirX = dx / length;
      walker.dirZ = dz / length;
    }
    if (length <= left) {
      walker.x = next.x;
      walker.z = next.z;
      walker.path.shift();
      left -= length;
      walker.travelled += length;
    } else {
      walker.x += walker.dirX * left;
      walker.z += walker.dirZ * left;
      walker.travelled += left;
      left = 0;
    }
  }
}
