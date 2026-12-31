/**
 * Construção desenhada no Blender: quatro vistas em pixel art com relevo.
 * Cada pixel é posto na profundidade que tinha no modelo. Parada, a vista sai igual ao
 * desenho; girando, acompanha o chão; e as pessoas passam na frente ou atrás do que devem.
 */
import * as THREE from "three";
import { PITCH } from "../camera-math";

export interface ReliefSheet {
  /** Folha com as quatro vistas e, na mesma disposição, a profundidade em dois bytes. */
  atlas: string;
  relief: string;
  /** Mesma folha com as janelas fechadas. */
  shut?: string;
  view: readonly [number, number];
  /** Pixel do centro do lote, no chão. */
  anchor: readonly [number, number];
  /** Pixels por célula. */
  ppu: number;
}

const LEVEL = 32768, UNIT = 1000;
/** Acima disto, em células, dois pixels vizinhos são superfícies separadas. */
const CLIFF = 0.22;
/** Folga, em células, para tratar pixels seguidos como um plano. */
const PLANE = 0.006;
const CORNER = [[-1, -1], [0, -1], [-1, 0], [0, 0]] as const;
const INK = [0x46, 0x20, 0x0f] as const;

/** Vista mais próxima da guinada: 0 é a inicial (45°), e cada giro soma uma. */
export const viewOf = (yaw: number): number => ((Math.round((yaw - Math.PI / 4) / (Math.PI / 2)) % 4) + 4) % 4;

export interface Relief { positions: Float32Array; uvs: Float32Array; index: Uint32Array }

/**
 * Malha de uma vista, em células a partir da âncora. `depth` traz a folha inteira: 0 é vazio,
 * e valor maior é mais longe da câmera.
 */
export function reliefMesh(depth: Uint16Array, sheet: { width: number; height: number }, spec: Pick<ReliefSheet, "view" | "anchor" | "ppu">, n: number): Relief {
  const [w, h] = spec.view, [ax, ay] = spec.anchor;
  const left = (n % 2) * w, top = Math.floor(n / 2) * h;
  const at = (x: number, y: number) => (x < 0 || y < 0 || x >= w || y >= h ? 0 : depth[(top + y) * sheet.width + left + x]!);
  const yaw = Math.PI / 4 + (n * Math.PI) / 2;
  const sin = Math.sin(yaw), cos = Math.cos(yaw), sinP = Math.sin(PITCH), cosP = Math.cos(PITCH);
  const positions: number[] = [], uvs: number[] = [], index: number[] = [];
  /** Quanto o canto (cx, cy) do pixel vem para a câmera: média dos pixels da mesma superfície. */
  const toward = (x: number, y: number, cx: number, cy: number): number => {
    const own = at(x, y);
    let sum = 0, count = 0;
    for (const [dx, dy] of CORNER) {
      const near = at(x + cx + dx, y + cy + dy);
      if (near && Math.abs(near - own) < CLIFF * UNIT) sum += near, count++;
    }
    const t = -(sum / count - LEVEL) / UNIT;
    // O contorno de baixo passa do chão: vem para a frente até aparecer.
    const height = ((ay - y - cy) / spec.ppu) * cosP + t * sinP;
    return height < 0.02 ? t + (0.02 - height) / sinP : t;
  };
  const vertex = (px: number, py: number, t: number, u: number, v: number) => {
    const right = (px - ax) / spec.ppu, up = (ay - py) / spec.ppu;
    const flat = t * cosP - up * sinP;
    positions.push(right * cos + flat * sin, up * cosP + t * sinP, -right * sin + flat * cos);
    uvs.push((left + u) / sheet.width, 1 - (top + v) / sheet.height);
  };
  const face = () => {
    const first = positions.length / 3 - 4;
    index.push(first, first + 2, first + 1, first + 1, first + 2, first + 3);
  };
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; ) {
      if (!at(x, y)) {
        x++;
        continue;
      }
      // Pixels seguidos do mesmo plano viram uma face só: o desenho é o mesmo, com menos peso.
      const start = x, t0 = toward(x, y, 0, 0), b0 = toward(x, y, 0, 1);
      let endT = toward(x, y, 1, 0), endB = toward(x, y, 1, 1);
      const rangeT = [-Infinity, Infinity], rangeB = [-Infinity, Infinity];
      const fits = (range: number[], from: number, value: number, length: number) => {
        const low = Math.max(range[0]!, (value - from - PLANE) / length), high = Math.min(range[1]!, (value - from + PLANE) / length);
        if (low > high) return false;
        range[0] = low, range[1] = high;
        return true;
      };
      fits(rangeT, t0, endT, 1), fits(rangeB, b0, endB, 1);
      for (x++; at(x, y); x++) {
        if (Math.abs(toward(x, y, 0, 0) - endT) > PLANE || Math.abs(toward(x, y, 0, 1) - endB) > PLANE) break;
        const nextT = toward(x, y, 1, 0), nextB = toward(x, y, 1, 1), length = x + 1 - start;
        const keepT = [...rangeT], keepB = [...rangeB];
        if (!fits(keepT, t0, nextT, length) || !fits(keepB, b0, nextB, length)) break;
        rangeT.splice(0, 2, ...keepT), rangeB.splice(0, 2, ...keepB);
        endT = nextT, endB = nextB;
      }
      const length = x - start;
      const last = (from: number, end: number, range: number[]) => from + Math.min(range[1]!, Math.max(range[0]!, (end - from) / length)) * length;
      vertex(start, y, t0, start, y);
      vertex(x, y, last(t0, endT, rangeT), x, y);
      vertex(start, y + 1, b0, start, y + 1);
      vertex(x, y + 1, last(b0, endB, rangeB), x, y + 1);
      face();
    }
  }
  // Onde uma superfície passa na frente de outra, uma lateral liga as duas. De frente ela
  // não aparece; no giro, fecha a fresta com a cor do contorno, que preenche o canto da folha.
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const own = at(x, y);
      if (!own) continue;
      for (const [dx, dy] of [[1, 0], [0, 1]] as const) {
        const next = at(x + dx, y + dy);
        if (!next || Math.abs(next - own) < CLIFF * UNIT) continue;
        vertex(x + dx, y + dy, toward(x, y, dx, dy), 0.5, 0.5);
        vertex(x + 1, y + 1, toward(x, y, 1, 1), 0.5, 0.5);
        vertex(x + dx, y + dy, toward(x + dx, y + dy, 0, 0), 0.5, 0.5);
        vertex(x + 1, y + 1, toward(x + dx, y + dy, 1 - dx, 1 - dy), 0.5, 0.5);
        face();
      }
    }
  }
  return { positions: new Float32Array(positions), uvs: new Float32Array(uvs), index: new Uint32Array(index) };
}

