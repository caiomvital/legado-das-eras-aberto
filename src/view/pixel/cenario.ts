/**
 * Cenário em pixel: chão de cores vivas, árvores redondas e as construções. É o par do
 * morador: estrutura de Ragnarok, com mundo 3D, e o charme de Kairosoft.
 */
import * as THREE from "three";
import { RELIEFS, type ShadowShape } from "./construcoes-relevo";
import { reliefBuilding } from "./relevo";
import { seeded, type Ground, type Village } from "../../content/vila";
import type { BaseAssets, Environment } from "../assets";
import { canvasTexture, groundAt, MARGIN, pixelTexture, sizeOf } from "../canvas";
import { fishingLine, banks, hill, shopSigns, villageLife } from "./ambiente";
import { buildingTop, pixelBuilding, pixelSawmill, sawBlade } from "./construcoes";

/** Árvore em pixel: copa em bolas com contorno escuro e luz no alto à esquerda. */
function treeTexture(kind: number): THREE.CanvasTexture {
  const W = 32, H = 40;
  const tones = [["#1f7a33", "#35a83c", "#6fd04a"], ["#2a8a2a", "#52b832", "#9ade45"], ["#14603f", "#1f8a52", "#45b86a"]][kind]!;
  const balls = kind === 2
    ? [[16, 9, 6], [16, 17, 9], [16, 25, 11]]
    : [[16, 12, 10], [9, 20, 8], [23, 20, 8], [16, 23, 9]];
  return pixelTexture(W * 4, H * 4, (ctx) => {
    const inside = (x: number, y: number, grow: number) => balls.some(([cx, cy, r]) => (x - cx!) ** 2 + (y - cy!) ** 2 <= (r! + grow) ** 2);
    const dot = (x: number, y: number, color: string) => {
      ctx.fillStyle = color;
      ctx.fillRect(x * 4, y * 4, 4, 4);
    };
    for (let y = 30; y < 39; y++) for (let x = 13; x < 19; x++) dot(x, y, x === 13 || x === 18 || y === 38 ? "#2a1620" : x < 16 ? "#a8682f" : "#7a4422");
    const random = seeded(40 + kind);
    for (let y = 0; y < H; y++) {
      for (let x = 0; x < W; x++) {
        if (inside(x, y, 0)) {
          const light = balls.some(([cx, cy, r]) => (x - cx! + r! * 0.35) ** 2 + (y - cy! + r! * 0.4) ** 2 <= (r! * 0.45) ** 2);
          const low = !inside(x + 2, y + 3, 0);
          dot(x, y, light ? tones[2]! : low ? tones[0]! : tones[1]!);
          if (!light && !low && random() < 0.08) dot(x, y, tones[2]!);
        } else if (inside(x, y, 1.3)) dot(x, y, "#123a20");
      }
    }
  });
}

