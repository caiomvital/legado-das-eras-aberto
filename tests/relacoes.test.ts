import { describe, expect, it } from "vitest";
import { LIFE } from "../src/content/vida";
import { SOCIAL } from "../src/content/relacoes";
import { HERO_ACCOUNT } from "../src/sim/economy";
import { becomeSomeone, calendar, heirs, tickLife } from "../src/sim/life";
import { balanceOf, pay } from "../src/sim/money";
import { captureState, restoreState, validateState } from "../src/sim/save";
import { askOut, chat, give, propose, relationOf, spouseOf } from "../src/sim/social";
import { setup } from "./povoado-apoio";

const day = (s: ReturnType<typeof setup>, n: number) => (s.game.world.tick = (n - 1) * 4800);

describe("relações", () => {
  it("conversar aproxima uma vez por dia e deixa lembrança", () => {
    const s = setup();
    chat(s.context, s.state, s.game.world, "lia");
    chat(s.context, s.state, s.game.world, "lia");
    expect(relationOf(s.state, "lia").trust).toBe(SOCIAL.talkTrust);
    day(s, 2);
    chat(s.context, s.state, s.game.world, "lia");
    expect(relationOf(s.state, "lia").trust).toBe(2 * SOCIAL.talkTrust);
    expect(relationOf(s.state, "lia").memory).toHaveLength(2);
  });

  it("o presente sai do estoque, é pago e o gosto decide", () => {
    const s = setup();
    pay(s.state.money, 1, "recompensa", HERO_ACCOUNT, 25, "missão");
    s.state.stock["padaria"]!["pao"] = 2;
    const hero = s.data.places.find((p) => p.id === "padaria")!.access;
    give(s.context, s.state, s.game.world, hero, "nilo", "pao");
    expect(relationOf(s.state, "nilo").trust).toBe(10);
    expect(s.state.stock["padaria"]!["pao"]).toBe(1);
    give(s.context, s.state, s.game.world, hero, "dora", "pao");
    expect(relationOf(s.state, "dora").trust).toBe(-5);
  });

  it("há quem recuse, e o casamento pede tempo de namoro", () => {
    const s = setup();
    relationOf(s.state, "rosa").trust = 90;
    expect(askOut(s.context, s.state, s.game.world, "rosa")).toMatch(/amizade/);
    relationOf(s.state, "lia").trust = 90;
    expect(askOut(s.context, s.state, s.game.world, "lia")).toMatch(/Sim/);
    expect(propose(s.context, s.state, s.game.world, "lia")).toMatch(/Ainda não/);
    day(s, 1 + SOCIAL.courtship);
    propose(s.context, s.state, s.game.world, "lia");
    expect(spouseOf(s.state)).toBe("lia");
  });
});

describe("anos, família e legado", () => {
  it("o calendário tem estações e anos", () => {
    expect(calendar(LIFE, 1)).toMatchObject({ year: 1, dayOfSeason: 1 });
    expect(calendar(LIFE, 29).year).toBe(2);
    expect(calendar(LIFE, 8).season).toBe(LIFE.seasons[1]);
  });

  it("moradores formam família sem o jogador, do mesmo jeito para a mesma semente", () => {
    const run = () => {
      const s = setup();
      // Aqui só o calendário anda: os laços, que viriam do convívio, já estão dados.
      const ids = s.game.world.villagers.map((v) => v.id);
      for (const a of ids) for (const b of ids) if (a < b) s.state.society!.bonds[`${a}|${b}`] = 50;
      for (let d = 2; d < 400; d++) {
        day(s, d);
        tickLife(s.context, s.state, s.game.world);
      }
      return { couples: s.state.couples, children: s.state.children };
    };
    const a = run();
    expect(a.couples!.length).toBeGreaterThan(0);
    expect(a.children!.length).toBeGreaterThan(0);
    expect(run()).toEqual(a);
  });

  it("passar a vez: o antigo segue vivo com o que é dele e o novo não herda", () => {
    const s = setup();
    pay(s.state.money, 1, "recompensa", HERO_ACCOUNT, 25, "missão");
    s.state.owners["serraria"] = HERO_ACCOUNT;
    const mine = balanceOf(s.state.money, HERO_ACCOUNT);
    const theirs = balanceOf(s.state.money, "lia");
    expect(heirs(s.context, s.state, s.game.world)).not.toContain("rosa");
    expect(becomeSomeone(s.context, s.state, s.game.world, s.game.hero, "lia")).not.toBeNull();
    expect(balanceOf(s.state.money, HERO_ACCOUNT)).toBe(theirs);
    expect(balanceOf(s.state.money, "veterano1")).toBe(mine);
    expect(s.state.owners["serraria"]).toBe("veterano1");
    expect(s.state.person!.name).toBe("Lia");
    expect(s.state.names!["veterano1"]).toBe("Viajante");
    expect(s.game.world.villagers.find((v) => v.id === "veterano1")!.away).toBeUndefined();
    expect(s.game.world.villagers.find((v) => v.id === "lia")!.away).toBe(true);
    s.run(1000);
    const snapshot = captureState(s.game);
    const other = setup();
    expect(validateState(other.game, snapshot)).toBeNull();
    restoreState(other.game, snapshot);
    expect(other.state.names).toEqual(s.state.names);
  });

  it("só a morte deixa herança", () => {
    const s = setup();
    pay(s.state.money, 1, "recompensa", HERO_ACCOUNT, 25, "missão");
    const total = balanceOf(s.state.money, HERO_ACCOUNT) + balanceOf(s.state.money, "lia");
    s.state.person!.dead = 1;
    becomeSomeone(s.context, s.state, s.game.world, s.game.hero, "lia");
    expect(balanceOf(s.state.money, HERO_ACCOUNT)).toBe(total);
    expect(s.game.world.villagers.find((v) => v.id === "veterano1")!.away).toBe(true);
  });
});
