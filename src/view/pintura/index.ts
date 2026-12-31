/**
 * Cenário feito com as peças da imagem de referência de Caio, em câmera fixa de vista 2:1.
 * Cada peça é independente: a imagem nunca aparece como cenário pronto.
 */
import * as THREE from "three";
import { seeded, type Ground, type Prop, type Village } from "../../content/vila";
import type { AssetSet, Environment, SiteArt, StockArt } from "../assets";
import { groundAt, MARGIN, sizeOf } from "../canvas";
import { fishingLine, hill, shopSigns } from "../pixel/ambiente";
import { atlas, PIECES, PX, R, SHEET_H as SH, SHEET_W as SW, SLOPE, UP, type Piece } from "./folha";
import { menagerie } from "./bichos";
import { CUT, room } from "./comodo";
import { interiorScene } from "./interior";
import { person } from "./gente";
import grassUrl from "./grama.png";
import dirtUrl from "./terra.png";
import waterUrl from "./agua.png";

const loader = new THREE.TextureLoader();
const tile = (url: string) => {
  const t = loader.load(url);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 4;
  return t;
};

/** Junta muitas peças em uma malha só. */
class Batch {
  private readonly at: number[] = [];
  private readonly uv: number[] = [];
  private readonly index: number[] = [];
  private quad(piece: Piece, x0: number, x1: number, place: (px: number, py: number) => [number, number, number], flip = false) {
    const first = this.at.length / 3;
    for (const [px, py] of [[x0, 0], [x1, 0], [x0, piece.h], [x1, piece.h]] as const) {
      this.at.push(...place(px, py));
      this.uv.push((piece.u + (flip ? piece.w - px : px)) / SW, 1 - (piece.v + py) / SH);
    }
    this.index.push(first, first + 2, first + 1, first + 1, first + 2, first + 3);
  }
  /** Recorte em pé, com a base no ponto. */
  stand(name: string, x: number, z: number, scale = 1, flip = false, foot = 3) {
    const p = PIECES[name]!, s = scale / PX;
    this.quad(p, 0, p.w, (px, py) => [x + (px - p.w / 2) * s * R, ((p.h - foot - py) * s) / UP, z - (px - p.w / 2) * s * R], flip);
  }
  /** Desenho deitado no chão, centrado no ponto. */
  lay(name: string, x: number, z: number, scale = 1) {
    const p = PIECES[name]!, s = scale / PX;
    this.quad(p, 0, p.w, (px, py) => {
      const right = (px - p.w / 2) * s, up = ((p.h / 2 - py) * s) / SLOPE;
      return [x + (right - up) * R, 0, z + (-right - up) * R];
    });
  }
  /** Construção: as duas paredes seguem o lote, a partir da quina da frente. */
  corner(name: string, corner: [number, number], x: number, z: number, scale = 1) {
    const p = PIECES[name]!, cx = corner[0] - p.x, cy = corner[1] - p.y, s = scale / PX;
    const wall = (px: number, py: number): [number, number, number] => {
      const d = (Math.abs(px - cx) * s) / R;
      const y = ((cy - py) * s - d * R * SLOPE) / UP;
      return px < cx ? [x - d, y, z] : [x, y, z - d];
    };
    this.quad(p, 0, cx, wall);
    this.quad(p, cx, p.w, wall);
  }
  /** Vértices já postos: marca onde uma peça começa e termina. */
  get count(): number {
    return this.at.length / 3;
  }
  mesh(material: THREE.Material): THREE.Mesh {
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(this.at, 3));
    g.setAttribute("uv", new THREE.Float32BufferAttribute(this.uv, 2));
    // Da frente para trás: a placa de vídeo pula o que já está coberto, e a mata tem muitas camadas.
    const depth = (first: number) => Math.max(...[0, 1, 2, 3].map((k) => this.at[(first + k) * 3]! + this.at[(first + k) * 3 + 2]!));
    const quads = Array.from({ length: this.index.length / 6 }, (_, n) => ({ n, far: depth(this.index[n * 6]!) }));
    g.setIndex(quads.sort((a, b) => b.far - a.far).flatMap(({ n }) => this.index.slice(n * 6, n * 6 + 6)));
    return new THREE.Mesh(g, material);
  }
}

/** Lado, em células, de cada bloco do mapa. */
const TILE = 28;
/**
 * Reparte uma malha do mapa inteiro em blocos, e só os que aparecem na tela são desenhados.
 * Os vértices continuam em um lugar só: quem mexe neles pela malha original não percebe a divisão.
 */
