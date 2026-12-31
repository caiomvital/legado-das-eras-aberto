import { expect, it } from "vitest";
import { TICKS_PER_DAY } from "../src/sim/clock";
import { setup } from "./povoado-apoio";

it("em nove dias todo ofício produz: ninguém fica no fim da fila do material", () => {
  const s = setup(), made = new Set<string>();
  // Aos poucos, porque o registro antigo é resumido.
  for (let k = 0; k < 9 * 20; k++) {
    s.run(TICKS_PER_DAY / 20);
    for (const e of s.state.ledger) if (e.amount > 0 && e.reason.startsWith("produção")) made.add(e.item);
  }
  for (const item of ["pao", "ceia", "prato", "tabua", "ferro", "ferramenta", "espada", "linguica", "roupa", "vinho"]) expect([...made], item).toContain(item);
  // Fretes de uma peça por vez quebravam a fundição.
  expect(s.state.money.balances["fundicao"]).toBeGreaterThan(10);
}, 120_000);