/** Árvores como recortes que encaram a câmera, instanciadas por tipo. */
export function forest(village: Pick<Village, "trees" | "ground" | "groves">, grows: (i: number, j: number) => boolean = () => true) {
  const group = new THREE.Group();
  const random = seeded(23);
  const size = sizeOf(village);
  const spots = [...village.trees, ...(village.groves ?? [])].map((t) => ({ x: t.x + 0.5, z: t.z + 0.5, kind: t.variant % 3 }));
  for (let j = -MARGIN; j < size + MARGIN; j++) {
    for (let i = -MARGIN; i < size + MARGIN; i++) {
      if ((i >= 0 && j >= 0 && i < size && j < size) || !grows(i, j)) continue;
      if (random() < 0.42) spots.push({ x: i + 0.3 + random() * 0.4, z: j + 0.3 + random() * 0.4, kind: Math.floor(random() * 3) });
    }
  }
  /** Mudas plantadas: enquanto crescem aparecem pequenas, em vez do toco. */
  const young = new Set((village.groves ?? []).map((t) => `${t.x},${t.z}`));
  /** Árvores derrubadas, por célula: no lugar delas fica o toco. */
  let felled = new Set<string>();
  /** Sem árvore nem toco. */
  let gone = new Set<string>();
  const down = (spot: { x: number; z: number }) => {
    const key = `${Math.floor(spot.x)},${Math.floor(spot.z)}`;
    return felled.has(key) || gone.has(key);
  };
  const grown = (spot: { x: number; z: number }) => {
    const key = `${Math.floor(spot.x)},${Math.floor(spot.z)}`;
    return !down(spot) ? 1 : young.has(key) && !gone.has(key) ? 0.4 : 0;
  };
  const redraw: (() => void)[] = [];
  const shade = blobs(spots.map((s) => ({ x: s.x, z: s.z, r: 0.62 })));
  const stumps = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.2, 0.24, 0.26, 7), new THREE.MeshLambertMaterial({ color: 0xc08a4c }), Math.max(1, village.trees.length + (village.groves?.length ?? 0)));
  stumps.count = 0;
  stumps.frustumCulled = false;
  group.add(shade, stumps);
  const plane = new THREE.PlaneGeometry(1.7, 2.1);
  plane.translate(0, 1.02, 0);
  const dummy = new THREE.Object3D();
  const turned = new THREE.Quaternion(Number.NaN);
  for (let kind = 0; kind < 3; kind++) {
    const own = spots.filter((s) => s.kind === kind);
    if (!own.length) continue;
    const trees = new THREE.InstancedMesh(plane, new THREE.MeshBasicMaterial({ map: treeTexture(kind), alphaTest: 0.5 }), own.length);
    trees.frustumCulled = false;
    const sizes = own.map(() => 0.85 + random() * 0.3);
    const facing = turned.clone();
    redraw.push(() => facing.copy(turned));
    const yawOnly = new THREE.Euler(0, 0, 0, "YXZ");
    trees.onBeforeRender = (_r, _s, camera) => {
      if (facing.equals(camera.quaternion)) return;
      facing.copy(camera.quaternion);
      yawOnly.setFromQuaternion(camera.quaternion, "YXZ");
      own.forEach((spot, i) => {
        dummy.position.set(spot.x, 0, spot.z);
        dummy.rotation.set(0, yawOnly.y, 0);
        dummy.scale.setScalar(grown(spot) * sizes[i]!);
        dummy.updateMatrix();
        trees.setMatrixAt(i, dummy.matrix);
      });
      trees.instanceMatrix.needsUpdate = true;
    };
    own.forEach((spot, i) => {
      dummy.position.set(spot.x, 0, spot.z);
      dummy.scale.setScalar(sizes[i]!);
      dummy.updateMatrix();
      trees.setMatrixAt(i, dummy.matrix);
    });
    group.add(trees);
  }
  return {
    object: group,
    /** Derruba e levanta árvores conforme a simulação. */
    setFelled(cells: string[], vanished: string[] = []) {
      const same = (now: string[], before: Set<string>) => now.length === before.size && now.every((c) => before.has(c));
      if (same(cells, felled) && same(vanished, gone)) return;
      felled = new Set(cells);
      gone = new Set(vanished);
      for (const again of redraw) again();
      dummy.rotation.set(0, 0, 0);
      spots.forEach((s, n) => {
        dummy.position.set(s.x, 0.022, s.z);
        dummy.scale.set(0.62 * grown(s), 1, 0.62 * 0.72 * grown(s));
        dummy.updateMatrix();
        shade.setMatrixAt(n, dummy.matrix);
      });
      shade.instanceMatrix.needsUpdate = true;
      dummy.rotation.set(0, 0, 0);
      dummy.scale.setScalar(1);
      stumps.count = 0;
      for (const cell of cells) {
        if (young.has(cell)) continue;
        const [i, j] = cell.split(",").map(Number) as [number, number];
        dummy.position.set(i + 0.5, 0.13, j + 0.5);
        dummy.updateMatrix();
        stumps.setMatrixAt(stumps.count++, dummy.matrix);
      }
      stumps.instanceMatrix.needsUpdate = true;
    },
  };
}

