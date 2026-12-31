/** Os lugares distantes em pixel: o mesmo desenho da vila, com outras peças e cores. */
import * as THREE from "three";
import type { House, HouseStyle, PlaceMap, Thing } from "../../content/lugares";
import { MAP_SIZE } from "../../content/vila";
import type { Environment } from "../assets";
import { MARGIN } from "../canvas";
import { forest, ground } from "./cenario";
import { block, buildHouse, flat, part, type Look } from "./construcoes";

const PLASTER = { base: "#fff0c8", beam: "#8a4e28" };
const WOOD = { base: "#d8a860", beam: "#6a3a20" };
const STONE = { base: "#c8c4d0", beam: "#5a4a58", blocks: "#9c96a8" };

const STYLES: Record<HouseStyle, Look> = {
  casa: { roof: "#e8483c", walls: PLASTER },
  sede: { roof: "#7a58c0", walls: STONE, chimney: true },
  loja: { roof: "#38a860", walls: PLASTER, awning: "#38a860" },
  taberna: { roof: "#b06838", walls: WOOD, sign: "cama", chimney: true },
  guilda: { roof: "#2c64a8", walls: PLASTER, chimney: true },
  templo: { roof: "#e8c040", walls: STONE },
  cabana: { roof: "#c89040", walls: WOOD },
};
/** As casas comuns variam de telhado, para a rua não ficar toda igual. */
const ROOFS = ["#e8483c", "#f08a2c", "#4474d8", "#22a8a0", "#c85890", "#8aa83c"];

function house(h: House, index: number): THREE.Group {
  const look = STYLES[h.style];
  return buildHouse(h, h.floors, h.style === "casa" ? { ...look, roof: ROOFS[index % ROOFS.length]! } : look);
}