function tiles(mesh: THREE.Mesh): THREE.Group {
  const from = mesh.geometry, at = from.getAttribute("position"), order = from.getIndex()?.array;
  const blocks = new Map<string, number[]>();
  for (let n = 0, all = order?.length ?? at.count; n < all; n += 3) {
    // Triângulo a triângulo: um recorte na divisa pode ficar repartido, e nada muda na tela.
    const v = order ? order[n]! : n, key = `${Math.floor(at.getX(v) / TILE)},${Math.floor(at.getZ(v) / TILE)}`;
    let list = blocks.get(key);
    if (!list) blocks.set(key, (list = []));
    for (let k = 0; k < 3; k++) list.push(order ? order[n + k]! : n + k);
  }
  const group = new THREE.Group();
  for (const [key, list] of blocks) {
    const g = new THREE.BufferGeometry();
    for (const [name, attribute] of Object.entries(from.attributes)) g.setAttribute(name, attribute);
    g.setIndex(list);
    const box = new THREE.Box3(), corner = new THREE.Vector3();
    for (const v of list) box.expandByPoint(corner.fromBufferAttribute(at, v));
    g.boundingSphere = box.getBoundingSphere(new THREE.Sphere());
    // Folga para a árvore que tomba.
    g.boundingSphere.radius += 4;
    const block = new THREE.Mesh(g, mesh.material), [x, z] = key.split(",").map(Number) as [number, number];
    // Da frente para trás também entre blocos.
    block.renderOrder = mesh.renderOrder - (x + z) / 1000;
    group.add(block);
  }
  return group;
}

/** Some e volta com trechos de uma malha, juntando os vértices em um ponto só. */
function hider(mesh: THREE.Mesh) {
  const at = mesh.geometry.getAttribute("position") as THREE.BufferAttribute;
  const full = Float32Array.from(at.array);
  const touch = (from: number, until: number) => {
    at.addUpdateRange(from * 3, (until - from) * 3);
    at.needsUpdate = true;
  };
  const show = (from: number, until: number, shown: boolean) => {
    if (shown) (at.array as Float32Array).set(full.subarray(from * 3, until * 3), from * 3);
    else at.array.fill(0, from * 3, until * 3);
    touch(from, until);
  };
  /** Gira e estica um recorte em pé em torno da base, no plano da tela. */
  const pose = (from: number, until: number, foot: { x: number; z: number }, angle: number, scale: number) => {
    const cos = Math.cos(angle) * scale, sin = Math.sin(angle) * scale;
    for (let n = from; n < until; n++) {
      const right = (full[n * 3]! - foot.x) / R, up = full[n * 3 + 1]! * UP;
      const a = right * cos + up * sin, b = up * cos - right * sin;
      at.setXYZ(n, foot.x + a * R, Math.max(0, b) / UP, foot.z - a * R);
    }
    touch(from, until);
  };
  return { show, pose };
}

/** Quina da frente de cada construção na imagem. */
const CORNERS: Record<string, [number, number]> = {
  padaria: [1183, 490], restaurante: [1183, 490], estalagem: [1002, 325], ferraria: [714, 345], marcenaria: [714, 345], acougue: [1183, 490], curtume: [527, 642], fundicao: [714, 345], estabulo: [527, 642], adega: [527, 642],
  casa: [527, 642], pesqueiro: [527, 642], serraria: [808, 800],
};
/** Cores de telhado das moradias; a primeira é a do desenho. */
const TONES = [null, "#2f6bb0", "#3f8c50", "#d08a24", "#8a52a0"].map((c) => (c ? new THREE.Color(c) : undefined));
/** Boca da chaminé na imagem. */
const CHIMNEYS: Record<string, [number, number]> = {
  padaria: [1185, 298], restaurante: [1185, 298], estalagem: [973, 66], ferraria: [728, 142], marcenaria: [728, 142], acougue: [1185, 298], curtume: [538, 449], fundicao: [728, 142], casa: [538, 449], pesqueiro: [538, 449],
};
const SAW = 0.86;

/** O que cada chão mostra: 0 é terra batida; os demais mudam a cor dela. */
const DIRT: Partial<Record<Ground, number>> = { road: 0, plaza: 0, sand: 0, clearing: 85, field: 170, stone: 255, rock: 255 };

/** Ruído pronto em textura: calculá-lo a cada pixel pesa no celular. */
function grain(): THREE.DataTexture {
  const random = seeded(3);
  const texture = new THREE.DataTexture(Uint8Array.from({ length: 256 * 256 * 4 }, () => random() * 256), 256, 256);
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.minFilter = texture.magFilter = THREE.LinearFilter;
  texture.needsUpdate = true;
  return texture;
}

