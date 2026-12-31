/**
 * Construções feitas no Blender por `python tools/art/gerar.py <nome>`. Basta copiar para cá os
 * arquivos de `tools/art/output/<nome>/integracao/`: folha, relevo, folha fechada e JSON.
 */
import type { ReliefSheet } from "../relevo";

type Triple = readonly [number, number, number];
/** Volumes simples, em células a partir do centro do lote, para a sombra no chão. */
export interface ShadowShape {
  paredes: Triple;
  cumeeira: "x" | "z";
  beiral: number;
  topo: number;
  telhado: readonly [number, number];
}
interface Exported {
  tela: [number, number];
  ancora: [number, number];
  ppu: number;
  chamine_boca?: Triple;
  sombra: ShadowShape;
  topo_aviso: number;
  serra?: { centro: Triple; raio: number };
}
export interface ReliefHouse extends ReliefSheet {
  shadow: ShadowShape;
  /** Altura em que o balão de aviso não encosta em nada. */
  sign: number;
  chimney?: Triple;
  saw?: { center: Triple; radius: number };
}

const files = import.meta.glob<string>("./*.png", { eager: true, import: "default" });
const data = import.meta.glob<Exported>("./*_integracao.json", { eager: true, import: "default" });

export const RELIEFS: Record<string, ReliefHouse> = Object.fromEntries(Object.entries(data).map(([path, d]) => {
  const id = path.slice(2, -"_integracao.json".length);
  const shut = files[`./${id}_fechada_atlas.png`];
  return [id, {
    atlas: files[`./${id}_atlas.png`]!,
    relief: files[`./${id}_relevo.png`]!,
    ...(shut ? { shut } : {}),
    view: d.tela,
    anchor: d.ancora,
    ppu: d.ppu,
    shadow: d.sombra,
    sign: d.topo_aviso,
    ...(d.chamine_boca ? { chimney: d.chamine_boca } : {}),
    ...(d.serra ? { saw: { center: d.serra.centro, radius: d.serra.raio } } : {}),
  }];
}));
