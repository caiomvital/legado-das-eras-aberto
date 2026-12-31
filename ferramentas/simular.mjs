// npm run simular -- [--dias 12,30,100] [--semente 1,2,3] [--cenario base,obras] [--saida arquivo.json]
import { writeFileSync } from "node:fs";
import { createServer } from "vite";

const args = Object.fromEntries(
  process.argv.slice(2).join(" ").split("--").filter(Boolean).map((part) => part.trim().split(/\s+/)),
);
const server = await createServer({ server: { middlewareMode: true, hmr: false, ws: false, watch: null }, appType: "custom", logLevel: "error" });
try {
  const { simulate, SCENARIOS } = await server.ssrLoadModule("/ferramentas/simulador.ts");
  const list = (value, fallback) => (value ? value.split(",") : fallback);
  const results = [];
  for (const scenario of list(args.cenario, SCENARIOS)) {
    for (const days of list(args.dias, ["12"]).map(Number)) {
      for (const seed of list(args.semente, ["1"]).map(Number)) {
        const r = simulate({ days, seed, scenario });
        results.push(r);
        const broke = r.residents.filter((p) => p.coins < 5).map((p) => p.id);
        console.log(
          `${scenario.padEnd(13)} ${String(days).padStart(3)} dias semente ${seed} | ` +
            `refeições/dia ${r.meals.perDay.toFixed(1)} (fim ${r.mealsPhases.after.toFixed(1)}) | ` +
            `sem dinheiro: ${broke.join(",") || "ninguém"} | total ${r.totalCoins}${r.errors.length ? " | ERRO " + r.errors[0] : ""}`,
        );
      }
    }
  }
  if (args.saida) writeFileSync(args.saida, JSON.stringify(results));
} finally {
  await server.close();
}
