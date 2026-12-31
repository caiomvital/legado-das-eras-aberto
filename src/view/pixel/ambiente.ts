/**
 * A vila vista de fora: o que cada loja está passando e os sinais de quem mora ali.
 * É só desenho. Nada daqui bloqueia caminho nem entra no salvamento.
 */
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { seeded, TOWN_AT, type Village } from "../../content/vila";
import type { Lot, ShopLook } from "../assets";
import { groundAt, MARGIN, pixelTexture, sizeOf } from "../canvas";

const INK = 0x2a1620;

/** Junta caixas numa malha só: muitos enfeites custam dois desenhos. */
class Pile {
  private readonly solids: THREE.BufferGeometry[] = [];
  private readonly edges: THREE.BufferGeometry[] = [];

  add(geometry: THREE.BufferGeometry, color: THREE.ColorRepresentation, x: number, y: number, z: number, turn = 0): this {
    geometry.rotateY(turn).translate(x, y, z);
    const solid = geometry.index ? geometry.toNonIndexed() : geometry;
    const normal = solid.getAttribute("normal");
    const colors = new Float32Array(normal.count * 3);
    const base = new THREE.Color(color);
    for (let n = 0; n < normal.count; n++) {
      // As faces laterais escurecem um pouco, para o volume aparecer sem luz.
      const shade = normal.getY(n) > 0.5 ? 1 : Math.abs(normal.getX(n)) > 0.7 ? 0.78 : 0.88;
      colors.set([base.r * shade, base.g * shade, base.b * shade], n * 3);
    }
    solid.setAttribute("color", new THREE.BufferAttribute(colors, 3));
    this.solids.push(solid);
    this.edges.push(new THREE.EdgesGeometry(geometry, 30));
    return this;
  }

  box(w: number, h: number, d: number, color: THREE.ColorRepresentation, x: number, y: number, z: number, turn = 0): this {
    return this.add(new THREE.BoxGeometry(w, h, d), color, x, y, z, turn);
  }

  drum(r: number, h: number, color: THREE.ColorRepresentation, x: number, y: number, z: number): this {
    return this.add(new THREE.CylinderGeometry(r, r, h, 9), color, x, y, z);
  }

  build(): THREE.Group {
    const group = new THREE.Group();
    const mesh = new THREE.Mesh(mergeGeometries(this.solids), new THREE.MeshBasicMaterial({ vertexColors: true }));
    mesh.castShadow = true;
    group.add(mesh, new THREE.LineSegments(mergeGeometries(this.edges), new THREE.LineBasicMaterial({ color: INK })));
    return group;
  }
}

/** Desenho por letras: cada letra é uma cor da paleta e o ponto é transparente. */
function drawing(rows: string[], palette: Record<string, string>): THREE.CanvasTexture {
  return pixelTexture(rows[0]!.length * 4, rows.length * 4, (ctx) => {
    rows.forEach((row, y) => [...row].forEach((c, x) => {
      const color = palette[c];
      if (!color) return;
      ctx.fillStyle = color;
      ctx.fillRect(x * 4, y * 4, 4, 4);
    }));
  });
}

const PALETTE = { k: "#2a1620", b: "#b4702e", l: "#e0a050", y: "#f8d048", w: "#ffffff", g: "#8a8296", s: "#d8d4e0", r: "#e8483c", o: "#f08a2c" };
/** O que falta, em 9 x 7. Um item sem desenho mostra só a exclamação. */
const LACKS: Record<string, string[]> = {
  tora: [".........", ".kkkkkkk.", "kbbbbbklk", "kbbbbklyk", "kbbbbbklk", ".kkkkkkk.", "........."],
  trigo: ["..y.y.y..", ".yyyyyyy.", "..y.y.y..", ".yyyyyyy.", "...lll...", "..kkkkk..", "...lll..."],
  pao: [".........", "..kkkkk..", ".klllllk.", "klbllbllk", "kllllllbk", ".kkkkkkk.", "........."],
  minerio: ["...kkk...", "..kgggk..", ".kggoggk.", "kgogggggk", "kggggoggk", ".kkkkkkk.", "........."],
  ovo: ["...kkk...", "..kwwwk..", ".kwwwwsk.", ".kwwwwsk.", ".kwwwssk.", "..kssk...", "...kk...."],
  peixe: [".........", "..kkkk..k", ".kggsskkk", "kwkgsssgk", ".kggsskkk", "..kkkk..k", "........."],
  ferramenta: [".kkkkkk..", "kssssssk.", ".kkksskk.", "...kbk...", "...kbk...", "...kbk...", "...kkk..."],
  moedas: ["..kkkkk..", ".kyyyyyk.", "kyywwyyyk", "kyywyyyyk", "kyyyyyyyk", ".kyyyyyk.", "..kkkkk.."],
};
const DOUBT = ["....r....", "....r....", "....r....", "....r....", ".........", "....r....", "........."];