/** Sombras ovais no chão, sob o que é desenhado como recorte. */
export function blobs(spots: { x: number; z: number; r: number }[]): THREE.InstancedMesh {
  const mesh = new THREE.InstancedMesh(
    new THREE.CircleGeometry(1, 12).rotateX(-Math.PI / 2),
    new THREE.MeshBasicMaterial({ color: 0x12381c, transparent: true, opacity: 0.32, depthWrite: false }),
    Math.max(1, spots.length),
  );
  mesh.count = spots.length;
  mesh.frustumCulled = false;
  const dummy = new THREE.Object3D();
  spots.forEach((s, n) => {
    dummy.position.set(s.x, 0.022, s.z);
    dummy.scale.set(s.r, 1, s.r * 0.72);
    dummy.updateMatrix();
    mesh.setMatrixAt(n, dummy.matrix);
  });
  return mesh;
}

/** Chão de cores vivas, com tufos na grama e beirada escura nos caminhos. */
export function ground(village: Pick<Village, "ground">, around?: (i: number, j: number) => Ground): THREE.CanvasTexture {
  const size = sizeOf(village);
  const cells = size + MARGIN * 2;
  const PX = 16;
  const random = seeded(17);
  const kindAt = (i: number, j: number) => (around && (i < 0 || j < 0 || i >= size || j >= size) ? around(i, j) : groundAt(village, i, j));
  const colors: Record<string, [string, string, string]> = {
    grass: ["#5cc84a", "#72d852", "#46b446"],
    road: ["#f2c878", "#fbdc98", "#dcae62"],
    plaza: ["#ecd29a", "#f8e4b4", "#d4b676"],
    clearing: ["#c8b46a", "#d8c880", "#b09c54"],
    field: ["#a06c38", "#b88248", "#80542c"],
    water: ["#38a0ec", "#70c4f8", "#2a84d0"],
    bridge: ["#38a0ec", "#70c4f8", "#2a84d0"],
    sand: ["#f0d890", "#fcecb4", "#d8bc70"],
    stone: ["#b0aabc", "#c8c2d2", "#948ea4"],
    snow: ["#eef4fc", "#ffffff", "#ccdcf0"],
    ice: ["#a8dcf4", "#dcf6ff", "#84c4e4"],
    mud: ["#7c6c44", "#94845a", "#625432"],
    rock: ["#a08e7e", "#b8a896", "#84746a"],
    dune: ["#f4d084", "#fce4a8", "#dcb060"],
    carpet: ["#bc3a4a", "#d45868", "#982a3c"],
  };
  const soft = (k: string) => ["road", "plaza", "clearing", "field", "stone"].includes(k);
  return canvasTexture(cells * PX, cells * PX, (ctx) => {
    for (let row = 0; row < cells; row++) {
      for (let col = 0; col < cells; col++) {
        const i = col - MARGIN, j = row - MARGIN, kind = kindAt(i, j);
        const [base, light, dark] = colors[kind]!;
        const x = col * PX, y = row * PX;
        ctx.fillStyle = base;
        ctx.fillRect(x, y, PX, PX);
        for (let n = 0; n < 6; n++) {
          const px = x + 1 + Math.floor(random() * 12), py = y + 1 + Math.floor(random() * 12);
          ctx.fillStyle = random() < 0.5 ? light : dark;
          if (kind === "grass") {
            ctx.fillRect(px, py, 1, 2);
            ctx.fillRect(px + 1, py + 1, 1, 2);
            ctx.fillRect(px + 2, py, 1, 2);
          } else ctx.fillRect(px, py, 2, 2);
        }
        if (kind === "field") {
          for (let a = 2; a < PX; a += 5) {
            ctx.fillStyle = "#f0c840";
            ctx.fillRect(x + a, y, 2, PX);
            ctx.fillStyle = "#ffe878";
            for (let b = 1; b < PX; b += 4) ctx.fillRect(x + a - 1, y + b, 4, 2);
          }
        }
        if (kind === "grass") {
          if (random() < 0.12) {
            const fx = x + 3 + Math.floor(random() * 9), fy = y + 3 + Math.floor(random() * 9);
            ctx.fillStyle = ["#ffffff", "#ffd83a", "#ff8ab8"][Math.floor(random() * 3)]!;
            ctx.fillRect(fx, fy - 1, 2, 4);
            ctx.fillRect(fx - 1, fy, 4, 2);
          }
        }
      }
    }
    // Beiradas orgânicas: tufos de grama avançam sobre o que encosta nela, com contorno escuro.
    const tufts: { x: number; y: number; r: number }[] = [];
    for (let row = 0; row < cells; row++) {
      for (let col = 0; col < cells; col++) {
        const i = col - MARGIN, j = row - MARGIN;
        if (!soft(kindAt(i, j))) continue;
        const beside = ([[1, 0], [0, 1], [-1, 0], [0, -1]] as const).map(([a, b]) => ({ a, b, green: kindAt(i + a, j + b) === "grass" }));
        const cx = (col + 0.5) * PX, cy = (row + 0.5) * PX, half = PX / 2;
        beside.forEach(({ a, b, green }, n) => {
          if (!green) return;
          for (let k = 0; k < 4; k++) {
            const along = (k + random()) * (PX / 4) - half, r = 1.5 + random() * 2.6;
            tufts.push({ x: cx + a * (half + 0.5) + (b ? along : 0), y: cy + b * (half + 0.5) + (a ? along : 0), r });
          }
          // Quina virada para a grama: arredonda.
          const next = beside[(n + 1) % 4]!;
          if (next.green) tufts.push({ x: cx + (a + next.a) * (half - 0.5), y: cy + (b + next.b) * (half - 0.5), r: 5.5 });
        });
      }
    }
    for (const [color, grow] of [["#2f8a38", 1.1], ["#5cc84a", 0]] as const) {
      ctx.fillStyle = color;
      for (const t of tufts) {
        const r = t.r + grow;
        // Em quadradinhos, para continuar pixel.
        for (let y = Math.floor(-r); y <= r; y++) {
          const half = Math.floor(Math.sqrt(Math.max(0, r * r - y * y)));
          if (half > 0) ctx.fillRect(Math.round(t.x) - half, Math.round(t.y) + y, half * 2, 1);
        }
      }
    }
  });
}

