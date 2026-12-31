import { describe, expect, it } from "vitest";
import { ARTISANS, COINLESS_MAPS, COIN_STALLS, coinlessMap, coinlessName, ENDINGS, LODGING, ORDERS, PROMISES, STORY, TRADES, type Ending } from "../src/content/escambo";
import { BESTIARY } from "../src/content/bestiario";
import { ITEMS } from "../src/content/itens";
import { BARTER_GOODS, BARTER_ITEMS, BARTER_LIST, GEAR_LINES } from "../src/content/itens-escambo";
import { MAP_SIZE } from "../src/content/vila";
import {
  barterItem, barterState, canTrade, choicesOf, choose, daysLeft, deliver, endingOf, orderOf, owned, payLodging, promise, promises, rumor,
  settlePromises, storyStep, trade, tradesOf, trustOf,
} from "../src/sim/barter";
import { HERO_RADIUS } from "../src/sim/hero";
import { findPath } from "../src/sim/path";
import { gain, newRealm, type Realm } from "../src/sim/realm";
import { BARTER_LOOKS } from "../src/view/looks-escambo";

const DROPS = new Set(BESTIARY.flatMap((c) => c.drops.map((d) => d.item)));
const worth = (pile: Record<string, number>) => Object.entries(pile).reduce((n, [id, k]) => n + barterItem(id)!.value * k, 0);
const wealth = (r: Realm) => worth(r.bag) + Object.values(r.gear).reduce((n, id) => n + barterItem(id!)!.value, 0);
const trusted = (n = 60): Realm => ({ ...newRealm(1), flags: { "confianca:semmoeda": n } });
const stock = (r: Realm, pile: Record<string, number>, times = 1) => Object.entries(pile).forEach(([id, n]) => gain(r, id, n * times));
const intact = (r: Realm) => [r.bag, r.flags].every((o) => Object.values(o).every((n) => Number.isInteger(n) && n >= 0));
const PATHS: Record<Ending, string[]> = {
  povo: ["respeitar", "recusar", "esperar", "praca", "povo"],
  feira: ["duvidar", "dois_lados", "esperar", "balanca", "feira"],
  moeda: ["duvidar", "levar", "aceitar", "calar", "moeda"],
};
const ended = (e: Ending, r = newRealm(1)) => (PATHS[e].forEach((c) => expect(choose(r, c), c).toBeNull()), r);
const allTrades = () => {
  const r = trusted();
  BARTER_LIST.forEach((i) => gain(r, i.id));
  return [...TRADES, ...tradesOf(r, "s_hilario")];
};

