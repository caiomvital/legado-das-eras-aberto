/** A vila que vira reino: forma de governo, províncias, tributo, revolta e guerra. Segue sem o herói, e pode acabar. */
import { CROWN, type Form } from "../content/ordens";
import { timeOfDay } from "./clock";
import { isFounded } from "./colony";
import { HERO_ACCOUNT, type Economy, type EconomyContext } from "./economy";
import { atlasOf, civOf, hasPact, landsOf } from "./expedition";
import { note } from "./knowledge";
import { generate, type Land } from "./atlas";
import { balanceOf, emit, spend } from "./money";
import { nameIn } from "./names";
import { guards, ordersOf } from "./orders";
import { nextRandom } from "./rng";
import type { World } from "./world";

export interface Crown {
  name: string;
  since: number;
  form: Form;
  /** Quem governa: o herói ou quem o sucedeu. */
  ruler: string;
  /** Cidades sob o reino, com a revolta que cresce em cada uma. */
  lands: Record<string, { since: number; unrest: number }>;
  stability: number;
  /** Última mudança de forma. */
  changed: number;
  war?: { city: string; since: number };
  /** Cidade que pede para entrar. */
  offer?: string;
}

const clamp = (n: number) => Math.max(0, Math.min(100, n));
const treasuryOf = (ctx: EconomyContext, state: Economy) => balanceOf(state.money, ctx.data.money.treasury);
const cityName = (state: Economy, id: string) => generate(atlasOf(state).seed).lands.find((l: Land) => l.id === id)!.name;
export const formOf = (state: Economy) => (state.crown ? CROWN.forms[state.crown.form] : null);
const mine = (state: Economy) => state.crown?.ruler === HERO_ACCOUNT && !!state.rule;

/** O que falta para virar reino: cada exigência e se já foi cumprida. */
export function claims(ctx: EconomyContext, state: Economy): [string, boolean][] {
  const { needs } = CROWN, atlas = state.atlas;
  const works = Object.values(state.works ?? {}).filter((w) => w.done).length, pacts = atlas ? Object.keys(atlas.pacts ?? {}).filter((id) => hasPact(atlas, id)).length : 0;
  return [
    ["Governar a vila", !!state.rule],
    [`Aprovação de ${needs.approval}% ou mais`, (state.rule?.approval ?? 0) >= needs.approval],
    [`${needs.coins} moedas no cofre`, treasuryOf(ctx, state) >= needs.coins],
    [`${needs.works} obras públicas prontas`, works >= needs.works],
    ["Um povoado no Vau", isFounded(state)],
    ["Acordo com outra cidade", pacts >= needs.pacts],
  ];
}
export function proclaim(ctx: EconomyContext, state: Economy, world: World, form: Form): string | null {
  if (state.crown) return "O reino já existe";
  if (!CROWN.forms[form]) return "Forma de governo desconhecida";
  const missing = claims(ctx, state).find(([, ok]) => !ok);
  if (missing) return `Falta: ${missing[0].toLowerCase()}`;
  const { day } = timeOfDay(world.tick);
  state.crown = { name: "Reino do Cedro", since: day, form, ruler: HERO_ACCOUNT, lands: {}, stability: CROWN.stability, changed: day };
  note(state, world.tick, "Reino do Cedro", `A Vila do Cedro e o Vau das Pedras agora são um reino, governado por ${CROWN.forms[form].name.toLowerCase()}.`);
  return null;
}
export function changeForm(state: Economy, world: World, form: Form): string | null {
  const { crown } = state, { day } = timeOfDay(world.tick);
  if (!crown || !mine(state)) return "Você não governa o reino";
  if (crown.form === form || !CROWN.forms[form]) return "Nada a mudar";
  if (day - crown.changed < CROWN.change.days) return `O reino ainda se acostuma: espere ${CROWN.change.days - day + crown.changed} dia(s)`;
  Object.assign(crown, { form, changed: day, stability: clamp(crown.stability + CROWN.change.stability) });
  note(state, world.tick, crown.name, `O reino agora é governado por ${CROWN.forms[form].name.toLowerCase()}.`);
  return null;
}

