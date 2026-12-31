/** Sair da vila: o que o herói sabe do mundo, a viagem, o comércio e as ruínas. */
import { WORLD } from "../content/mundo";
import { generate, type Kind, type Land } from "./atlas";
import { TICKS_PER_DAY, timeOfDay } from "./clock";
import { HERO_ACCOUNT, type Economy } from "./economy";
import { emit, spend } from "./money";
import { note } from "./knowledge";
import { nextRandom } from "./rng";
import { SEA } from "../content/mar";
import { RULE } from "../content/governo";
import { isleOf, landfall, tickShip, type Ship } from "./sea";
import { PEOPLES } from "../content/povos";
import { catchUp, createCiv, taxOf, type Civ } from "./civ";
import { afterGlut, sold } from "./market";
import { planMeet } from "./road";
import { active, techniqueOf } from "./techniques";
import { injure } from "./survival";
import type { Adventure } from "./adventure";
import type { World } from "./world";

export interface Known {
  /** O que se acredita sobre o lugar; visitar corrige. */
  kind: Kind;
  days: number;
  source: string;
  day: number;
  visited?: boolean;
  explored?: boolean;
}

export interface Atlas {
  seed: number;
  known: Record<string, Known>;
  /** Onde o herói está fora; null é na vila. */
  at: string | null;
  /** Viagem em curso; `to` nulo é a volta. */
  trip: { to: string | null; left: number; sea?: boolean; meet?: { left: number; kind: import("./road").Meet } } | null;
  /** Sorte da estrada. */
  chance?: number;
  cargo: Record<string, number>;
  mounts: string[];
  heard?: number;
  /** As cidades por dentro. O herói não lê isto de longe. */
  civ?: Civ;
  guild?: boolean;
  ship?: Ship;
  /** Acordos de comércio: lugar e o governante que assinou. */
  pacts?: Record<string, string>;
  /** O que já se vendeu em cada lugar e ainda pesa no preço. */
  glut?: Record<string, { units: number; day: number }>;
}

export const newAtlas = (seed: number): Atlas => ({ seed: seed >>> 0, known: {}, at: null, trip: null, cargo: {}, mounts: [] });
export const atlasOf = (state: Economy): Atlas => (state.atlas ??= newAtlas(state.chance.state));
export const away = (state: Economy) => !!state.realm?.at || (!!state.atlas && (state.atlas.at !== null || state.atlas.trip !== null));
/** Os lugares como estão hoje: cidade caída vira ruína. */
export const landsOf = (atlas: Atlas): Land[] =>
  generate(atlas.seed).lands.map((l) => {
    const city = atlas.civ?.cities[l.id];
    return city?.fallen ? { ...l, kind: "ruina" as const, history: `${l.history} Caiu há pouco: ${city.fallen.cause} a esvaziou.`, sells: undefined, wants: undefined } : l;
  });
export const civOf = (atlas: Atlas, day: number) => (atlas.civ ??= createCiv(atlas.seed, day));

/** O mundo de fora anda uma vez por estação, haja ou não quem veja. */
export function tickCities(state: Economy, world: World): void {
  const { day } = timeOfDay(world.tick);
  if (state.atlas?.ship?.route) tickShip(state, world, portOf(state.atlas));
  if (!state.atlas && day <= PEOPLES.every) return;
  const atlas = atlasOf(state);
  catchUp(civOf(atlas, 1), atlas.seed, day);
}

export function buyPrice(atlas: Atlas, id: string, good: string): number {
  return priceAt(atlas, id, good) + (atlas.civ?.cities[id]?.war ? 2 : 0);
}

/** Na guerra pagam mais; o governante fica com o imposto, a menos que se seja da guilda. */
export function sellPrice(atlas: Atlas, id: string | null, good: string, day?: number): number {
  const price = listPrice(atlas, id, good);
  return day === undefined ? price : afterGlut(price, atlas, id, good, day);
}