function floor(size: number) {
  const cells = size + MARGIN * 2;
  const data = new Uint8Array(cells * cells * 4);
  const mask = new THREE.DataTexture(data, cells, cells);
  mask.minFilter = mask.magFilter = THREE.LinearFilter;
  const paint = (map: { ground: readonly Ground[] }, wooded: (x: number, z: number) => number, meadow: boolean) => {
    for (let j = 0; j < cells; j++) {
      for (let i = 0; i < cells; i++) {
        const kind = groundAt(map, i - MARGIN, j - MARGIN), n = (j * cells + i) * 4;
        const dirt = meadow && (kind === "clearing" || kind === "field") ? undefined : DIRT[kind];
        data[n] = dirt === undefined ? 0 : 255;
        data[n + 1] = kind === "water" || kind === "bridge" ? 255 : 0;
        data[n + 2] = wooded(i - MARGIN, j - MARGIN) * 255;
        data[n + 3] = dirt ?? 0;
      }
    }
    mask.needsUpdate = true;
  };
  const material = new THREE.ShaderMaterial({
    depthWrite: false,
    uniforms: { mask: { value: mask }, grass: { value: tile(grassUrl) }, dirt: { value: tile(dirtUrl) }, water: { value: tile(waterUrl) }, time: { value: 0 }, grain: { value: grain() }, cells: { value: cells } },
    vertexShader: "varying vec2 at; void main(){ at = vec2(position.x, position.z); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }",
    fragmentShader: `
      varying vec2 at; uniform sampler2D mask, grass, dirt, water; uniform float time, cells;
      uniform sampler2D grain;
      float noise(vec2 p){ vec2 i = floor(p), f = fract(p); return texture2D(grain, (i + f*f*(3.-2.*f) + .5) / 256.).r; }
      void main(){
        // Coordenadas do desenho: direita e para cima na tela.
        vec2 s = vec2(at.x - at.y, -(at.x + at.y) * .5) * .70710678;
        vec2 uv = s * ${PX}. / 512.;
        vec2 bend = vec2(noise(at * .45), noise(at * .45 + 31.)) - .5;
        vec2 q = at + bend * 1.3 + (vec2(noise(at * 1.7 + 9.), noise(at * 1.7 + 70.)) - .5) * .5;
        vec4 m = texture2D(mask, (q + ${MARGIN}.) / cells);
        float tuft = (noise(vec2(s.x * 7., s.y * 5.)) - .5) * .2 + (noise(vec2(s.x * 16., s.y * 8.)) - .5) * .16;
        vec3 g = texture2D(grass, uv).rgb;
        g *= .9 + .2 * noise(at * .35 + 5.);
        g = mix(g, g * vec3(.3, .5, .56), smoothstep(.1, .7, m.b + (noise(s * 3.) - .5) * .25));
        vec3 d = texture2D(dirt, uv).rgb;
        float tone = texture2D(mask, (floor(q + ${MARGIN}.) + .5) / cells).a;
        if (tone > .9) d = vec3(dot(d, vec3(.33))) * vec3(.86, .82, .84);
        else if (tone > .5) d *= vec3(.62, .5, .42) * (.86 + .28 * step(.5, fract(at.x * 2.)));
        else if (tone > .2) d = mix(d, g, .45);
        float path = m.r + tuft;
        vec3 c = mix(g, g * vec3(.62, .72, .7), smoothstep(.36, .47, path));
        c = mix(c, d * mix(vec3(.74, .68, .58), vec3(1.), smoothstep(.5, .62, path)), step(.5, path));
        float wet = m.g + tuft * .5;
        vec3 w = texture2D(water, uv + vec2(-.5, -.25) * time * .012).rgb;
        w = mix(w * vec3(.5, .62, .72), w * vec3(.95, 1.02, 1.12), smoothstep(.5, .85, wet));
        c = mix(c, c * vec3(.55, .52, .45), smoothstep(.36, .46, wet));
        c = mix(c, w, step(.46, wet));
        gl_FragColor = vec4(c, 1.);
      }`,
  });
  const plane = new THREE.PlaneGeometry(cells, cells).rotateX(-Math.PI / 2).translate(size / 2, 0, size / 2);
  const mesh = new THREE.Mesh(plane, material);
  mesh.renderOrder = -10;
  return { mesh, paint, tick: (t: number) => (material.uniforms["time"]!.value = t) };
}

/** Sombras no chão, caídas para a direita da tela como na imagem. */
class Shades {
  private readonly at: number[] = [];
  oval(x: number, z: number, r: number) {
    const cx = x + r * 0.45, cz = z - r * 0.35;
    for (let k = 0; k < 14; k++) {
      const p = (a: number) => {
        const right = Math.cos((a / 14) * Math.PI * 2) * r * 1.15, up = Math.sin((a / 14) * Math.PI * 2) * r * 0.9;
        return [cx + (right - up) * R, 0, cz + (-right - up) * R];
      };
      this.at.push(cx, 0, cz, ...p(k), ...p(k + 1));
    }
  }
  /** Lote e a sombra que ele estende. */
  lot(x: number, z: number, w: number, d: number, long: number) {
    const a = long, b = -long * 0.45;
    const ring = [[x, z + d], [x + w, z + d], [x + w + a, z + d + b], [x + w + a, z + b], [x + a, z + b], [x, z]];
    for (let k = 1; k < ring.length - 1; k++) for (const p of [ring[0]!, ring[k]!, ring[k + 1]!]) this.at.push(p[0]!, 0, p[1]!);
  }
  get count(): number {
    return this.at.length / 3;
  }
  mesh() {
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(this.at, 3));
    const mesh = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: 0x3a2430, transparent: true, opacity: 0.3, depthWrite: false, side: THREE.DoubleSide, forceSinglePass: true }));
    mesh.renderOrder = -7;
    mesh.frustumCulled = false;
    return mesh;
  }
}