function balloon(lack: string): THREE.CanvasTexture {
  const inner = LACKS[lack] ?? DOUBT;
  const W = 15, H = 15;
  const rows = Array.from({ length: H }, (_, y) => Array.from({ length: W }, (_, x) => {
    if (y < 12) {
      const corner = (x === 0 || x === W - 1) && (y === 0 || y === 11);
      if (corner) return ".";
      if (x === 0 || x === W - 1 || y === 0 || y === 11) return "k";
      const c = inner[y - 2]?.[x - 3];
      return c && c !== "." ? c : "w";
    }
    const half = 14 - y;
    const off = Math.abs(x - 7);
    return off > half ? "." : off === half ? "k" : "w";
  }).join(""));
  return drawing(rows, PALETTE);
}

const SMOKE = ["..www...", ".wwwwww.", "wwwwwwws", "wwwwwwss", ".wwwwss.", "..sss..."];
const HEN = {
  stand: ["......r..", ".....www.", "w....wkwo", "ww..wwww.", ".wwwwwww.", ".wwswwww.", "..wwwww..", "...o.o..."],
  peck: [".........", ".........", "w........", "ww..www..", ".wwwwwww.", ".wwswwwwr", "..wwwwkw.", "...o.o.oo"],
};

/** Recorte virado para a câmera. */
function cutout(map: THREE.Texture, w: number, h: number): THREE.Sprite {
  const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map, alphaTest: 0.5 }));
  sprite.scale.set(w, h, 1);
  sprite.center.set(0.5, 0);
  return sprite;
}

export interface Chimney { x: number; y: number; z: number }

/** Fumaça de quem está produzindo e balão do que falta a quem parou. */
export function shopSigns(shops: Record<string, { top: Chimney; chimney?: Chimney }>) {
  const object = new THREE.Group();
  const smoke = drawing(SMOKE, { w: "#ffffff", s: "#d8d4e0" });
  const faces = new Map<string, THREE.CanvasTexture>();
  const signs = Object.entries(shops).map(([id, at]) => {
    const material = new THREE.SpriteMaterial({ transparent: true, depthTest: false });
    const lack = new THREE.Sprite(material);
    lack.scale.set(1.15, 1.15, 1);
    lack.center.set(0.5, 0);
    lack.renderOrder = 4;
    lack.visible = false;
    const puffs = at.chimney ? [0, 1, 2, 3].map(() => {
      const puff = new THREE.Sprite(new THREE.SpriteMaterial({ map: smoke, transparent: true, depthWrite: false }));
      puff.visible = false;
      return puff;
    }) : [];
    object.add(lack, ...puffs);
    return { id, ...at, lack, material, puffs };
  });
  return {
    object,
    update(looks: ShopLook[], seconds: number) {
      for (const sign of signs) {
        const look = looks.find((l) => l.id === sign.id);
        const lack = look?.open ? look.lack : null;
        sign.lack.visible = !!lack;
        if (lack) {
          let map = faces.get(lack);
          if (!map) faces.set(lack, (map = balloon(lack)));
          if (sign.material.map !== map) {
            sign.material.map = map;
            sign.material.needsUpdate = true;
          }
          sign.lack.position.set(sign.top.x, sign.top.y + 0.15 + Math.abs(Math.sin(seconds * 2)) * 0.12, sign.top.z);
        }
        sign.puffs.forEach((puff, n) => {
          puff.visible = !!look?.working;
          if (!puff.visible || !sign.chimney) return;
          const age = (seconds * 0.35 + n / sign.puffs.length) % 1;
          puff.position.set(sign.chimney.x + age * 0.7, sign.chimney.y + age * 1.9, sign.chimney.z - age * 0.3);
          puff.scale.set(0.45 + age * 0.75, 0.36 + age * 0.55, 1);
          puff.material.opacity = 0.95 * (1 - age);
        });
      }
    },
  };
}

