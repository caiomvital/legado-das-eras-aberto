import * as THREE from "three";
import {
  type Building,
  type Prop,
  type Village,
} from "../../content/vila";
import { BUILDING_STYLES } from "../appearance";
import { canvasTexture, roofTexture } from "./textures";

const materials = new Map<number, THREE.MeshLambertMaterial>();

function mat(color: number): THREE.MeshLambertMaterial {
  let m = materials.get(color);
  if (!m) {
    m = new THREE.MeshLambertMaterial({ color, flatShading: true });
    materials.set(color, m);
  }
  return m;
}

function mesh(
  parent: THREE.Object3D,
  geometry: THREE.BufferGeometry,
  material: THREE.Material | number,
  x: number,
  y: number,
  z: number,
): THREE.Mesh {
  const m = new THREE.Mesh(geometry, typeof material === "number" ? mat(material) : material);
  m.position.set(x, y, z);
  m.castShadow = true;
  m.receiveShadow = true;
  parent.add(m);
  return m;
}

const box = (
  parent: THREE.Object3D,
  w: number,
  h: number,
  d: number,
  color: number,
  x: number,
  y: number,
  z: number,
) => mesh(parent, new THREE.BoxGeometry(w, h, d), color, x, y, z);

const cylinder = (
  parent: THREE.Object3D,
  top: number,
  bottom: number,
  h: number,
  color: number,
  x: number,
  y: number,
  z: number,
  sides = 8,
) => mesh(parent, new THREE.CylinderGeometry(top, bottom, h, sides), color, x, y, z);

const roofMap = { value: null as THREE.Texture | null };

/** Telhado de duas águas com cumeeira ao longo de x. */
function gableRoof(parent: THREE.Object3D, w: number, d: number, h: number, y: number, color: number, wall: number) {
  roofMap.value ??= roofTexture();
  const tiles = new THREE.MeshLambertMaterial({ color, map: roofMap.value, side: THREE.DoubleSide });
  const hw = w / 2 + 0.2;
  const hd = d / 2 + 0.25;
  const slope = (sign: 1 | -1) => {
    const g = new THREE.BufferGeometry();
    g.setAttribute(
      "position",
      new THREE.Float32BufferAttribute([-hw, 0, sign * hd, hw, 0, sign * hd, hw, h, 0, -hw, h, 0], 3),
    );
    g.setAttribute("uv", new THREE.Float32BufferAttribute([0, 0, w, 0, w, 2, 0, 2], 2));
    g.setIndex(sign > 0 ? [0, 1, 2, 0, 2, 3] : [0, 2, 1, 0, 3, 2]);
    g.computeVertexNormals();
    mesh(parent, g, tiles, 0, y, 0);
  };
  slope(1);
  slope(-1);
  for (const sx of [-w / 2, w / 2]) {
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute([sx, 0, d / 2, sx, 0, -d / 2, sx, h, 0], 3));
    g.computeVertexNormals();
    const gable = new THREE.MeshLambertMaterial({ color: wall, side: THREE.DoubleSide });
    mesh(parent, g, gable, 0, y, 0);
  }
  box(parent, w + 0.45, 0.14, 0.18, 0x5a3522, 0, y + h, 0);
}

function signTexture(id: Building["art"]): THREE.CanvasTexture {
  return canvasTexture(16, 16, (ctx) => {
    ctx.fillStyle = "#4a2c18";
    ctx.fillRect(0, 0, 16, 16);
    ctx.fillStyle = "#e9c46a";
    ctx.fillRect(1, 1, 14, 14);
    ctx.fillStyle = "#4a2c18";
    ctx.fillRect(2, 2, 12, 12);
    ctx.fillStyle = "#ffe8b0";
    if (id === "padaria") {
      ctx.fillRect(4, 6, 8, 5);
      ctx.fillRect(5, 5, 6, 1);
    } else if (id === "ferraria") {
      ctx.fillRect(4, 5, 8, 3);
      ctx.fillRect(7, 8, 2, 5);
    } else if (id === "estalagem") {
      ctx.fillRect(3, 9, 10, 2);
      ctx.fillRect(3, 6, 2, 6);
      ctx.fillRect(6, 7, 3, 2);
      ctx.fillRect(12, 9, 1, 3);
    } else {
      ctx.fillRect(5, 8, 6, 4);
      ctx.fillRect(6, 6, 4, 2);
      ctx.fillRect(7, 5, 2, 1);
    }
  });
}

