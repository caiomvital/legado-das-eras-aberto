/**
 * Mundos já prontos, para os testes não refazerem os mesmos dias de simulação.
 * A chave junta todo o código do jogo e o ponto de partida: mudou qualquer coisa, simula-se de novo.
 */
// @ts-expect-error o projeto não usa os tipos do Node
import { createHash } from "node:crypto";
// @ts-expect-error idem
import { mkdirSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import { captureState, restoreState } from "../src/sim/save";
import type { Game } from "../src/sim/game";
import type { EconomyData } from "../src/sim/economy";

const PASTA = "node_modules/.cache/legado-mundos";
const fontes = import.meta.glob<string>(["../src/sim/**/*.ts", "../src/content/**/*.ts", "./povoado-apoio.ts"], { query: "?raw", import: "default", eager: true });
const resumo = (...partes: string[]): string => partes.reduce((h, p) => h.update(p).update("|"), createHash("sha256")).digest("hex").slice(0, 32);
const codigo = resumo(...Object.keys(fontes).sort().flatMap((nome) => [nome, fontes[nome]!]));

/** Leva a partida ao estado que `simular` produz, simulando só na primeira vez. */
export function mundoPronto(nome: string, game: Game, data: EconomyData, simular: () => void): void {
  const arquivo = `${PASTA}/${nome}-${resumo(codigo, JSON.stringify(captureState(game)), JSON.stringify(data))}.json`;
  let guardado: string | null = null;
  try {
    guardado = readFileSync(arquivo, "utf8");
  } catch { /* ainda não existe */ }
  if (guardado) return restoreState(game, JSON.parse(guardado));
  simular();
  mkdirSync(PASTA, { recursive: true });
  // Grava ao lado e troca de nome: outro processo nunca lê um arquivo pela metade.
  const novo = `${arquivo}.${Math.random().toString(36).slice(2)}`;
  writeFileSync(novo, JSON.stringify(captureState(game)));
  renameSync(novo, arquivo);
}