function listPrice(atlas: Atlas, id: string | null, good: string): number {
  if (id === null) return priceAt(atlas, null, good);
  const city = atlas.civ?.cities[id];
  const pact = hasPact(atlas, id);
  const tax = atlas.guild || pact ? 0 : taxOf(city);
  return Math.max(1, priceAt(atlas, id, good) - WORLD.price.margin - tax + (city?.war ? 3 : 0) + (pact ? 1 : 0));
}

/** O acordo vale enquanto quem assinou estiver no poder. */
export const hasPact = (atlas: Atlas, id: string) => {
  const ruler = atlas.civ?.cities[id]?.ruler.name;
  return !!ruler && atlas.pacts?.[id] === ruler;
};

/** Cidades com quem a vila pode tratar: já visitadas, de pé e sem acordo valendo. */
export const pactTargets = (atlas: Atlas) =>
  landsOf(atlas).filter((l) => atlas.known[l.id]?.visited && atlas.civ?.cities[l.id] && !atlas.civ.cities[l.id]!.fallen && !hasPact(atlas, l.id));

export function signPact(state: Economy, world: World, treasury: string, id: string): string | null {
  const atlas = atlasOf(state);
  if (!state.rule) return "Você não governa";
  const land = pactTargets(atlas).find((l) => l.id === id);
  if (!land) return "Não há o que tratar";
  const city = atlas.civ!.cities[id]!;
  if (city.war) return "Em guerra ninguém assina nada";
  if (!spend(state.money, timeOfDay(world.tick).day, treasury, RULE.pact, `acordo com ${land.name}`)) return "O cofre não alcança";
  (atlas.pacts ??= {})[id] = city.ruler.name;
  note(state, world.tick, "Acordo de comércio", `${city.ruler.name}, de ${land.name}, aceitou: suas vendas lá não pagam imposto.`);
  return null;
}

export function joinGuild(state: Economy, world: World): string | null {
  const atlas = atlasOf(state);
  if (atlas.guild) return "Você já é da guilda";
  if (atlas.at === null || landOf(atlas, atlas.at).kind !== "porto") return "A guilda só recebe no porto";
  if (!spend(state.money, timeOfDay(world.tick).day, HERO_ACCOUNT, PEOPLES.guildPrice, "guilda dos mercadores")) return "Faltam moedas";
  atlas.guild = true;
  note(state, world.tick, "Guilda dos mercadores", "Você foi aceito: nenhuma cidade cobra imposto das suas vendas.");
  return null;
}

/** Levar pão a uma cidade com fome ou em guerra ajuda a gente a ficar. */
export function aid(state: Economy, adventure: Adventure, world: World): string | null {
  const atlas = atlasOf(state);
  const city = atlas.at === null ? undefined : atlas.civ?.cities[atlas.at];
  if (!city || city.fallen || (city.food > 2 && !city.war)) return "Aqui não precisam agora";
  if (!adventure.provisions) return "Não há pão na mochila";
  adventure.provisions--;
  city.food = Math.min(10, city.food + 2);
  city.helped = (city.helped ?? 0) + 1;
  if (city.helped === 3) note(state, world.tick, `Gratidão de ${landOf(atlas, atlas.at!).name}`, `${city.ruler.name} agradece: o povo daqui não vai esquecer quem trouxe pão.`);
  return null;
}

/** O que um viajante conta de um lugar conhecido: a notícia mais nova ainda não ouvida. */
function hearNews(state: Economy, atlas: Atlas, world: World): string | null {
  const civ = atlas.civ;
  if (!civ) return null;
  const item = [...civ.news].reverse().find((n) => n.day > civ.heard && atlas.known[n.city]);
  if (!item) return null;
  civ.heard = item.day;
  const text = `Notícia do dia ${item.day}: ${item.text}`;
  note(state, world.tick, "Viajante na estalagem", text);
  return text;
}
const landOf = (atlas: Atlas, id: string): Land => {
  const found = landsOf(atlas).find((l) => l.id === id);
  if (found) return found;
  const isle = isleOf(atlas, id)!;
  return { id, name: isle.name, kind: "ilha", days: isle.days, sells: isle.good, history: "Uma ilha que não estava em mapa nenhum." };
};
export const placeName = (atlas: Atlas, id: string) => landOf(atlas, id).name;
export const portOf = (atlas: Atlas) => generate(atlas.seed).lands.find((l) => l.kind === "porto")!.id;