/** Luz dourada que entra pelo canto de cima, como na imagem. */
function sunbeams(): THREE.Mesh {
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(1.2, 1.1).translate(-0.4, 0.45, 0), new THREE.ShaderMaterial({
    transparent: true, depthTest: false, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: "varying vec2 at; void main(){ at = position.xy * .5 + .5; gl_Position = vec4(position.xy, 0., 1.); }",
    fragmentShader: `
      varying vec2 at;
      void main(){
        vec2 p = vec2(at.x, 1. - at.y);
        float far = length(p * vec2(1., 1.15)), turn = atan(p.y, p.x + .02);
        float ray = .55 + .45 * smoothstep(.2, .9, sin(turn * 17.) * .5 + .5);
        gl_FragColor = vec4(vec3(1., .74, .26) * ray * .6 * pow(max(0., 1. - far / .6), 1.6), 1.);
      }`,
  }));
  mesh.renderOrder = 5;
  mesh.frustumCulled = false;
  return mesh;
}

const BIG = ["arvore1", "arvore2", "arvore3", "arvore7"], SMALL = ["arvore4", "arvore5", "arvore6"];
const FLOWERS = ["flor1", "flor2", "flor3", "flor4", "flor5"];
const STONES = ["pedra1", "pedra2", "pedra3", "pedra4", "pedra5"];
const SIDES = [[1, 0], [-1, 0], [0, 1], [0, -1]] as const;

