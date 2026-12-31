/** Lobo, sacola e sinais de pedido dos gráficos provisórios. */
import * as THREE from "three";
import type { CharacterArt, Pose } from "../assets";
import { canvasTexture } from "./textures";

function pixelSprite(texture: THREE.Texture, width: number, height: number, extra: THREE.SpriteMaterialParameters = {}) {
  const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: texture, alphaTest: 0.5, ...extra }));
  sprite.center.set(0.5, 0.03);
  sprite.scale.set(width, height, 1);
  return sprite;
}

function wolfTexture(left: boolean, frame: number): THREE.CanvasTexture {
  const texture = canvasTexture(28, 20, (ctx) => {
    if (left) {
      ctx.translate(28, 0);
      ctx.scale(-1, 1);
    }
    const box = (x: number, y: number, w: number, h: number, fill: string) => {
      ctx.fillStyle = "#2b1b22";
      ctx.fillRect(x - 1, y - 1, w + 2, h + 2);
      ctx.fillStyle = fill;
      ctx.fillRect(x, y, w, h);
    };
    box(2, 6, 4, 3, "#565b6b"); // cauda
    for (const [x, lift] of [[6, frame], [9, 0], [16, 0], [19, frame]] as const) box(x, 14, 2, 5 - lift, "#565b6b");
    box(5, 8, 17, 6, "#7b8194");
    box(17, 4, 8, 8, "#8b91a4"); // cabeça
    box(24, 8, 3, 3, "#8b91a4"); // focinho
    box(18, 1, 2, 3, "#565b6b");
    box(22, 1, 2, 3, "#565b6b");
    ctx.fillStyle = "#ffcf2e";
    ctx.fillRect(22, 6, 2, 2);
    ctx.fillStyle = "#c9cede";
    ctx.fillRect(8, 12, 10, 2);
  });
  texture.minFilter = THREE.NearestFilter;
  texture.generateMipmaps = false;
  return texture;
}

export function wolfArt(): CharacterArt {
  const textures = [false, true].map((left) => [0, 1].map((frame) => wolfTexture(left, frame)));
  const object = pixelSprite(textures[0]![0]!, 1.75, 1.25);
  const ghost = pixelSprite(textures[0]![0]!, 1.75, 1.25, {
    opacity: 0.55, alphaTest: 0.1, transparent: true, depthWrite: false, depthFunc: THREE.GreaterDepth,
  });
  return {
    object,
    ghost,
    update(pose: Pose) {
      // Parado, o lobo balança de leve para chamar atenção.
      const frame = Math.floor(pose.phase * (pose.action === "walk" ? 3 : 1.2)) % 2;
      object.material.map = ghost.material.map = textures[pose.right < 0 ? 1 : 0]![frame]!;
    },
  };
}

export function bagArt(): THREE.Object3D {
  const texture = canvasTexture(12, 12, (ctx) => {
    ctx.fillStyle = "#2b1b22";
    ctx.fillRect(1, 3, 10, 9);
    ctx.fillRect(3, 0, 6, 4);
    ctx.fillStyle = "#c78a3f";
    ctx.fillRect(2, 4, 8, 7);
    ctx.fillRect(4, 1, 4, 3);
    ctx.fillStyle = "#fbe2a8";
    ctx.fillRect(2, 4, 8, 2);
    ctx.fillRect(5, 7, 2, 2);
  });
  return pixelSprite(texture, 0.75, 0.75);
}

export function questSign(kind: "pedido" | "entrega"): THREE.Object3D {
  const texture = canvasTexture(9, 12, (ctx) => {
    ctx.fillStyle = "#2b1b22";
    ctx.fillRect(0, 0, 9, 12);
    ctx.fillStyle = "#ffd21f";
    ctx.fillRect(1, 1, 7, 10);
    ctx.fillStyle = "#2b1b22";
    if (kind === "pedido") {
      ctx.fillRect(4, 2, 1, 5);
    } else {
      ctx.fillRect(3, 2, 3, 1);
      ctx.fillRect(6, 3, 1, 2);
      ctx.fillRect(4, 5, 2, 1);
      ctx.fillRect(4, 6, 1, 1);
    }
    ctx.fillRect(4, 8, 1, 2);
  });
  const sign = pixelSprite(texture, 0.45, 0.6, { depthTest: false, transparent: true });
  sign.renderOrder = 4;
  return sign;
}
