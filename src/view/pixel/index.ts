/**
 * Gráficos em pixel: o morador e o cenário. O que falta vem do conjunto recebido em `base`.
 */
import { LOOKS } from "../appearance";
import type { AssetSet, BaseAssets } from "../assets";
import { scenery } from "./cenario";
import { creatureOf } from "../../content/bestiario";
import { RUINS } from "../../content/ruinas";
import { fieldScene } from "./campo";
import { creatureFigure } from "./criaturas";
import { figure } from "./morador";

export function pixelAssets(base: BaseAssets): AssetSet {
  return {
    ...base,
    environment: (village) => scenery(base, village),
    place: fieldScene,
    character: (id) => {
      // Criaturas do bestiário chegam como "bicho:<id>".
      const beast = id.startsWith("bicho:") && (creatureOf(id.slice(6)) ?? RUINS.find((r) => r.guardian.id === id.slice(6))?.guardian);
      return beast ? creatureFigure(beast.body, beast.palette, beast.size) : (LOOKS[id] ? figure(id) : base.character(id));
    },
  };
}
