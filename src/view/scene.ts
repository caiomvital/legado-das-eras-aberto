import { Sharpness } from "./sharpness";
import * as THREE from "three";
import { regionOf, REGIONS, type RegionId } from "../content/regioes";
import type { Ground, Village } from "../content/vila";
import type { PersonState } from "../sim/game";
import type { Point } from "../sim/grid";
import { PERSON_HITBOX, pickBox, type Box } from "../sim/pick";
import type { AssetSet, BeastLook, PlotLook, CharacterArt, Environment, PreviewArt, ShopLook, SiteArt, SiteLook, StockArt } from "./assets";
import { PITCH, clampZoom, screenToWorld, worldToScreen } from "./camera-math";

/** Altura do mundo visível no zoom 1x, calibrada pelo panorama. */
export const VIEW_HEIGHT = 28;
const BASE_YAW = Math.PI / 4;
const DISTANCE = 90;

const SHADE = {
  geometry: new THREE.CircleGeometry(1, 14).rotateX(-Math.PI / 2),
  material: new THREE.MeshBasicMaterial({ color: 0x1a1420, transparent: true, opacity: 0.34, depthWrite: false }),
};

export interface FrameView {
  /** Árvores caídas, por célula na grade comum. */
  /** `grown`: quanto já rebrotou, de 0 a 1. */
  felled: (Point & { grown?: number })[];
  /** Árvores em corte neste momento. */
  chopping: Point[];
  /** Bichos da Vila do Cedro. */
  beasts: BeastLook[];
  /** Canteiros das roças, em coordenadas da grade comum. */
  plots: PlotLook[];
  /** Árvores tiradas de vez e mudas ainda não plantadas: nada no lugar. */
  vanished: Point[];
  actors: PersonState[];
  /** Quem a câmera acompanha e recebe o marcador. */
  focus: string;
  /** Quem está fora da vila: segue como foco da câmera, mas não é desenhado. */
  gone?: string | null;
  destination: Point | undefined;
  /** O herói vai a cavalo: é desenhado mais alto, sobre a sela. */
  riding?: boolean;
  /** Segundos de jogo: param junto com a pausa. */
  worldSeconds: number;
  contemplating: boolean;
  sites: ({ id: string; blueprint: string; x: number; z: number; w: number; d: number } & SiteLook)[];
  shops: ShopLook[];
  /** Outra figura mostrada em silhueta quando encoberta, além do foco. */
  reveal: string | null;
  /** Prédio de telhado aberto. */
  opened?: string | null;
  /** Item de missão visível no chão. */
  item: { id: string; position: Point } | null;
  /** Sinal de pedido sobre uma pessoa. */
  sign: { id: string; kind: "pedido" | "entrega" } | null;
  stocks: { key: string; item: string; position: Point; count: number }[];
  /** Lote sendo escolhido. */
  preview: { x: number; z: number; w: number; d: number; valid: boolean } | null;
}

interface Actor {
  art: CharacterArt;
  zzz: THREE.Object3D;
  shade: THREE.Mesh;
  /** Posição dos pés no último quadro, usada no clique. */
  feet: THREE.Vector3;
}

/** Cor além da borda do mapa, conforme o terreno em volta. */
const BEYOND: Record<string, number> = { grass: 0x47a53f, water: 0x3a97cf, costa: 0x47a53f, sand: 0xe0ae5c, snow: 0xcfdfec, dentro: 0x1d1622, rock: 0x4a4458, swamp: 0x4b431c };

/** Refaz as posições do que está visível. Um objeto escondido é refeito quando volta a aparecer. */
function refresh(object: THREE.Object3D, moved: boolean): void {
  if (!object.visible) return;
  if (object.matrixAutoUpdate) object.updateMatrix();
  if (object.matrixWorldNeedsUpdate || moved) {
    if (object.parent) object.matrixWorld.multiplyMatrices(object.parent.matrixWorld, object.matrix);
    else object.matrixWorld.copy(object.matrix);
    object.matrixWorldNeedsUpdate = false;
    moved = true;
  }
  for (const child of object.children) refresh(child, moved);
}

