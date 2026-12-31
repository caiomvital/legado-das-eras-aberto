/** Obras, pilhas de material e marcação de lote dos gráficos provisórios. */
import * as THREE from "three";
import type { PreviewArt, SiteArt, SiteLook, StockArt } from "../assets";

const materials = new Map<number, THREE.MeshLambertMaterial>();
const mat = (color: number) => {
  let m = materials.get(color);
  if (!m) materials.set(color, (m = new THREE.MeshLambertMaterial({ color, flatShading: true })));
  return m;
};

function box(parent: THREE.Object3D, w: number, h: number, d: number, color: number, x: number, y: number, z: number) {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat(color));
  mesh.position.set(x, y, z);
  mesh.castShadow = mesh.receiveShadow = true;
  parent.add(mesh);
  return mesh;
}

export function stockArt(item: string): StockArt {
  const object = new THREE.Group();
  const pieces: THREE.Object3D[] = [];
  if (item === "carroca") {
    // Carroça de toldo claro; só aparece enquanto a caravana está.
    const cart = new THREE.Group();
    box(cart, 1.5, 0.3, 0.8, 0x8a5a30, 0, 0.45, 0);
    box(cart, 1.3, 0.55, 0.72, 0xf2e6c8, 0, 0.87, 0);
    box(cart, 1.1, 0.14, 0.6, 0xd9c79c, 0, 1.2, 0);
    for (const x of [-0.55, 0.55]) for (const z of [-0.45, 0.45]) box(cart, 0.34, 0.34, 0.08, 0x4b3524, x, 0.17, z);
    box(cart, 0.5, 0.07, 0.07, 0x6e4326, 1, 0.45, 0);
    object.add(cart);
    return { object, update: (count) => (cart.visible = count > 0) };
  }
  for (let n = 0; n < 8; n++) {
    if (item === "tora") {
      const log = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 0.9, 8), mat(0x9a6535));
      log.rotation.x = Math.PI / 2;
      log.position.set(((n % 3) - 1) * 0.29, 0.2 + Math.floor(n / 3) * 0.26, 0);
      object.add(log);
      pieces.push(log);
    } else if (item === "trigo") {
      // Feixes de pé, amarrados.
      const sheaf = new THREE.Group();
      sheaf.position.set(((n % 4) - 1.5) * 0.2, 0, Math.floor(n / 4) * 0.22);
      box(sheaf, 0.13, 0.42, 0.13, 0xf0cc4e, 0, 0.21, 0);
      box(sheaf, 0.15, 0.06, 0.15, 0x9a6535, 0, 0.18, 0);
      object.add(sheaf);
      pieces.push(sheaf);
    } else if (item === "legume") {
      // Cenouras com a rama, em duas fileiras.
      const root = new THREE.Group();
      root.position.set(((n % 4) - 1.5) * 0.2, 0, Math.floor(n / 4) * 0.22);
      box(root, 0.12, 0.16, 0.12, 0xe8782c, 0, 0.08, 0);
      box(root, 0.17, 0.12, 0.17, 0x58a83c, 0, 0.21, 0);
      object.add(root);
      pieces.push(root);
    } else if (item === "carne" || item === "defumado") {
      // Postas: vermelhas quando frescas, escuras e penduradas quando defumadas.
      const dry = item === "defumado", x = ((n % 4) - 1.5) * 0.17;
      if (dry && !n) for (const side of [-0.4, 0.4]) box(object, 0.06, 0.62, 0.06, 0x6e4326, side, 0.31, 0);
      if (dry && !n) box(object, 0.86, 0.05, 0.05, 0x8a5a30, 0, 0.62, 0);
      pieces.push(dry ? box(object, 0.11, 0.24, 0.08, 0x8c3c24, x, 0.46, n < 4 ? 0.05 : -0.05) : box(object, 0.15, 0.1, 0.13, 0xd8584c, x, 0.06 + Math.floor(n / 4) * 0.11, 0));
    } else if (item === "porco") {
      const pig = new THREE.Group();
      pig.position.set((n % 2) * 0.55, 0, 0);
      box(pig, 0.4, 0.26, 0.24, 0xf0a898, 0, 0.24, 0);
      box(pig, 0.16, 0.18, 0.18, 0xf4b8a8, -0.26, 0.28, 0);
      box(pig, 0.06, 0.08, 0.1, 0xd87c70, -0.36, 0.26, 0);
      for (const a of [-0.12, 0.12]) box(pig, 0.07, 0.12, 0.18, 0xd89080, a, 0.06, 0);
      object.add(pig);
      pieces.push(pig);
    } else if (item === "linguica") {
      // Gomos pendurados numa vara.
      if (!n) for (const side of [-0.4, 0.4]) box(object, 0.06, 0.66, 0.06, 0x6e4326, side, 0.33, 0);
      if (!n) box(object, 0.86, 0.05, 0.05, 0x8a5a30, 0, 0.66, 0);
      pieces.push(box(object, 0.07, 0.3, 0.07, n % 2 ? 0xb8442c : 0xd0583c, ((n % 4) - 1.5) * 0.18, 0.48, n < 4 ? 0.05 : -0.05));
    } else if (item === "roupa") {
      // Coletes dobrados.
      pieces.push(box(object, 0.34, 0.1, 0.28, [0x8a5430, 0xa86c3c, 0x6e4430][n % 3]!, 0, 0.06 + n * 0.11, 0));
    } else if (item === "ferro") {
      // Barras empilhadas em cruz.
      pieces.push(box(object, n % 2 ? 0.14 : 0.5, 0.1, n % 2 ? 0.5 : 0.14, n % 2 ? 0x9aa4b8 : 0x7a8498, n % 2 ? 0 : 0, 0.06 + n * 0.1, 0));
    } else if (item === "espada") {
      const sword = new THREE.Group();
      sword.position.set(n * 0.3 - 0.15, 0, 0);
      box(sword, 0.08, 0.56, 0.05, 0xd0d8e8, 0, 0.42, 0);
      box(sword, 0.26, 0.06, 0.08, 0xd8a838, 0, 0.7, 0);
      box(sword, 0.07, 0.16, 0.07, 0x6e4326, 0, 0.8, 0);
      object.add(sword);
      pieces.push(sword);
    } else if (item === "cota") {
      const mail = new THREE.Group();
      box(mail, 0.08, 0.5, 0.08, 0x6e4326, 0, 0.25, 0);
      box(mail, 0.4, 0.42, 0.24, 0x9aa4b8, 0, 0.62, 0);
      box(mail, 0.62, 0.14, 0.24, 0x7a8498, 0, 0.76, 0);
      object.add(mail);
      pieces.push(mail);
    } else if (item === "uva") {
      const basket = new THREE.Group();
      basket.position.set(((n % 3) - 1) * 0.3, Math.floor(n / 3) * 0.2, 0);
      box(basket, 0.26, 0.14, 0.24, 0xb87c3c, 0, 0.07, 0);
      box(basket, 0.2, 0.08, 0.18, 0x7a3a8a, 0, 0.17, 0);
      object.add(basket);
      pieces.push(basket);
    } else if (item === "couro") {
      // Peles esticadas no varal.
      if (!n) for (const side of [-0.45, 0.45]) box(object, 0.06, 0.7, 0.06, 0x6e4326, side, 0.35, 0);
      if (!n) box(object, 0.96, 0.05, 0.05, 0x8a5a30, 0, 0.7, 0);
      pieces.push(box(object, 0.2, 0.36, 0.05, n % 2 ? 0xb87c48 : 0x9a6238, ((n % 4) - 1.5) * 0.22, 0.48, n < 4 ? 0.04 : -0.04));
    } else if (item === "ovo") {
      // Um ninho de palha com os ovos dentro.
      if (!n) box(object, 0.62, 0.1, 0.46, 0xd8a83c, 0, 0.05, 0);
      pieces.push(box(object, 0.1, 0.12, 0.1, n % 2 ? 0xfff6e4 : 0xf2d8b8, ((n % 4) - 1.5) * 0.14, 0.15, n < 4 ? -0.08 : 0.1));
    } else if (item === "pao") {
      pieces.push(box(object, 0.24, 0.13, 0.17, n % 2 ? 0xc9813b : 0xdb9a4e, ((n % 3) - 1) * 0.27, 0.09 + Math.floor(n / 3) * 0.14, 0));
    } else if (item === "porta") {
      const door = new THREE.Group();
      door.position.set((n % 3) * 0.14, 0, 0);
      door.rotation.x = -0.18;
      box(door, 0.42, 0.8, 0.06, 0xa8622c, 0, 0.4, 0);
      box(door, 0.06, 0.06, 0.08, 0xf0c23c, 0.14, 0.4, 0.02);
      object.add(door);
      pieces.push(door);
    } else if (item === "mesa") {
      const table = new THREE.Group();
      table.position.set(0, n * 0.4, 0);
      box(table, 0.6, 0.07, 0.42, 0xd89a4c, 0, 0.36, 0);
      for (const [x, z] of [[-0.25, -0.16], [0.25, -0.16], [-0.25, 0.16], [0.25, 0.16]] as const) box(table, 0.06, 0.34, 0.06, 0x8a5030, x, 0.17, z);
      object.add(table);
      pieces.push(table);
    } else if (item === "cama") {
      const bed = new THREE.Group();
      bed.position.set(0, 0, n * 0.5);
      box(bed, 0.9, 0.14, 0.46, 0x8a5030, 0, 0.12, 0);
      box(bed, 0.6, 0.1, 0.42, 0xc8503c, 0.13, 0.24, 0);
      box(bed, 0.2, 0.1, 0.36, 0xfff6e0, -0.29, 0.24, 0);
      box(bed, 0.06, 0.42, 0.46, 0x6a4028, -0.44, 0.21, 0);
      object.add(bed);
      pieces.push(bed);
    } else if (item === "peixe") {
      // Peixes deitados lado a lado.
      const fish = new THREE.Group();
      fish.position.set(((n % 4) - 1.5) * 0.2, 0.07 + Math.floor(n / 4) * 0.1, 0);
      box(fish, 0.13, 0.1, 0.34, n % 2 ? 0x7ab0c8 : 0x8a9ac0, 0, 0, 0);
      box(fish, 0.18, 0.08, 0.1, 0x4a7890, 0, 0, -0.22);
      object.add(fish);
      pieces.push(fish);
    } else if (item === "ceia" || item === "prato") {
      // Tigelas com sopa.
      const bowl = new THREE.Group();
      bowl.position.set(((n % 3) - 1) * 0.28, Math.floor(n / 3) * 0.14, 0);
      box(bowl, 0.22, 0.1, 0.22, 0x8a5030, 0, 0.07, 0);
      box(bowl, 0.16, 0.03, 0.16, item === "prato" ? 0x9ac8dc : 0xe59a3c, 0, 0.13, 0);
      object.add(bowl);
      pieces.push(bowl);
    } else if (item === "minerio" || item === "pedra" || item === "carvao") {
      // Pedras amontoadas; o minério é escuro, com veios ruivos.
      const stone = new THREE.Group();
      stone.position.set(((n % 3) - 1) * 0.24, 0.11 + Math.floor(n / 3) * 0.18, (n % 2) * 0.08);
      box(stone, 0.22, 0.18, 0.2, item === "minerio" ? 0x4e4a57 : item === "carvao" ? 0x24202a : 0xb9bfc6, 0, 0, 0).rotation.y = n * 0.7;
      if (item === "minerio") box(stone, 0.09, 0.05, 0.09, 0xc4683a, 0.02, 0.1, 0.02);
      object.add(stone);
      pieces.push(stone);
    } else if (item === "tecido") {
      // Rolos coloridos, empilhados.
      const roll = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 0.5, 8), mat([0xc8323c, 0x3a78c8, 0xf0c23c, 0x5a9a58][n % 4]!));
      roll.rotation.x = Math.PI / 2;
      roll.position.set(((n % 3) - 1) * 0.22, 0.12 + Math.floor(n / 3) * 0.2, 0);
      object.add(roll);
      pieces.push(roll);
    } else if (item === "vinho") {
      const bottle = new THREE.Group();
      bottle.position.set(((n % 3) - 1) * 0.18, 0, Math.floor(n / 3) * 0.18);
      box(bottle, 0.12, 0.26, 0.12, 0x5a1f3a, 0, 0.13, 0);
      box(bottle, 0.05, 0.12, 0.05, 0xe8d8b0, 0, 0.32, 0);
      object.add(bottle);
      pieces.push(bottle);
    } else if (item === "ferramenta") {
      // Martelos encostados.
      const tool = new THREE.Group();
      tool.position.set(((n % 4) - 1.5) * 0.22, 0, Math.floor(n / 4) * 0.2);
      box(tool, 0.06, 0.4, 0.06, 0x9a6535, 0, 0.2, 0);
      box(tool, 0.18, 0.11, 0.1, 0x8d949c, 0, 0.42, 0);
      object.add(tool);
      pieces.push(tool);
    } else {
      pieces.push(box(object, 0.85, 0.09, 0.3, n % 2 ? 0xe8bd73 : 0xd9a85e, 0, 0.08 + n * 0.11, 0));
    }
  }
  for (const piece of pieces) piece.castShadow = false;
  object.scale.setScalar(1.35); // legível já no zoom 1x
  return { object, update: (count) => pieces.forEach((piece, n) => (piece.visible = n < count)) };
}