describe("rede de trocas", () => {
  it("tem o tamanho combinado e só fala de itens que existem", () => {
    expect(TRADES.length).toBeGreaterThanOrEqual(45);
    expect(BARTER_GOODS.length).toBeGreaterThanOrEqual(10);
    expect(new Set(TRADES.map((t) => t.id)).size).toBe(TRADES.length);
    expect(new Set(BARTER_LIST.map((i) => i.id)).size).toBe(BARTER_LIST.length);
    for (const i of BARTER_LIST) expect(ITEMS[i.id] ?? i, i.id).toEqual(i);
    for (const a of ARTISANS) expect(allTrades().some((t) => t.artisan === a.id), a.name).toBe(true);
    const piles = [...TRADES.flatMap((t) => [t.give, t.get]), ...ORDERS.flatMap((o) => [o.want, o.reward]), ...LODGING.pay, ...STORY.flatMap((s) => s.choices.flatMap((c) => [c.needs ?? {}, c.gains ?? {}]))];
    for (const pile of piles) for (const [id, n] of Object.entries(pile)) {
      expect(barterItem(id), id).toBeDefined();
      expect(Number.isInteger(n) && n > 0, id).toBe(true);
    }
    for (const s of Object.values(COIN_STALLS)) for (const { item, price } of s.sells) expect(price, item).toBeGreaterThan(barterItem(item)!.value);
  });

  it("nenhuma troca nem encomenda devolve mais do que recebe, então não há volta com lucro", () => {
    for (const t of allTrades()) expect(worth(t.get), t.id).toBeLessThanOrEqual(worth(t.give));
    for (const o of ORDERS) expect(worth(o.reward), o.id).toBeLessThan(worth(o.want));
  });

  it("troca é tudo ou nada: sai o que se dá, entra o que se recebe", () => {
    for (const t of allTrades()) {
      const r = t.only ? ended(t.only[0]!) : newRealm(1);
      r.flags["confianca:semmoeda"] = 60;
      r.bag = {};
      stock(r, t.give);
      const [first] = Object.keys(t.give);
      r.bag[first!]!--;
      const before = structuredClone(r);
      expect(canTrade(r, t.id), t.id).toContain("Falta");
      expect(trade(r, t.id)).not.toBeNull();
      expect(r).toEqual(before);
      gain(r, first!);
      expect(trade(r, t.id), t.id).toBeNull();
      expect(Object.fromEntries(Object.entries(r.bag).filter(([, n]) => n)), t.id).toEqual(t.get);
      expect(intact(r)).toBe(true);
    }
    expect(trade(trusted(), "nao_existe")).not.toBeNull();
  });

  it("uma tarde de trocas ao acaso nunca aumenta o valor da sacola", () => {
    const r = trusted();
    for (const id of DROPS) gain(r, id, 60);
    let last = wealth(r), done = 0;
    for (let n = 0; n < 3000; n++) {
      const list = ARTISANS.flatMap((a) => tradesOf(r, a.id)).filter((t) => !canTrade(r, t.id));
      if (!list.length) break;
      expect(trade(r, list[(n * 7919) % list.length]!.id)).toBeNull();
      expect(wealth(r)).toBeLessThanOrEqual(last);
      last = wealth(r);
      done++;
    }
    expect(done).toBeGreaterThan(100);
    expect(intact(r)).toBe(true);
  });

  it("todo item sai só do que as criaturas soltam, com a confiança ganha trocando, em cada desfecho", () => {
    for (const ending of [null, ...ENDINGS]) {
      const have = new Set(DROPS), done = new Set<string>();
      let trust = 0;
      for (let grew = true; grew;) {
        grew = false;
        for (const t of TRADES) {
          if (done.has(t.id) || (t.only && !t.only.includes(ending!)) || t.trust > trust || !Object.keys(t.give).every((i) => have.has(i))) continue;
          done.add(t.id);
          Object.keys(t.get).forEach((i) => have.add(i));
          trust++;
          grew = true;
        }
      }
      for (const i of BARTER_LIST) expect(have.has(i.id), `${i.id} (${ending})`).toBe(true);
      for (const id of ["infusao", "unguento", "elixir"]) expect(have.has(id), id).toBe(true);
      expect(TRADES.filter((t) => !t.only && !done.has(t.id)).map((t) => t.id)).toEqual([]);
    }
  });
});

describe("equipamento que evolui", () => {
  it("tem as linhas pedidas, crescendo em força, e cada degrau exige o anterior", () => {
    const count = (kind: string) => GEAR_LINES.filter((l) => l.kind === kind).length;
    expect([count("arma"), count("armadura"), count("amuleto")]).toEqual([4, 3, 3]);
    for (const line of GEAR_LINES) {
      expect(line.steps.length).toBeGreaterThanOrEqual(3);
      line.steps.forEach((id, i) => {
        const makers = TRADES.filter((t) => t.get[id]);
        expect(makers.length, id).toBe(1);
        if (!i) return;
        expect(BARTER_ITEMS[id]!.power!).toBeGreaterThan(BARTER_ITEMS[line.steps[i - 1]!]!.power!);
        expect(makers[0]!.give[line.steps[i - 1]!], id).toBe(1);
      });
    }
  });

  it("aceita a arma que está na mão e já veste a nova", () => {
    const r = trusted();
    stock(r, { ferro_batido: 1, pano: 1 });
    expect(canTrade(r, "lanca_canal")).toContain("Vara de Junco");
    r.gear.arma = "vara_junco";
    expect(trade(r, "lanca_canal")).toBeNull();
    expect(r.gear.arma).toBe("lanca_canal");
    expect(Object.values(r.bag).every((n) => !n)).toBe(true);
  });

  it("a roda gira entre equipamentos do mesmo tipo e degrau, sem dar confiança", () => {
    const r = trusted(5);
    stock(r, { vara_junco: 1, fita: 2 });
    expect(tradesOf(r, "s_hilario").length).toBe(3);
    expect(trade(r, "roda:vara_junco:malho_osso")).toBeNull();
    expect(trade(r, "roda:malho_osso:vara_junco")).toBeNull();
    expect(r.bag).toEqual({ vara_junco: 1 });
    expect(trustOf(r)).toBe(5);
    expect(canTrade(r, "roda:vara_junco:lanca_canal")).not.toBeNull();
  });
});

