/** Gera o mundo e o seu passado a partir de uma semente. Nada disso é salvo: a semente basta. */
import { WORLD } from "../content/mundo";
import { TECHNIQUES } from "../content/tecnicas";
import { nextRandom, type Rng } from "./rng";

export type Kind = "cidade" | "porto" | "ruina" | "ilha";

export interface Land {
  id: string;
  name: string;
  kind: Kind;
  /** Dias de ida, a pé. */
  days: number;
  /** Cidades: o que vendem barato e o que pagam caro. */
  sells?: string;
  wants?: string;
  history: string;
  /** Ruína que boatos e mapas antigos ainda chamam de cidade. */
  forgotten?: boolean;
  /** Ruínas: o saber que se perdeu ali. */
  technique?: string;
}

export interface World7 { lands: Land[]; chronicle: string[] }

export function generate(seed: number): World7 {
  const rng: Rng = { state: seed >>> 0 };
  const int = (min: number, max: number) => min + Math.floor(nextRandom(rng) * (max - min + 1));
  const pick = <T>(list: T[]) => list[int(0, list.length - 1)]!;
  const used = new Set<string>();
  const name = () => {
    for (;;) {
      const n = pick(WORLD.names.start) + pick(WORLD.names.end);
      if (!used.has(n)) return used.add(n), n;
    }
  };
  const goods = Object.keys(WORLD.goods);
  const offset = int(0, goods.length - 1);
  const good = (n: number) => goods[(offset + n) % goods.length]!;
  // Sempre há o mesmo conjunto: duas cidades, um porto, três ruínas e uma ilha.
  const plan: [Kind, number][] = [["cidade", 1], ["cidade", int(2, 3)], ["porto", int(2, 3)], ["ruina", int(1, 2)], ["ruina", int(2, 4)], ["ruina", int(3, 4)], ["ilha", int(4, 5)]];
  const events: { ago: number; text: string }[] = [];
  let trading = 0;
  const taken = new Set<string>();
  const lands = plan.map(([kind, days], i): Land => {
    const land: Land = { id: `l${i}`, name: name(), kind, days, history: "" };
    const people = pick(WORLD.peoples);
    const by = people.replace(/^os /, "pelos ");
    const founded = int(120, 400);
    events.push({ ago: founded, text: `${people} fundaram ${land.name}.` });
    if (kind === "ruina") {
      const fell = int(20, founded - 60);
      const cause = pick(WORLD.causes);
      // Um sorteio só, como antes; se repetir, passa ao seguinte.
      let n = TECHNIQUES.indexOf(pick(TECHNIQUES));
      while (taken.has(TECHNIQUES[n]!.id)) n = (n + 1) % TECHNIQUES.length;
      const technique = TECHNIQUES[n]!;
      taken.add(technique.id);
      land.technique = technique.id;
      const lost = technique.name;
      events.push({ ago: fell, text: `${land.name} acabou depois de ${cause}; com ela se perdeu ${lost}.` });
      land.history = `Fundada ${by} há ${founded} anos. Caiu há ${fell}, depois de ${cause}. Sabiam fazer ${lost}.`;
    } else {
      land.sells = good(trading);
      land.wants = good(trading + 1);
      trading++;
      land.history = `Fundada ${by} há ${founded} anos.`;
    }
    return land;
  });
  // A ruína que caiu por último ainda passa por cidade nos mapas velhos.
  lands[3]!.forgotten = true;
  return { lands, chronicle: events.sort((a, b) => b.ago - a.ago).map((e) => `Há ${e.ago} anos, ${e.text[0]!.toLowerCase()}${e.text.slice(1)}`) };
}