/** Volumes invisíveis que só fazem sombra: a construção em relevo é uma casca, vista de um lado. */
function shadowOf(shape: ShadowShape): THREE.Group {
  const group = new THREE.Group();
  const [w, h, d] = shape.paredes, [rw, rd] = shape.telhado, rise = shape.topo - shape.beiral;
  const walls = new THREE.BoxGeometry(w, h, d);
  walls.translate(0, h / 2, 0);
  const [along, across] = shape.cumeeira === "x" ? [rw, rd] : [rd, rw];
  const slope = new THREE.Shape([new THREE.Vector2(-across / 2, 0), new THREE.Vector2(across / 2, 0), new THREE.Vector2(0, rise)]);
  const roof = new THREE.ExtrudeGeometry(slope, { depth: along, bevelEnabled: false });
  roof.translate(0, shape.beiral, -along / 2);
  if (shape.cumeeira === "x") roof.rotateY(Math.PI / 2);
  const unseen = new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false });
  for (const geometry of [walls, roof]) {
    const mesh = new THREE.Mesh(geometry, unseen);
    mesh.castShadow = true;
    group.add(mesh);
  }
  return group;
}

type Top = { top: { x: number; y: number; z: number }; chimney?: { x: number; y: number; z: number } };

/** A construção feita no Blender no lugar da antiga, que continua guardada para comparar. */
function reliefSwap(id: string, at: { x: number; z: number }, old: THREE.Object3D, top: Top) {
  const spec = RELIEFS[id];
  if (!spec) return null;
  const relief = reliefBuilding(spec);
  const object = new THREE.Group();
  object.name = `${id}-relevo`;
  object.position.set(at.x, 0, at.z);
  object.visible = false;
  object.add(relief.object, shadowOf(spec.shadow));
  relief.object.visible = true;
  let blade: THREE.Object3D | null = null;
  if (spec.saw) {
    blade = sawBlade(spec.saw.radius);
    blade.position.set(...spec.saw.center);
    object.add(blade);
  }
  const before = { top: { ...top.top }, chimney: top.chimney && { ...top.chimney } };
  let on = false;
  const apply = () => {
    const swap = on && relief.ready;
    object.visible = swap;
    old.visible = !swap;
    top.top.y = swap ? spec.sign : before.top.y;
    if (top.chimney && spec.chimney) {
      const [x, y, z] = spec.chimney;
      Object.assign(top.chimney, swap ? { x: at.x + x, y, z: at.z + z } : before.chimney);
    }
  };
  return {
    id, object, blade,
    /** Até onde o clique alcança: o alto do telhado. */
    height: spec.shadow.topo,
    turn: relief.turn,
    setOpen: relief.setOpen,
    set(next: boolean) {
      on = next;
      apply();
      if (on) void relief.load().then(apply);
    },
  };
}