/** Decisões do reino. O herói usa pela ficha; sem ele, quem governa usa as mesmas. */
export function decide(ctx: EconomyContext, state: Economy, world: World, what: string, id = ""): string | null {
  const { crown } = state, { day } = timeOfDay(world.tick), { treasury } = ctx.data.money;
  if (!crown) return "Não há reino";
  if (what === "aceitar" || what === "recusar") {
    const { offer } = crown;
    if (!offer) return "Ninguém está pedindo";
    delete crown.offer;
    if (what === "aceitar") {
      crown.lands[offer] = { since: day, unrest: CROWN.unrest.start };
      note(state, world.tick, crown.name, `${cityName(state, offer)} agora faz parte do reino e paga tributo.`);
    }
    return null;
  }
  if (what === "paz") {
    if (!crown.war) return "Não há guerra";
    if (!spend(state.money, day, treasury, CROWN.war.peace, "paz comprada")) return `O cofre não alcança ${CROWN.war.peace}`;
    note(state, world.tick, crown.name, `${cityName(state, crown.war.city)} aceitou as moedas e recolheu a tropa.`);
    delete crown.war;
    return null;
  }
  const land = what === "acalmar" || what === "libertar" ? crown.lands[id] : undefined;
  if (!land) return "Não há o que decidir";
  if (what === "libertar") {
    delete crown.lands[id];
    crown.stability = clamp(crown.stability + 3);
    note(state, world.tick, crown.name, `${cityName(state, id)} voltou a ser livre, em paz.`);
    return null;
  }
  if (!spend(state.money, day, treasury, CROWN.unrest.cost, "auxílio a província")) return `O cofre não alcança ${CROWN.unrest.cost}`;
  land.unrest = Math.max(0, land.unrest - CROWN.unrest.calm);
  const city = atlasOf(state).civ!.cities[id]!;
  city.food = Math.min(10, city.food + 2);
  return null;
}

/** Força dos dois lados: gente, dinheiro e quem está com cada um. */
export function strengths(state: Economy): [ours: number, theirs: number] {
  const { war } = CROWN, crown = state.crown!, atlas = atlasOf(state), foe = crown.war && atlas.civ?.cities[crown.war.city];
  const allies = Object.keys(atlas.pacts ?? {}).filter((id) => id !== crown.war?.city && !crown.lands[id] && hasPact(atlas, id)).length;
  const ours = war.base + allies * war.ally + Object.keys(crown.lands).length * war.land + guards(state) * war.guard + (state.teams?.band.length ?? 0) * war.band;
  return [ours, foe ? Math.round(foe.pop / 4 + foe.wealth / 10) : 0];
}

/** O governo mudou de mãos: o reino continua com outra pessoa. */
export function passCrown(ctx: EconomyContext, state: Economy, world: World, heir?: string): void {
  const { crown } = state;
  if (!crown || crown.ruler !== HERO_ACCOUNT) return;
  const next = heir ?? ordersOf(state).map((o) => o.leader).find((id) => id && id !== HERO_ACCOUNT) ?? world.villagers.find((v) => !v.away && !v.travel)?.id;
  if (!next) return;
  crown.ruler = next;
  note(state, world.tick, crown.name, `${nameIn(ctx, state, next)} governa o reino agora.`);
}

function dissolve(state: Economy, world: World, why: string): void {
  const { crown } = state;
  delete state.crown;
  note(state, world.tick, crown!.name, `O reino se desfez depois de ${timeOfDay(world.tick).day - crown!.since} dia(s): ${why}. Cada lugar voltou a cuidar de si.`);
}

