// Compara a procura nas lojas: node ferramentas/procura.mjs [semente] [dias] [variantes]
import { createServer } from "vite";
const [seed = "1", days = "60", only] = process.argv.slice(2);
const variants = {
  // As reservas e a ceia de antes, sem compras para a casa.
  antes: (d) => {
    d.leisure.wants = [];
    const old = { bento: [15, 3], dora: [15, 4], rosa: [30, 3], tome: [20, 2], lia: [30, 4], nilo: [60, 6] };
    for (const [id, [keep, supperEvery]] of Object.entries(old)) Object.assign(d.leisure.tastes[id], { keep, supperEvery });
  },
  agora: () => {},
  giro2: (d) => { d.business.reserveDays = 2; },
  giro1: (d) => { d.business.reserveDays = 1; d.business.reserveMinimum = 12; },
};
const server = await createServer({ server: { middlewareMode: true, hmr: false, ws: false, watch: null }, optimizeDeps: { noDiscovery: true }, appType: "custom", logLevel: "error" });
try {
  const { simulate } = await server.ssrLoadModule("/ferramentas/simulador.ts");
  for (const name of only ? only.split(",") : Object.keys(variants)) {
    const r = simulate({ seed: Number(seed), days: Number(days), scenario: "base", tune: variants[name] });
    const pct = ["padaria", "estalagem", "ferraria", "serraria", "patio", "roca"].map((id) => `${id} ${Math.round(r.working[id] * 100)}%`).join(" ");
    const missed = r.residents.reduce((n, p) => n + Object.values(p.missed).reduce((a, b) => a + b, 0), 0);
    console.log(`s${seed} ${days}d ${name.padEnd(6)} visitas/dia ${r.visitsPerDay.toFixed(1)} | ${pct} | almoços perdidos ${missed} | ${r.residents.map((p) => p.id + " " + p.coins).join(" ")}${r.errors.length ? " ERRO " + r.errors[0] : ""}`);
  }
} finally { await server.close(); }