interface Decor { object: THREE.Object3D; area: Lot }

function flowers(pile: Pile, x: number, z: number, length: number, along: "x" | "z") {
  const colors = [0xff5a7a, 0xffd83a, 0xffffff, 0xb070e8];
  const at = (n: number): [number, number] => (along === "x" ? [x + n, z] : [x, z + n]);
  pile.box(along === "x" ? length : 0.22, 0.14, along === "x" ? 0.22 : length, 0x7a4a28, x, 0.07, z);
  for (let n = 0; n * 0.2 < length - 0.1; n++) {
    const [fx, fz] = at(-length / 2 + 0.12 + n * 0.2);
    pile.box(0.12, 0.14, 0.12, 0x3f9a3a, fx, 0.2, fz).box(0.12, 0.1, 0.12, colors[n % 4]!, fx, 0.32, fz);
  }
}

/** Enfeites da Vila do Cedro, junto às paredes ou em cantos sem passagem. */
function homely(): Decor[] {
  const list: Decor[] = [];
  const put = (area: Lot, draw: (p: Pile) => void) => {
    const pile = new Pile();
    draw(pile);
    list.push({ object: pile.build(), area });
  };

  // Padaria: sacos de farinha na lateral, balcão de pães e o cesto onde a fornada fica.
  put({ x: 20, z: 8, w: 1, d: 2 }, (p) => {
    for (const [x, y, z] of [[20.12, 0.24, 8.5], [20.12, 0.24, 8.95], [20.15, 0.66, 8.72]] as const) {
      p.box(0.4, 0.46, 0.38, 0xf4ead0, x, y, z).box(0.2, 0.1, 0.18, 0xb4702e, x, y + 0.28, z);
    }
  });
  put({ x: 19, z: 11, w: 1, d: 1 }, (p) => {
    p.box(0.98, 0.1, 0.42, 0xb4702e, 19.5, 0.05, 11.45);
    p.box(0.98, 0.24, 0.05, 0xe0a050, 19.5, 0.12, 11.68).box(0.98, 0.24, 0.05, 0xc8843c, 19.5, 0.12, 11.22);
  });
  put({ x: 15, z: 8, w: 1, d: 3 }, (p) => flowers(p, 15.9, 9.7, 1.5, "z"));

  // Estalagem: floreiras e uma mesa com canecas.
  put({ x: 8, z: 10, w: 1, d: 1 }, (p) => {
    p.box(0.62, 0.08, 0.36, 0xc8843c, 8.55, 0.46, 10.16).box(0.1, 0.42, 0.26, 0x8a4e28, 8.55, 0.21, 10.16);
    for (const x of [8.4, 8.68]) p.box(0.12, 0.16, 0.12, 0xffd860, x, 0.58, 10.16).box(0.13, 0.05, 0.13, 0xffffff, x, 0.68, 10.16);
  });
  put({ x: 12, z: 10, w: 1, d: 1 }, (p) => flowers(p, 12.3, 10.06, 1.1, "x"));

  // Ferraria: bigorna no toco, tina de água e ferramentas encostadas.
  put({ x: 6, z: 14, w: 3, d: 1 }, (p) => {
    p.drum(0.24, 0.34, 0x9a6535, 7.6, 0.17, 14.45).box(0.5, 0.16, 0.2, 0x5a5668, 7.6, 0.44, 14.45).box(0.22, 0.1, 0.18, 0x7a7688, 7.6, 0.56, 14.45);
    p.box(0.7, 0.34, 0.36, 0x8a4e28, 8.45, 0.17, 14.2).box(0.58, 0.04, 0.26, 0x38a0ec, 8.45, 0.35, 14.2);
    for (const x of [6.3, 6.5, 6.7]) p.box(0.05, 0.75, 0.05, 0x9a6535, x, 0.38, 13.96).box(0.16, 0.14, 0.08, 0x9a96a8, x, 0.76, 13.96);
  });

  // Casa: varal, horta e flores.
  put({ x: 10, z: 25, w: 3, d: 1 }, (p) => {
    for (const x of [10.2, 12.8]) p.box(0.1, 1.25, 0.1, 0x8a4e28, x, 0.62, 25.6);
    p.box(2.6, 0.03, 0.03, 0xf4ead0, 11.5, 1.16, 25.6);
    const cloth: [number, number, number, number][] = [[10.6, 0.36, 0.5, 0xe8483c], [11.15, 0.42, 0.62, 0xffffff], [11.75, 0.34, 0.46, 0x4474d8], [12.3, 0.4, 0.58, 0xffd860]];
    for (const [x, w, h, color] of cloth) p.box(w, h, 0.05, color, x, 1.15 - h / 2, 25.6);
  });
  put({ x: 8, z: 22, w: 2, d: 3 }, (p) => {
    for (const x of [8.5, 9.1]) {
      p.box(0.44, 0.08, 2.3, 0x80542c, x, 0.04, 23.5);
      for (let n = 0; n < 6; n++) p.box(0.24, 0.18, 0.22, n % 2 ? 0x7ac840 : 0x3f9a3a, x, 0.16, 22.6 + n * 0.36).box(0.1, 0.08, 0.1, x < 9 ? 0xff8a3a : 0xc8f080, x, 0.28, 22.6 + n * 0.36);
    }
  });
  put({ x: 13, z: 22, w: 1, d: 1 }, (p) => flowers(p, 13.06, 22.45, 0.7, "z"));

  // Carroça encostada ao lado da estalagem.
  put({ x: 7, z: 7, w: 1, d: 2 }, (p) => {
    p.box(0.62, 0.12, 1.3, 0xb4702e, 7.45, 0.42, 8.2);
    for (const x of [7.12, 7.78]) p.box(0.06, 0.26, 1.3, 0xe0a050, x, 0.58, 8.2);
    for (const x of [7.05, 7.85]) p.add(new THREE.CylinderGeometry(0.3, 0.3, 0.08, 10).rotateZ(Math.PI / 2), 0x6a3a20, x, 0.3, 8.3);
    for (const z of [7.9, 8.4]) p.box(0.44, 0.3, 0.4, 0xf8d048, 7.45, 0.62, z);
  });
  return list;
}

