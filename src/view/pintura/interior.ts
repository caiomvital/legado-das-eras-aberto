/** A sala em que o herói entra: assoalho, duas paredes ao fundo, móveis e as portas dos quartos. Desenho provisório, feito por código. */
import * as THREE from "three";
import type { Interior } from "../../content/interiores";
import type { InteriorArt } from "../assets";
import { anvil, barrel, box, logs, oven, rack, shelf, skin, table } from "./comodo";

const TALL = 2.1;

export function interiorScene(plan: Interior, restIcon: () => THREE.Object3D): InteriorArt {
  const object = new THREE.Group(), { x, z, w, d } = plan, { planks, plaster } = skin();
  const plane = (map: THREE.Texture, a: number, b: number, tint: number) => {
    const t = map.clone();
    t.repeat.set(a, b);
    return new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: t, color: tint }));
  };
  const deck = plane(planks, w / 2, d / 2, 0xffffff);
  deck.scale.set(w, d, 1);
  deck.rotation.x = -Math.PI / 2;
  deck.position.set(x + w / 2, 0, z + d / 2);
  const back = plane(plaster, w / 2, 1, 0xffffff);
  back.scale.set(w, TALL, 1);
  back.position.set(x + w / 2, TALL / 2, z);
  const side = plane(plaster, d / 2, 1, 0xd8ccc4);
  side.scale.set(d, TALL, 1);
  side.rotation.y = Math.PI / 2;
  side.position.set(x, TALL / 2, z + d / 2);
  object.add(deck, back, side);
  // Topo das paredes do fundo e rodapé das duas da frente, com o vão da porta.
  box(object, x + w / 2, TALL, z, w + 0.2, 0.12, 0.2, 0x6a3f20);
  box(object, x, TALL, z + d / 2, 0.2, 0.12, d + 0.2, 0x6a3f20);
  box(object, x + w, 0, z + d / 2, 0.16, 0.22, d, 0x7a4a24);
  const gap = 0.7, left = plan.door.x - gap - x, right = x + w - plan.door.x - gap;
  box(object, x + left / 2, 0, z + d, left, 0.22, 0.16, 0x7a4a24);
  box(object, x + w - right / 2, 0, z + d, right, 0.22, 0.16, 0x7a4a24);
  box(object, plan.door.x, 0.005, z + d - 0.3, 1.2, 0.02, 0.5, 0x8a3a34);

  const panes: THREE.MeshBasicMaterial[] = [];
  const pane = (at: [number, number, number]) => {
    const frame = new THREE.Mesh(new THREE.PlaneGeometry(1.1, 0.9), new THREE.MeshBasicMaterial({ color: 0x6a3f20 }));
    const glass = new THREE.MeshBasicMaterial({ color: 0x9ad4ec }), pieces = [-0.24, 0.24].map((k) => {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(0.42, 0.7), glass);
      m.position.set(k, 0, 0.01);
      return m;
    });
    frame.add(...pieces);
    frame.position.set(...at);
    frame.rotation.y = Math.PI / 2;
    panes.push(glass);
    object.add(frame);
  };
  pane([x + 0.02, 1.25, z + 3.4]);
  if (d > 6) pane([x + 0.02, 1.25, z + 6]);

  const glow = new THREE.MeshBasicMaterial({ color: 0xffb03a });
  const flames: THREE.Mesh[] = [];
  for (const f of plan.furniture) {
    const cx = f.x + f.w / 2, cz = f.z + f.d / 2;
    if (f.kind === "forno" || f.kind === "forja") oven(object, cx, cz);
    else if (f.kind === "bigorna") anvil(object, cx, cz);
    else if (f.kind === "armas") rack(0x9aa0b4)(object, cx, f.z + 0.12);
    else if (f.kind === "lenha") logs(object, cx, cz);
    else if (f.kind === "bancada") table(0xc89a60, 0xe0b060)(object, cx, cz);
    else if (f.kind === "lareira") {
      box(object, cx, 0, cz - 0.1, 0.95, 1.5, 0.7, 0x8d7d76);
      box(object, cx, 0.1, cz + 0.26, 0.6, 0.6, 0.04, 0x2a1620);
      const flame = new THREE.Mesh(new THREE.PlaneGeometry(0.36, 0.4), glow);
      flame.position.set(cx, 0.32, cz + 0.3);
      flames.push(flame);
      object.add(flame);
    } else if (f.kind === "prateleira") shelf(plan.id === "padaria" ? 0xe0a04a : 0xb06a5a)(object, cx, f.z + 0.25);
    else if (f.kind === "barril") barrel(object, cx, cz);
    else if (f.kind === "tapete") {
      box(object, cx, 0.002, cz, f.w, 0.01, f.d, 0x9c4038);
      box(object, cx, 0.012, cz, f.w - 0.3, 0.005, f.d - 0.3, 0xc8743c);
    } else if (f.kind === "balcao") {
      box(object, cx, 0, cz, f.w, 0.62, 0.7, 0x8a5228);
      box(object, cx, 0.62, cz, f.w + 0.1, 0.08, 0.84, 0xc89a60);
    } else if (f.kind === "mesa") {
      for (const [a, b] of [[-0.8, -0.3], [0.8, -0.3], [-0.8, 0.3], [0.8, 0.3]]) box(object, cx + a!, 0, cz + b!, 0.1, 0.5, 0.1, 0x7a4a24);
      box(object, cx, 0.5, cz, f.w - 0.1, 0.09, 0.85, 0xc08a4c);
      box(object, cx, 0.59, cz, 0.5, 0.015, 0.85, 0xe8dcc0);
    }
  }
  /** Portas dos quartos, sempre fechadas; a fresta acende quando há alguém. */
  const rooms = plan.rooms.map((r) => {
    const door = new THREE.Group(), flat = (w: number, h: number, u: number, v: number, depth: number, color: number) => {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color }));
      m.position.set(u, v, depth);
      door.add(m);
      return m;
    };
    flat(0.98, 1.62, 0, 0.81, 0.02, 0x4a2a18);
    flat(0.8, 1.5, 0, 0.77, 0.03, r.whose === "heroi" ? 0x3f6fa8 : r.whose === "despensa" ? 0x5a8a54 : 0x9a5c2e);
    for (const k of [-0.2, 0, 0.2]) flat(0.03, 1.5, k, 0.77, 0.035, 0x4a2a18);
    for (const v of [0.35, 1.2]) flat(0.8, 0.07, 0, v, 0.04, 0x3a3440);
    flat(0.13, 0.18, 0.27, 0.78, 0.05, 0xe8b93a);
    flat(0.04, 0.08, 0.27, 0.76, 0.06, 0x2a1620);
    const light = flat(0.8, 0.06, 0, 0.04, 0.05, 0xffc85a), zzz = restIcon();
    light.visible = zzz.visible = false;
    if (r.wall === "fundo") door.position.set(x + r.at, 0, z);
    else {
      door.position.set(x, 0, z + r.at);
      door.rotation.y = Math.PI / 2;
    }
    zzz.position.set(x + (r.wall === "fundo" ? r.at : 0.25), 1.95, z + (r.wall === "fundo" ? 0.25 : r.at));
    object.add(door, zzz);
    return { light, zzz };
  });
  const plates = Array.from({ length: 8 }, () => {
    const plate = new THREE.Group();
    box(plate, 0, 0, 0, 0.32, 0.03, 0.32, 0xf4efe4);
    box(plate, 0, 0.03, 0, 0.2, 0.06, 0.2, 0xc0702c);
    plate.visible = false;
    object.add(plate);
    return plate;
  });
  const steam = new THREE.Group();
  // A panela vai para o balcão de quem tem forno.
  const pot = plan.furniture.some((f) => f.kind === "forno") ? plan.furniture.find((f) => f.kind === "balcao") : undefined;
  if (pot) {
    box(steam, pot.x + pot.w - 0.6, 0.7, pot.z + 0.5, 0.36, 0.2, 0.3, 0x4a4e5c);
    box(steam, pot.x + pot.w - 0.6, 0.88, pot.z + 0.5, 0.26, 0.04, 0.2, 0xd8883c);
  }
  object.add(steam);

  return {
    object,
    pitch: Math.PI / 6,
    middle: { x: x + w / 2, z: z + d / 2, reach: ((w + d) * Math.SQRT1_2) / 2 },
    heightAt: () => 0,
    update(seconds) {
      flames.forEach((m, n) => m.scale.set(1, 0.8 + 0.25 * Math.sin(seconds * 9 + n * 2), 1));
      rooms.forEach((r, n) => (r.zzz.position.y = 1.95 + Math.sin(seconds * 2 + n) * 0.06));
    },
    sync(busy, at, cooking, night) {
      steam.visible = cooking && !!pot;
      for (const glass of panes) glass.color.set(night ? 0x263a66 : 0x9ad4ec);
      rooms.forEach((r, n) => (r.light.visible = r.zzz.visible = busy.includes(n)));
      plates.forEach((p, n) => {
        const spot = at[n];
        p.visible = !!spot;
        if (spot) p.position.set(spot.x, 0.6, spot.z);
      });
    },
  };
}
