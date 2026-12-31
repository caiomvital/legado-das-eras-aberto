/**
 * Moradores: o corpo que anda, aprovado por Caio, com as cabeças dos bonecos da imagem.
 * Cabelo, roupa, avental e chapéu ganham a cor de cada um. As costas da cabeça são provisórias.
 */
import * as THREE from "three";
import { LOOKS, type Look } from "../appearance";
import type { CharacterArt } from "../assets";
import { image, PIECES, PX, ready } from "./folha";
import peopleUrl from "./pessoas.png";
import people from "./pessoas.json";

const walk = new Image();
walk.src = peopleUrl;

type Body = "heroi" | "loiro" | "padeiro" | "ferreiro" | "moca" | "mulher";
const WOMEN = new Set(["rosa", "lia", "dora", "iara", "celina", "olivia", "marta", "nair", "gilda", "selma", "otilia", "dirce"]);
/** Para que lado o desenho olha. */
const LEFT = new Set<Body>(["padeiro", "moca", "mulher"]);
const odd = (id: string) => [...id].reduce((n, c) => n * 7 + c.charCodeAt(0), 0) % 2 === 1;

function bodyOf(id: string, look: Look): Body {
  if (id === "heroi") return "heroi";
  if (look.hat === "chef") return "padeiro";
  // Quem tem nome segue a terminação dele; os sem nome alternam.
  const woman = WOMEN.has(id) || (/\d$/.test(id) ? odd(id) : id.endsWith("a") && id !== "zeca" && id !== "r_zeca");
  if (woman) return look.apron ? "moca" : "mulher";
  return look.apron ? "ferreiro" : odd(id) ? "loiro" : "heroi";
}

type RGB = [number, number, number];
const rgb = (hex: string): RGB => [1, 3, 5].map((n) => parseInt(hex.slice(n, n + 2), 16)) as RGB;
function hsv([r, g, b]: RGB): RGB {
  const max = Math.max(r, g, b), d = max - Math.min(r, g, b);
  const h = !d ? 0 : max === r ? ((g - b) / d + 6) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return [h * 60, max ? d / max : 0, max / 255];
}
/** Pinta com a cor nova, mantendo o claro e escuro do desenho. */
const tint = (color: RGB, light: number): RGB => color.map((c) => Math.min(255, c * light + Math.max(0, light - 1) * 40)) as RGB;

/** Onde está o cabelo de cada figura, pela altura (0 no alto) e pela cor. */
const HAIR: Record<Body, (y: number, c: RGB) => boolean> = {
  heroi: (y, [h, s, v]) => y < 0.55 && h > 8 && h < 40 && s > 0.35 && v > 0.2 && v < 0.64,
  loiro: (y, [h, s, v]) => y < 0.5 && h > 33 && h < 58 && s > 0.4 && v > 0.35,
  padeiro: (y, [h, s, v]) => y > 0.24 && y < 0.55 && h > 5 && h < 40 && s > 0.3 && v > 0.15 && v < 0.55,
  ferreiro: (y, [, s, v]) => y < 0.5 && s < 0.35 && v > 0.13 && v < 0.5,
  moca: (y, [h, s, v]) => y < 0.6 && h > 5 && h < 40 && s > 0.35 && v > 0.2 && v < 0.66,
  mulher: (y, [h, s, v]) => y < 0.6 && h > 5 && h < 40 && s > 0.35 && v > 0.2 && v < 0.66,
};
const LOADS: Record<string, string> = { tora: "#8a5a2c", tabua: "#d8a860", trigo: "#f0c840", pao: "#e0903c", minerio: "#7a86a0", pedra: "#a8a4b0", ovo: "#fff0d8", peixe: "#7ab0c8", porta: "#a8622c", mesa: "#c8843c", cama: "#d8c8a8", ferramenta: "#b8c0d0", porco: "#f0a898", carne: "#d8584c", linguica: "#b8442c", couro: "#a86c3c", roupa: "#8a5430", carvao: "#34303c", ferro: "#8a94a8", espada: "#c8d0e0", cota: "#9aa4b8", uva: "#7a3a8a", vinho: "#5a1f3a", cavalo: "#a8683c" };

export interface Stance { back: boolean; left: boolean; /** Quadro da caminhada, de 0 a 7. */ frame: number; load?: string | null }

/** Parado, os dois pés estão no chão. */
export const REST = 4;

const [FRAME_W, FRAME_H] = people.frame as [number, number];
/** Folga acima do corpo, onde cabe a cabeça, e altura dos pés no quadro. */
const TOP = 38, WIDTH = FRAME_W, HEIGHT = TOP + FRAME_H;
const FEET = 6;

