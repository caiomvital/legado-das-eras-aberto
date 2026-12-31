/**
 * Verificação em duas etapas:
 *   npm run verificar -- rancho caca    só os testes e roteiros com esses nomes, no PC e no celular
 *   npm run verificar                   tudo; é a rodada que antecede a publicação
 * Os testes correm em `LEGADO_PROCESSOS` processos (padrão: conforme a memória livre).
 */
import { spawnSync } from "node:child_process";
import { readdirSync } from "node:fs";
import { freemem } from "node:os";

const nomes = process.argv.slice(2);
const livres = freemem() / 2 ** 30;
const processos = process.env.LEGADO_PROCESSOS ?? String(Math.max(1, Math.min(4, Math.floor(livres))));
const tempos = [];

function etapa(nome, args) {
  const inicio = Date.now();
  const { status } = spawnSync(process.execPath, args, { stdio: "inherit" });
  tempos.push(`${nome}: ${Math.round((Date.now() - inicio) / 1000)} s${status ? " · FALHOU" : ""}`);
  return !status;
}

const testes = readdirSync("tests").filter((f) => f.endsWith(".test.ts") && (!nomes.length || nomes.some((n) => f.startsWith(n))));
let certo = etapa("tipos", ["node_modules/typescript/bin/tsc", "--noEmit", "-p", "."]);
if (certo && testes.length) certo = etapa(`testes (${testes.length} arquivos, ${processos} processos)`, ["node_modules/vitest/vitest.mjs", "run", `--maxWorkers=${processos}`, ...(nomes.length ? testes.map((f) => `tests/${f}`) : [])]);
if (certo) certo = etapa("jogador", ["e2e/jogador.mjs", ...(nomes.length ? [`--so=${nomes.flatMap((n) => [n, `celular-${n}`]).join(",")}`] : [])]);
console.log(`\n${tempos.join("\n")}`);
process.exit(certo ? 0 : 1);