async function pixels(url: string): Promise<ImageData> {
  const image = new Image();
  image.src = url;
  await image.decode();
  const canvas = Object.assign(document.createElement("canvas"), { width: image.width, height: image.height });
  const ctx = canvas.getContext("2d", { willReadFrequently: true })!;
  ctx.drawImage(image, 0, 0);
  return ctx.getImageData(0, 0, image.width, image.height);
}

/** Começa vazia e se preenche quando as folhas chegam. `turn` troca de vista no meio do giro. */
export function reliefBuilding(sheet: ReliefSheet) {
  const material = new THREE.MeshBasicMaterial({ side: THREE.DoubleSide });
  const object = new THREE.Mesh(new THREE.BufferGeometry(), material);
  object.visible = false;
  let depth: Uint16Array | null = null;
  let size = { width: 0, height: 0 };
  let shown = -1;
  const views: (THREE.BufferGeometry | undefined)[] = [];
  const build = (n: number): THREE.BufferGeometry => {
    let geometry = views[n];
    if (!geometry) {
      const made = reliefMesh(depth!, size, sheet, n);
      geometry = views[n] = new THREE.BufferGeometry();
      geometry.setAttribute("position", new THREE.BufferAttribute(made.positions, 3));
      geometry.setAttribute("uv", new THREE.BufferAttribute(made.uvs, 2));
      geometry.setIndex(new THREE.BufferAttribute(made.index, 1));
    }
    return geometry;
  };
  const show = (n: number) => {
    if (!depth || n === shown) return;
    shown = n;
    object.geometry = build(n);
  };
  let loading: Promise<void> | null = null;
  const texture = (color: ImageData): THREE.CanvasTexture => {
    // Fora do desenho entra a cor do contorno, para a borda não clarear quando a folha encolhe.
    for (let i = 0; i < color.data.length; i += 4) if (!color.data[i + 3]) color.data.set([...INK, 255], i);
    const canvas = Object.assign(document.createElement("canvas"), { width: color.width, height: color.height });
    canvas.getContext("2d")!.putImageData(color, 0, 0);
    const map = new THREE.CanvasTexture(canvas);
    map.colorSpace = THREE.SRGBColorSpace;
    map.magFilter = THREE.NearestFilter;
    return map;
  };
  let faces: { open: THREE.Texture; shut: THREE.Texture } | null = null;
  let open = true;
  const paint = () => {
    const map = faces && (open ? faces.open : faces.shut);
    if (!map || material.map === map) return;
    material.needsUpdate = !material.map;
    material.map = map;
  };
  const load = async () => {
    const [color, relief, shut] = await Promise.all([pixels(sheet.atlas), pixels(sheet.relief), sheet.shut ? pixels(sheet.shut) : null]);
    size = { width: relief.width, height: relief.height };
    const day = texture(color);
    faces = { open: day, shut: shut ? texture(shut) : day };
    paint();
    depth = Uint16Array.from({ length: size.width * size.height }, (_, i) => relief.data[i * 4]! * 256 + relief.data[i * 4 + 1]!);
    // As quatro vistas ficam prontas aos poucos, para o primeiro giro não engasgar.
    for (let n = 0; n < 4; n++) setTimeout(build, 60 * (n + 1), n);
  };
  return {
    object,
    get ready() {
      return depth !== null;
    },
    /** Busca as folhas na primeira vez em que a construção é pedida. */
    load: () => (loading ??= load()),
    turn: (yaw: number) => show(viewOf(yaw)),
    setOpen(next: boolean) {
      open = next;
      paint();
    },
  };
}