/** Trechos das folhas já lidos: ler pontos de uma imagem é caro, e todos partem dos mesmos. */
const crops = new Map<string, ImageData>();
const cropOf = (picture: HTMLImageElement, x: number, y: number, w: number, h: number): ImageData => {
  const key = `${picture === walk ? "p" : "f"}${x},${y},${w},${h}`;
  let crop = crops.get(key);
  if (!crop) {
    const pen = Object.assign(document.createElement("canvas"), { width: w, height: h }).getContext("2d", { willReadFrequently: true })!;
    pen.drawImage(picture, x, y, w, h, 0, 0, w, h);
    crops.set(key, (crop = pen.getImageData(0, 0, w, h)));
  }
  return crop;
};
const painted = (data: ImageData): HTMLCanvasElement => {
  const canvas = Object.assign(document.createElement("canvas"), { width: data.width, height: data.height });
  canvas.getContext("2d", { willReadFrequently: true })!.putImageData(data, 0, 0);
  return canvas;
};
const copyOf = (data: ImageData) => new ImageData(new Uint8ClampedArray(data.data), data.width, data.height);
/** Cabeças e corpos já vestidos, para montar com eles qualquer passo ou carga. */
const parts = new Map<string, HTMLCanvasElement>();
const part = (key: string, make: () => HTMLCanvasElement): HTMLCanvasElement => {
  let canvas = parts.get(key);
  if (!canvas) parts.set(key, (canvas = make()));
  return canvas;
};
const OUTLINE: RGB = [58, 26, 20], NAPE: RGB = [236, 160, 108];

/** A cabeça de frente ou de costas, com o cabelo e o chapéu de cada um. */
function head(body: Body, look: Look, back: boolean): HTMLCanvasElement {
  const p = PIECES[body]!, [u, v, w, h] = people.heads[body] as [number, number, number, number];
  const own = copyOf(cropOf(image, p.u, p.v, w, h)), d = own.data;
  const shape = cropOf(walk, u, v + (back ? 40 : 0), w, h).data;
  const solid = (x: number, y: number) => x >= 0 && y >= 0 && x < w && y < h && shape[(y * w + x) * 4 + 3]! > 0;
  const hair = rgb(look.hair), hat = look.hatColor && look.hat !== "chef" ? rgb(look.hatColor) : null;
  const brim = look.hat === "faixa" ? [0.2, 0.29] : look.hat === "boina" ? [0, 0.24] : [0, 0.27];
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const n = (y * w + x) * 4, high = y / p.h;
    if (!solid(x, y)) {
      d[n + 3] = 0;
      continue;
    }
    const inside = solid(x - 2, y) && solid(x + 2, y) && solid(x, y - 2);
    const c: RGB = [d[n]!, d[n + 1]!, d[n + 2]!], tone = hsv(c), kind = shape[n]!, light = shape[n + 1]!;
    let next: RGB | null = null;
    if (hat && high >= brim[0]! && high < brim[1]! && inside) next = tint(hat, 1.15 - (high / brim[1]!) * 0.35 - (x / w) * 0.2);
    // O chapéu do padeiro já vem no desenho e serve dos dois lados.
    else if (body === "padeiro" && high < 0.28) next = null;
    else if (back) next = kind === 1 ? tint(hair, light / 160) : kind === 2 ? tint(NAPE, light / 255) : OUTLINE;
    else if (HAIR[body](high, tone)) next = tint(hair, tone[2] / (body === "loiro" ? 0.85 : body === "ferreiro" ? 0.28 : 0.45));
    if (next) d.set(next, n);
    d[n + 3] = 255;
  }
  return painted(own);
}

/** O corpo naquele quadro da caminhada, vestido. */
function figure(look: Look, woman: boolean, back: boolean, frame: number): HTMLCanvasElement {
  const row = back ? 2 : 0;
  const own = copyOf(cropOf(walk, frame * FRAME_W, row * FRAME_H, FRAME_W, FRAME_H)), d = own.data;
  const mask = cropOf(walk, frame * FRAME_W, (row + 1) * FRAME_H, FRAME_W, FRAME_H).data;
  const tunic = rgb(look.tunic), pants = woman ? tint(tunic, 0.78) : rgb(look.pants);
  const apron = look.apron ? rgb(look.apron) : null;
  for (let n = 0; n < d.length; n += 4) {
    if (!mask[n + 3]) continue;
    const kind = mask[n]!, low = Math.floor(n / 4 / FRAME_W) > FRAME_H * 0.42;
    const color = kind === 4 ? apron ?? (low ? pants : tunic) : kind === 1 ? tunic : kind === 2 ? pants : BOOTS;
    d.set(tint(color, mask[n + 1]! / 160), n);
  }
  return painted(own);
}
const BOOTS = rgb("#6a3c24");

