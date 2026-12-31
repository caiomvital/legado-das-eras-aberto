import { describe, expect, it } from "vitest";
import { REGIONS } from "../src/content/regioes";
import { TICKS_PER_DAY } from "../src/sim/clock";
import { listener, talkTo } from "../src/sim/knowledge";
import { orderRoad } from "../src/sim/mayor";
import { personReport } from "../src/sim/report";
import { balanceOf } from "../src/sim/money";
import { travel } from "../src/sim/travel";
import { governed } from "./povoado-apoio";

/** O herói está no Vau, anota o que vê e volta para a vila. */
function leave(honest: boolean) {
  const s = governed(honest);
  orderRoad(s.state);
  const go = (to: "cedro" | "vau") => travel(s.grid, s.game, s.routines, REGIONS[to].exit);
  go("vau");
  go("cedro");
  return { ...s, go };
}

const letters = (s: ReturnType<typeof leave>) => (s.state.journal ?? []).filter((n) => n.source.startsWith("Carta de"));

describe("o que o herói sabe", () => {
  it("ao partir fica a última visão, que não muda enquanto ele está longe", () => {
    const s = leave(false);
    const town = JSON.stringify(s.state.town);
    const seen = JSON.stringify(s.state.seen!["celina"]);
    s.run(3 * TICKS_PER_DAY);
    expect(balanceOf(s.state.money, "vau")).toBeLessThan(40);
    expect(JSON.stringify(s.state.town)).toBe(town);
    expect(JSON.stringify(s.state.seen!["celina"])).toBe(seen);
  });

  it("a carta demora, e nada é anotado antes de ela chegar", () => {
    const s = leave(true);
    s.run(TICKS_PER_DAY);
    expect(letters(s)).toEqual([]);
    s.run(4 * TICKS_PER_DAY);
    expect(letters(s).length).toBeGreaterThan(0);
    expect(s.state.unread).toBe(letters(s).length);
    expect(letters(s)[0]!.text).toMatch(/Calçamos \d de 4 trechos\. Restam \d+ moedas/);
  });

  it("o desonesto não confessa: nenhuma carta nem anotação fala em desvio", () => {
    const s = leave(false);
    s.run(6 * TICKS_PER_DAY);
    expect(s.state.mayor!.diverted).toBeGreaterThan(0);
    expect(letters(s).length).toBeGreaterThan(0);
    for (const n of s.state.journal!) expect(n.text).not.toMatch(/desvi|roub|cofre/i);
    // Nem a ficha dele, vista de perto, mostra quanto tem.
    expect(personReport(s.data, s.state, "celina")).toEqual([["Contas pessoais", "Não são mostradas a ninguém"]]);
  });

  it("conversar no povoado revela mais, e fica anotado uma vez", () => {
    const s = leave(false);
    expect(listener(s.context, s.state, s.game.world, s.game.hero)).toBeNull();
    s.go("vau");
    const first = s.game.world.villagers.find((v) => v.id === "iara")!;
    // Ela também viaja a trabalho: a conversa é quando está no povoado.
    for (let i = 0; i < TICKS_PER_DAY && (first.travel || first.x < REGIONS.vau.x0); i++) s.run(1);
    expect(first.travel).toBeFalsy();
    Object.assign(s.game.hero, { x: first.x, z: first.z });
    expect(listener(s.context, s.state, s.game.world, s.game.hero)).not.toBeNull();
    const text = talkTo(s.context, s.state, s.game.world, "iara");
    expect(text).toMatch(/cofre|sobrado|mensageiro/);
    talkTo(s.context, s.state, s.game.world, "iara");
    expect(s.state.journal!.filter((n) => n.source === "Iara contou")).toHaveLength(1);
    expect(talkTo(s.context, s.state, s.game.world, "celina")).toMatch(/Gastos miúdos/);
  });
});