export class VillageScene {
  zoom = 1;
  following = true;
  private readonly quarters = new THREE.Group();
  private item: THREE.Object3D | null = null;
  private readonly signs = new Map<string, THREE.Object3D>();
  private yaw = BASE_YAW;
  private readonly target = new THREE.Vector3();
  private readonly renderer: THREE.WebGLRenderer;
  private readonly sharpness = new Sharpness(window.devicePixelRatio, matchMedia("(pointer: coarse)").matches);
  private readonly scene = new THREE.Scene();
  private readonly camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 1, 250);
  private readonly raycaster = new THREE.Raycaster();
  private readonly environment: Environment;
  private readonly valley: Environment;
  private readonly archive: Environment;
  private readonly sun: THREE.DirectionalLight;
  private region: RegionId = "cedro";
  /** Centro da área iluminada: acompanha a câmera em saltos. */
  private readonly sunAt = new THREE.Vector3(Number.NaN, 0, 0);
  /** O lugar distante que está sendo visitado. */
  private stage: Environment | null = null;
  private readonly buildingBoxes: Box[];
  private readonly oldHeights: number[];
  private readonly actors = new Map<string, Actor>();
  private readonly sites = new Map<string, { art: SiteArt; state: string }>();
  private readonly stocks = new Map<string, StockArt>();
  private preview: { art: PreviewArt; size: string } | null = null;
  /** Volumes clicáveis além das construções fixas. */
  extraBoxes: Box[] = [];
  private readonly assets: AssetSet;
  private readonly ring: THREE.Object3D;
  private readonly marker: THREE.Object3D;
  private readonly destination: THREE.Object3D;

  constructor(canvas: HTMLCanvasElement, village: Village, valley: Village, archive: Village, ids: string[], assets: AssetSet) {
    // Sem suavização de bordas: nos recortes de pixel art ela não aparece e custa quase metade do quadro.
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: "high-performance" });
    this.renderer.setPixelRatio(this.sharpness.ratio);
    // As posições são refeitas em `refresh`, que pula o que está escondido.
    this.scene.matrixWorldAutoUpdate = false;
    this.renderer.shadowMap.enabled = true;
    // Cenário estático: as sombras só são refeitas quando a câmera muda de área.
    this.renderer.shadowMap.autoUpdate = false;
    this.renderer.shadowMap.needsUpdate = true;
    this.scene.background = new THREE.Color(0x47a53f);

    this.scene.add(new THREE.HemisphereLight(0xfff4dc, 0x5a6b86, 1.9));
    const sun = new THREE.DirectionalLight(0xfff0cc, 1.7);
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    Object.assign(sun.shadow.camera, { left: -32, right: 32, top: 32, bottom: -32, near: 1, far: 90 });
    this.scene.add(sun, sun.target);
    this.sun = sun;

    this.assets = assets;
    this.environment = assets.environment(village);
    this.scene.add(this.environment.object);
    this.valley = assets.environment(valley);
    this.valley.object.position.x = REGIONS.vau.x0;
    this.valley.object.visible = false;
    this.scene.add(this.valley.object);
    this.archive = assets.environment(archive);
    this.archive.object.position.x = REGIONS.arquivo.x0;
    this.archive.object.visible = false;
    this.scene.add(this.archive.object);
    this.buildingBoxes = village.buildings.map((b) => ({
      id: b.id,
      min: { x: b.x + 0.15, y: 0, z: b.z + 0.15 },
      max: { x: b.x + b.w - 0.15, y: b.height, z: b.z + b.d - 0.15 },
    }));

    this.oldHeights = village.buildings.map((b) => b.height);
    for (const id of ids) this.actor(id);

    this.ring = assets.selectionRing();
    this.destination = assets.destination();
    this.destination.visible = false;
    this.marker = assets.selectionMarker();
    this.scene.add(this.ring, this.destination, this.marker);

    this.target.set(village.spawn.x, 0, village.spawn.z);
    this.resize();
  }

  /** Quem não estava no elenco entra na primeira vez em que aparece. */
  private actor(id: string): Actor {
    let found = this.actors.get(id);
    if (!found) {
      const art = this.assets.character(id);
      const zzz = this.assets.restIcon();
      zzz.visible = art.ghost.visible = false;
      const shade = new THREE.Mesh(SHADE.geometry, SHADE.material);
      shade.scale.set(0.36, 1, 0.24);
      this.scene.add(art.ghost, art.object, zzz, shade);
      this.actors.set(id, (found = { art, zzz, shade, feet: new THREE.Vector3() }));
    }
    return found;
  }

  /** Cada cenário pede a inclinação em que foi desenhado. */
  private get pitch(): number {
    const shown = this.region === "cedro" ? this.environment : this.region === "vau" ? this.valley : this.region === "fora" ? this.stage : null;
    return shown?.pitch ?? PITCH;
  }

  get cameraYaw(): number {
    return this.yaw;
  }

  setZoom(zoom: number): void {
    this.zoom = clampZoom(zoom);
    this.resize();
  }

  recenter(): void {
    this.following = true;
  }

  /** Arrasto em pixels CSS: o chão acompanha o ponteiro. */
  pan(dx: number, dy: number): void {
    this.following = false;
    const unit = VIEW_HEIGHT / this.zoom / this.renderer.domElement.clientHeight;
    const move = screenToWorld(-dx * unit, (dy * unit) / Math.sin(this.pitch), this.yaw);
    const { x0, size } = REGIONS[this.region];
    this.target.x = THREE.MathUtils.clamp(this.target.x + move.x, x0, x0 + size);
    this.target.z = THREE.MathUtils.clamp(this.target.z + move.z, 0, size);
  }

  resize(): void {
    const canvas = this.renderer.domElement;
    const width = canvas.clientWidth || window.innerWidth;
    const height = canvas.clientHeight || window.innerHeight;
    this.renderer.setSize(width, height, false);
    const halfH = VIEW_HEIGHT / this.zoom / 2;
    const halfW = halfH * (width / height);
    Object.assign(this.camera, { left: -halfW, right: halfW, top: halfH, bottom: -halfH });
    this.camera.updateProjectionMatrix();
  }

  /** Ponto do chão sob o ponteiro, ou a construção clicada. */
  pick(clientX: number, clientY: number): { point: Point; buildingId?: string } | null {
    const rect = this.renderer.domElement.getBoundingClientRect();
    const ndc = new THREE.Vector2(
      ((clientX - rect.left) / rect.width) * 2 - 1,
      -((clientY - rect.top) / rect.height) * 2 + 1,
    );
    this.raycaster.setFromCamera(ndc, this.camera);
    const ground = this.raycaster.ray.intersectPlane(new THREE.Plane(new THREE.Vector3(0, 1, 0), 0), new THREE.Vector3());
    if (!ground) return null;
    const { origin, direction } = this.raycaster.ray;
    const buildingId = pickBox(origin, direction, [...this.extraBoxes, ...this.buildingBoxes]);
    const point = { x: ground.x, z: ground.z };
    return buildingId ? { point, buildingId } : { point };
  }

  /** Pessoa desenhada sob o ponteiro, a mais próxima da câmera. */
  pickActor(clientX: number, clientY: number): string | null {
    const rect = this.renderer.domElement.getBoundingClientRect();
    const unit = rect.height / (VIEW_HEIGHT / this.zoom);
    let best: { id: string; y: number } | null = null;
    for (const [id, actor] of this.actors) {
      if (!actor.art.object.visible) continue;
      const feet = actor.feet.clone().project(this.camera);
      const x = rect.left + ((feet.x + 1) / 2) * rect.width;
      const y = rect.top + ((1 - feet.y) / 2) * rect.height;
      const inside =
        Math.abs(clientX - x) <= Math.max(12, (PERSON_HITBOX.width * unit) / 2) &&
        clientY <= y + 6 &&
        clientY >= y - Math.max(30, PERSON_HITBOX.height * unit);
      if (inside && (!best || y > best.y)) best = { id, y };
    }
    return best?.id ?? null;
  }

  /** As sombras cobrem um quadrado em volta da câmera, que muda de lugar aos saltos. */
  private light(): void {
    if (Math.abs(this.target.x - this.sunAt.x) < 9 && Math.abs(this.target.z - this.sunAt.z) < 9) return;
    this.sunAt.set(Math.round(this.target.x / 8) * 8, 0, Math.round(this.target.z / 8) * 8);
    this.sun.target.position.copy(this.sunAt);
    this.sun.position.set(this.sunAt.x + 8, 30, this.sunAt.z + 20);
    this.renderer.shadowMap.needsUpdate = true;
  }

  /** Leva a câmera a um ponto da região, sem seguir ninguém. */
  lookAt(point: Point): void {
    this.following = false;
    this.target.set(point.x, 0, point.z);
  }

  /** Metade do que a câmera mostra no chão, em células: largura e profundidade. */
  get half(): { w: number; h: number } {
    const { clientWidth, clientHeight } = this.renderer.domElement;
    const h = VIEW_HEIGHT / this.zoom / 2;
    return { w: (h * clientWidth) / clientHeight, h: h / Math.sin(this.pitch) };
  }

  setRelief(on: boolean): void {
    // As novas têm outra altura: o clique no telhado também conta.
    const heights = this.environment.setRelief?.(on) ?? {};
    this.buildingBoxes.forEach((box, n) => (box.max.y = heights[box.id] ?? this.oldHeights[n]!));
  }

  /** Centro do que se vê, em coordenadas do mundo. */
  get center(): Point {
    return { x: this.target.x, z: this.target.z };
  }

  render(frame: FrameView, dt: number): void {
    if (this.sharpness.watch(performance.now())) this.renderer.setPixelRatio(this.sharpness.ratio);
    // No Arquivo a câmera fica de frente para as paredes: cima é o fundo do corredor.
    // Fora dali não há giro: a arte da V1 é desenhada de um ângulo só.
    this.yaw = this.region === "arquivo" ? 0 : BASE_YAW;

    const focus = frame.actors.find((a) => a.id === frame.focus)!;
    const region = regionOf(focus.position).id;
    if (region !== this.region) this.showRegion(region, focus.position);
    if (this.following) {
      const k = Math.min(1, dt * 8);
      const room = this.region === "fora" ? this.stage?.middle : undefined;
      // Cabendo na tela, a sala fica parada no meio; senão, a câmera segue o herói sem perder a sala.
      const hold = room ? (this.half.w >= room.reach ? 1 : 0.4) : 0;
      const toX = focus.position.x + (room ? (room.x + REGIONS.fora.x0 - focus.position.x) * hold : 0);
      const toZ = focus.position.z + (room ? (room.z - focus.position.z) * hold : 0);
      this.target.x += (toX - this.target.x) * k;
      this.target.z += (toZ - this.target.z) * k;
    }
    this.light();
    this.environment.turn?.(this.yaw);
    const flat = Math.cos(this.pitch) * DISTANCE;
    this.camera.position.set(
      this.target.x + Math.sin(this.yaw) * flat,
      Math.sin(this.pitch) * DISTANCE,
      this.target.z + Math.cos(this.yaw) * flat,
    );
    this.camera.lookAt(this.target);

    const seconds = frame.worldSeconds;
    for (const [id, actor] of this.actors) {
      if (!frame.actors.some((a) => a.id === id)) actor.art.object.visible = actor.art.ghost.visible = actor.zzz.visible = actor.shade.visible = false;
    }
    for (const a of frame.actors) {
      const actor = this.actor(a.id);
      const view = worldToScreen(a.dirX, a.dirZ, this.yaw);
      const action = a.moving ? "walk" : a.working ? "work" : "idle";
      const here = regionOf(a.position).id === this.region;
      if (here) actor.art.update({ ...view, action: frame.riding && a.id === frame.focus ? "idle" : action, phase: action === "walk" ? a.travelled : seconds, carrying: a.carrying });
      const { x, z } = a.position;
      const ground = this.region === "cedro" ? this.environment : this.region === "vau" ? this.valley : this.region === "arquivo" ? this.archive : this.stage;
      const riding = !!frame.riding && a.id === frame.focus;
      const y = (ground?.heightAt(x - REGIONS[this.region].x0, z) ?? 0) + (riding ? 0.62 : 0);
      actor.feet.set(x, y, z);
      actor.art.object.position.copy(actor.feet);
      actor.shade.position.set(x, y + 0.026, z);
      actor.shade.visible = here && a.id !== frame.gone;
      actor.art.ghost.position.copy(actor.feet);
      actor.art.object.visible = here && a.id !== frame.gone;
      actor.art.ghost.visible = here && a.id !== frame.gone && (a.id === frame.focus || a.id === frame.reveal);
      actor.zzz.visible = here && a.resting;
      actor.zzz.position.set(x, y + 1.5 + Math.sin(seconds * 2) * 0.08, z);
      if (a.id === frame.focus) {
        this.ring.position.set(x, y + 0.03, z);
        this.marker.position.set(x, y + 2.2 + Math.sin(seconds * 4) * 0.08, z);
      }
    }
    this.ring.visible = this.marker.visible = !frame.contemplating && !frame.gone;

    this.destination.visible = frame.destination !== undefined && !frame.contemplating;
    if (frame.destination) this.destination.position.set(frame.destination.x, 0.09, frame.destination.z);

    const cells = (from: number, until: number, x0: number, list = frame.felled) => list.flatMap((t) => (t.x >= from && t.x < until ? [`${t.x - x0},${t.z}`] : []));
    const { cedro, vau } = REGIONS;
    this.environment.setFelled?.(cells(cedro.x0, cedro.size, cedro.x0));
    this.valley.setFelled?.(cells(vau.x0, vau.x0 + vau.size, vau.x0), cells(vau.x0, vau.x0 + vau.size, vau.x0, frame.vanished));
    const grown = (x0: number, size: number) => Object.fromEntries(frame.felled.flatMap((t) => (t.x >= x0 && t.x < x0 + size && t.grown ? [[`${t.x - x0},${t.z}`, t.grown]] : [])));
    this.environment.setRegrowth?.(grown(cedro.x0, cedro.size));
    this.valley.setRegrowth?.(grown(vau.x0, vau.size));
    const axed = (x0: number, size: number) => frame.chopping.flatMap((t) => (t.x >= x0 && t.x < x0 + size ? [`${t.x - x0},${t.z}`] : []));
    this.environment.setChopping?.(axed(cedro.x0, cedro.size));
    this.valley.setChopping?.(axed(vau.x0, vau.size));
    const tilled = (x0: number, size: number) => frame.plots.filter((p) => p.x >= x0 && p.x < x0 + size).map((p) => ({ ...p, x: p.x - x0 }));
    this.environment.setPlots?.(tilled(cedro.x0, cedro.size));
    this.valley.setPlots?.(tilled(vau.x0, vau.size));
    if (this.region === "vau") this.valley.setBeasts?.(frame.beasts.map((b) => ({ ...b, x: b.x - REGIONS.vau.x0 })), seconds);
    if (this.region === "cedro") this.environment.setBeasts?.(frame.beasts, seconds);
    this.environment.update(seconds);
    if (this.region === "cedro") this.environment.setOpened?.(frame.opened ?? null);
    if (this.region === "cedro") this.environment.live?.(frame.shops, frame.sites, seconds);
    this.valley.update(seconds);
    this.stage?.update(seconds);
    this.syncWorks(frame);
    this.syncQuest(frame, seconds);
    refresh(this.scene, false);
    this.renderer.render(this.scene, this.camera);
  }

  setValleyGround(ground: Ground[]): void {
    this.valley.setGround?.(ground);
  }

  /** Estacas dos quarteirões do Vau, em coordenadas da região. */
  setQuarters(list: { x: number; z: number; w: number; d: number; use: string | null }[]): void {
    this.quarters.clear();
    this.valley.object.add(this.quarters);
    for (const q of list) {
      const art = this.assets.quarter(q.w, q.d, q.use);
      art.position.set(q.x, 0, q.z);
      this.quarters.add(art);
    }
    this.renderer.shadowMap.needsUpdate = true;
  }

  /** Troca o lugar distante, devolvendo à placa de vídeo o que o anterior usava. */
  setStage(next: Environment | null, around = "grass"): void {
    (this.scene.background as THREE.Color).set(BEYOND[around] ?? BEYOND["grass"]!);
    if (this.stage) {
      this.scene.remove(this.stage.object);
      this.stage.object.traverse((child) => {
        const { geometry, material } = child as THREE.Mesh;
        geometry?.dispose();
        for (const m of material ? [material].flat() : []) {
          (m as THREE.MeshBasicMaterial).map?.dispose();
          m.dispose();
        }
      });
    }
    this.stage = next;
    if (next) {
      next.object.position.x = REGIONS.fora.x0;
      next.object.visible = this.region === "fora";
      this.scene.add(next.object);
    }
    this.renderer.shadowMap.needsUpdate = true;
  }

  /** Só a região em foco é desenhada; a outra continua existindo na simulação. */
  private showRegion(id: RegionId, at: Point): void {
    this.region = id;
    this.following = true;
    this.target.set(at.x, 0, at.z);
    this.environment.object.visible = id === "cedro";
    this.valley.object.visible = id === "vau";
    this.archive.object.visible = id === "arquivo";
    if (this.stage) this.stage.object.visible = id === "fora";
    this.sunAt.set(Number.NaN, 0, 0);
  }

  private syncQuest(frame: FrameView, seconds: number): void {
    if (frame.item && !this.item) this.scene.add((this.item = this.assets.questItem(frame.item.id)));
    if (this.item) {
      this.item.visible = frame.item !== null;
      if (frame.item) this.item.position.set(frame.item.position.x, 0, frame.item.position.z);
    }
    for (const sign of this.signs.values()) sign.visible = false;
    const who = frame.sign && !frame.contemplating ? this.actors.get(frame.sign.id) : undefined;
    if (who && frame.sign) {
      let sign = this.signs.get(frame.sign.kind);
      if (!sign) {
        sign = this.assets.questSign(frame.sign.kind);
        this.signs.set(frame.sign.kind, sign);
        this.scene.add(sign);
      }
      sign.visible = true;
      sign.position.set(who.feet.x, 2.15 + Math.sin(seconds * 3) * 0.08, who.feet.z);
    }
  }

  private syncWorks(frame: FrameView): void {
    let shadows = false;
    for (const [id, site] of this.sites) {
      if (frame.sites.some((s) => s.id === id)) continue;
      this.scene.remove(site.art.object);
      this.sites.delete(id);
      shadows = true;
    }
    for (const s of frame.sites) {
      let site = this.sites.get(s.id);
      if (!site) {
        site = { art: this.assets.site(s.blueprint, s.w, s.d), state: "" };
        this.scene.add(site.art.object);
        this.sites.set(s.id, site);
      }
      // Reposicionada sempre: um jogo carregado pode reutilizar o ID em outro lote.
      site.art.object.position.set(s.x, 0, s.z);
      const state = `${s.x},${s.z}/${s.delivered}/${s.required}/${Math.floor(s.progress * 10)}/${s.done}`;
      if (state !== site.state) {
        site.state = state;
        site.art.update(s);
        shadows = true;
      }
    }
    if (shadows) this.renderer.shadowMap.needsUpdate = true;

    for (const s of frame.stocks) {
      let art = this.stocks.get(s.key);
      if (!art) {
        art = this.assets.stock(s.item);
        art.object.position.set(s.position.x, 0, s.position.z);
        this.scene.add(art.object);
        this.stocks.set(s.key, art);
      }
      art.update(s.count);
    }

    const p = frame.preview;
    if (p) {
      const size = `${p.w}x${p.d}`;
      if (this.preview?.size !== size) {
        if (this.preview) this.scene.remove(this.preview.art.object);
        this.preview = { art: this.assets.preview(p.w, p.d), size };
        this.scene.add(this.preview.art.object);
      }
      this.preview.art.object.position.set(p.x, 0, p.z);
      this.preview.art.setValid(p.valid);
    }
    if (this.preview) this.preview.art.object.visible = p !== null;
  }

  /** Posição na tela (pixels CSS) de um ponto do chão. */
  project(point: Point): { x: number; y: number } {
    const v = new THREE.Vector3(point.x, 0, point.z).project(this.camera);
    const rect = this.renderer.domElement.getBoundingClientRect();
    return { x: rect.left + ((v.x + 1) / 2) * rect.width, y: rect.top + ((1 - v.y) / 2) * rect.height };
  }
}