/** Desenha a pessoa em um quadro próprio; só depois de `ready`. */
export function drawPerson(id: string, look: Look, stance: Stance): HTMLCanvasElement {
  const body = bodyOf(id, look), woman = WOMEN.has(id) || body === "moca" || body === "mulher";
  const canvas = Object.assign(document.createElement("canvas"), { width: WIDTH, height: HEIGHT });
  const ctx = canvas.getContext("2d", { willReadFrequently: true })!, dress = `${body}${JSON.stringify(look)}${stance.back}`;
  // As folhas olham para a esquerda; do outro lado, tudo é espelhado junto.
  if (!stance.left) {
    ctx.translate(WIDTH, 0);
    ctx.scale(-1, 1);
  }
  ctx.drawImage(part(`${dress}${woman}${stance.frame}`, () => figure(look, woman, stance.back, stance.frame)), 0, TOP);
  const [x, chin] = people.at[stance.back ? "NO" : "SO"][stance.frame] as [number, number];
  if (look.scarf && !stance.back) {
    ctx.fillStyle = look.scarf;
    ctx.fillRect(x - 5, TOP + chin, 11, 3);
  }
  const top = part(dress, () => head(body, look, stance.back)), flip = !LEFT.has(body);
  ctx.save();
  ctx.translate(x, TOP + chin - top.height + 1);
  if (flip) ctx.scale(-1, 1);
  ctx.drawImage(top, -Math.round(top.width / 2), 0);
  ctx.restore();
  if (stance.load) {
    const w = 25, left = x - 12, y = TOP + chin + (stance.back ? 2 : 7);
    ctx.fillStyle = "#2a1620";
    ctx.fillRect(left - 1, y - 1, w + 2, 13);
    ctx.fillStyle = LOADS[stance.load] ?? "#a8682f";
    ctx.fillRect(left, y, w, 11);
    ctx.fillStyle = "rgba(255,255,255,.3)";
    ctx.fillRect(left, y, w, 3);
    ctx.fillStyle = "rgba(40,16,20,.28)";
    ctx.fillRect(left, y + 8, w, 3);
  }
  return canvas;
}

const blank = new THREE.DataTexture(new Uint8Array(4), 1, 1);
blank.needsUpdate = true;
let loaded = false;
void Promise.all([ready, walk.decode()]).then(() => (loaded = true));

/** Tempo de desenho gasto no quadro atual: figuras novas entram aos poucos, sem travar o jogo. */
const budget = { at: -1, spent: 0 };
const LIMIT = 2;

export function person(id: string): CharacterArt {
  let last: THREE.Texture | null = null;
  const made = new Map<string, THREE.CanvasTexture>();
  const textureOf = (stance: Stance): THREE.Texture => {
    if (!loaded) return blank;
    const look = LOOKS[id] ?? LOOKS["heroi"]!;
    const key = JSON.stringify([stance, look]);
    let texture = made.get(key);
    if (!texture) {
      const now = performance.now();
      if (now - budget.at > 12) Object.assign(budget, { at: now, spent: 0 });
      // Sem tempo neste quadro, a pessoa mantém a pose por mais um instante.
      if (last && budget.spent > LIMIT) return last;
      texture = new THREE.CanvasTexture(drawPerson(id, look, stance));
      texture.colorSpace = THREE.SRGBColorSpace;
      made.set(key, texture);
      budget.spent += performance.now() - now;
    }
    return (last = texture);
  };
  const make = (material: THREE.SpriteMaterialParameters, order: number) => {
    const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: blank, ...material }));
    sprite.renderOrder = order;
    return sprite;
  };
  const object = make({ alphaTest: 0.5 }, 3);
  const ghost = make({ opacity: 0.45, transparent: true, depthWrite: false, depthFunc: THREE.GreaterDepth }, 2);
  let left = false;
  return {
    object, ghost,
    update(pose) {
      if (Math.abs(pose.right) > 0.2) left = pose.right < 0;
      // Uma passada completa a cada duas células.
      const beat = pose.action === "work" ? (Math.floor(pose.phase * 2.5) % 2) * 2 : 0;
      const frame = pose.action === "walk" ? Math.floor(pose.phase * 4) % 8 : REST;
      const texture = textureOf({ back: pose.up > 0.2, left, frame, load: pose.carrying });
      const size = texture.image as { width: number; height: number };
      for (const sprite of [object, ghost]) {
        sprite.material.map = texture;
        if (texture === blank) continue;
        sprite.scale.set(size.width / PX, size.height / PX, 1);
        sprite.center.set(0.5, FEET / size.height);
        // No trabalho, inclina-se a cada golpe.
        sprite.material.rotation = pose.action === "work" && beat === 2 ? (left ? 0.1 : -0.1) : 0;
      }
    },
  };
}

/** O rosto para a ficha: cabeça e ombros, em tamanho inteiro de pixel. */
export function drawFace(id: string, canvas: HTMLCanvasElement): boolean {
  if (!walk.complete || !walk.naturalWidth || !image.complete || !image.naturalWidth) return false;
  const [x, chin] = people.at.SO[REST] as [number, number], size = 44;
  const ctx = canvas.getContext("2d")!;
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(drawPerson(id, LOOKS[id] ?? LOOKS["heroi"]!, { back: false, left: true, frame: REST }), x - size / 2, TOP + chin - size + 9, size, size, 0, 0, canvas.width, canvas.height);
  return true;
}