export function siteArt(blueprint: string, w: number, d: number): SiteArt {
  const object = new THREE.Group();
  const content = new THREE.Group();
  object.add(content);
  return {
    object,
    update(look: SiteLook) {
      content.traverse((child) => child instanceof THREE.Mesh && child.geometry.dispose());
      content.clear();
      const cx = w / 2;
      const cz = d / 2;
      if (blueprint === "trecho") {
        box(content, w, 0.03, d, look.done ? 0x8d949c : 0x9a7a50, cx, 0.015, cz);
        if (look.done) {
          for (let n = 0; n < 6; n++) box(content, w / 3.6, 0.05, d / 2.6, n % 2 ? 0xb9bfc6 : 0xa3aab2, w * (0.18 + (n % 3) * 0.32), 0.03, d * (n < 3 ? 0.27 : 0.73));
        } else {
          for (const x of [0.1, w - 0.1]) box(content, 0.1, 0.4, 0.1, 0xd6362f, x, 0.2, d - 0.1);
        }
        return;
      }
      if (blueprint === "derrubada") {
        // Toras deitadas à espera de quem as recolha.
        for (let n = 0; n < look.delivered; n++) {
          const log = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.13, 0.95, 8), mat(0xa8682f));
          log.rotation.z = Math.PI / 2;
          log.position.set(cx, 0.14, 0.3 + n * 0.3);
          content.add(log);
        }
        return;
      }
      if (blueprint === "aplainar") {
        // A terra clareia, faixa por faixa, conforme o serviço anda.
        const rows = Math.round(look.progress * d * 2);
        for (let n = 0; n < rows; n++) box(content, w, 0.02, 0.46, n % 2 ? 0xc8b46a : 0xd8c880, cx, 0.02, n * 0.5 + 0.25);
        return;
      }
      if (blueprint === "plantio") {
        const planted = Math.round(look.progress * 9);
        for (let n = 0; n < planted; n++) {
          const x = 1.5 + (n % 3) * 2, z = 0.5 + Math.floor(n / 3) * 2;
          box(content, 0.5, 0.08, 0.5, 0x80542c, x, 0.05, z);
          box(content, 0.18, 0.36, 0.18, 0x52b832, x, 0.26, z);
        }
        return;
      }
      if (look.done && (blueprint === "sobrado" || blueprint === "casinha" || blueprint === "morada")) {
        box(content, w - 0.2, 2.1, d - 0.2, 0xf0e2c4, cx, 1.05, cz);
        box(content, w - 0.1, 0.14, d - 0.1, 0x6e4326, cx, 1.1, cz);
        for (const x of [w * 0.25, w * 0.75]) {
          for (const y of [0.55, 1.6]) box(content, 0.45, 0.45, 0.06, 0x8fd0e8, x, y, d - 0.08);
        }
        for (const side of [-1, 1]) {
          const roof = box(content, w + 0.1, 0.16, d * 0.62, 0xb83a2e, cx, 2.5, cz + side * d * 0.22);
          roof.rotation.x = side * 0.55;
        }
        return;
      }
      if (look.done && blueprint === "abrigo") {
        box(content, w - 0.3, 1.1, d - 0.3, 0xc9a070, cx, 0.6, cz);
        box(content, 0.5, 0.75, 0.06, 0x6e4326, cx, 0.42, d - 0.14);
        for (const side of [-1, 1]) {
          const roof = box(content, w, 0.14, d * 0.62, 0x8a5a30, cx, 1.45, cz + side * d * 0.22);
          roof.rotation.x = side * 0.55;
        }
        return;
      }
      if (look.done) {
        box(content, w - 0.2, 0.55, d - 0.3, 0x9b5f32, cx, 0.35, cz);
        for (const x of [0.15, w - 0.15]) box(content, 0.09, 1.45, 0.09, 0x6e4326, x, 0.72, 0.15);
        for (let n = 0; n < 6; n++) {
          const cloth = box(content, w / 6, 0.08, d, n % 2 ? 0xfff3df : 0x3a9a5b, (n + 0.5) * (w / 6), 1.5, cz);
          cloth.rotation.x = 0.22;
        }
        return;
      }
      box(content, w, 0.04, d, 0xb9905a, cx, 0.02, cz);
      for (const x of [0.06, w - 0.06]) {
        for (const z of [0.06, d - 0.06]) box(content, 0.1, 0.5, 0.1, 0xd6362f, x, 0.25, z);
      }
      for (let n = 0; n < look.delivered; n++) box(content, 0.8, 0.09, 0.26, 0xe8bd73, w * 0.3, 0.1 + n * 0.11, d * 0.65);
      if (look.progress > 0) {
        const height = 0.3 + look.progress * 1.2;
        for (const x of [0.2, w - 0.2]) box(content, 0.09, height, 0.09, 0x6e4326, x, height / 2, 0.2);
        box(content, (w - 0.3) * look.progress, 0.3, d - 0.35, 0x9b5f32, 0.15 + ((w - 0.3) * look.progress) / 2, 0.2, cz);
      }
    },
  };
}