describe("confiança e promessas", () => {
  it("troca nova sobe a confiança uma vez só, e confiança abre trocas", () => {
    const r = newRealm(1);
    gain(r, "fibra", 9);
    trade(r, "fita");
    trade(r, "fita");
    expect(trustOf(r)).toBe(1);
    stock(r, { sal_lavado: 1, erva: 6 });
    expect(canTrade(r, "queijo_sal")).toContain("Rosto conhecido");
    r.flags["confianca:semmoeda"] = 3;
    expect(canTrade(r, "queijo_sal")).toBeNull();
  });

  it("cumprir no prazo sobe, faltar desce, e a pessoa espera para pedir de novo", () => {
    const r = trusted(10);
    const o = orderOf(r, "s_nuna", 0)!;
    expect(promise(r, o.id, 0)).toBeNull();
    expect(promise(r, o.id, 0)).not.toBeNull();
    expect(daysLeft(r, o.id, 2)).toBe(o.days - 2);
    expect(deliver(r, o.id, 1)).toContain("falta");
    stock(r, o.want);
    expect(deliver(r, o.id, o.days)).toBeNull();
    expect(trustOf(r)).toBe(10 + o.trust);
    expect(r.bag).toEqual(o.reward);
    expect(orderOf(r, "s_nuna", o.days)).toBeNull();
    expect(promise(r, o.id, o.days + PROMISES.again)).toBeNull();
    const late = o.days * 2 + PROMISES.again + 1;
    stock(r, o.want);
    expect(deliver(r, o.id, late)).not.toBeNull();
    expect(trustOf(r)).toBe(10 + o.trust - 4);
    expect(settlePromises(r, late)).toEqual([]);
    expect(intact(r)).toBe(true);
  });

  it("aceita poucas promessas ao mesmo tempo, e a confiança não fica negativa", () => {
    const r = newRealm(1);
    const [a, b, c] = ORDERS;
    expect(promise(r, a!.id, 3)).toBeNull();
    expect(promise(r, b!.id, 3)).toBeNull();
    expect(promise(r, c!.id, 3)).not.toBeNull();
    expect(promises(r).length).toBe(2);
    expect(settlePromises(r, 50).length).toBe(2);
    expect(trustOf(r)).toBe(0);
  });

  it("a hospedagem aceita coisa simples ou favor, nunca moeda", () => {
    const r = newRealm(1);
    expect(payLodging(r, 0)).not.toBeNull();
    stock(r, LODGING.pay[0]!);
    expect(payLodging(r, 0)).toBeNull();
    expect(r.bag).toEqual({});
    expect(payLodging(r, "favor")).toBeNull();
    expect(payLodging(r, "favor")).toBeNull();
    expect(trustOf(r)).toBe(1);
  });

  it("os rumores variam e apontam para algo que existe", () => {
    const r = newRealm(1);
    gain(r, "fibra", 3);
    const heard = Array.from({ length: 9 }, () => rumor(r));
    expect(new Set(heard).size).toBeGreaterThan(4);
    for (const text of heard) expect(ARTISANS.some((a) => text.includes(a.name)), text).toBe(true);
  });

  it("a tela recebe o que falta em cada troca", () => {
    const r = newRealm(1);
    gain(r, "fibra", 3);
    const s = barterState(r, "s_moema", 0)!;
    expect(s.trades[0]!.id).toBe("fita");
    expect(s.trades[0]!.reason).toBeNull();
    expect(s.trades.at(-1)!.locked).toBe(true);
    expect(barterState(r, "ninguem", 0)).toBeNull();
    expect(owned(r, "fibra")).toBe(3);
  });
});