/** Uma peça solta, com a origem no meio do lote. */
function thing(t: Thing, index: number): THREE.Group {
  const g = new THREE.Group();
  g.position.set(t.x + t.w / 2, 0, t.z + t.d / 2);
  switch (t.kind) {
    case "poco":
      part(g, new THREE.CylinderGeometry(0.82, 0.9, 0.62, 10), flat("#b0a8b8"), 0, 0.31, 0);
      part(g, new THREE.CylinderGeometry(0.58, 0.58, 0.06, 10), flat("#38a0ec"), 0, 0.64, 0);
      for (const x of [-0.72, 0.72]) block(g, 0.14, 1.7, 0.14, "#8a4e28", x, 0.85, 0);
      block(g, 1.7, 0.14, 1, "#e8483c", 0, 1.75, 0);
      break;
    case "banca": {
      block(g, 1.8, 0.55, 0.7, "#c8843c", 0, 0.32, 0);
      for (let n = 0; n < 7; n++) block(g, 0.18, 0.18, 0.2, ["#e8483c", "#ffd83a", "#52b832"][n % 3]!, -0.66 + n * 0.22, 0.68, n % 2 ? 0.14 : -0.1);
      for (const x of [-0.85, 0.85]) block(g, 0.1, 1.5, 0.1, "#8a4e28", x, 0.75, -0.3);
      const stripe = index % 2 ? "#4474d8" : "#e8483c";
      for (let n = 0; n < 6; n++) block(g, 0.34, 0.08, 0.95, n % 2 ? "#fff6e0" : stripe, -0.85 + n * 0.34, 1.55, -0.05);
      break;
    }
    case "caixote":
      block(g, 0.72, 0.62, 0.72, "#c8843c", 0, 0.31, 0);
      block(g, 0.42, 0.38, 0.42, "#e0a050", 0.08, 0.81, -0.05);
      break;
    case "barril":
      part(g, new THREE.CylinderGeometry(0.34, 0.34, 0.8, 9), flat("#b4702e"), 0, 0.4, 0);
      for (const y of [0.18, 0.62]) part(g, new THREE.CylinderGeometry(0.37, 0.37, 0.08, 9), flat("#5a4a58"), 0, y, 0);
      break;
    case "muro": {
      // Alturas diferentes: parede caindo aos pedaços.
      const h = 0.5 + ((t.x * 7 + t.z * 13) % 5) * 0.2;
      block(g, 0.94, h, 0.94, "#a8a0b4", 0, h / 2, 0);
      block(g, 0.5, 0.18, 0.5, "#c4bcd0", -0.15, h + 0.09, 0.1);
      break;
    }
    case "coluna":
      block(g, 0.8, 0.2, 0.8, "#948ea4", 0, 0.1, 0);
      part(g, new THREE.CylinderGeometry(0.26, 0.3, 1.9, 8), flat("#d8d2e0"), 0, 1.15, 0);
      if ((t.x + t.z) % 2) block(g, 0.72, 0.22, 0.72, "#b0aabc", 0, 2.2, 0);
      break;
    case "entulho":
      for (const [x, y, z, s] of [[-0.18, 0.13, 0, 0.34], [0.2, 0.1, 0.18, 0.26], [0.1, 0.09, -0.24, 0.22]] as const) {
        block(g, s, s * 0.75, s, "#a8a0b4", x, y, z).rotation.y = x * 4;
      }
      break;
    case "altar":
      block(g, 2.8, 0.25, 1.8, "#948ea4", 0, 0.12, 0);
      block(g, 1.8, 0.7, 1, "#c4bcd0", 0, 0.6, 0);
      block(g, 0.4, 0.5, 0.4, "#6fe0e8", 0, 1.2, 0).rotation.y = Math.PI / 4;
      break;
    case "marco":
      block(g, 0.7, 1.1, 0.3, "#c4bcd0", 0, 0.55, 0);
      for (const y of [0.45, 0.65, 0.85]) block(g, 0.45, 0.07, 0.34, "#6a6480", 0, y, 0);
      break;
    case "prova":
      block(g, 0.9, 0.2, 0.9, "#948ea4", 0, 0.1, 0);
      block(g, 0.56, 0.8, 0.56, "#c4bcd0", 0, 0.6, 0);
      block(g, 0.34, 0.34, 0.34, "#ffd860", 0, 1.2, 0).rotation.y = Math.PI / 4;
      break;
    case "palmeira": {
      part(g, new THREE.CylinderGeometry(0.11, 0.18, 1.7, 7), flat("#b4702e"), 0, 0.85, 0);
      for (let n = 0; n < 6; n++) {
        const leaf = block(g, 1.1, 0.07, 0.34, n % 2 ? "#35a83c" : "#52b832", 0, 1.75, 0);
        leaf.geometry.translate(0.5, 0, 0);
        leaf.children[0]!.position.x = 0.5;
        leaf.rotation.set(0, (n * Math.PI) / 3, -0.3);
      }
      block(g, 0.3, 0.26, 0.3, "#8a5a28", 0, 1.72, 0);
      break;
    }
    case "navio": {
      block(g, t.w - 0.9, 0.55, t.d - 0.5, "#a8602c", 0, 0.3, 0);
      block(g, 0.6, 0.55, t.d - 1, "#8a4a24", t.w / 2 - 0.35, 0.34, 0);
      block(g, t.w - 1.1, 0.12, t.d - 0.7, "#e0a050", 0, 0.63, 0);
      block(g, 0.14, 2.6, 0.14, "#6a3a20", 0, 1.9, 0);
      block(g, 0.1, 1.5, 1.4, "#fff6e0", 0.06, 2.2, 0);
      block(g, 0.5, 0.3, 0.08, "#e8483c", 0.3, 3.15, 0);
      break;
    }
    case "pier":
      for (let n = 0; n < t.w * 3; n++) block(g, 0.3, 0.12, t.d, n % 2 ? "#c8843c" : "#b4702e", -t.w / 2 + 0.17 + n / 3, 0.03, 0).castShadow = false;
      for (let n = 0; n <= t.w; n += 2) for (const z of [-t.d / 2, t.d / 2]) block(g, 0.18, 0.5, 0.18, "#6a3a20", -t.w / 2 + n, 0.2, z);
      break;
    case "portico":
      block(g, 0.45, 2.3, 0.45, "#8a4e28", 0, 1.15, 0);
      block(g, 0.6, 0.2, 0.6, "#e8483c", 0, 2.4, 0);
      break;
    case "estandarte":
      block(g, 0.1, 2.1, 0.1, "#6a3a20", 0, 1.05, 0);
      block(g, 0.6, 0.7, 0.06, "#c82c3c", 0.34, 1.65, 0);
      break;
    case "lampiao":
      block(g, 0.12, 1.8, 0.12, "#5a4a58", 0, 0.9, 0);
      block(g, 0.32, 0.34, 0.32, "#ffd860", 0, 1.95, 0);
      block(g, 0.42, 0.12, 0.42, "#4474d8", 0, 2.18, 0);
      break;
  }
  return g;
}

export function placeScene(map: PlaceMap): Environment {
  const fill = ({ grass: "grass", water: "water", costa: "grass", sand: "dune", snow: "snow", rock: "rock", swamp: "mud" } as const)[map.around];
  const around = (i: number) => (map.around === "costa" && i >= 24 ? "water" : fill);
  const object = new THREE.Group();
  const size = MAP_SIZE + MARGIN * 2;
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(size, size), new THREE.MeshLambertMaterial({ map: ground(map, around) }));
  floor.rotation.x = -Math.PI / 2;
  floor.position.set(MAP_SIZE / 2, 0, MAP_SIZE / 2);
  floor.receiveShadow = true;
  object.add(floor);
  map.houses.forEach((h, i) => object.add(house(h, i)));
  map.things.forEach((t, i) => object.add(thing(t, i)));
  // Árvores não nascem no mar.
  object.add(forest(map, (i) => around(i) === "grass" && !(map.around === "costa" && i >= 22)).object);
  return { object, update: () => {}, heightAt: () => 0 };
}
