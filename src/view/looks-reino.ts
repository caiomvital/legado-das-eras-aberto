/** Cores e peças da gente de Torredouro. Junte a LOOKS em `appearance.ts`. */
import type { Look } from "./appearance";

export const REALM_LOOKS: Record<string, Look> = {
  // Praça
  r_odete: { hair: "#8c3a20", tunic: "#1f9a90", pants: "#4a3440", apron: "#fff0d0" },
  r_fausto: { hair: "#5a4030", tunic: "#f4ead8", pants: "#7a5638", hat: "chef", hatColor: "#ffffff", apron: "#f0c060" },
  r_benta: { hair: "#2c1c14", tunic: "#e0543c", pants: "#5c7a34", hat: "palha", hatColor: "#f0cc6a", apron: "#ffe8a8" },
  r_ciro: { hair: "#c4bcb0", tunic: "#5a8c5c", pants: "#2c3c38", scarf: "#d8f0c0" },
  r_lenora: { hair: "#1c1c2c", tunic: "#3c5cb0", pants: "#6a4c38", hat: "boina", hatColor: "#e0a030" },
  r_zeca: { hair: "#e8a848", tunic: "#b83c8c", pants: "#2c4c8c", hat: "faixa", hatColor: "#40c8b0", scarf: "#ffe060" },
  r_pipa: { hair: "#d86a28", tunic: "#ffcf40", pants: "#c04848" },
  r_tadeu: { hair: "#4c3424", tunic: "#a83038", pants: "#4c5468", hat: "boina", hatColor: "#8c98b0" },
  r_olimpia: { hair: "#e4dccc", tunic: "#6c3c94", pants: "#302840", scarf: "#f4c840" },
  r_duda: { hair: "#38241c", tunic: "#f08838", pants: "#38648c", hat: "boina", hatColor: "#c84830", scarf: "#fff0d0" },
  r_simao: { hair: "#9c7448", tunic: "#74603c", pants: "#48382c", hat: "palha", hatColor: "#a88448", scarf: "#58a0c8" },
  // Ofícios
  r_ursula: { hair: "#b03820", tunic: "#58606c", pants: "#34302c", hat: "faixa", hatColor: "#f0e0c0", apron: "#6c4428", tool: "martelo" },
  r_gil: { hair: "#c88c3c", tunic: "#8c9cac", pants: "#5c4430", apron: "#8c5c34" },
  r_matias: { hair: "#6c4828", tunic: "#c08040", pants: "#3c5840", apron: "#e8d0a0", tool: "martelo" },
  r_jandira: { hair: "#181420", tunic: "#d03850", pants: "#8c3464", hat: "faixa", hatColor: "#ffc850", apron: "#f8e0ec" },
  r_anselmo: { hair: "#888078", tunic: "#946048", pants: "#584858", apron: "#3c3430" },
  r_cora: { hair: "#f0d080", tunic: "#48b8d8", pants: "#2c5c74", hat: "faixa", hatColor: "#f07848" },
  r_tulio: { hair: "#281c18", tunic: "#2c2c58", pants: "#6c5c8c", hat: "boina", hatColor: "#7c2c8c", scarf: "#ffe890" },
  r_nadir: { hair: "#7c7470", tunic: "#cc7850", pants: "#7c4c38", apron: "#c8a888" },
  r_vasco: { hair: "#f4f0e8", tunic: "#88b040", pants: "#5c3c6c", hat: "faixa", hatColor: "#4878d0", apron: "#a89878" },
  // Baixa
  r_jurema: { hair: "#44281c", tunic: "#6ca038", pants: "#6c4828", hat: "palha", hatColor: "#e8d090", apron: "#c89058" },
  r_caetano: { hair: "#a89c90", tunic: "#38789c", pants: "#e0d0a8", hat: "palha", hatColor: "#c8a860" },
  r_zulmira: { hair: "#d0ccd4", tunic: "#98a8dc", pants: "#585878", hat: "faixa", hatColor: "#ffffff", apron: "#e0f0f8" },
  r_teco: { hair: "#201410", tunic: "#48c070", pants: "#a07038", hat: "faixa", hatColor: "#e84848" },
  r_ernesto: { hair: "#b8a898", tunic: "#7c3c30", pants: "#4c4034", hat: "palha", hatColor: "#785838" },
  r_quiteria: { hair: "#582818", tunic: "#387050", pants: "#443050", scarf: "#f09040", apron: "#d8c8a0" },
  r_rufino: { hair: "#302018", tunic: "#e8c048", pants: "#305870", hat: "boina", hatColor: "#304878" },
  r_dalva: { hair: "#8c8490", tunic: "#e8d8f0", pants: "#7c8c64", hat: "faixa", hatColor: "#88b868", apron: "#ffffff" },
  r_mirela: { hair: "#d05830", tunic: "#703048", pants: "#283848", apron: "#f0b8a0" },
  // Porta Velha
  r_brites: { hair: "#201c24", tunic: "#c02c38", pants: "#383c50", scarf: "#f0c840" },
  r_galvao: { hair: "#686058", tunic: "#b04838", pants: "#685038", hat: "faixa", hatColor: "#f8f0e0" },
  r_nico: { hair: "#e0b858", tunic: "#cc4440", pants: "#586080", hat: "boina", hatColor: "#b0bcd0" },
  r_sancha: { hair: "#6c3018", tunic: "#3c6c48", pants: "#4c3828", hat: "faixa", hatColor: "#c83840" },
  r_baltazar: { hair: "#94602c", tunic: "#a89060", pants: "#3c4830", hat: "palha", hatColor: "#d8b870" },
  r_ivone: { hair: "#443830", tunic: "#d8a0a0", pants: "#583c3c", hat: "chef", hatColor: "#f0e8d8", apron: "#d8d0c0" },
  r_lauro: { hair: "#dcd8d0", tunic: "#943840", pants: "#404048", hat: "boina", hatColor: "#687490" },
  // Castelo
  r_leonor: { hair: "#4c2414", tunic: "#8c1c58", pants: "#5c1440", hat: "faixa", hatColor: "#ffd430", scarf: "#fff4d8" },
  r_augusto: { hair: "#7c4420", tunic: "#4058c0", pants: "#f0e8d8", hat: "faixa", hatColor: "#ffd848" },
  r_beatriz: { hair: "#34303c", tunic: "#285868", pants: "#1c3440", scarf: "#d8dce8" },
  r_ramiro: { hair: "#5c3c28", tunic: "#782c84", pants: "#48445c", hat: "boina", hatColor: "#c8d0e0" },
  r_eulalia: { hair: "#b8a080", tunic: "#f0a858", pants: "#7c3c48", hat: "chef", hatColor: "#ffffff", apron: "#ffffff" },
  r_silvino: { hair: "#c8c0a8", tunic: "#4c8838", pants: "#8c7048", hat: "palha", hatColor: "#f8e4a0", apron: "#587840" },
  r_estela: { hair: "#e8c890", tunic: "#485080", pants: "#3c3454", scarf: "#88d0c0" },
  r_frederico: { hair: "#101018", tunic: "#34343c", pants: "#1c1c24", scarf: "#ffffff" },
};
