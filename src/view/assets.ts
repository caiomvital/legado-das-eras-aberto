/**
 * Contrato entre a cena e os recursos visuais. Para trocar os gráficos,
 * implemente AssetSet e troque a linha que o cria em main.ts.
 */
import type * as THREE from "three";
import type { Interior } from "../content/interiores";
import type { PlaceMap } from "../content/lugares";
import type { Ground, Village } from "../content/vila";
import type { Point } from "../sim/grid";

export interface Pose {
  /** Direção do olhar em relação à tela; cada arte escolhe quantas direções usa. */
  right: number;
  up: number;
  action: "idle" | "walk" | "work";
  /** Células andadas ao caminhar; segundos de jogo nos demais casos. */
  phase: number;
  /** ID do item carregado. */
  carrying: string | null;
}

export interface CharacterArt {
  /** Origem nos pés. */
  object: THREE.Object3D;
  /** Versão mostrada por cima do que encobre o personagem em foco. */
  ghost: THREE.Object3D;
  update(pose: Pose): void;
}

export interface Lot { x: number; z: number; w: number; d: number }

/** O que se vê de uma loja por fora. */
export interface ShopLook {
  id: string;
  working: boolean;
  open: boolean;
  lack: string | null;
  /** Linha de pesca na água: de onde e para onde. */
  cast?: { from: { x: number; z: number }; to: { x: number; z: number } };
}

/** Um bicho solto, em coordenadas da região. */
export interface BeastLook {
  id: string; kind: "gato" | "galinha" | "porco" | "cavalo" | "coelho" | "veado" | "javali" | "perdiz" | "lobo";
  x: number; z: number; dirX: number; dirZ: number; travelled: number;
  mood: "anda" | "foge" | "cisca" | "parado" | "senta" | "dorme";
  /** Filhote, desenhado menor. */
  young?: boolean;
}

/** Um canteiro da roça, em coordenadas da região. */
export interface PlotLook { x: number; z: number; look: "restolho" | "lavrada" | "broto" | "verde" | "madura" | "horta" }

export interface Environment {
  /** Inclinação da câmera para a qual foi desenhado; sem ela vale a comum. */
  pitch?: number;
  /** Sala: a câmera fica no meio dela quando cabe na tela (`reach` é metade da largura vista). */
  middle?: Point & { reach: number };
  /** Terreno, água, construções, objetos e vegetação. */
  object: THREE.Object3D;
  /** Animações puramente visuais. As sombras são calculadas só na abertura. */
  update(worldSeconds: number): void;
  /** Guinada da câmera, para o que é desenhado por vista. */
  turn?(yaw: number): void;
  /** Liga as construções feitas no Blender e devolve a altura clicável de cada uma. */
  setRelief?(on: boolean): Record<string, number>;
  /** Estado das lojas e lotes ocupados por obras, que escondem os enfeites. */
  /** Árvores caídas, como "x,z" da célula em coordenadas da região. As de `gone` somem sem deixar toco. */
  setFelled?(cells: string[], gone?: string[]): void;
  /** Quanto cada árvore caída já rebrotou, de 0 a 1, pela mesma célula. */
  setRegrowth?(grown: Record<string, number>): void;
  /** Árvore que está levando machadadas agora. */
  setChopping?(cells: string[]): void;
  /** Abre o telhado de um prédio, ou fecha todos com null. */
  setOpened?(id: string | null): void;
  setPlots?(plots: PlotLook[]): void;
  setBeasts?(beasts: BeastLook[], worldSeconds: number): void;
  /** Repinta o chão quando um quarteirão muda. */
  setGround?(ground: Ground[]): void;
  live?(shops: ShopLook[], lots: Lot[], worldSeconds: number): void;
  /** Altura em que se apoiam pés e marcadores, por exemplo sobre a ponte. */
  heightAt(x: number, z: number): number;
}

/** Uma sala em que se entra. */
export interface InteriorArt extends Environment {
  /** Quartos ocupados (pelo número da porta) e onde há pratos servidos. */
  sync(rooms: number[], plates: Point[], cooking: boolean, night: boolean): void;
}

export interface SiteLook {
  delivered: number;
  required: number;
  /** De 0 a 1. */
  progress: number;
  done: boolean;
}

export interface SiteArt {
  /** Origem no canto do lote (menor x, menor z). */
  object: THREE.Object3D;
  update(look: SiteLook): void;
}

export interface StockArt {
  object: THREE.Object3D;
  update(count: number): void;
}

export interface PreviewArt {
  object: THREE.Object3D;
  setValid(valid: boolean): void;
}

export interface AssetSet {
  /** Obra de uma planta, do terreno marcado à construção pronta. */
  site(blueprint: string, w: number, d: number): SiteArt;
  /** Pilha visível de um material em um estabelecimento. */
  stock(item: string): StockArt;
  preview(w: number, d: number): PreviewArt;
  /** Estacas de um quarteirão, com a origem no canto; `use` nulo é um que ainda se pode marcar. */
  quarter(w: number, d: number, use: string | null): THREE.Object3D;
  /** Item de missão caído no chão, com a origem na base. */
  questItem(id: string): THREE.Object3D;
  /** Sinal sobre quem tem um pedido ou espera uma entrega. */
  questSign(kind: "pedido" | "entrega"): THREE.Object3D;
  /** Modelos soltos de construções e objetos, para um conjunto que ainda não desenhe todos. */
  models?(village: Village): THREE.Object3D;
  environment(village: Village): Environment;
  character(id: string): CharacterArt;
  /** Um lugar distante, montado na hora da visita. */
  place(map: PlaceMap): Environment;
  interior?(plan: Interior): InteriorArt;
  selectionRing(): THREE.Object3D;
  selectionMarker(): THREE.Object3D;
  destination(): THREE.Object3D;
  restIcon(): THREE.Object3D;
  /** Cor que identifica a pessoa na interface. */
  color(id: string): string;
}

/** O que um conjunto de base precisa cobrir; os lugares ficam por conta do conjunto final. */
export type BaseAssets = Omit<AssetSet, "place">;
