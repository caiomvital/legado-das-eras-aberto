/**
 * Transforma as quatro diagonais de arte/pixellab/morador em grades de materiais
 * (src/view/pixel/morador/grade.ts), para trocar as cores de cada morador
 * sem gerar imagens novas. Não usa o PixelLab.
 */
import { readFileSync, writeFileSync } from "node:fs";
import { chromium } from "playwright-core";

const VIEWS = ["frente-direita", "frente-esquerda", "costas-direita", "costas-esquerda"];
/** Cor original -> letra do material. */
const MATERIALS = {
  o: ["000000"],
  h: ["994d2c", "9c4f2d", "974b2a"],
  d: ["6d2f1d", "6b2e1d", "7e3a22"],
  D: ["4a1d13", "2c0c04"],
  s: ["fccc9d", "fbcb9b", "f5c898", "efad7c", "eea370"],
  S: ["dd8353", "dd8556", "d98556", "d98252", "ce6e3a", "d36d39", "cb6431"],
  t: ["f63932", "f33931", "dd2e2b"],
  T: ["92191c", "901c1d"],
  p: ["4a7fc3", "4276b4", "3d6da9"],
  P: ["315e95", "325f99"],
  Q: ["1c365d", "204577", "162c4d"],
};
const inkOf = Object.fromEntries(Object.entries(MATERIALS).flatMap(([ink, list]) => list.map((c) => [c, ink])));

const urls = VIEWS.map((v) => "data:image/png;base64," + readFileSync(`arte/pixellab/morador/${v}.png`).toString("base64"));
const browser = await chromium.launch({ channel: "chrome" });
const page = await browser.newPage();
const views = await page.evaluate(async ([list, ink]) => Promise.all(list.map(async (url) => {
  const image = new Image();
  image.src = url;
  await image.decode();
  const canvas = document.createElement("canvas");
  canvas.width = image.width;
  canvas.height = image.height;
  const context = canvas.getContext("2d");
  context.drawImage(image, 0, 0);
  const { data } = context.getImageData(0, 0, image.width, image.height);
  return Array.from({ length: image.height }, (_, y) => Array.from({ length: image.width }, (_, x) => {
    const at = (y * image.width + x) * 4;
    if (data[at + 3] < 128) return ".";
    const hex = [0, 1, 2].map((k) => data[at + k].toString(16).padStart(2, "0")).join("");
    if (!ink[hex]) throw new Error("cor sem material: " + hex);
    return ink[hex];
  }).join(""));
})), [urls, inkOf]);
await browser.close();

const body = VIEWS.map((name, i) => `  "${name}": [\n${views[i].map((row) => `    "${row}",`).join("\n")}\n  ],`).join("\n");
writeFileSync(
  "src/view/pixel/morador/grade.ts",
  `/** Gerado por ferramentas/grade-morador.mjs. Não edite à mão. */\nexport const MORADOR = {\n${body}\n} as const;\n`,
);