export function scenery(base: BaseAssets, village: Village): Environment {
  const result = base.environment(village);
  if (village.dark) return result;
  const floor = result.object.children[0] as THREE.Mesh<THREE.BufferGeometry, THREE.MeshLambertMaterial>;
  const painted = ground(village);
  floor.material.map = painted;
  floor.material.needsUpdate = true;
  const trees = forest(village, (i, j) => [-1, 0, 1].every((a) => [-1, 0, 1].every((b) => groundAt(village, i + a, j + b) === "grass")));
  result.object.add(trees.object, hill(village), banks(village));
  const houses = new Map<string, ReturnType<typeof pixelBuilding>>();
  for (const building of village.buildings) {
    const old = result.object.getObjectByName(building.id);
    if (!old) continue;
    old.visible = false;
    const house = pixelBuilding(building);
    houses.set(building.id, house);
    result.object.add(house.object);
  }
  const sawmill = village.props.find((p) => p.kind === "serraria");
  const shed = result.object.getObjectByName("serraria");
  const blades: THREE.Object3D[] = [];
  let mill: THREE.Object3D | undefined;
  if (sawmill && shed) {
    shed.visible = false;
    mill = pixelSawmill(sawmill);
    blades.push(mill.getObjectByName("serra")!);
    result.object.add(mill);
  }
  if (!village.buildings.length) {
    return {
      ...result, setFelled: trees.setFelled,
      setGround(next) {
        floor.material.map?.dispose();
        floor.material.map = ground({ ground: next });
        floor.material.needsUpdate = true;
      },
    };
  }
  const tops: Record<string, Top> = Object.fromEntries(village.buildings.map((b) => [b.id, buildingTop(b)]));
  if (sawmill) tops["serraria"] = { top: { x: sawmill.x + sawmill.w / 2, y: 2.7, z: sawmill.z + sawmill.d / 2 } };
  const lots = [...village.buildings.map((b) => ({ ...b, old: houses.get(b.id)?.object })), ...(sawmill ? [{ ...sawmill, id: "serraria", old: mill }] : [])];
  const reliefs = lots.flatMap((lot) => (lot.old && reliefSwap(lot.id, { x: lot.x + lot.w / 2, z: lot.z + lot.d / 2 }, lot.old, tops[lot.id]!)) || []);
  for (const relief of reliefs) {
    result.object.add(relief.object);
    if (relief.blade) blades.push(relief.blade);
  }
  const signs = shopSigns(tops);
  const life = villageLife(village);
  const line = fishingLine();
  result.object.add(signs.object, life.object, line.object);
  return {
    ...result,
    setFelled: trees.setFelled,
    turn(yaw) {
      for (const relief of reliefs) relief.turn(yaw);
    },
    setRelief(on) {
      for (const relief of reliefs) relief.set(on);
      return on ? Object.fromEntries(reliefs.map((relief) => [relief.id, relief.height])) : {};
    },
    live(shops, lots, seconds) {
      signs.update(shops, seconds);
      life.update(lots, seconds);
      line.update(shops.find((s) => s.cast)?.cast, seconds);
      for (const shop of shops) {
        houses.get(shop.id)?.setOpen(shop.open);
        reliefs.find((r) => r.id === shop.id)?.setOpen(shop.open);
      }
      // A casa não é loja: fecha as venezianas quando a vila toda se recolhe.
      if (shops.length) reliefs.find((r) => r.id === "casa")?.setOpen(shops.some((s) => s.open));
      if (shops.some((s) => s.id === "serraria" && s.working)) for (const blade of blades) blade.rotation.y = seconds * 9;
    },
  };
}