function landscape(village: Village, models: AssetSet["models"]): Environment {
  const object = new THREE.Group(), size = sizeOf(village), random = seeded(11);
  const cutouts = () => new THREE.MeshBasicMaterial({ map: atlas, alphaTest: 0.5, side: THREE.DoubleSide });
  const standing = new Batch(), lying = new Batch(), shade = new Shades();
  const taken = new Set(village.trees.map((t) => `${t.x},${t.z}`));
  const near = (x: number, z: number, r: number) => {
    let n = 0;
    for (let j = -r; j <= r; j++) for (let i = -r; i <= r; i++) if (taken.has(`${Math.floor(x) + i},${Math.floor(z) + j}`)) n++;
    return n / (2 * r + 1) ** 2;
  };
  const outside = (x: number, z: number) => x < 0 || z < 0 || x >= size || z >= size;
  const ground = floor(size);
  const wooded = (x: number, z: number) => (outside(x, z) ? 0.9 : Math.min(1, near(x, z, 2) * 2.4));
  const town = village.buildings.length > 0;
  ground.paint(village, wooded, town);

  // Árvores: cada célula guarda onde estão a copa e o que fica no lugar dela.
  const plants: { key: string; x: number; z: number; full: [number, number]; rest: [number, number]; trunk: [number, number]; shade: [number, number]; young: boolean }[] = [];
  const planted = new Set((village.groves ?? []).map((t) => `${t.x},${t.z}`));
  const spots = [...village.trees, ...(village.groves ?? [])].map((t) => ({ x: t.x, z: t.z }));
  for (let j = -MARGIN; j < size + MARGIN; j++) for (let i = -MARGIN; i < size + MARGIN; i++) {
    if (outside(i, j) && random() < 0.3 && [-1, 0, 1].every((a) => [-1, 0, 1].every((b) => groundAt(village, i + a, j + b) === "grass"))) spots.push({ x: i, z: j });
  }
  for (const t of spots) {
    const key = `${t.x},${t.z}`, off = outside(t.x, t.z), young = planted.has(key);
    const wood = off ? 1 : near(t.x, t.z, 2);
    const big = !young && wood > 0.2 && random() < 0.75;
    const list = big ? BIG : SMALL, name = list[Math.floor(random() * list.length)]!;
    const scale = 0.85 + random() * 0.25, flip = random() < 0.3;
    const x = t.x + 0.5 + (random() - 0.5) * 0.5, z = t.z + 0.5 + (random() - 0.5) * 0.5;
    const a = standing.count, s = shade.count;
    standing.stand(name, x, z, scale, flip);
    const b = standing.count;
    if (!off) standing.stand(young ? name : "toco", x, z, young ? 0.4 : 0.75, false, young ? 3 : 12);
    // O tronco caído fica ao lado do toco até o fim do dia.
    const c = standing.count;
    if (!off && !young) standing.stand("tronco", x + 1.15, z - 0.35, big ? 1 : 0.75, false, 12);
    if (wood < 0.2) shade.oval(x, z, (big ? 1.7 : 1.05) * scale);
    if (!off) plants.push({ key, full: [a, b], rest: [b, c], trunk: [c, standing.count], shade: [s, shade.count], young, x, z });
  }

  // Construções, de dia e de noite.
  const houses = new Map<string, { day: THREE.Mesh; night: THREE.Mesh | null; lot: [number, number, number, number]; roof: { value: number } }>();
  /** Material de casa: acima desta altura nada aparece, e o cômodo fica à vista. */
  const walls = (roof: { value: number }, tone?: THREE.Color) => {
    const m = cutouts();
    m.onBeforeCompile = (shader) => {
      shader.uniforms["roof"] = roof;
      shader.vertexShader = `varying float tall;\n${shader.vertexShader}`.replace("#include <begin_vertex>", "#include <begin_vertex>\ntall = position.y;");
      shader.fragmentShader = `uniform float roof;\nvarying float tall;\n${shader.fragmentShader}`.replace("#include <map_fragment>", "if (tall > roof) discard;\n#include <map_fragment>");
      if (!tone) return;
      // Só o vermelho das telhas muda de cor; madeira e reboco ficam como são.
      shader.uniforms["tone"] = { value: tone };
      shader.fragmentShader = `uniform vec3 tone;\n${shader.fragmentShader}`.replace("#include <map_fragment>", `#include <map_fragment>
        vec3 k = diffuseColor.rgb;
        float red = k.r / (k.g + .004), tile = max(smoothstep(3.6, 5.2, red), smoothstep(.42, .6, k.r) * smoothstep(1.9, 2.4, red));
        diffuseColor.rgb = mix(k, min(vec3(1.), tone * k.r * 2.), tile * step(.02, k.r));`);
    };
    // Sem isto as casas de cores diferentes dividiriam o mesmo programa.
    m.customProgramCacheKey = () => (tone ? "telhado" : "casa");
    return m;
  };
  const tops: Parameters<typeof shopSigns>[0] = {}, heights: Record<string, number> = {};
  const house = (id: string, x: number, z: number, w: number, d: number, scale = 1, art = id, tone?: number) => {
    const roof = { value: 99 };
    const draw = (name: string) => {
      const batch = new Batch();
      batch.corner(name, CORNERS[art]!, x + w, z + d, scale);
      const mesh = batch.mesh(walls(roof, tone ? TONES[tone] : undefined));
      object.add(mesh);
      return mesh;
    };
    // As moradias ficam de janela acesa à noite.
    const night = PIECES[`${id}_n`] ? draw(`${id}_n`) : null;
    if (night) night.visible = false;
    houses.set(id, { day: draw(art), night, lot: [x, z, w, d], roof });
    shade.lot(x, z, w, d, id === "estalagem" ? 2 : 1.4);
    // Pontos do desenho levados à vertical da quina da frente, que nada encobre.
    const s = scale / PX, [cx, cy] = CORNERS[art]!, piece = PIECES[art]!;
    const lift = (px: number, py: number) => {
      const right = (px - cx) * s;
      return { x: x + w + right * R, y: ((cy - py) * s) / UP, z: z + d - right * R };
    };
    const mouth = CHIMNEYS[art];
    tops[id] = { top: lift(piece.x + piece.w / 2, piece.y + 14), ...(mouth && { chimney: lift(...mouth) }) };
    heights[id] = id === "estalagem" ? 4.3 : 3;
  };
  for (const b of village.buildings) house(b.id, b.x, b.z, b.w, b.d, 1, b.art, b.tone);

  const prop = (p: Prop) => {
    const x = p.x + p.w / 2, z = p.z + p.d / 2;
    const put = (name: string, foot: number, r: number) => {
      standing.stand(name, x, z, 1, false, foot);
      shade.oval(x, z, r);
    };
    if (p.kind === "well") put("poco", 22, 1.25);
    else if (p.kind === "stall") put("banca", 26, 1.2);
    else if (p.kind === "barrel" || p.kind === "crate") put("barril", 8, 0.45);
    else if (p.kind === "bench") put("banco", 18, 0.7);
    else if (p.kind === "coop") put("galinheiro", 18, 0.8);
    else if (p.kind === "lamp") put("lampiao", 4, 0.35);
    else if (p.kind === "rock") put("pedra1", 12, 0.8);
    else if (p.kind === "logs") {
      // Só os apoios: as toras empilhadas são as do estoque.
      for (const k of [0.3, p.d - 0.3]) standing.stand("tora", x, p.z + k, 0.62, true, 9);
      shade.oval(x, z, 0.75);
    }
    else if (p.kind === "vines") for (let k = 0; k < p.w; k++) {
      standing.stand("parreira", p.x + k + 0.5, z, 1, k % 2 === 1, 4);
      shade.oval(p.x + k + 0.5, z, 0.5);
    }
    else if (p.kind === "sty") object.add(pen(p));
    else if (p.kind === "serraria") house("serraria", p.x, p.z, p.w + 0.2, p.d + 0.2, SAW);
    else if (p.kind === "fence") for (let k = 0; k < Math.max(1, p.w / 1.6); k++) standing.stand("cerca", p.x + 0.9 + k * 1.6, z, 1, false, 14);
  };
  village.props.forEach(prop);
  const others = village.props.filter((p) => ["mine", "wall", "gate"].includes(p.kind));
  // A imagem não tem gruta nem portão: esses ainda são os modelos de antes.
  if (others.length && models) object.add(models({ ...village, buildings: [], props: others }));

  const bridges = village.bridges ?? [];
  for (const b of bridges) lying.lay("ponte", b.x + b.w / 2, b.z + b.d / 2, 1.05);
  const bridged = (i: number, j: number) => bridges.some((b) => i >= b.x - 2 && i <= b.x + b.w + 1 && j >= b.z - 1 && j <= b.z + b.d);
  for (let j = 0; j < size; j++) for (let i = 0; i < size; i++) {
    const kind = groundAt(village, i, j), roll = random(), x = i + random(), z = j + random();
    const beside = (k: Ground) => SIDES.some(([a, b]) => groundAt(village, i + a, j + b) === k);
    if (kind === "water") {
      // A margem é uma fileira de pedras, com juncos entre elas.
      for (const [a, b] of SIDES) {
        const next = groundAt(village, i + a, j + b);
        if (next === "water" || next === "bridge" || bridged(i, j)) continue;
        for (const step of [0.25, 0.75]) {
          const along = step + (random() - 0.5) * 0.3, sx = a ? i + (a > 0 ? 1.05 : -0.05) : i + along, sz = b ? j + (b > 0 ? 1.05 : -0.05) : j + along;
          if (random() < 0.86) standing.stand(STONES[Math.floor(random() ** 0.7 * 5)]!, sx, sz, 0.55 + random() * 0.3, random() < 0.5, 8);
          else standing.stand("junco", sx, sz, 0.75 + random() * 0.35, random() < 0.5, 6);
        }
      }
      if (roll < 0.1) lying.lay("lotus", x, z, 0.9);
    }
    const lawn = kind === "grass" || (town && kind === "clearing");
    if (lawn && !taken.has(`${i},${j}`) && !beside("water")) {
      if (roll < 0.14) lying.lay(FLOWERS[Math.floor(random() * FLOWERS.length)]!, x, z);
      else if (roll < 0.146 && !beside("road") && !beside("plaza") && !beside("clearing") && kind === "grass") standing.stand("hortensia", x, z, 0.9, false, 6);
      else if (roll < 0.16 && near(i, j, 2) > 0.2) standing.stand("cogumelos", x, z, 1, random() < 0.5);
    }
  }
  // Flores ao pé das casas, no lado que não tem porta.
  for (const b of village.buildings) {
    if (b.door === "south") {
      standing.stand("hortensia", b.x + b.w + 0.35, b.z + 0.4, 0.6, false, 6);
      lying.lay("flor5", b.x + b.w + 0.5, b.z + 1.4, 0.8);
    } else {
      standing.stand("hortensia", b.x + 0.4, b.z + b.d + 0.35, 0.6, false, 6);
      lying.lay("flor5", b.x + 1.4, b.z + b.d + 0.5, 0.8);
    }
  }

  const flat = lying.mesh(new THREE.MeshBasicMaterial({ map: atlas, transparent: true, depthWrite: false, side: THREE.DoubleSide, forceSinglePass: true }));
  flat.renderOrder = -8;
  const shadows = shade.mesh(), cut = standing.mesh(cutouts());
  const leaves = hider(cut), dark = hider(shadows);
  for (const p of plants) {
    leaves.show(...p.rest, false);
    leaves.show(...p.trunk, false);
  }
  type Plant = (typeof plants)[number];
  const down = new Set<string>(), grown = new Map<string, number>();
  const falling = new Map<Plant, number>();
  let axed: Plant[] = [];
  let clock = 0;
  /** Em pé; caída, com toco; ou rebrotando ao lado dele. */
  const settle = (p: Plant, gone: boolean) => {
    const up = !down.has(p.key) && !gone, size = grown.get(p.key) ?? 0;
    leaves.show(...p.full, up);
    if (!up && !gone && !p.young && size > 0.2) leaves.pose(...p.full, p, 0, 0.15 + size * 0.6);
    leaves.show(...p.rest, !up && !gone && (p.young || size <= 0.2));
    if (p.young && !up && !gone && size) leaves.pose(...p.rest, p, 0, 0.7 + size);
    leaves.show(...p.trunk, !up && !gone && size === 0);
    dark.show(...p.shade, up);
  };
  /** A queda, em segundos de jogo. */
  const FALL = 1.6;
  const signs = shopSigns(tops), line = fishingLine(), beasts = menagerie();
  object.add(ground.mesh, tiles(flat), tiles(shadows), tiles(cut), hill(village), signs.object, line.object, beasts.object, sunbeams());

  const setOpen = (id: string, open: boolean) => {
    const h = houses.get(id);
    if (!h?.night) return;
    h.day.visible = open;
    h.night.visible = !open;
  };
  // A roça é refeita inteira quando algum canteiro muda de cara.
  const crops = new THREE.Group(), cropSkin = cutouts();
  object.add(crops);
  let rows = "";
  const away = new Set<string>();
  const rooms = new Map<string, THREE.Group>();
  let uncovered: string | null = null;
  let before: string | null = null, sprouts = "";
  return {
    pitch: Math.PI / 6,
    object,
    update(seconds) {
      ground.tick(seconds);
      clock = seconds;
      // A cada machadada a árvore estremece.
      for (const p of axed) {
        const blow = (seconds * 1.25) % 1;
        if (!falling.has(p) && !down.has(p.key)) leaves.pose(...p.full, p, Math.exp(-blow * 5) * Math.sin(blow * 26) * 0.03, 1);
      }
      for (const [p, start] of falling) {
        const age = (seconds - start) / FALL;
        if (age >= 0 && age < 1) {
          leaves.pose(...p.full, p, (p.x > p.z ? -1 : 1) * 1.45 * age * age, 1);
          continue;
        }
        falling.delete(p);
        settle(p, away.has(p.key));
      }
    },
    heightAt: () => 0,
    setRelief: () => heights,
    setGround: (next) => ground.paint({ ground: next }, wooded, town),
    setFelled(cells, gone = []) {
      const now = `${cells.join()}|${gone.join()}`;
      if (now === before) return;
      const next = new Set(cells);
      // Uma por vez é o machado; muitas juntas é uma partida que abriu.
      const fresh = before === null ? [] : plants.filter((p) => next.has(p.key) && !down.has(p.key) && !away.has(p.key) && !p.young);
      before = now;
      down.clear();
      away.clear();
      for (const c of cells) down.add(c);
      for (const c of gone) away.add(c);
      for (const p of plants) if (!falling.has(p)) settle(p, away.has(p.key));
      if (fresh.length < 4) for (const p of fresh) {
        leaves.show(...p.full, true);
        falling.set(p, clock);
      }
    },
    setChopping(cells) {
      if (cells.join() === axed.map((p) => p.key).join()) return;
      const before = axed;
      axed = plants.filter((p) => cells.includes(p.key));
      for (const p of before) if (!axed.includes(p) && !falling.has(p)) settle(p, away.has(p.key));
    },
    setPlots(plots) {
      const now = plots.map((p) => p.look).join();
      if (now === rows) return;
      rows = now;
      for (const old of crops.children) (old as THREE.Mesh).geometry.dispose();
      crops.clear();
      const batch = new Batch();
      for (const p of plots) batch.stand(p.look === "horta" ? "horta_madura" : `roca_${p.look}`, p.x, p.z, 1, false, 15);
      if (plots.length) crops.add(batch.mesh(cropSkin));
    },
    setOpened(id) {
      const next = id && id !== "serraria" && houses.has(id) ? id : null;
      if (next === uncovered) return;
      if (uncovered) {
        houses.get(uncovered)!.roof.value = 99;
        rooms.get(uncovered)!.visible = false;
      }
      uncovered = next;
      if (!next) return;
      const h = houses.get(next)!;
      h.roof.value = CUT;
      let inside = rooms.get(next);
      if (!inside) {
        rooms.set(next, (inside = room(next, ...h.lot)));
        object.add(inside);
      }
      inside.visible = true;
    },
    setBeasts: (list, seconds) => beasts.update(list, seconds),
    setRegrowth(sizes) {
      const now = JSON.stringify(sizes);
      if (now === sprouts) return;
      sprouts = now;
      grown.clear();
      for (const [key, size] of Object.entries(sizes)) grown.set(key, size);
      for (const p of plants) if (down.has(p.key) && !falling.has(p)) settle(p, away.has(p.key));
    },
    live(shops, _lots, seconds) {
      signs.update(shops, seconds);
      line.update(shops.find((s) => s.cast)?.cast, seconds);
      for (const shop of shops) setOpen(shop.id, shop.open);
      // A casa não é loja: recolhe-se com a vila.
      if (shops.length) setOpen("casa", shops.some((s) => s.open));
    },
  };
}