function buildingModel(b: Building): THREE.Group {
  const { roof, floors } = BUILDING_STYLES[b.art];
  const group = new THREE.Group();
  group.name = b.id;
  const w = b.w - 0.3;
  const d = b.d - 0.3;
  const h = floors === 2 ? 2.5 : 1.55;
  const stone = b.id === "ferraria";
  const wall = stone ? 0xb9b2ae : 0xf2dfb8;
  const timber = 0x6e4326;
  box(group, w + 0.08, 0.3, d + 0.08, 0x8d8a93, 0, 0.15, 0);
  box(group, w, h, d, wall, 0, h / 2 + 0.1, 0);
  for (const sx of [-w / 2, w / 2]) {
    for (const sz of [-d / 2, d / 2]) box(group, 0.16, h, 0.16, timber, sx, h / 2 + 0.1, sz);
  }
  box(group, w + 0.06, 0.12, d + 0.06, timber, 0, h + 0.08, 0);
  if (floors === 2) box(group, w + 0.06, 0.12, d + 0.06, timber, 0, 1.35, 0);
  gableRoof(group, w, d, floors === 2 ? 1.5 : 1.2, h + 0.1, roof, wall);
  box(group, 0.4, 1.3, 0.4, 0x9a949c, -w / 4, h + 1.1, -d / 6);
  box(group, 0.52, 0.14, 0.52, 0x6f6a73, -w / 4, h + 1.8, -d / 6);

  // Porta e janelas nas duas faces visíveis na câmera inicial.
  const south = (x: number, y: number, ww: number, hh: number, color: number, out = 0.04) =>
    box(group, ww, hh, 0.08, color, x, y, d / 2 + out);
  const east = (z: number, y: number, ww: number, hh: number, color: number, out = 0.04) =>
    box(group, 0.08, hh, ww, color, w / 2 + out, y, z);
  const doorOffset = (b.door === "south" ? Math.floor(b.w / 2) + 0.5 - b.w / 2 : Math.floor(b.d / 2) + 0.5 - b.d / 2);
  const front = b.door === "south" ? south : east;
  front(doorOffset, 0.62, 0.78, 1.05, timber);
  front(doorOffset, 0.58, 0.6, 0.95, 0x9b5f32, 0.07);

  const window = (face: typeof south, offset: number, y: number) => {
    face(offset, y, 0.62, 0.55, timber);
    face(offset, y, 0.46, 0.4, 0xffd98a, 0.06);
    face(offset, y, 0.06, 0.4, timber, 0.08);
    face(offset, y - 0.36, 0.7, 0.14, 0x4f9a3b, 0.1);
  };
  const levels = floors === 2 ? [0.85, 1.95] : [0.9];
  for (const y of levels) {
    for (const offset of [-w / 3, w / 3]) {
      if (!(b.door === "south" && y < 1.4 && Math.abs(offset - doorOffset) < 0.75)) window(south, offset, y);
    }
    if (!(b.door === "east" && y < 1.4)) window(east, 0, y);
    else window(east, -d / 3, y);
  }

  const sign = new THREE.MeshLambertMaterial({ map: signTexture(b.art) });
  const signGeometry = new THREE.BoxGeometry(0.62, 0.62, 0.62);
  if (b.id === "padaria") {
    // Na lateral, para o toldo não encobrir a placa.
    const s = mesh(group, signGeometry, sign, w / 2 + 0.1, 1.3, d / 3);
    s.scale.x = 0.15;
  } else if (b.door === "south") {
    const s = mesh(group, signGeometry, sign, doorOffset + 0.85, 1.35, d / 2 + 0.22);
    s.scale.z = 0.15;
  } else {
    const s = mesh(group, signGeometry, sign, w / 2 + 0.22, 1.35, doorOffset + 0.75);
    s.scale.x = 0.15;
  }

  if (b.id === "padaria") {
    for (let n = 0; n < 6; n++) {
      const stripe = box(group, w / 6, 0.08, 0.7, n % 2 ? 0xfff3df : 0xe8742c, -w / 2 + (n + 0.5) * (w / 6), 1.42, d / 2 + 0.34);
      stripe.rotation.x = 0.35;
    }
  }
  if (b.id === "ferraria") {
    box(group, 0.7, 0.9, 0.12, 0x6f6a73, -w / 3, 0.55, d / 2 + 0.08);
    const fire = box(group, 0.42, 0.42, 0.06, 0xff8a1f, -w / 3, 0.45, d / 2 + 0.16);
    fire.material = new THREE.MeshBasicMaterial({ color: 0xff8a1f });
  }

  group.position.set(b.x + b.w / 2, 0, b.z + b.d / 2);
  return group;
}