describe("a questão da moeda", () => {
  it("chega aos três desfechos, e cada um muda falas, trocas e mapa", () => {
    const seen = ENDINGS.map((e) => {
      const r = ended(e);
      expect(endingOf(r)).toBe(e);
      expect(storyStep(r)).toBeNull();
      expect(choose(r, "povo")).not.toBeNull();
      expect(intact(r)).toBe(true);
      const map = coinlessMap("semmoeda", e)!;
      return { trades: ARTISANS.flatMap((a) => tradesOf(r, a.id)).map((t) => t.id).join(), lines: map.folk.map((p) => p.line).join(), spots: map.spots.map((s) => s.id).join(), houses: map.houses.length + map.things.length };
    });
    for (const key of ["trades", "lines", "spots", "houses"] as const) expect(new Set(seen.map((s) => s[key])).size, key).toBe(3);
  });

  it("toda combinação de respostas termina, mesmo sem nada na sacola", () => {
    const walk = (r: Realm): number => {
      if (!storyStep(r)) return 1;
      const open = choicesOf(r).filter((c) => !c.needs);
      expect(open.length, JSON.stringify(r.flags)).toBeGreaterThan(0);
      return open.reduce((n, c) => { const next = structuredClone(r); expect(choose(next, c.id)).toBeNull(); expect(intact(next)).toBe(true); return n + walk(next); }, 0);
    };
    expect(walk(newRealm(1))).toBeGreaterThan(30);
  });

  it("quem fala em cada etapa mora na cidade, e ajudar com comida cobra a comida", () => {
    const folk = new Set(COINLESS_MAPS.flatMap((m) => coinlessMap(m)!.folk.map((p) => p.id)));
    for (const s of STORY) expect(folk.has(s.who), s.id).toBe(true);
    for (const o of ORDERS) expect(folk.has(o.who), o.id).toBe(true);
    const r = newRealm(1);
    choose(r, "respeitar");
    choose(r, "recusar");
    expect(choose(r, "encher")).toContain("Queijo");
    gain(r, "queijo", 3);
    expect(choose(r, "encher")).toBeNull();
    expect(owned(r, "queijo")).toBe(0);
  });
});