/** Cerca do chiqueiro, com o cocho; os porcos são bichos soltos lá dentro. */
function pen({ x, z, w, d }: { x: number; z: number; w: number; d: number }): THREE.Group {
  const group = new THREE.Group();
  const bar = (color: number, sx: number, sy: number, sz: number, px: number, py: number, pz: number) => {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(sx, sy, sz), new THREE.MeshBasicMaterial({ color }));
    mesh.position.set(px, py, pz);
    group.add(mesh);
  };
  const [l, r, t, b] = [x + 0.5, x + w - 0.5, z + 0.5, z + d - 0.5];
  for (let k = 0; k < w; k++) for (const s of [t, b]) bar(0x7a4a24, 0.14, 0.72, 0.14, l + k, 0.36, s);
  for (let k = 1; k < d - 1; k++) for (const s of [l, r]) bar(0x7a4a24, 0.14, 0.72, 0.14, s, 0.36, t + k);
  for (const y of [0.28, 0.56]) {
    for (const s of [t, b]) bar(y > 0.4 ? 0xc08a4c : 0xa87440, w - 1, 0.1, 0.07, (l + r) / 2, y, s);
    for (const s of [l, r]) bar(y > 0.4 ? 0xa87440 : 0x8e6034, 0.07, 0.1, d - 1, s, y, (t + b) / 2);
  }
  bar(0x6e4326, 1.3, 0.22, 0.4, l + 1.1, 0.11, t + 0.45);
  bar(0xe0b850, 1.1, 0.06, 0.24, l + 1.1, 0.23, t + 0.45);
  return group;
}