function propModel(p: Prop): THREE.Group {
  const g = new THREE.Group();
  g.name = p.kind;
  g.position.set(p.x + p.w / 2, 0, p.z + p.d / 2);
  switch (p.kind) {
    case "well": {
      cylinder(g, 0.82, 0.9, 0.62, 0x9d98a4, 0, 0.31, 0, 12);
      cylinder(g, 0.58, 0.58, 0.04, 0x1d5f9c, 0, 0.64, 0, 12);
      for (const sx of [-0.72, 0.72]) box(g, 0.14, 1.7, 0.14, 0x6e4326, sx, 0.85, 0);
      box(g, 1.55, 0.12, 0.12, 0x6e4326, 0, 1.4, 0);
      box(g, 0.24, 0.26, 0.24, 0x8a5a30, 0, 1.0, 0);
      gableRoof(g, 1.5, 1.0, 0.55, 1.68, 0xc25a2c, 0x8a5a30);
      break;
    }
    case "stall": {
      box(g, 1.8, 0.55, 0.7, 0x9b5f32, 0, 0.35, 0);
      for (let n = 0; n < 8; n++) {
        const color = [0xd6362f, 0xffb02e, 0x66a832][n % 3]!;
        mesh(g, new THREE.SphereGeometry(0.13, 6, 5), color, -0.7 + n * 0.2, 0.72, n % 2 ? 0.14 : -0.1);
      }
      for (const sx of [-0.85, 0.85]) box(g, 0.09, 1.5, 0.09, 0x6e4326, sx, 0.75, -0.32);
      const cloth = box(g, 2.0, 0.08, 0.95, 0xf0dcae, 0, 1.55, -0.05);
      cloth.rotation.x = 0.22;
      break;
    }
    case "barrel":
      cylinder(g, 0.34, 0.34, 0.8, 0x9b5f32, 0, 0.4, 0, 10);
      cylinder(g, 0.36, 0.36, 0.08, 0x4b4750, 0, 0.62, 0, 10);
      cylinder(g, 0.36, 0.36, 0.08, 0x4b4750, 0, 0.18, 0, 10);
      break;
    case "crate":
      box(g, 0.72, 0.62, 0.72, 0xb07a40, 0, 0.31, 0);
      box(g, 0.42, 0.38, 0.42, 0xc08a4e, 0.08, 0.81, -0.05);
      break;
    case "bench":
      box(g, 0.95, 0.12, 0.38, 0x9b5f32, 0, 0.38, 0);
      box(g, 0.95, 0.34, 0.08, 0x9b5f32, 0, 0.65, -0.18);
      for (const sx of [-0.36, 0.36]) box(g, 0.1, 0.34, 0.3, 0x5a3522, sx, 0.17, 0);
      break;
    case "lamp":
      cylinder(g, 0.08, 0.14, 1.9, 0x4b4750, 0, 0.95, 0);
      box(g, 0.3, 0.34, 0.3, 0xffd56b, 0, 2.0, 0);
      cylinder(g, 0, 0.3, 0.22, 0x2f56a8, 0, 2.28, 0, 4);
      break;
    case "fence": {
      for (let i = 0; i <= p.w * 2; i++) box(g, 0.14, 0.7, 0.14, 0x8a5a30, -p.w / 2 + 0.1 + i * ((p.w - 0.2) / (p.w * 2)), 0.35, 0);
      box(g, p.w - 0.1, 0.1, 0.08, 0xa8713e, 0, 0.5, 0);
      box(g, p.w - 0.1, 0.1, 0.08, 0xa8713e, 0, 0.26, 0);
      break;
    }
    case "rock":
      mesh(g, new THREE.DodecahedronGeometry(0.52), 0x9d98a4, 0, 0.3, 0).scale.y = 0.75;
      break;
    case "wall":
      box(g, 1, 0.8, 1, 0x4d4a5c, 0, 0.4, 0);
      box(g, 1.02, 0.1, 1.02, 0x6d6980, 0, 0.82, 0);
      break;
    case "gate": {
      // Porta de pedra antiga com um brilho no meio.
      for (const x of [-1.2, 1.2]) box(g, 0.5, 1.9, 0.6, 0x77738a, x, 0.95, 0);
      box(g, 3, 0.45, 0.7, 0x8f8ba3, 0, 2.05, 0);
      box(g, 1.9, 1.75, 0.2, 0x23202e, 0, 0.88, -0.15);
      box(g, 0.2, 0.9, 0.06, 0x6fe0e8, 0, 0.9, -0.02);
      break;
    }
    case "mine": {
      // Morro de pedra com a boca escorada.
      for (const [x, y, z, r] of [[-1, 0.35, 0, 0.75], [1, 0.35, 0, 0.75], [0, 0.95, -0.15, 0.7], [-0.6, 0.8, -0.2, 0.5], [0.65, 0.8, -0.2, 0.5]] as const) {
        mesh(g, new THREE.DodecahedronGeometry(r), 0x8b8794, x, y, z).scale.y = 0.8;
      }
      box(g, 0.8, 0.85, 0.2, 0x2c2630, 0, 0.42, -0.5);
      for (const x of [-0.46, 0.46]) box(g, 0.14, 1, 0.16, 0x6e4326, x, 0.5, -0.56);
      box(g, 1.15, 0.14, 0.16, 0x6e4326, 0, 1.02, -0.56);
      break;
    }
    case "logs":
      // Só o suporte: as toras desenhadas vêm do estoque.
      for (const z of [-0.7, 0.7]) {
        box(g, 0.9, 0.12, 0.14, 0x5a3522, 0, 0.06, z);
        for (const x of [-0.46, 0.46]) box(g, 0.1, 0.6, 0.1, 0x6e4326, x, 0.3, z);
      }
      break;
    case "serraria": {
      box(g, 2.9, 0.2, 1.9, 0x8d8a93, 0, 0.1, 0);
      box(g, 2.7, 1.3, 0.16, 0xa8713e, 0, 0.85, -0.82);
      for (const x of [-1.32, 0, 1.32]) box(g, 0.14, 1.5, 0.14, 0x6e4326, x, 0.95, 0.78);
      box(g, 1.5, 0.16, 0.6, 0x9b5f32, 0, 0.75, 0.1);
      for (const x of [-0.6, 0.6]) box(g, 0.12, 0.5, 0.5, 0x5a3522, x, 0.45, 0.1);
      const blade = cylinder(g, 0.36, 0.36, 0.05, 0xd5dbe6, 0.1, 0.92, 0.1, 14);
      blade.rotation.x = Math.PI / 2;
      gableRoof(g, 2.8, 1.8, 0.8, 1.7, 0x7a5a3a, 0xa8713e);
      break;
    }
  }
  return g;
}