/** Galinhas que ciscam em volta da casa. O caminho sai do relógio do jogo e para na pausa. */
function hens() {
  const object = new THREE.Group();
  const colors = [{ w: "#ffffff", s: "#d8d4e0" }, { w: "#c8783c", s: "#8a4e28" }, { w: "#ffe8b8", s: "#d8b070" }];
  const birds = colors.map((tone, n) => {
    const maps = [HEN.stand, HEN.peck].map((rows) => {
      const right = drawing(rows, { ...tone, r: "#e8483c", o: "#f08a2c", k: "#2a1620" });
      const left = drawing(rows.map((row) => [...row].reverse().join("")), { ...tone, r: "#e8483c", o: "#f08a2c", k: "#2a1620" });
      return { right, left };
    });
    const sprite = cutout(maps[0]!.right, 0.56, 0.5);
    object.add(sprite);
    return { sprite, maps, n };
  });
  const random = seeded(91);
  const stops = Array.from({ length: 12 }, () => ({ x: 8.4 + random() * 1.4, z: 25.3 + random() * 2.2 }));
  return {
    object,
    update(seconds: number) {
      for (const { sprite, maps, n } of birds) {
        const time = seconds / 3.5 + n * 0.37;
        const step = Math.floor(time);
        const from = stops[(step + n * 4) % stops.length]!, to = stops[(step + 1 + n * 4) % stops.length]!;
        // Anda na primeira parte do trecho e cisca no resto.
        const walk = Math.min(1, (time - step) / 0.4);
        const pecking = walk === 1 && Math.floor(seconds * 2.5 + n) % 3 !== 0;
        const { right, left } = maps[pecking ? 1 : 0]!;
        sprite.material.map = to.x - from.x - (to.z - from.z) >= 0 ? right : left;
        sprite.position.set(from.x + (to.x - from.x) * walk, walk < 1 ? Math.abs(Math.sin(seconds * 14)) * 0.05 : 0, from.z + (to.z - from.z) * walk);
      }
    },
  };
}

