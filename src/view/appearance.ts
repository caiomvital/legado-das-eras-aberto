/** Cores e peças de cada um, ligadas ao conteúdo somente por ID. */
import type { Building } from "../content/vila";
import { BARTER_LOOKS } from "./looks-escambo";
import { REALM_LOOKS } from "./looks-reino";

export interface Look {
  hair: string;
  tunic: string;
  pants: string;
  hat?: "palha" | "chef" | "boina" | "faixa";
  hatColor?: string;
  apron?: string;
  scarf?: string;
  tool?: "machado" | "martelo" | "vassoura" | /** A linha é desenhada na água. */ "vara";
}

export const LOOKS: Record<string, Look> = {
  heroi: { hair: "#7a3f22", tunic: "#2f56a8", pants: "#4a3a55", scarf: "#d6362f" },
  bento: { hair: "#3b2416", tunic: "#3f7d3a", pants: "#5b4630", hat: "faixa", hatColor: "#d6362f", tool: "machado" },
  dora: { hair: "#1f1a2e", tunic: "#2f8fa8", pants: "#3d3550", hat: "boina", hatColor: "#2b4a8c" },
  rosa: { hair: "#a8462a", tunic: "#e8e0d0", pants: "#8a4f6a", hat: "chef", hatColor: "#ffffff", apron: "#ffffff" },
  tome: { hair: "#242024", tunic: "#8a5a3c", pants: "#3a3a44", apron: "#4a3a30", tool: "martelo" },
  lia: { hair: "#e0a83c", tunic: "#1f9aa0", pants: "#1f6f78", apron: "#f2dfb8", tool: "vassoura" },
  iara: { hair: "#2a1a10", tunic: "#7a5ca8", pants: "#3a4a30", hat: "faixa", hatColor: "#e9c46a", tool: "machado" },
  davi: { hair: "#c9a050", tunic: "#4a7a5a", pants: "#6a4a30", hat: "palha", hatColor: "#d9b45a" },
  celeste: { hair: "#7a3a28", tunic: "#e8d0a8", pants: "#7a4a5a", hat: "chef", hatColor: "#ffffff", apron: "#ffffff" },
  jonas: { hair: "#4a2c1a", tunic: "#b8863a", pants: "#4f5b34", hat: "palha", hatColor: "#e2bd62" },
  tiao: { hair: "#2a2228", tunic: "#6a6e88", pants: "#3a3a44", apron: "#5a4636", tool: "martelo" },
  nair: { hair: "#c08040", tunic: "#4a9a68", pants: "#5a4a30", hat: "palha", hatColor: "#d9b45a" },
  breno: { hair: "#5a3420", tunic: "#3a8aa8", pants: "#4a3a55", scarf: "#f0c23c" },
  quiteria: { hair: "#201818", tunic: "#c86a3a", pants: "#4a3a30", hat: "faixa", hatColor: "#e8dcc0" },
  ramiro: { hair: "#8a8078", tunic: "#7a3a34", pants: "#4a4030", hat: "faixa", hatColor: "#3f7d3a", tool: "machado" },
  lidia: { hair: "#a8462a", tunic: "#6a5ab0", pants: "#3f4a68", hat: "boina", hatColor: "#c8503c" },
  amaro: { hair: "#8a8a8a", tunic: "#3a3a5a", pants: "#2a2a34", hat: "boina", hatColor: "#2a2a34" },
  celina: { hair: "#5a2a1a", tunic: "#a8326a", pants: "#3a2a44", scarf: "#e9c46a" },
  bras: { hair: "#201810", tunic: "#6a7a2a", pants: "#3a3020", hat: "palha", hatColor: "#f2dfb8" },
  veterano1: { hair: "#9a8a7a", tunic: "#2f56a8", pants: "#4a3a55", scarf: "#d6362f" },
  veterano2: { hair: "#b0a090", tunic: "#3f6f58", pants: "#4a3a55", scarf: "#e9c46a" },
  veterano3: { hair: "#c8c0b0", tunic: "#6a4a80", pants: "#4a3a55", scarf: "#d6362f" },
  cinzento: { hair: "#3a3a40", tunic: "#77777f", pants: "#4a4a52", hat: "boina", hatColor: "#5a5a62", tool: "machado" },
  sentinela1: { hair: "#8a6a50", tunic: "#a5795a", pants: "#7a563c", tool: "martelo" },
  sentinela2: { hair: "#8a6a30", tunic: "#b98a3a", pants: "#7a5a28", hat: "faixa", hatColor: "#6fe0e8", tool: "machado" },
  sentinela3: { hair: "#2c2c40", tunic: "#4a4a6a", pants: "#2c2c40", hat: "boina", hatColor: "#6fe0e8", tool: "martelo" },
  nilo: { hair: "#6b4a2a", tunic: "#d98a2b", pants: "#4f5b34", hat: "palha", hatColor: "#e9c46a" },
  marta: { hair: "#8a4a20", tunic: "#5a8a4a", pants: "#5a4030", hat: "faixa", hatColor: "#e9c46a", apron: "#a8703c", tool: "martelo" },
  ivo: { hair: "#c89a50", tunic: "#6a8a4a", pants: "#5a4a34", hat: "palha", hatColor: "#d8b860", scarf: "#c8503c" },
  gilda: { hair: "#3a2420", tunic: "#b84848", pants: "#4a3a40", apron: "#fff0e4", tool: "machado" },
  selma: { hair: "#a85a30", tunic: "#8a6a48", pants: "#4a3a30", hat: "faixa", hatColor: "#5a9a8a", scarf: "#e8d0a0" },
  lauro: { hair: "#2c2420", tunic: "#6a6a78", pants: "#4a4048", hat: "boina", hatColor: "#5a4a3a", tool: "martelo" },
  otilia: { hair: "#8a8088", tunic: "#a8582c", pants: "#4a3a34", apron: "#5a4030", tool: "martelo" },
  braulio: { hair: "#b8b0a8", tunic: "#7a3060", pants: "#4a4a34", hat: "palha", hatColor: "#c8a858" },
  dirce: { hair: "#6a3a20", tunic: "#3a8a7a", pants: "#6a4a30", scarf: "#f0c23c" },
  olivia: { hair: "#5a2418", tunic: "#c8503c", pants: "#4a3a44", hat: "chef", hatColor: "#ffffff", apron: "#fff6e0" },
  zeca: { hair: "#4a3a30", tunic: "#3a78a0", pants: "#6a5a40", hat: "palha", hatColor: "#c8b070", scarf: "#e8dcc0", tool: "vara" },
  // Filhos crescidos e recém-chegados; o cabelo dos filhos vem da família (family-look.ts).
  jovem1: { hair: "#5a3420", tunic: "#4a8cc8", pants: "#4a3a55", scarf: "#f0c23c" },
  jovem2: { hair: "#2a1c18", tunic: "#c8644a", pants: "#3f4a68" },
  jovem3: { hair: "#c08040", tunic: "#5a9a58", pants: "#6a4a30", hat: "palha", hatColor: "#e2bd62" },
  jovem4: { hair: "#7a3a28", tunic: "#8a62b0", pants: "#4a4a58", scarf: "#f6efe0" },
  jovem5: { hair: "#40302a", tunic: "#d8a038", pants: "#4f5b34" },
  jovem6: { hair: "#a86a38", tunic: "#3a9a98", pants: "#5a4630", hat: "faixa", hatColor: "#d6362f" },
  jovem7: { hair: "#6a5040", tunic: "#cc6a90", pants: "#4a3a55" },
  jovem8: { hair: "#1f1a24", tunic: "#a8b058", pants: "#565c68", hat: "boina", hatColor: "#3458a0" },
  // Quem passa pela estrada: três peregrinos, caçador, trovador e mercador.
  viajante1: { hair: "#4a3020", tunic: "#a88a60", pants: "#5a4a3a", hat: "palha", hatColor: "#c8a868" },
  viajante2: { hair: "#c8b8a0", tunic: "#7a6a8a", pants: "#4a4050", scarf: "#e8dcc0" },
  viajante3: { hair: "#201818", tunic: "#5a8a80", pants: "#4a4a3a", hat: "faixa", hatColor: "#e8dcc0" },
  viajante4: { hair: "#6a3a20", tunic: "#4a5a2c", pants: "#4a3a28", hat: "boina", hatColor: "#3a4a24", tool: "machado" },
  viajante5: { hair: "#e0b050", tunic: "#b83a78", pants: "#3a3a78", hat: "boina", hatColor: "#f0c23c", scarf: "#f0c23c" },
  viajante6: { hair: "#3a2a24", tunic: "#6a2f8a", pants: "#3a2a44", hat: "faixa", hatColor: "#f0c23c", apron: "#e9c46a" },
  // Gente dos lugares distantes.
  povo0: { hair: "#201810", tunic: "#c8503c", pants: "#5a4a3a", hat: "palha", hatColor: "#f2dfb8" },
  povo1: { hair: "#e0c070", tunic: "#3c8c78", pants: "#3a3a50", apron: "#f2e8d0" },
  povo2: { hair: "#6a3018", tunic: "#8058b0", pants: "#40384c", scarf: "#ffd860" },
  povo3: { hair: "#b8b0a8", tunic: "#5a6c90", pants: "#38404c", hat: "boina", hatColor: "#7a2c3c" },
  povo4: { hair: "#3a2414", tunic: "#d8a030", pants: "#6a5030", tool: "vassoura" },
  povo5: { hair: "#181820", tunic: "#4a8c40", pants: "#4a3c2c", hat: "faixa", hatColor: "#f08a2c" },
  povo6: { hair: "#a05028", tunic: "#e8e0d0", pants: "#2c5878", hat: "chef", hatColor: "#ffffff" },
  povo7: { hair: "#584030", tunic: "#2c78b0", pants: "#3c3048", apron: "#8a5a3c", tool: "martelo" },
  ...REALM_LOOKS,
  ...BARTER_LOOKS,
};

export const BUILDING_STYLES: Record<Building["art"], { roof: number; floors: 1 | 2 }> = {
  estalagem: { roof: 0x1f9aa0, floors: 2 },
  padaria: { roof: 0xd9682f, floors: 1 },
  ferraria: { roof: 0x3560b8, floors: 1 },
  casa: { roof: 0xe0a82e, floors: 1 },
  pesqueiro: { roof: 0x5a8a80, floors: 1 },
  restaurante: { roof: 0x8a5ab0, floors: 1 },
  marcenaria: { roof: 0xc89a30, floors: 1 },
  acougue: { roof: 0xb83a3a, floors: 1 },
  curtume: { roof: 0x8a5a38, floors: 1 },
  fundicao: { roof: 0x5a5a68, floors: 1 },
  estabulo: { roof: 0xc8a048, floors: 1 },
  adega: { roof: 0x7a2c50, floors: 1 },
};
