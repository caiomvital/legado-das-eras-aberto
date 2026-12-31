import { defineConfig } from "vitest/config";
import { offline } from "./ferramentas/sem-internet.mjs";

export default defineConfig({
  base: "./",
  plugins: [offline()],
  // Porta fixa: o save local de marcos futuros depende do mesmo endereço.
  server: { port: 5173, strictPort: true },
  preview: { port: 4173, strictPort: true },
  build: { chunkSizeWarningLimit: 700 },
  test: {
    // Só os testes do projeto; material de auditoria fica fora.
    include: ["tests/**/*.test.ts"],
    // Simulações de dias inteiros passam de 5 s com os arquivos em paralelo.
    // Folgado: o limite só pega travamento; este computador costuma estar ocupado.
    testTimeout: 600_000,
    // Guarda quanto levou cada teste, para `npm run medir:testes`.
    reporters: ["default", ["json", { outputFile: "tests/.tempos.json" }]],
  },
});