/** Pontes e estacas da clareira. */
function scenery(village: Village): THREE.Group {
  const group = new THREE.Group();
  for (const { x, z, w, d } of village.bridges ?? []) {
    const planks = Math.round((w + 1) / 0.373);
    for (let n = 0; n < planks; n++) {
      box(group, 0.33, 0.1, d + 0.1, n % 2 ? 0xb47c43 : 0xa46e39, x - 0.3 + n * 0.373, 0.02, z + d / 2);
    }
    for (const side of [z - 0.02, z + d + 0.02]) {
      for (let n = 0; n <= w + 1; n++) box(group, 0.16, 0.75, 0.16, 0x6e4326, x - 0.4 + (n * (w + 0.8)) / (w + 1), 0.38, side);
      box(group, w + 0.95, 0.12, 0.1, 0x8a5a30, x + w / 2, 0.68, side);
    }
  }

  const c = village.clearing;
  for (const [x, z] of [[c.x, c.z], [c.x + c.w, c.z], [c.x, c.z + c.d], [c.x + c.w, c.z + c.d]] as const) {
    box(group, 0.12, 0.6, 0.12, 0x8a5a30, x, 0.3, z);
    box(group, 0.34, 0.2, 0.05, 0xd6362f, x + 0.2, 0.5, z);
  }
  return group;
}

/** Paredes em lote: centenas de blocos em só duas chamadas de desenho. */
function walls(village: Village): THREE.Group {
  const group = new THREE.Group();
  const cells = village.props.filter((p) => p.kind === "wall");
  if (!cells.length) return group;
  const dummy = new THREE.Object3D();
  for (const [w, h, y, color] of [[1, 0.8, 0.4, 0x4d4a5c], [1.02, 0.1, 0.82, 0x6d6980]] as const) {
    const blocks = new THREE.InstancedMesh(new THREE.BoxGeometry(w, h, w), mat(color), cells.length);
    cells.forEach((p, i) => {
      dummy.position.set(p.x + 0.5, y, p.z + 0.5);
      dummy.updateMatrix();
      blocks.setMatrixAt(i, dummy.matrix);
    });
    blocks.receiveShadow = true;
    group.add(blocks);
  }
  return group;
}

export function villageModels(village: Village): THREE.Group {
  const root = new THREE.Group();
  for (const b of village.buildings) root.add(buildingModel(b));
  for (const p of village.props) if (p.kind !== "wall") root.add(propModel(p));
  root.add(walls(village));
  if (!village.dark) root.add(scenery(village));
  return root;
}
