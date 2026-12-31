// Mede quanto rende cada atividade e mostra a tabela.
import { execSync } from "node:child_process";
import { readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const saida = join(tmpdir(), "legado-renda.json");
execSync("npx vitest run tests/renda.test.ts", { stdio: "ignore", env: { ...process.env, MEDIR: saida } });
console.log(readFileSync(saida, "utf8"));
rmSync(saida);