describe("os mapas", () => {
  const all = COINLESS_MAPS.flatMap((id) => [null, ...ENDINGS].map((e) => ({ id, e, map: coinlessMap(id, e)! })));
  const reaches = (map: (typeof all)[number]["map"], to: { x: number; z: number }) => {
    const end = findPath(map.grid, map.spawn, to, HERO_RADIUS).at(-1) ?? map.spawn;
    return Math.hypot(end.x - to.x, end.z - to.z) < 0.01;
  };

  it("todo serviço e toda pessoa são alcançados a pé, em qualquer hora e desfecho", () => {
    const lost: string[] = [];
    for (const { id, e, map } of all) {
      for (const s of map.spots) if (!reaches(map, s.access)) lost.push(`${id} ${e}: ${s.name}`);
      for (const p of map.folk) for (const at of [p.at, ...p.routine!.map((r) => r.at)]) if (!reaches(map, at)) lost.push(`${id} ${e}: ${p.name} ${at.x},${at.z}`);
      for (let hour = 0; hour < 24; hour++) {
        const where = map.folk.map((p) => { const stop = p.routine!.filter((r) => r.from <= hour).pop() ?? p.routine!.at(-1)!; return `${stop.at.x},${stop.at.z}`; });
        expect(new Set(where).size, `${id} às ${hour}h: ${where.filter((w, i) => where.indexOf(w) !== i)}`).toBe(where.length);
      }
      expect(new Set(map.spots.map((s) => s.id)).size).toBe(map.spots.length);
    }
    expect(lost).toEqual([]);
  });

  it("peças e prédios não se atropelam nem saem do mapa", () => {
    for (const { id, e, map } of all) {
      const solid = [...map.houses.map((h) => ({ ...h, name: `casa ${h.x},${h.z}` })), ...map.things.filter((t) => t.kind !== "pier" && t.kind !== "navio").map((t) => ({ ...t, name: `${t.kind} ${t.x},${t.z}` })), ...map.trees.map((t) => ({ ...t, w: 1, d: 1, name: `árvore ${t.x},${t.z}` }))];
      const taken = new Map<number, string>();
      for (const s of solid) for (let j = s.z; j < s.z + s.d; j++) for (let i = s.x; i < s.x + s.w; i++) {
        expect(i >= 0 && j >= 0 && i < MAP_SIZE && j < MAP_SIZE, `${id} ${s.name}`).toBe(true);
        const cell = j * MAP_SIZE + i;
        expect(taken.get(cell), `${id} ${e}: ${s.name}`).toBeUndefined();
        expect(map.ground[cell], `${id} ${e}: ${s.name} na água`).not.toBe("water");
        taken.set(cell, s.name);
      }
    }
  });

  it("as passagens ligam os três mapas, e a chegada não cai em cima da volta", () => {
    const seen = new Set(["semmoeda"]);
    for (const id of seen) for (const s of coinlessMap(id)!.spots.filter((x) => x.service === "passagem")) {
      const to = coinlessMap(s.to!.map)!;
      seen.add(s.to!.map);
      expect(reaches(to, s.to!.at), s.name).toBe(true);
      for (const back of to.spots.filter((x) => x.service === "passagem")) expect(Math.hypot(back.access.x - s.to!.at.x, back.access.z - s.to!.at.z), s.name).toBeGreaterThan(2);
    }
    expect([...seen].sort()).toEqual([...COINLESS_MAPS].sort());
    expect(coinlessMap("semmoeda")!.spots.some((s) => s.service === "mundi")).toBe(true);
    expect(coinlessMap("capital")).toBeNull();
    expect(coinlessName("semmoeda")).toContain("Praça");
  });

  it("todo artesão tem um ponto de troca, e todo morador tem função, falas e aparência", () => {
    const maps = COINLESS_MAPS.map((id) => coinlessMap(id)!);
    const refs = maps.flatMap((m) => m.spots.filter((s) => s.service === "troca").map((s) => s.ref));
    expect([...refs].sort()).toEqual(ARTISANS.map((a) => a.id).sort());
    const folk = maps.flatMap((m) => m.folk);
    expect(folk.length).toBeGreaterThanOrEqual(20);
    expect(new Set(folk.map((p) => p.id)).size).toBe(folk.length);
    for (const p of folk) {
      expect(p.id).toMatch(/^s_/);
      expect(p.role && p.lines!.length >= 2 && p.routine!.length, p.name).toBeTruthy();
      expect(BARTER_LOOKS[p.id], p.name).toBeDefined();
    }
  });

  it("os textos não tocam no segredo nem escrevem o nome provisório", () => {
    const files = import.meta.glob<string>(["../src/content/escambo.ts", "../src/content/escambo/*.ts", "../src/content/itens-escambo.ts", "../src/sim/barter.ts"], { query: "?raw", import: "default", eager: true });
    expect(Object.keys(files).length).toBeGreaterThanOrEqual(7);
    for (const [path, code] of Object.entries(files)) expect(code, path).not.toMatch(/s[ée]tim|outro mundo|outros mundos|mundos? anterior|refeit|refazer o mundo|destino|profecia|escolhid[oa]|pedras? antigas?|Sendaluz|Dovária/i);
  });
});
