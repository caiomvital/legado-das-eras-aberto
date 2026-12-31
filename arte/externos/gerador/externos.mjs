/**
 * Ícones do Superpowers Asset Packs (Pixel-boy, Sparklin Labs, CC0): arquivo e tintas trocadas pelas do jogo.
 * `furo` pinta os vãos transparentes internos.
 */
import { T } from "./pincel.mjs";

const osso = { "#b39760": T.areia[1], "#ffe288": T.areia[3], "#ffffff": T.areia[4] };
export const EXTERNOS = {
  presa: ["prehistoric-16", { ...osso, "#f7bf3e": T.areia[2] }],
  chifre: ["prehistoric-20", { "#b64e13": T.marrom[2], "#f7bf3e": T.areia[3] }],
  osso: ["prehistoric-21", osso],
  erva: ["prehistoric-53", { "#305920": T.verde[1], "#399227": T.verde[2] }],
  cajado_freixo: ["prehistoric-19", { "#793a15": T.marrom[0], "#b64e13": T.marrom[1], "#d68428": T.marrom[2], "#f7bf3e": T.marrom[3] }],
  cristal: ["rpg-57", { "#8bffc7": T.azul[3], "#ffffff": T.azul[4], furo: T.azul[2] }],
  infusao: ["rpg-47", { "#6e2538": T.verde[1], "#ff3f44": T.verde[2] }],
  louca: ["rpg-63", { "#d46d4f": T.azul[1], "#fd9b3a": T.azul[2] }],
  conta_ambar: ["rpg-39", { "#d46d4f": T.marrom[2], "#ffe848": T.areia[2], "#67bec6": T.laranja[2], "#8bffc7": T.laranja[3] }],
  veu_fumaca: ["rpg-27", { "#561e19": T.preto[1], "#794044": T.preto[2], "#a66a41": T.preto[3], "#c8a063": T.preto[4] }],
  saquinho_cheiro: ["western-purse", { "#653019": T.rosa[0], "#d55009": T.rosa[2], "#c3511f": T.rosa[1], "#f0a93a": T.verde[2] }],
  agua_flor: ["western-beverage", { "#aa4937": T.rosa[1], "#ea7f53": T.rosa[2], "#f4b17c": T.rosa[3] }],
  ferro_velho: ["western-horseshoe", { "#b2998d": T.laranja[1], "#646d71": T.cinza[1], "#323638": T.cinza[0], "#f7e5e5": T.cinza[3] }],
  ferro_batido: ["western-gold-lingo", { "#e35d22": T.cinza[0], "#f1881a": T.cinza[1], "#ffb411": T.cinza[2], "#ffdc90": T.cinza[3] }],
  ambar: ["western-rubis", { "#931000": T.laranja[0], "#ec1c03": T.laranja[1], "#f45747": T.laranja[2], "#f69386": T.laranja[3], "#f7f5eb": T.laranja[4] }],
};
