/** Mostra os testes mais lentos da última rodada:  npm run medir:testes [quantos] */
import { readFileSync } from "node:fs";
import { basename } from "node:path";

const quantos = Number(process.argv[2] ?? 20);
const { testResults } = JSON.parse(readFileSync(process.argv[3] ?? "tests/.tempos.json", "utf8"));
const s = (ms) => `${(ms / 1000).toFixed(1).padStart(7)} s`;
const testes = testResults.flatMap((f) => f.assertionResults.map((t) => ({ arquivo: basename(f.name, ".test.ts"), nome: t.title, ms: t.duration ?? 0 })));
const arquivos = Object.entries(testes.reduce((a, t) => ({ ...a, [t.arquivo]: (a[t.arquivo] ?? 0) + t.ms }), {})).sort((a, b) => b[1] - a[1]);
console.log(`Total: ${s(testes.reduce((n, t) => n + t.ms, 0))} em ${testes.length} testes\n\nPor arquivo`);
for (const [nome, ms] of arquivos.slice(0, quantos)) console.log(`${s(ms)}  ${nome}`);
console.log("\nPor teste");
for (const t of testes.sort((a, b) => b.ms - a.ms).slice(0, quantos)) console.log(`${s(t.ms)}  ${t.arquivo} · ${t.nome}`);
