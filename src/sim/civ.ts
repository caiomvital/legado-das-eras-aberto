/**
 * As cidades vivem sem o herói: crescem, passam fome, guerreiam, trocam de
 * governante, fundam fés, caem e às vezes são reocupadas. Sempre sobra uma.
 */
import { PEOPLES } from "../content/povos";
import { generate, type Land } from "./atlas";
import { nextRandom, type Rng } from "./rng";

export interface Ruler { name: string; trait: string; since: number }
export interface City {
  pop: number; food: number; wealth: number;
  ruler: Ruler;
  faith?: string;
  war?: string;
  fallen?: { day: number; cause: string };
  /** Pães que o herói já trouxe. */
  helped?: number;
}
export interface News { day: number; city: string; text: string }
export interface Civ { day: number; rng: number; cities: Record<string, City>; news: News[]; heard: number }

const KEPT = 60;
export const inhabited = (seed: number): Land[] => generate(seed).lands.filter((l) => l.kind !== "ruina");

const ruler = (rng: Rng, day: number): Ruler => {
  const pick = <T>(list: T[]) => list[Math.floor(nextRandom(rng) * list.length)]!;
  return { name: pick(PEOPLES.rulers), trait: pick(Object.keys(PEOPLES.traits)), since: day };
};

export function createCiv(seed: number, day: number): Civ {
  const rng: Rng = { state: (seed ^ 0x7f4a7c15) >>> 0 };
  const cities = Object.fromEntries(inhabited(seed).map((l) => [l.id, { ...PEOPLES.start, ruler: ruler(rng, day) }]));
  return { day, rng: rng.state, cities, news: [], heard: -1 };
}

export const taxOf = (city: City | undefined) => (city ? PEOPLES.traits[city.ruler.trait] ?? 2 : 0);

/** Uma estação inteira passa para todas as cidades. */
export function turn(civ: Civ, seed: number, day: number): void {
  const rng: Rng = { state: civ.rng };
  const lands = inhabited(seed);
  const name = (id: string) => lands.find((l) => l.id === id)!.name;
  const tell = (city: string, text: string) => {
    civ.news.push({ day, city, text });
    if (civ.news.length > KEPT) civ.news.shift();
  };
  const chance = (p: number) => nextRandom(rng) < p;
  const alive = () => lands.filter((l) => !civ.cities[l.id]!.fallen).map((l) => l.id);
  const endWar = (id: string) => {
    const other = civ.cities[id]!.war;
    delete civ.cities[id]!.war;
    if (other) delete civ.cities[other]!.war;
  };

  for (const { id } of lands) {
    const c = civ.cities[id]!;
    if (c.fallen) {
      if (day - c.fallen.day >= PEOPLES.every * 8 && chance(PEOPLES.chance.resettle)) {
        delete c.fallen;
        Object.assign(c, { pop: 40, food: 4, wealth: 10, ruler: ruler(rng, day) });
        tell(id, `Gente voltou a morar em ${name(id)}.`);
      }
      continue;
    }
    // A colheita oscila e puxa de volta para o normal.
    c.food = Math.max(0, Math.min(10, c.food + Math.floor(nextRandom(rng) * 5) - 2 + (c.food < 4 ? 1 : 0) - (c.war ? 1 : 0)));
    if (c.food === 0) {
      c.pop = Math.round(c.pop * 0.8);
      tell(id, `Há fome em ${name(id)}.`);
    } else if (c.food > 4) c.pop = Math.min(300, Math.round(c.pop * 1.05));
    c.wealth = Math.max(0, Math.min(500, c.wealth + Math.floor(c.pop / 25) - (c.war ? 10 : 2)));

    if (chance(PEOPLES.chance.succession)) {
      c.ruler = ruler(rng, day);
      tell(id, `${c.ruler.name}, ${c.ruler.trait}, passou a governar ${name(id)}.`);
    }
    if (!c.faith && c.ruler.trait === "devoto" && chance(PEOPLES.chance.faith)) {
      c.faith = PEOPLES.faiths[Math.floor(nextRandom(rng) * PEOPLES.faiths.length)]!;
      tell(id, `Nasceu em ${name(id)} ${c.faith}.`);
    }
    const others = alive().filter((o) => o !== id && !civ.cities[o]!.war);
    if (!c.war && others.length && chance(PEOPLES.chance.war * (c.ruler.trait === "ambicioso" ? 3 : c.ruler.trait === "justo" ? 0.3 : 1))) {
      const enemy = others[Math.floor(nextRandom(rng) * others.length)]!;
      c.war = enemy;
      civ.cities[enemy]!.war = id;
      tell(id, `${name(id)} entrou em guerra com ${name(enemy)}.`);
    } else if (c.war) {
      c.pop = Math.round(c.pop * 0.9);
      if (chance(PEOPLES.chance.peace)) {
        const enemy = c.war;
        const e = civ.cities[enemy]!;
        const strength = (x: City) => x.pop + x.wealth + nextRandom(rng) * 60;
        const [winner, loser] = strength(c) >= strength(e) ? [id, enemy] : [enemy, id];
        const beaten = civ.cities[loser]!;
        const spoils = Math.floor(beaten.wealth / 2);
        beaten.wealth -= spoils;
        civ.cities[winner]!.wealth = Math.min(500, civ.cities[winner]!.wealth + spoils);
        beaten.pop = Math.round(beaten.pop * 0.75);
        beaten.ruler = ruler(rng, day);
        // A fé do vencedor viaja com ele.
        if (civ.cities[winner]!.faith) beaten.faith = civ.cities[winner]!.faith;
        endWar(id);
        tell(loser, `${name(winner)} venceu ${name(loser)}. ${beaten.ruler.name} assumiu a cidade vencida.`);
      }
    }
  }
  for (const { id } of lands) {
    const c = civ.cities[id]!;
    if (c.fallen || c.pop >= PEOPLES.fallAt) continue;
    if (alive().length <= 1) {
      c.pop = PEOPLES.fallAt;
      continue;
    }
    const cause = c.war ? "a guerra" : c.food === 0 ? "a fome" : "o abandono";
    endWar(id);
    c.fallen = { day, cause };
    tell(id, `${name(id)} caiu: ${cause} esvaziou a cidade.`);
  }
  civ.rng = rng.state;
}

/** Avança as estações que ficaram para trás. */
export function catchUp(civ: Civ, seed: number, day: number): void {
  while (day - civ.day >= PEOPLES.every) {
    civ.day += PEOPLES.every;
    turn(civ, seed, civ.day);
  }
}

