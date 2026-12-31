/**
 * Jogador testador automático.
 *   npm run testar:jogador            roda tudo sem abrir janela
 *   npm run testar:jogador -- --ver   mostra o navegador jogando
 *   --juntos=3                        quantos roteiros correm ao mesmo tempo (padrão: conforme a memória livre)
 */
import { mkdirSync, rmSync, writeFileSync } from "node:fs";
import { cpus, freemem, release, totalmem } from "node:os";
import { join } from "node:path";
import { abrirNavegador, compilar, Jogador, SAIDA, servir, URL_BASE } from "./apoio.mjs";
import { derrotaEFuga, explorador, povoado, oficio, vida, arquivo, corredor, arquivoNoCelular, sobrevivencia, mundo, navegacao, governo, familia, reino, reinoSemMoeda, construcoesNovas, viajantes, pesca, mesaEMoveis, carneECouro, metalEVinho, vidaPropria, quarteiroes, rancho, vizinho, defeso, exportarEImportar, percursoNoCelular, trocarDeMundo, pausasEModos, percursoCompleto } from "./roteiros.mjs";

const ver = process.argv.includes("--ver");
/** --so=pausas repete apenas os roteiros com esse nome. */
const so = process.argv.find((a) => a.startsWith("--so="))?.slice(5);
/** --tela=915x360 repete apenas os roteiros dessa tela. */
const soTela = process.argv.find((a) => a.startsWith("--tela="))?.slice(7);
const TELAS = [{ width: 1366, height: 768 }, { width: 1920, height: 1080 }];
/**
 * Galaxy M55 em pé (aproximado), em tela cheia e com a barra do navegador,
 * um aparelho menor e, por garantia, um deitado.
 */
const CELULARES = [{ width: 412, height: 915 }, { width: 412, height: 820 }, { width: 360, height: 700 }, { width: 915, height: 360 }];
/** Cada roteiro ocupa perto de 1,5 GB; sem folga, a aba cai. */
const porMemoria = () => Math.max(1, Math.min(3, Math.floor(freemem() / 2 ** 30 / 2)));
const juntos = ver ? 1 : Number(process.argv.find((a) => a.startsWith("--juntos="))?.slice(9) ?? porMemoria());
const falhas = [];
/** Roteiros à espera; cada um tem o próprio contexto de navegador. */
const fila = [];
const linhas = [];
const notas = new Set();

rmSync(SAIDA, { recursive: true, force: true });
mkdirSync(SAIDA, { recursive: true });
const teste = await compilar("teste");
const final = await compilar("production");
const browser = await abrirNavegador(ver);

function rodar(...pedido) {
  if (soTela && soTela !== `${pedido[1].width}x${pedido[1].height}`) return;
  if (!so || so.split(",").some((s) => pedido[0].startsWith(s))) fila.push(pedido);
}

async function jogar(ordem, nome, viewport, roteiro, options) {
  const minhas = [];
  const passos = [];
  const tela = `${viewport.width}x${viewport.height}`;
  const novoContexto = async (size) => {
    const phone = nome.startsWith("celular") ? { hasTouch: true, isMobile: true, deviceScaleFactor: 2.625, userAgent: undefined } : {};
    const context = await browser.newContext({ viewport: size, ...phone });
    await servir(context, teste.outDir);
    await Jogador.preparar(context);
    return context;
  };
  const j = new Jogador(await novoContexto(viewport), { ver, nome: `${tela}-${nome}`, falhas: minhas, novoContexto });
  const started = Date.now();
  try {
    await roteiro(j, (passo) => passos.push(`  ${passo}`), options);
  } catch (error) {
    j.falhar(`o roteiro parou: ${error.message.split("\n").slice(0, 16).join(" ")}`);
    await j.foto("parou").catch(() => {});
  }
  for (const a of j.avisos) if (!a.includes("cobre") && !a.includes("sai da")) notas.add(`${tela}: ${a}`);
  const ok = !minhas.length;
  falhas.push(...minhas);
  linhas[ordem] = (`| ${tela} | ${nome} | ${ok ? "passou" : "FALHOU"} | ${Math.round((Date.now() - started) / 1000)} s |`);
  console.log([`\n${tela} · ${nome}`, ...passos, `  ${ok ? "passou" : "FALHOU"}`].join("\n"));
  await j.context.close();
}

/** O build final abre, sem o apoio de teste, e mede quadros por segundo em tempo real. */
async function buildFinal(viewport) {
  const tela = `${viewport.width}x${viewport.height}`;
  const context = await browser.newContext({ viewport });
  await servir(context, final.outDir);
  const page = await context.newPage();
  page.on("pageerror", (e) => falhas.push(`[${tela} build final] ${e.message}`));
  page.on("console", (m) => m.type() === "error" && falhas.push(`[${tela} build final] ${m.text()}`));
  const external = [];
  page.on("request", (r) => !r.url().startsWith(URL_BASE) && external.push(r.url()));
  await page.goto(URL_BASE);
  await page.waitForTimeout(2000);
  if (await page.evaluate(() => "legado" in window)) falhas.push(`[${tela}] o build final expõe o apoio de teste`);
  if (external.length) falhas.push(`[${tela}] acesso externo: ${external.join(", ")}`);
  const fps = await page.evaluate(
    () =>
      new Promise((done) => {
        let frames = 0;
        const start = performance.now();
        const count = () => {
          frames++;
          if (performance.now() - start < 8000) requestAnimationFrame(count);
          else done((frames * 1000) / (performance.now() - start));
        };
        requestAnimationFrame(count);
      }),
  );
  const gpu = await page.evaluate(() => {
    const gl = document.createElement("canvas").getContext("webgl2");
    const info = gl?.getExtension("WEBGL_debug_renderer_info");
    return info ? gl.getParameter(info.UNMASKED_RENDERER_WEBGL) : "desconhecida";
  });
  await context.close();
  return { tela, fps: fps.toFixed(0), gpu };
}

