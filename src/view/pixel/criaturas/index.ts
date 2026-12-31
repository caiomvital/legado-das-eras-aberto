/** Criaturas de campo: vinte corpos, com cor e tamanho trocados por espécie. */
import * as THREE from "three";
import type { Body, Creature } from "../../../content/criaturas";
import type { CharacterArt, Pose } from "../../assets";
import { BOTTOM, cellOf, drawCreature, paintCreature, type Frame } from "./desenho";
import { creaturePalette } from "./paletas";

type Size = Creature["size"];
const UPSCALE = 5;
/** Mesmo pixel do morador: 1,73 de altura em 35 linhas. */
const PIXEL = 1.73 / 35;
const SCALE: Record<Size, number> = { pequeno: 0.7, medio: 1, grande: 1.5 };

/** Criaturas iguais dividem as texturas; cada quadro é desenhado na primeira vez em que aparece. */
const made = new Map<string, THREE.CanvasTexture>();
function textureOf(body: Body, palette: string, frame: Frame, left: boolean): THREE.CanvasTexture {
  const key = `${body}|${palette}|${frame}|${left}`;
  let texture = made.get(key);
  if (!texture) {
    const { w, h } = cellOf(body);
    const canvas = Object.assign(document.createElement("canvas"), { width: w * UPSCALE, height: h * UPSCALE });
    drawCreature(canvas.getContext("2d")!, paintCreature(body, frame, left), creaturePalette(palette), UPSCALE);
    texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.generateMipmaps = false;
    texture.minFilter = THREE.LinearFilter;
    made.set(key, texture);
  }
  return texture;
}

export function frameOf(pose: Pick<Pose, "action" | "phase">): Frame {
  if (pose.action === "walk") return Math.floor(pose.phase * 2) % 2 ? "passo2" : "passo1";
  if (pose.action === "work") return Math.floor(pose.phase * 2.5) % 2 ? "bater" : "armar";
  return Math.floor(pose.phase * 1.6) % 2 ? "respirar" : "parado";
}

/** Figura para o mapa. A ação "work" é o ataque. */
export function creatureFigure(body: Body, palette: string, size: Size): CharacterArt {
  const { w, h } = cellOf(body);
  const first = textureOf(body, palette, "parado", false);
  const unit = PIXEL * SCALE[size];
  const sprite = (material: THREE.SpriteMaterialParameters, order: number) => {
    const made = new THREE.Sprite(new THREE.SpriteMaterial({ map: first, ...material }));
    made.center.set(0.5, BOTTOM / h);
    made.scale.set(w * unit, h * unit, 1);
    made.renderOrder = order;
    return made;
  };
  const object = sprite({ alphaTest: 0.5 }, 3);
  const ghost = sprite({ opacity: 0.45, transparent: true, depthWrite: false, depthFunc: THREE.GreaterDepth }, 2);
  let left = false;
  return {
    object,
    ghost,
    update(pose: Pose) {
      // Indo reto para cima ou para baixo, mantém o último lado.
      if (Math.abs(pose.right) > 0.2) left = pose.right < 0;
      const texture = textureOf(body, palette, frameOf(pose), left);
      object.material.map = texture;
      ghost.material.map = texture;
    },
  };
}

/** Parte da tela ocupada por cada tamanho no retrato. */
const PORTRAIT: Record<Size, number> = { pequeno: 0.6, medio: 0.8, grande: 1 };

/** Criatura parada, olhando para a direita, centrada e apoiada na base da tela recebida (que define a resolução). */
export function creaturePortrait(body: Body, palette: string, size: Size, canvas: HTMLCanvasElement): void {
  const ctx = canvas.getContext("2d")!;
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  const { w, h } = cellOf(body);
  // 32 é o lado dos originais: a escala é a mesma para todos os corpos.
  const scale = Math.max(1, Math.floor((Math.min(canvas.width, canvas.height) / 32) * PORTRAIT[size]));
  const x = Math.round((canvas.width - w * scale) / 2);
  drawCreature(ctx, paintCreature(body, "parado"), creaturePalette(palette), scale, x, canvas.height - h * scale);
}
