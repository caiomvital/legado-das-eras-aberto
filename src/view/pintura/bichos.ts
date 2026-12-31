/** Os bichos da vila, com os quadros feitos a partir da imagem. Olham para a esquerda no original. */
import * as THREE from "three";
import type { BeastLook } from "../assets";
import { atlas, PIECES, PX, R, SHEET_H, SHEET_W } from "./folha";

const FRAMES = {
  galinha: { walk: ["galinha_a", "galinha_b", "galinha_a", "galinha_c"], stand: "galinha_a", peck: "galinha_cisca", sit: "galinha_dorme", sleep: "galinha_dorme", stride: 0.16, shade: 0.24 },
  gato: { walk: ["gato_a", "gato_b", "gato_c", "gato_b"], stand: "gato_b", peck: "gato_b", sit: "gato_senta", sleep: "gato", stride: 0.22, shade: 0.36 },
  porco: { walk: ["porco_a", "porco_b", "porco_a", "porco_c"], stand: "porco_a", peck: "porco_come", sit: "porco_a", sleep: "porco_dorme", stride: 0.2, shade: 0.42 },
  cavalo: { walk: ["cavalo_a", "cavalo_b", "cavalo_a", "cavalo_c"], stand: "cavalo_a", peck: "cavalo_come", sit: "cavalo_a", sleep: "cavalo_a", stride: 0.42, shade: 0.7 },
  coelho: { walk: ["coelho_a", "coelho_b", "coelho_c", "coelho_b"], stand: "coelho_a", peck: "coelho_come", sit: "coelho_a", sleep: "coelho_come", stride: 0.24, shade: 0.26 },
  veado: { walk: ["veado_a", "veado_b", "veado_a", "veado_c"], stand: "veado_a", peck: "veado_come", sit: "veado_a", sleep: "veado_a", stride: 0.34, shade: 0.5 },
  javali: { walk: ["javali_a", "javali_b", "javali_a", "javali_c"], stand: "javali_a", peck: "javali_come", sit: "javali_a", sleep: "javali_a", stride: 0.26, shade: 0.5 },
  lobo: { walk: ["lobo_a", "lobo_b", "lobo_a", "lobo_c"], stand: "lobo_a", peck: "lobo_come", sit: "lobo_a", sleep: "lobo_a", stride: 0.3, shade: 0.46 },
  perdiz: { walk: ["perdiz_a", "perdiz_b", "perdiz_a", "perdiz_b"], stand: "perdiz_a", peck: "perdiz_come", sit: "perdiz_a", sleep: "perdiz_a", stride: 0.12, shade: 0.2 },
};
/** Cada galinha tem a sua cor. */
const TONES = [0xffffff, 0xd9925a, 0xffe2a4, 0xffffff, 0xa9785c];

export function menagerie() {
  const object = new THREE.Group();
  const shade = new THREE.CircleGeometry(1, 12).rotateX(-Math.PI / 2);
  const dark = new THREE.MeshBasicMaterial({ color: 0x1a2a14, transparent: true, opacity: 0.3, depthWrite: false });
  const made = new Map<string, { sprite: THREE.Sprite; map: THREE.Texture; spot: THREE.Mesh; left: boolean }>();
  const make = (look: BeastLook) => {
    const map = atlas.clone();
    // A folha pode ainda estar carregando quando o bicho aparece.
    map.source = atlas.source;
    const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map, alphaTest: 0.5, color: look.kind === "galinha" ? TONES[made.size % TONES.length]! : 0xffffff }));
    sprite.renderOrder = 3;
    const spot = new THREE.Mesh(shade, dark);
    spot.scale.setScalar(FRAMES[look.kind].shade);
    spot.renderOrder = -7;
    object.add(sprite, spot);
    const one = { sprite, map, spot, left: true };
    made.set(look.id, one);
    return one;
  };
  return {
    object,
    update(looks: BeastLook[], seconds: number) {
      // Caçados, ou de outra partida.
      const here = new Set(looks.map((l) => l.id));
      for (const [id, one] of made) if (!here.has(id)) {
        object.remove(one.sprite, one.spot);
        one.sprite.material.dispose();
        one.map.dispose();
        made.delete(id);
      }
      for (const [n, look] of looks.entries()) {
        const one = made.get(look.id) ?? make(look), f = FRAMES[look.kind];
        const right = (look.dirX - look.dirZ) * R;
        if (Math.abs(right) > 0.02) one.left = right < 0;
        const beat = Math.floor(seconds * 2.6 + n * 0.7) % 4;
        const flying = look.kind === "perdiz" && look.mood === "foge";
        const name = flying ? "perdiz_voa" : look.mood === "anda" || look.mood === "foge" ? f.walk[Math.floor(look.travelled / f.stride) % 4]!
          : look.mood === "cisca" ? (beat < 2 ? f.peck : f.stand) : look.mood === "senta" ? f.sit : look.mood === "dorme" ? f.sleep : f.stand;
        const p = PIECES[name]!;
        one.map.repeat.set(((one.left ? 1 : -1) * p.w) / SHEET_W, p.h / SHEET_H);
        one.map.offset.set((p.u + (one.left ? 0 : p.w)) / SHEET_W, 1 - (p.v + p.h) / SHEET_H);
        // Dormindo, respira.
        const breath = look.mood === "dorme" ? 1 + Math.sin(seconds * 2 + n) * 0.03 : 1;
        const size = look.young ? 0.62 : 1;
        one.sprite.scale.set((p.w / PX) * size, (p.h / PX) * breath * size, 1);
        one.sprite.center.set(0.5, 3 / p.h);
        // Em voo, passa por cima das copas batendo as asas.
        one.sprite.position.set(look.x, flying ? 1.7 + Math.sin(seconds * 22 + n) * 0.12 : 0, look.z);
        one.spot.position.set(look.x, 0.02, look.z);
      }
    },
  };
}
