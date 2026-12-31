/** Gráficos provisórios originais, desenhados por código. */
import * as THREE from "three";
import type { Village } from "../../content/vila";
import { groundAt, sizeOf } from "../canvas";
import type { BaseAssets, CharacterArt, Environment, Pose } from "../assets";
import { previewArt, quarterArt, siteArt, stockArt } from "./works";
import { bagArt, questSign, wolfArt } from "./adventure";
import { LOOKS } from "../appearance";
import { villageModels } from "./models";
import { CHARACTER_HEIGHT, CHARACTER_WIDTH, characterTextures, type CharacterTextures, type Facing } from "./sprite";
import { canvasTexture, groundTexture, MARGIN, waterTexture } from "./textures";

/** Toda a água do mapa numa malha só, inclusive a que passa sob as pontes. */
function waterMesh(village: Village, map: THREE.Texture): THREE.Mesh | null {
  const positions: number[] = [], uvs: number[] = [];
  const size = sizeOf(village);
  for (let z = -MARGIN; z < size + MARGIN; z++) {
    for (let x = -MARGIN; x < size + MARGIN; x++) {
      const kind = groundAt(village, x, z);
      if (kind !== "water" && kind !== "bridge") continue;
      for (const [a, b] of [[0, 0], [0, 1], [1, 1], [0, 0], [1, 1], [1, 0]] as const) {
        positions.push(x + a, 0, z + b);
        uvs.push((x + a) / 2, -(z + b) / 2);
      }
    }
  }
  if (!positions.length) return null;
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
  geometry.computeVertexNormals();
  const mesh = new THREE.Mesh(geometry, new THREE.MeshLambertMaterial({ map }));
  mesh.position.y = 0.006;
  mesh.receiveShadow = true;
  return mesh;
}

function environment(village: Village): Environment {
  const object = new THREE.Group();
  const size = sizeOf(village);
  const ground = new THREE.Mesh(
    new THREE.PlaneGeometry(size + MARGIN * 2, size + MARGIN * 2),
    // Ao ar livre, quem pinta o chão é o conjunto em pixel.
    new THREE.MeshLambertMaterial(village.dark ? { map: groundTexture(village), color: 0x55526a } : {}),
  );
  ground.rotation.x = -Math.PI / 2;
  ground.position.set(size / 2, 0, size / 2);
  ground.receiveShadow = true;
  object.add(ground);

  const water = waterTexture();
  const river = village.dark ? null : waterMesh(village, water);
  if (river) object.add(river);
  object.add(villageModels(village));

  const bridges = village.bridges ?? [];
  return {
    object,
    update: (seconds) => {
      water.offset.y = (seconds * 0.25) % 1;
    },
    heightAt: (x, z) => (bridges.some((b) => x > b.x - 0.5 && x < b.x + b.w + 0.5 && z >= b.z && z <= b.z + b.d) ? 0.07 : 0),
  };
}

function character(id: string): CharacterArt {
  if (id === "lobo") return wolfArt();
  const look = LOOKS[id];
  if (!look) throw new Error(`Sem aparência para a pessoa "${id}".`);
  const normal = characterTextures(look);
  const loaded = new Map<string, CharacterTextures>();

  const make = (material: THREE.SpriteMaterialParameters, order: number) => {
    const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: normal.down[0]!, ...material }));
    sprite.center.set(0.5, 0.03);
    sprite.scale.set(CHARACTER_WIDTH, CHARACTER_HEIGHT, 1);
    sprite.renderOrder = order;
    return sprite;
  };
  const object = make({ alphaTest: 0.5 }, 3);
  const ghost = make({ opacity: 0.45, transparent: true, depthWrite: false, depthFunc: THREE.GreaterDepth }, 2);

  return {
    object,
    ghost,
    update(pose: Pose) {
      let facing: Facing;
      if (Math.abs(pose.right) > Math.abs(pose.up) * 1.1) facing = pose.right > 0 ? "right" : "left";
      else facing = pose.up > 0 ? "up" : "down";
      let frame = 0;
      if (pose.action === "walk") frame = [1, 0, 2, 0][Math.floor(pose.phase * 3.2) % 4]!;
      else if (pose.action === "work") frame = 3 + (Math.floor(pose.phase * 2.5) % 2);
      let set = normal;
      if (pose.carrying) {
        set = loaded.get(pose.carrying) ?? characterTextures(look, pose.carrying);
        loaded.set(pose.carrying, set);
      }
      const texture = set[facing][frame]!;
      object.material.map = texture;
      ghost.material.map = texture;
    },
  };
}

function flatRing(inner: number, outer: number, color: number): THREE.Mesh {
  const ring = new THREE.Mesh(
    new THREE.RingGeometry(inner, outer, 28),
    new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.9, depthWrite: false }),
  );
  ring.rotation.x = -Math.PI / 2;
  return ring;
}

function zzzTexture(): THREE.CanvasTexture {
  return canvasTexture(12, 12, (ctx) => {
    const z = (x: number, y: number, size: number) => {
      for (const [color, o] of [["#2b1b22", 1], ["#ffffff", 0]] as const) {
        ctx.fillStyle = color;
        ctx.fillRect(x + o, y + o, size, 1);
        ctx.fillRect(x + o, y + size - 1 + o, size, 1);
        for (let k = 0; k < size; k++) ctx.fillRect(x + size - 1 - k + o, y + k + o, 1, 1);
      }
    };
    z(0, 6, 5);
    z(6, 0, 5);
  });
}

function markerTexture(): THREE.CanvasTexture {
  return canvasTexture(12, 10, (ctx) => {
    for (let row = 0; row < 6; row++) {
      ctx.fillStyle = "#3a2410";
      ctx.fillRect(row, row + 1, 12 - row * 2, 2);
    }
    for (let row = 0; row < 5; row++) {
      ctx.fillStyle = "#ffd21f";
      ctx.fillRect(row + 1, row + 2, 10 - row * 2, 1);
    }
  });
}

export function provisionalAssets(): BaseAssets {
  let zzz: THREE.CanvasTexture | null = null;
  return {
    environment,
    models: villageModels,
    character,
    site: siteArt,
    stock: stockArt,
    preview: previewArt,
    quarter: quarterArt,
    questItem: () => bagArt(),
    questSign,
    selectionRing: () => flatRing(0.42, 0.56, 0xffffff),
    destination: () => flatRing(0.18, 0.3, 0xffe14d),
    selectionMarker() {
      const marker = new THREE.Sprite(
        new THREE.SpriteMaterial({ map: markerTexture(), depthTest: false, transparent: true }),
      );
      marker.scale.set(0.6, 0.5, 1);
      marker.center.set(0.5, 0);
      marker.renderOrder = 4;
      return marker;
    },
    restIcon() {
      zzz ??= zzzTexture();
      const icon = new THREE.Sprite(new THREE.SpriteMaterial({ map: zzz, transparent: true }));
      icon.scale.set(0.55, 0.55, 1);
      icon.center.set(0, 0);
      return icon;
    },
    color: (id) => LOOKS[id]?.tunic ?? "#888888",
  };
}