/** No fechamento do dia: uma vez por semana, tributo, revolta, guerra e pedidos. */
export function crownDay(ctx: EconomyContext, state: Economy, world: World): void {
  const { crown } = state, { day } = timeOfDay(world.tick);
  if (!crown) return;
  if (state.rule && crown.ruler !== HERO_ACCOUNT && state.rule.since === day) crown.ruler = HERO_ACCOUNT;
  if (crown.ruler !== HERO_ACCOUNT && !world.villagers.some((v) => v.id === crown.ruler && !v.away)) {
    crown.ruler = HERO_ACCOUNT;
    passCrown(ctx, state, world);
  }
  if (day === crown.since || (day - crown.since) % CROWN.every) return;
  const atlas = atlasOf(state), civ = civOf(atlas, day), { treasury } = ctx.data.money, form = CROWN.forms[crown.form];
  const rng = { state: (state.chance.state ^ Math.imul(day + 3, 2246822519)) >>> 0 }, tell = (text: string) => note(state, world.tick, crown.name, text);
  // Sem o herói no comando, ou com um regente, alguém decide por ele.
  if (!mine(state) || state.rule?.steward) {
    if (crown.offer) decide(ctx, state, world, treasuryOf(ctx, state) > CROWN.needs.coins / 2 ? "aceitar" : "recusar");
    if (crown.war && strengths(state)[0] < strengths(state)[1]) decide(ctx, state, world, "paz");
    for (const [id, land] of Object.entries(crown.lands)) if (land.unrest + 3 >= CROWN.unrest.revolt && decide(ctx, state, world, "acalmar", id)) decide(ctx, state, world, "libertar", id);
  }

  for (const [id, land] of Object.entries(crown.lands)) {
    const city = civ.cities[id], { unrest } = CROWN;
    if (!city || city.fallen) {
      delete crown.lands[id];
      tell(`${cityName(state, id)} caiu, e o reino perdeu uma província.`);
      continue;
    }
    const due = Math.min(CROWN.tribute.max, Math.floor(city.wealth / CROWN.tribute.per));
    city.wealth -= due;
    emit(state.money, day, treasury, due, "tributo");
    land.unrest = Math.max(0, land.unrest + (due ? unrest.tribute : 0) + (city.food <= 2 ? unrest.hungry : 0) + form.unrest - (city.helped ? 1 : 0));
    if (land.unrest < unrest.revolt) continue;
    delete crown.lands[id];
    crown.stability = clamp(crown.stability - 10);
    tell(`${cityName(state, id)} se revoltou e deixou o reino.`);
  }

  const { war } = CROWN;
  if (crown.war) {
    const foe = civ.cities[crown.war.city];
    if (!foe || foe.fallen) {
      tell(`${cityName(state, crown.war.city)} caiu, e a guerra acabou sem vencedor.`);
      delete crown.war;
    } else if (day - crown.war.since < war.weeks * CROWN.every) {
      const lost = Math.min(war.raid, treasuryOf(ctx, state));
      spend(state.money, day, treasury, lost, "prejuízo de guerra");
      crown.stability = clamp(crown.stability - 3);
    } else {
      const [ours, theirs] = strengths(state), { city } = crown.war, won = nextRandom(rng) * (ours + theirs) < ours;
      delete crown.war;
      if (won) {
        const spoils = Math.min(war.spoils, foe.wealth);
        foe.wealth -= spoils;
        emit(state.money, day, treasury, spoils, "reparação de guerra");
        crown.stability = clamp(crown.stability + war.win);
        tell(`O reino venceu ${cityName(state, city)}, que pagou ${spoils} moedas.`);
      } else {
        const [lost] = Object.keys(crown.lands);
        if (lost) delete crown.lands[lost];
        spend(state.money, day, treasury, Math.floor(treasuryOf(ctx, state) / 3), "prejuízo de guerra");
        crown.stability = clamp(crown.stability + war.lose);
        tell(`${cityName(state, city)} venceu a guerra${lost ? ` e tirou ${cityName(state, lost)} do reino` : ""}. Um terço do cofre se foi.`);
      }
    }
  } else {
    const free = landsOf(atlas).filter((l) => civ.cities[l.id] && !civ.cities[l.id]!.fallen && !crown.lands[l.id]);
    const foe = free.find((l) => civ.cities[l.id]!.ruler.trait === "ambicioso" && !hasPact(atlas, l.id));
    if (foe && nextRandom(rng) < war.chance) {
      crown.war = { city: foe.id, since: day };
      tell(`${civ.cities[foe.id]!.ruler.name}, de ${foe.name}, quer as terras do reino. A guerra se decide em ${war.weeks} semanas.`);
    } else if (!crown.offer) {
      // Quem pede para entrar passa fome, vive em guerra ou é grato por uma ajuda antiga.
      const asks = free.find((l) => {
        const c = civ.cities[l.id]!;
        return hasPact(atlas, l.id) && (c.food <= 2 || !!c.war || (c.helped ?? 0) >= CROWN.join.helped);
      });
      if (asks && nextRandom(rng) < CROWN.join.chance) {
        crown.offer = asks.id;
        tell(`${asks.name} pede para fazer parte do reino.`);
      }
    }
  }

  const approval = state.rule?.approval ?? 50;
  crown.stability = clamp(crown.stability + Math.sign(approval - 45) * 2 + (ordersOf(state).length ? 1 : 0) + (day - crown.changed < CROWN.change.days / 2 ? -1 : 0));
  if (crown.stability <= CROWN.end) dissolve(state, world, "ninguém mais confiava nele");
}

export function crownError(state: Economy, people: string[]): string | null {
  const { crown } = state, count = (n: unknown) => Number.isInteger(n) && (n as number) >= 0;
  if (!crown) return null;
  const cities = state.atlas?.civ?.cities ?? {};
  const ok = typeof crown.name === "string" && !!CROWN.forms[crown.form] && (crown.ruler === HERO_ACCOUNT || people.includes(crown.ruler)) && [crown.since, crown.changed, crown.stability].every(count) &&
    Object.entries(crown.lands).every(([id, l]) => id in cities && count(l.since) && count(l.unrest)) && (!crown.war || (crown.war.city in cities && count(crown.war.since))) && (!crown.offer || crown.offer in cities);
  return ok ? null : "reino inválido";
}
