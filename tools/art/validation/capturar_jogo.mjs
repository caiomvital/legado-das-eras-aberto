// Captura o jogo atual como referência de escala e terreno. Só lê o jogo:
// sobe um Vite próprio numa porta livre e o fecha no fim.
import { writeFileSync, mkdirSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { createServer } from "vite";
import { chromium } from "playwright-core";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "../../..");
const out = resolve(root, "tools/art/output/padaria/jogo");
mkdirSync(out, { recursive: true });
const PPU = 32; // pixels por unidade do mundo, o mesmo dos sprites
const server = await createServer({ root, server: { port: 5199, strictPort: true }, logLevel: "error", cacheDir: resolve(tmpdir(), "vite-arte-legado") });
await server.listen();
const browser = await chromium.launch({ channel: "chrome" });
const medidas = {};
try {
  const open = async (opts) => {
    const context = await browser.newContext(opts);
    const page = await context.newPage();
    page.setDefaultTimeout(150000);
    await page.goto("http://localhost:5199/?direto", { waitUntil: "domcontentloaded" });
    await page.waitForFunction(() => window.legado?.scene);
    await page.waitForTimeout(1200);
    return { context, page };
  };
  const shot = (page, name) => page.screenshot({ path: resolve(out, name) });
  const setup = (page, hidden) => page.evaluate((hidden) => {
    const { scene, village, hero, clock } = window.legado;
    clock.pauses.add?.("arte");
    for (const el of document.body.children) if (el.id !== "cena" && el.tagName !== "SCRIPT") el.style.display = "none";
    const b = village.buildings.find((b) => b.id === "padaria");
    hero.position = { x: b.x + b.w + 1.2, z: b.z + b.d + 0.6 };
    scene.scene.getObjectByName("padaria-pixel").visible = !hidden;
    return b;
  }, hidden);
  // 1 pixel de tela por pixel de sprite: zoom = PPU * 28 / altura da janela.
  const size = { width: 640, height: 480 };
  const { context, page } = await open({ viewport: size, deviceScaleFactor: 1 });
  const b = await setup(page, false);
  medidas.padaria = b;
  const frame = async (turns, hidden, name) => {
    await setup(page, hidden);
    await page.evaluate(([zoom, x, z]) => {
      const s = window.legado.scene;
      s.setZoom(zoom);
      s.lookAt({ x, z });
    }, [(PPU * 28) / size.height, b.x + b.w / 2, b.z + b.d / 2]);
    await page.waitForTimeout(900);
    await shot(page, name);
    return page.evaluate(([x, z, w, d]) => {
      const s = window.legado.scene;
      const p = (x, z) => s.project({ x, z });
      return { yaw: s.cameraYaw, centro: p(x + w / 2, z + d / 2), origem: p(x, z), umX: p(x + 1, z), umZ: p(x, z + 1) };
    }, [b.x, b.z, b.w, b.d]);
  };
  const NOMES = ["se", "ne", "no", "so"];
  for (let t = 0; t < 4; t++) {
    medidas[NOMES[t]] = await frame(t, false, `atual_${NOMES[t]}.png`);
    await frame(t, true, `terreno_${NOMES[t]}.png`);
    await page.evaluate(() => window.legado.scene.rotate(1));
    await page.waitForTimeout(900);
  }
  // O personagem do jogo, desenhado pelo próprio código dele.
  const figura = await page.evaluate(async () => {
    const d = await import("/src/view/pixel/morador/desenho.ts");
    const m = await import("/src/view/pixel/morador/index.ts");
    const { LOOKS } = await import("/src/view/appearance.ts");
    const id = LOOKS.rosa ? "rosa" : Object.keys(LOOKS)[0];
    const c = document.createElement("canvas");
    c.width = d.CELL_W; c.height = d.CELL_H;
    const l = LOOKS[id];
    d.drawFigure(c.getContext("2d"), { front: true, left: false, frame: 0, hat: l.hat, apron: !!l.apron, scarf: !!l.scarf }, m.paletteOf(l), 1);
    return { id, url: c.toDataURL(), w: d.CELL_W, h: d.CELL_H };
  });
  writeFileSync(resolve(out, "personagem.png"), Buffer.from(figura.url.split(",")[1], "base64"));
  medidas.personagem = { id: figura.id, celula: [figura.w, figura.h], alturaMundo: 1.73, linhaDosPes: 2 };
  await context.close();
  // Celular em pé (Samsung M55, janela aproximada).
  const m55 = await open({ viewport: { width: 412, height: 870 }, deviceScaleFactor: 2.625, isMobile: true, hasTouch: true });
  await setup(m55.page, false);
  await m55.page.evaluate(([x, z]) => window.legado.scene.lookAt({ x, z }), [b.x + 2, b.z + 3]);
  await m55.page.waitForTimeout(900);
  await shot(m55.page, "m55_atual.png");
  const centro = await m55.page.evaluate(([x, z]) => window.legado.scene.project({ x, z }), [b.x + b.w / 2, b.z + b.d / 2]);
  await setup(m55.page, true);
  await m55.page.waitForTimeout(500);
  await shot(m55.page, "m55_terreno.png");
  medidas.m55 = await m55.page.evaluate(([x, z]) => {
    const s = window.legado.scene;
    const c = document.querySelector("#cena");
    const p = (x, z) => s.project({ x, z });
    return { css: [c.clientWidth, c.clientHeight], buffer: [c.width, c.height], dpr: devicePixelRatio, zoom: s.zoom, origem: p(x, z), umX: p(x + 1, z) };
  }, [b.x, b.z]);
  medidas.m55.centroLote = centro;
  await m55.context.close();
  writeFileSync(resolve(out, "medidas.json"), JSON.stringify(medidas, null, 2));
  console.log(JSON.stringify(medidas));
} finally {
  await browser.close();
  await server.close();
}