/** Desenho de cada planta depois de pronta. */
const PLANS: Record<string, string> = { abrigo: "pesqueiro", cabana: "pesqueiro", sobrado: "casa", casinha: "casa", morada: "casa", moinho: "padaria", serra: "serraria", caca: "pesqueiro" };

/** Obra: a construção sobe do chão ao telhado, entre andaimes, conforme o serviço anda. */
function site(base: SiteArt, blueprint: string, w: number, d: number): SiteArt {
  const name = PLANS[blueprint] ?? (blueprint === "banca" ? "banca" : null);
  if (!name) return base;
  const object = new THREE.Group(), p = PIECES[name]!;
  const material = new THREE.MeshBasicMaterial({ map: atlas, alphaTest: 0.5, side: THREE.DoubleSide });
  const batch = new Batch();
  if (PLANS[blueprint]) batch.corner(name, CORNERS[name]!, w, d, blueprint === "serra" ? SAW : 0.9);
  else batch.stand(name, w / 2, d / 2, 1, false, 26);
  const mesh = batch.mesh(material);
  const height = { value: 0 };
  // Só aparece o que está abaixo da altura já erguida no desenho.
  material.onBeforeCompile = (shader) => {
    shader.uniforms["risen"] = height;
    shader.fragmentShader = `uniform float risen;\n${shader.fragmentShader}`.replace("#include <map_fragment>", "if (vMapUv.y > risen) discard;\n#include <map_fragment>");
  };
  const floorAt = 1 - (p.v + p.h) / SH;
  const poles = new THREE.Group(), wood = new THREE.MeshBasicMaterial({ color: 0x8a5228 }), light = new THREE.MeshBasicMaterial({ color: 0xc08a4c });
  const tall = blueprint === "banca" ? 1.5 : 2.6;
  const bar = (sx: number, sy: number, sz: number, x: number, y: number, z: number, m = wood) => {
    const b = new THREE.Mesh(new THREE.BoxGeometry(sx, sy, sz), m);
    b.position.set(x, y, z);
    poles.add(b);
  };
  for (const [x, z] of [[-0.1, d + 0.15], [w / 2, d + 0.15], [w + 0.15, d + 0.15], [w + 0.15, 0]] as const) bar(0.09, tall, 0.09, x, tall / 2, z);
  for (const y of [tall * 0.45, tall * 0.85]) {
    bar(w + 0.4, 0.07, 0.22, w / 2, y, d + 0.18, light);
    bar(0.22, 0.07, d + 0.3, w + 0.18, y, d / 2, light);
  }
  object.add(base.object, mesh, poles);
  return {
    object,
    update(look) {
      const rising = look.progress > 0 && !look.done;
      base.object.visible = !look.done && !rising;
      if (base.object.visible) base.update(look);
      mesh.visible = look.done || rising;
      poles.visible = rising;
      height.value = look.done ? 2 : floorAt + (p.h / SH) * (0.12 + 0.88 * look.progress);
    },
  };
}