const best = (atlas: Atlas) => atlas.mounts.map((m) => WORLD.mounts[m as keyof typeof WORLD.mounts]);
export const cargoRoom = (atlas: Atlas) => Math.max(WORLD.onFoot.cargo, ...best(atlas).map((m) => m.cargo));
export const foodRoom = (atlas: Atlas | undefined) => (atlas ? Math.max(WORLD.onFoot.food, ...best(atlas).map((m) => m.food)) : WORLD.onFoot.food);
export const tripDays = (state: Economy, world: World, days: number) =>
  Math.max(1, daysTo(atlasOf(state), days) - (active(state, world, "estrelas") ? 1 : 0));
/** Carroça carrega mais e anda menos que o cavalo sozinho. */
export const speedOf = (atlas: Atlas) => (atlas.mounts.includes("carroca") ? WORLD.mounts.carroca.speed : atlas.mounts.includes("cavalo") ? WORLD.mounts.cavalo.speed : 1);
export const daysTo = (atlas: Atlas, days: number) => Math.max(1, Math.ceil(days * speedOf(atlas)));
export const loaded = (atlas: Atlas) => Object.values(atlas.cargo).reduce((n, v) => n + v, 0);

const learn = (atlas: Atlas, land: Land, day: number, source: string, days: number) => {
  atlas.known[land.id] ??= { kind: land.forgotten ? "cidade" : land.kind, days, source, day };
};

/** Um viajante por dia na estalagem. O que contam pode estar velho ou errado. */
export function hearRumor(state: Economy, world: World): string {
  const atlas = atlasOf(state);
  const { day } = timeOfDay(world.tick);
  if (atlas.heard === day) return "Por hoje ninguém tem mais nada a contar.";
  const unknown = landsOf(atlas).filter((l) => !atlas.known[l.id]);
  const land = unknown[0];
  // Lugares novos e notícias se alternam.
  const news = !land || day % 2 === 0 ? hearNews(state, atlas, world) : null;
  if (news) {
    atlas.heard = day;
    return news;
  }
  if (!land) return "Ninguém traz novidade hoje.";
  atlas.heard = day;
  const rng = { state: (atlas.seed ^ day) >>> 0 };
  const guess = Math.max(1, land.days + (nextRandom(rng) < 0.5 ? -1 : 1));
  learn(atlas, land, day, "ouviu dizer", guess);
  const text = `Um viajante falou de ${land.name}, uma ${atlas.known[land.id]!.kind === "ruina" ? "ruína" : atlas.known[land.id]!.kind} a uns ${guess} dia(s) de caminhada.`;
  note(state, world.tick, "Viajante na estalagem", text);
  return text;
}

export function buyMount(state: Economy, world: World, id: string): string | null {
  const atlas = atlasOf(state);
  const mount = WORLD.mounts[id as keyof typeof WORLD.mounts];
  if (!mount || atlas.mounts.includes(id)) return "Você já tem";
  if (id === "carroca" && !atlas.mounts.includes("cavalo")) return "Carroça precisa de um cavalo";
  if (!spend(state.money, timeOfDay(world.tick).day, HERO_ACCOUNT, mount.price, mount.name.toLowerCase())) return "Faltam moedas";
  atlas.mounts.push(id);
  return null;
}