const USE_COLORS: Record<string, number> = { moradia: 0xd6362f, roca: 0xf0c23c, oficios: 0x3a78c8, praca: 0xffffff, bosque: 0x2f8a38 };

/** Estacas nos cantos, corda em volta e bandeirola na cor do destino. */
export function quarterArt(w: number, d: number, use: string | null): THREE.Object3D {
  const object = new THREE.Group();
  const color = use ? USE_COLORS[use] ?? 0xffffff : 0xfff6e0;
  for (const x of [0, w]) {
    for (const z of [0, d]) {
      box(object, 0.12, 0.7, 0.12, 0x6e4326, x, 0.35, z);
      box(object, 0.34, 0.2, 0.04, color, x + 0.2, 0.62, z);
    }
  }
  for (const z of [0, d]) box(object, w, 0.05, 0.05, use ? 0xe8d8b0 : 0xffffff, w / 2, 0.4, z);
  for (const x of [0, w]) box(object, 0.05, 0.05, d, use ? 0xe8d8b0 : 0xffffff, x, 0.4, d / 2);
  return object;
}

export function previewArt(w: number, d: number): PreviewArt {
  const material = new THREE.MeshBasicMaterial({ color: 0x55ff66, transparent: true, opacity: 0.55, depthWrite: false });
  const plane = new THREE.Mesh(new THREE.PlaneGeometry(w - 0.08, d - 0.08), material);
  plane.rotation.x = -Math.PI / 2;
  plane.position.set(w / 2, 0.1, d / 2);
  const object = new THREE.Group();
  object.add(plane);
  return { object, setValid: (valid) => material.color.setHex(valid ? 0x55ff66 : 0xff4433) };
}