/** Margens irregulares: grama que avança sobre a água, juncos e pedras soltas. */
export function banks(village: Village): THREE.Group {
  const group = new THREE.Group();
  const random = seeded(57);
  const lumps: { x: number; z: number; r: number }[] = [];
  const reeds: { x: number; z: number; h: number }[] = [];
  const stones: { x: number; z: number; r: number }[] = [];
  const size = sizeOf(village);
  const wet = (i: number, j: number) => ["water", "bridge"].includes(groundAt(village, i, j));
  const bridged = (i: number, j: number) => village.bridges?.some((b) => i >= b.x - 2 && i < b.x + b.w + 2 && j >= b.z - 1 && j <= b.z + b.d);
  for (let j = -MARGIN; j < size + MARGIN; j++) {
    for (let i = -MARGIN; i < size + MARGIN; i++) {
      if (!wet(i, j) || bridged(i, j)) continue;
      for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
        if (wet(i + di, j + dj)) continue;
        for (let n = 0; n < 2; n++) {
          const along = (n + random()) / 2, inward = random() * 0.22 - 0.08;
          const at = di ? { x: i + (di > 0 ? 1 - inward : inward), z: j + along } : { x: i + along, z: j + (dj > 0 ? 1 - inward : inward) };
          lumps.push({ ...at, r: 0.2 + random() * 0.24 });
          if (random() < 0.3) for (let k = 0; k < 3; k++) reeds.push({ x: at.x - di * random() * 0.3 + (dj ? random() * 0.3 : 0), z: at.z - dj * random() * 0.3 + (di ? random() * 0.3 : 0), h: 0.35 + random() * 0.4 });
          else if (random() < 0.14) stones.push({ x: at.x - di * 0.25, z: at.z - dj * 0.25, r: 0.12 + random() * 0.14 });
        }
      }
    }
  }
  const dummy = new THREE.Object3D();
  const scatter = <T>(geometry: THREE.BufferGeometry, color: number, list: T[], place: (item: T, o: THREE.Object3D) => void) => {
    const mesh = new THREE.InstancedMesh(geometry, new THREE.MeshBasicMaterial({ color }), list.length);
    mesh.frustumCulled = false;
    list.forEach((item, n) => {
      dummy.position.set(0, 0, 0);
      dummy.scale.setScalar(1);
      place(item, dummy);
      dummy.updateMatrix();
      mesh.setMatrixAt(n, dummy.matrix);
    });
    group.add(mesh);
  };
  const disc = new THREE.CircleGeometry(1, 8).rotateX(-Math.PI / 2);
  scatter(disc, 0x2f8a38, lumps, (l, o) => (o.position.set(l.x, 0.012, l.z), o.scale.setScalar(l.r + 0.07)));
  scatter(disc, 0x5cc84a, lumps, (l, o) => (o.position.set(l.x, 0.018, l.z), o.scale.setScalar(l.r)));
  const stem = new THREE.BoxGeometry(0.05, 1, 0.05).translate(0, 0.5, 0);
  scatter(stem, 0x2f8a38, reeds, (r, o) => (o.position.set(r.x, 0, r.z), o.scale.set(1, r.h, 1)));
  scatter(new THREE.BoxGeometry(0.1, 0.18, 0.1), 0x8a4e28, reeds, (r, o) => o.position.set(r.x, r.h, r.z));
  scatter(new THREE.DodecahedronGeometry(1), 0xb0a8b8, stones, (s, o) => (o.position.set(s.x, 0.04, s.z), o.scale.set(s.r, s.r * 0.7, s.r)));
  return group;
}

/** O morro de pedra em degraus: quanto mais longe da borda, mais alto. */
export function hill(village: Village): THREE.Group {
  const group = new THREE.Group();
  const size = sizeOf(village);
  const rock = (i: number, j: number) => i >= 0 && j >= 0 && i < size && j < size && village.ground[j * size + i] === "rock";
  const tall = (i: number, j: number) => {
    let ring = 1;
    while (ring < 7 && [-ring, 0, ring].every((a) => [-ring, 0, ring].every((b) => rock(i + a, j + b) || i + a >= size || j + b < 0))) ring++;
    return 1.1 * Math.ceil(ring / 2);
  };
  const cells: { x: number; z: number; h: number }[] = [];
  for (let j = 0; j < size; j++) for (let i = 0; i < size; i++) if (rock(i, j)) cells.push({ x: i, z: j, h: tall(i, j) });
  if (!cells.length) return group;
  const random = seeded(77);
  const dummy = new THREE.Object3D();
  const color = new THREE.Color();
  // Encosta escura e topo claro com grama rala.
  for (const top of [false, true]) {
    const blocks = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshLambertMaterial(), cells.length);
    cells.forEach(({ x, z, h }, n) => {
      dummy.position.set(x + 0.5, top ? h + 0.04 : h / 2, z + 0.5);
      dummy.scale.set(1, top ? 0.1 : h, 1);
      dummy.updateMatrix();
      blocks.setMatrixAt(n, dummy.matrix);
      blocks.setColorAt(n, color.set(top ? (random() < 0.3 ? "#8cc85a" : "#c8b8a4") : ["#94806e", "#8a7666", "#9e8a78"][Math.floor(random() * 3)]!));
    });
    blocks.castShadow = blocks.receiveShadow = true;
    blocks.frustumCulled = false;
    group.add(blocks);
  }
  return group;
}