/** Come da mochila um pão por dia; o que faltar deixa o herói fraco. */
function provision(state: Economy, adventure: Adventure, world: World, days: number): void {
  const eaten = Math.min(days, adventure.provisions ?? 0);
  adventure.provisions = (adventure.provisions ?? 0) - eaten;
  const { day } = timeOfDay(world.tick);
  if (state.person) state.person.lastMeal = day + days;
  if (eaten < days) {
    adventure.hp = 1;
    injure(adventure, day + days, false, adventure.maxHp ?? 40);
    note(state, world.tick, "Na estrada", `Faltou comida por ${days - eaten} dia(s). Você chega fraco.`);
  }
}

/** Parte para um lugar conhecido, ou volta para a vila (`to` nulo). */
export function depart(state: Economy, adventure: Adventure, world: World, to: string | null): string | null {
  const atlas = atlasOf(state);
  if (atlas.trip) return "Já está a caminho";
  if (to === atlas.at) return "Você já está aqui";
  if (to !== null && !atlas.known[to]) return "Você não sabe onde fica";
  const land = to !== null ? landOf(atlas, to) : atlas.at !== null ? landOf(atlas, atlas.at) : null;
  if (!land) return "Você já está em casa";
  if (to !== null && land.kind === "ilha") {
    // O cais continua lá mesmo que a cidade do porto tenha caído.
    const port = generate(atlas.seed).lands.find((l) => l.kind === "porto")!;
    if (!atlas.known[port.id]?.visited) return "Só de navio: antes é preciso conhecer o porto";
  }
  if (land.kind === "ilha" && !spend(state.money, timeOfDay(world.tick).day, HERO_ACCOUNT, WORLD.passage, "passagem de navio")) return "Falta dinheiro para a passagem";
  const days = tripDays(state, world, land.days);
  provision(state, adventure, world, days);
  atlas.trip = { to, left: days * TICKS_PER_DAY };
  atlas.at = null;
  planMeet(atlas, days);
  if (state.person) state.person.work = null;
  return null;
}

/** Chegou o fim da viagem. Devolve o que há para contar. */
export function arrive(state: Economy, world: World): string {
  const atlas = atlasOf(state);
  if (atlas.trip!.sea) return landfall(state, world, portOf(atlas));
  const to = atlas.trip!.to;
  atlas.trip = null;
  atlas.at = to;
  if (to === null) return "Você está de volta à Vila do Cedro.";
  const land = landOf(atlas, to);
  const known = atlas.known[to]!;
  const wrong = known.kind !== land.kind;
  Object.assign(known, { kind: land.kind, days: land.days, visited: true, source: "você esteve lá", day: timeOfDay(world.tick).day });
  const stale = !wrong ? "" : land.kind === "ruina" ? " Os boatos estavam velhos: não há mais cidade aqui." : " Os boatos estavam velhos: há gente morando aqui.";
  // Estando lá, fica-se sabendo do que aconteceu.
  const lately = atlas.civ?.news.filter((n) => n.city === to).slice(-3).map((n) => n.text).join(" ") ?? "";
  const text = `${land.name}. ${land.history}${stale}${lately ? ` Por aqui contam: ${lately}` : ""}`;
  note(state, world.tick, `Você viu ${land.name}`, text);
  return wrong && land.kind === "ruina" ? `${land.name} é uma ruína: os boatos estavam velhos.` : `Você chegou a ${land.name}.`;
}

export function priceAt(atlas: Atlas, id: string | null, good: string): number {
  // O que vem das ilhas é raro em terra firme.
  if (good in SEA.goods) return id === null ? SEA.homePrice : SEA.portPrice;
  if (id === null) return WORLD.homePrice;
  const land = landOf(atlas, id);
  const { base, cheap, dear } = WORLD.price;
  return land.sells === good ? cheap : land.wants === good ? dear : base;
}