const desempenho = [];
try {
  for (const viewport of TELAS) desempenho.push(await buildFinal(viewport));
  for (const viewport of TELAS) {
    rodar("percurso", viewport, percursoCompleto);
    rodar("pausas", viewport, pausasEModos);
  }
  rodar("derrota", TELAS[0], derrotaEFuga);
  for (const tela of CELULARES) rodar("celular", tela, percursoNoCelular);
  for (const tela of CELULARES) rodar("celular-arquivo", tela, arquivoNoCelular);
  rodar("exportar", TELAS[0], exportarEImportar);
  rodar("mundos", TELAS[0], trocarDeMundo);
  rodar("povoado", TELAS[0], povoado);
  rodar("oficio", TELAS[0], oficio);
  rodar("vida", TELAS[0], vida);
  rodar("arquivo", TELAS[0], arquivo);
  rodar("corredor", TELAS[0], corredor);
  rodar("sobrevivencia", TELAS[0], sobrevivencia);
  rodar("mundo", TELAS[0], mundo);
  rodar("navegacao", TELAS[0], navegacao);
  rodar("celular-mar", CELULARES[2], navegacao);
  rodar("governo", TELAS[0], governo);
  rodar("familia", TELAS[0], familia);
  rodar("celular-familia", CELULARES[2], familia);
  rodar("reino", TELAS[0], reino);
  rodar("celular-reino", CELULARES[2], reino);
  rodar("troca", TELAS[0], reinoSemMoeda);
  rodar("celular-troca", CELULARES[2], reinoSemMoeda);
  rodar("construcoes", TELAS[0], construcoesNovas);
  rodar("celular-construcoes", CELULARES[2], construcoesNovas);
  rodar("viajantes", TELAS[0], viajantes);
  rodar("celular-viajantes", CELULARES[2], viajantes);
  rodar("pesca", TELAS[0], pesca);
  rodar("celular-pesca", CELULARES[2], pesca);
  rodar("moveis", TELAS[0], mesaEMoveis);
  rodar("celular-moveis", CELULARES[2], mesaEMoveis);
  rodar("carne", TELAS[0], carneECouro);
  rodar("celular-carne", CELULARES[2], carneECouro);
  rodar("metal", TELAS[0], metalEVinho);
  rodar("celular-metal", CELULARES[2], metalEVinho);
  rodar("sociedade", TELAS[0], vidaPropria);
  rodar("celular-sociedade", CELULARES[2], vidaPropria);
  rodar("quarteiroes", TELAS[0], quarteiroes);
  rodar("celular-quarteiroes", CELULARES[2], quarteiroes);
  rodar("rancho", TELAS[0], rancho);
  rodar("vizinho", TELAS[0], vizinho);
  rodar("defeso", TELAS[0], defeso);
  rodar("celular-defeso", CELULARES[2], defeso);
  rodar("celular-vizinho", CELULARES[2], vizinho);
  rodar("celular-rancho", CELULARES[2], rancho);
  for (const semente of [1, 2, 3]) rodar(`explorador-${semente}`, TELAS[0], explorador, { semente });
  let proximo = 0;
  await Promise.all(Array.from({ length: juntos }, async () => {
    while (proximo < fila.length) {
      const ordem = proximo++;
      await jogar(ordem, ...fila[ordem]);
    }
  }));
} finally {
  await browser.close();
  teste.apagar();
  final.apagar();
}

const report = `# Relatório do jogador testador

${new Date().toLocaleString("pt-BR")} · ${ver ? "navegador visível" : "navegador sem janela (headless)"}

Máquina: ${cpus()[0].model.trim()}, ${Math.round(totalmem() / 2 ** 30)} GB, Windows ${release()}
Navegador: ${browser.version()} · GPU: ${desempenho[0]?.gpu}

## Desempenho (build final, 8 s parado na partida nova)

| Tela | Quadros por segundo |
|---|---:|
${desempenho.map((d) => `| ${d.tela} | ${d.fps} |`).join("\n")}

## Roteiros

| Tela | Roteiro | Resultado | Duração |
|---|---|---|---:|
${linhas.join("\n")}

## Falhas

${falhas.map((f) => `- ${f}`).join("\n") || "Nenhuma."}

## Observações

${[...notas].map((n) => `- ${n}`).join("\n") || "Nenhuma."}
`;
writeFileSync(join(SAIDA, "relatorio.md"), report);
console.log(`\n${report}`);
process.exitCode = falhas.length ? 1 : 0;