/** Toras do estoque, empilhadas em pirâmide. */
function logs(): StockArt {
  const object = new THREE.Group(), material = new THREE.MeshBasicMaterial({ map: atlas, alphaTest: 0.5, side: THREE.DoubleSide });
  const pile = Array.from({ length: 9 }, (_, n) => {
    const row = n < 4 ? 0 : n < 7 ? 1 : 2, k = n - [0, 4, 7][row]!;
    const batch = new Batch();
    // Um pouco à frente das de baixo, para cobri-las.
    batch.stand("tora", (k + row / 2 - 1.5) * 0.24 + row * 0.05, (1.5 - k - row / 2) * 0.24 + row * 0.05, 0.9, false, 9 - row * 11);
    const mesh = batch.mesh(material);
    object.add(mesh);
    return mesh;
  });
  return { object, update: (count) => pile.forEach((mesh, n) => (mesh.visible = n < count)) };
}

/** Lona e fogueira de quem ainda não tem casa. */
function camp(): StockArt {
  const batch = new Batch();
  batch.stand("acampamento", 0, 0, 1, false, 14);
  const object = batch.mesh(new THREE.MeshBasicMaterial({ map: atlas, alphaTest: 0.5, side: THREE.DoubleSide }));
  return { object, update: (count) => (object.visible = count > 0) };
}

export function paintedAssets(base: AssetSet): AssetSet {
  return {
    ...base,
    interior: (plan) => interiorScene(plan, base.restIcon),
    environment: (village) => (village.dark ? base.environment(village) : landscape(village, base.models)),
    stock: (item) => (item === "tora" ? logs() : item === "lona" ? camp() : base.stock(item)),
    site: (blueprint, w, d) => site(base.site(blueprint, w, d), blueprint, w, d),
    character: (id) => (id === "lobo" || id.startsWith("bicho:") ? base.character(id) : person(id)),
  };
}
