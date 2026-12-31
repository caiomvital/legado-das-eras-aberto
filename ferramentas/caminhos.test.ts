/** Um ano simulado em cada modo de viver. Fora da suíte: `CAMINHO=governar npx vitest run --config ferramentas/caminhos.config.ts`. */
import { expect, it } from "vitest";
import { TICKS_PER_DAY } from "../src/sim/clock";
import { atlasOf, civOf } from "../src/sim/expedition";
import { ordersOf } from "../src/sim/orders";
import { emit, moneyError } from "../src/sim/money";
import { delegate, appoint } from "../src/sim/mayor";
import { run } from "../src/sim/rule";
import { captureState, validateState } from "../src/sim/save";
import { appointSteward } from "../src/sim/steward";
import { recruit, send, targets } from "../src/sim/teams";
import { setup } from "../tests/povoado-apoio";

declare const process: { env: Record<string, string | undefined> };
it("um ano", () => {
  const path = process.env["CAMINHO"] ?? "governar", s = setup(2), { state, context } = s, { world } = s.game;
  if (path === "delegar") s.found();
  emit(state.money, 1, "heroi", 200, "teste");
  for (const id of ["bento", "dora", "lia"]) (state.person!.relations ??= {})[id] = { trust: 40, dating: false, lastTalk: 0 } as never;
  if (path === "governar" || path === "delegar") run(context, state, world, false);
  if (path === "delegar") {
    appointSteward(context, state, world, "dora");
    appoint(context, state, world, "celina");
    delegate(state);
  }
  // Um reino sem o herói: outra pessoa governa desde o primeiro dia.
  if (path === "reino") {
    s.found();
    const day = 1 + Math.floor(world.tick / TICKS_PER_DAY), atlas = atlasOf(state), { cities } = civOf(atlas, day), [a, b] = Object.keys(cities) as [string, string];
    atlas.pacts = { [a]: cities[a]!.ruler.name, [b]: cities[b]!.ruler.name };
    emit(state.money, day, "vila", 150, "teste");
    state.crown = { name: "Reino do Cedro", since: day, form: "conselho", ruler: "dora", lands: { [a]: { since: day, unrest: 3 } }, stability: 60, changed: day };
  }
  const out: string[] = [];
  for (let d = 1; d <= 28; d++) {
    s.run(TICKS_PER_DAY);
    const day = 1 + Math.floor(world.tick / TICKS_PER_DAY);
    if (path === "governar" || path === "aventura") {
      recruit(context, state, world);
      const [field] = targets(state, day).slice(-2);
      if (field) send(context, state, world, field.id);
    }
    expect(validateState(s.game, captureState(s.game))).toBeNull();
    expect(moneyError(state.money, Object.keys(state.money.balances))).toBeNull();
    if (d % 7 === 0) out.push(`dia ${day}: herói ${state.money.balances["heroi"]} vila ${state.money.balances["vila"]} vau ${state.money.balances["vau"]} aprovação ${state.rule?.approval ?? "-"} obras ${Object.keys(state.works ?? {}).join(",")} quarteirões ${state.quarters?.length ?? 0} bando ${state.teams?.band.map((f) => f.level).join("") ?? ""} perdidos ${state.teams?.lost.length ?? 0} organizações ${ordersOf(state).map((o) => `${o.name}(${o.members.length}, caixa ${state.money.balances[o.id]}, sede ${o.seat})`).join("; ") || "-"} acabaram ${(state.fallenOrders ?? []).join(",") || "-"} reino ${state.crown ? `${state.crown.stability}% terras ${Object.keys(state.crown.lands).length}${state.crown.war ? " em guerra" : ""}` : "-"} almoços ${Object.values(state.meals).reduce((n, m) => n + m.eaten, 0)}`);
  }
  console.log(path + "\n" + out.join("\n") + "\n" + (state.journal ?? []).slice(0, 5).map((n) => n.source + ": " + n.text).join("\n"));
}, 900000);