const overlaps = (a: Lot, b: Lot) => a.x < b.x + b.w && b.x < a.x + a.w && a.z < b.z + b.d && b.z < a.z + a.d;

/** Enfeites e bichos da vila; o que ficar sob uma obra some. */
export function villageLife(village: Village) {
  const object = new THREE.Group();
  if (!village.buildings.length) return { object, update: () => {} };
  // Os enfeites são desenhados a partir do canto do núcleo.
  object.position.set(TOWN_AT.x, 0, TOWN_AT.z);
  const decor = homely();
  const birds = hens();
  object.add(birds.object, ...decor.map((d) => d.object));
  return {
    object,
    update(all: Lot[], seconds: number) {
      const lots = all.map((lot) => ({ ...lot, x: lot.x - TOWN_AT.x, z: lot.z - TOWN_AT.z }));
      for (const d of decor) d.object.visible = !lots.some((lot) => overlaps(d.area, lot));
      birds.object.visible = !lots.some((lot) => overlaps({ x: 8, z: 25, w: 2, d: 3 }, lot));
      birds.update(seconds);
    },
  };
}

const FLOAT = [".rr.", "rrrr", "rrrr", "wwww", "wwww", ".ww."];
const WATER_Y = 0.02;

/** Vara, linha e boia de quem está pescando; a água treme em volta. */
export function fishingLine() {
  const object = new THREE.Group();
  object.visible = false;
  const stick = (color: string) => {
    const line = new THREE.Line(new THREE.BufferGeometry().setAttribute("position", new THREE.BufferAttribute(new Float32Array(6), 3)), new THREE.LineBasicMaterial({ color }));
    line.frustumCulled = false;
    return line;
  };
  const rod = stick("#6a4028"), thread = stick("#ffffff");
  const float = cutout(drawing(FLOAT, PALETTE), 0.26, 0.36);
  const rings = [0, 0.5].map((phase) => {
    const ring = new THREE.Mesh(new THREE.RingGeometry(0.82, 1, 12).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: "#d8f0ff", transparent: true, depthWrite: false }));
    return { ring, phase };
  });
  object.add(rod, thread, float, ...rings.map((r) => r.ring));
  const set = (line: THREE.Line, a: THREE.Vector3, b: THREE.Vector3) => {
    const at = line.geometry.getAttribute("position") as THREE.BufferAttribute;
    at.setXYZ(0, a.x, a.y, a.z);
    at.setXYZ(1, b.x, b.y, b.z);
    at.needsUpdate = true;
  };
  return {
    object,
    update(cast: ShopLook["cast"], seconds: number) {
      object.visible = !!cast;
      if (!cast) return;
      const { from, to } = cast;
      const long = Math.hypot(to.x - from.x, to.z - from.z) || 1;
      const reach = (d: number, y: number) => new THREE.Vector3(from.x + ((to.x - from.x) / long) * d, y, from.z + ((to.z - from.z) / long) * d);
      // De vez em quando o peixe belisca.
      const bite = seconds % 7 > 6.2 ? Math.sin(seconds * 30) * 0.05 - 0.06 : 0;
      const bob = WATER_Y + Math.sin(seconds * 2.4) * 0.03 + bite;
      const tip = reach(1.1, 1.35);
      set(rod, reach(0.25, 0.55), tip);
      set(thread, tip, reach(long, bob + 0.3));
      float.position.set(to.x, bob, to.z);
      for (const { ring, phase } of rings) {
        const age = (seconds * 0.5 + phase) % 1;
        ring.position.set(to.x, WATER_Y + 0.01, to.z);
        ring.scale.setScalar(0.12 + age * 0.45);
        ring.material.opacity = 0.8 * (1 - age);
      }
    },
  };
}