export function buyGood(state: Economy, world: World, good: string): string | null {
  const atlas = atlasOf(state);
  if (atlas.at === null || landOf(atlas, atlas.at).sells !== good) return "Não vendem isso aqui";
  if (loaded(atlas) >= cargoRoom(atlas)) return "Não cabe mais carga";
  if (!spend(state.money, timeOfDay(world.tick).day, HERO_ACCOUNT, buyPrice(atlas, atlas.at, good), `compra de ${good}`)) return "Faltam moedas";
  atlas.cargo[good] = (atlas.cargo[good] ?? 0) + 1;
  return null;
}

export function sellGood(state: Economy, world: World, good: string): string | null {
  const atlas = atlasOf(state);
  if (!atlas.cargo[good]) return "Você não tem isso";
  if (atlas.trip || (atlas.at !== null && !landOf(atlas, atlas.at).sells)) return "Não há quem compre";
  const { day } = timeOfDay(world.tick);
  const price = sellPrice(atlas, atlas.at, good, day);
  sold(atlas, atlas.at, good, day);
  atlas.cargo[good]!--;
  if (!atlas.cargo[good]) delete atlas.cargo[good];
  emit(state.money, timeOfDay(world.tick).day, HERO_ACCOUNT, price + (active(state, world, "vidro") ? 2 : 0), `venda de ${good}`);
  return null;
}

/** Mapa de um copista: distâncias certas, mas desenhado antes de algumas quedas. */
export function buyMap(state: Economy, world: World): string | null {
  const atlas = atlasOf(state);
  if (atlas.at === null || !landOf(atlas, atlas.at).sells) return "Ninguém vende mapas aqui";
  const unknown = landsOf(atlas).filter((l) => !atlas.known[l.id]?.visited);
  if (!spend(state.money, timeOfDay(world.tick).day, HERO_ACCOUNT, WORLD.mapPrice, "mapa")) return "Faltam moedas";
  const { day } = timeOfDay(world.tick);
  for (const l of unknown) atlas.known[l.id] = { kind: l.forgotten ? "cidade" : l.kind, days: l.days, source: "mapa antigo", day };
  note(state, world.tick, "Mapa antigo", generate(atlas.seed).chronicle.slice(0, 5).join(" "));
  return null;
}

export function explore(state: Economy, adventure: Adventure, world: World): string {
  const atlas = atlasOf(state);
  const land = atlas.at === null ? null : landOf(atlas, atlas.at);
  if (!land || land.kind === "cidade" || land.kind === "porto") return "Não há o que explorar";
  const known = atlas.known[land.id]!;
  // Anotações de um saber perdido, que alguém da vila ainda pode aprender.
  const find = () => {
    const id = land.technique;
    // Cidade que caiu há pouco não tinha um saber antigo a perder.
    if (!id || (state.notes ??= []).includes(id)) return "";
    state.notes.push(id);
    const t = techniqueOf(id);
    return ` Há desenhos sobre ${t.name}: um ${t.holder} saberia aprender.`;
  };
  if (known.explored) {
    const late = find();
    if (late) note(state, world.tick, `Ruína de ${land.name}`, late.trim());
    return late.trim() || "Você já revirou o que dava.";
  }
  known.explored = true;
  const rng = { state: (atlas.seed ^ (Number(land.id.slice(1)) + 1) * 2654435761) >>> 0 };
  const [min, max] = WORLD.loot;
  const found = min + Math.floor(nextRandom(rng) * (max - min + 1));
  const { day } = timeOfDay(world.tick);
  emit(state.money, day, HERO_ACCOUNT, found, "achado em ruína");
  let text = `Entre as pedras, ${found} moedas antigas.${find()}`;
  // Com companhia, o teto que cede pega menos gente desprevenida.
  if (nextRandom(rng) < WORLD.danger && !adventure.dungeon?.party.length) {
    adventure.hp = Math.max(1, Math.round(adventure.hp / 5));
    injure(adventure, day, false, adventure.maxHp ?? 40);
    text += " Um teto cedeu e você se feriu.";
  }
  note(state, world.tick, `Ruína de ${land.name}`, `${land.history} ${text}`);
  return text;
}

