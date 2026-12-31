// Abre o comparativo direto do disco no Chrome, sem rede, e fotografa para conferência.
import { dirname, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { chromium } from "playwright-core";

const raiz = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const destino = process.argv[2] ?? resolve(raiz, "output/padaria");
const browser = await chromium.launch({ channel: "chrome" });
try {
  const context = await browser.newContext({ viewport: { width: 1360, height: 900 }, offline: true });
  const page = await context.newPage();
  const erros = [];
  page.on("console", (m) => m.type() === "error" && erros.push(m.text()));
  page.on("pageerror", (e) => erros.push(e.message));
  await page.goto(pathToFileURL(resolve(raiz, "output/padaria/comparativo.html")).href);
  await page.waitForSelector("body[data-pronto]");
  await page.screenshot({ path: resolve(destino, "comparativo_tela.png"), fullPage: true });
  await page.click("#girar");
  await page.click('[data-z="4"]');
  const depois = await page.evaluate(() => ({ dir: document.querySelector("#dir").textContent, largura: document.querySelector("#sprite").style.width }));
  await page.click("#girar");
  await page.click('[data-z="1"]');
  await page.screenshot({ path: resolve(destino, "comparativo_no_1x.png") });
  const quebradas = await page.evaluate(() => [...document.images].filter((i) => !i.naturalWidth).map((i) => i.getAttribute("src")));
  console.log(JSON.stringify({ depois, quebradas, erros }));
  if (quebradas.length || erros.length) process.exitCode = 1;
} finally {
  await browser.close();
}
