/** O que acontece no meio do caminho. A viagem para até o herói decidir. */
import { WORLD } from "../content/mundo";
import type { Adventure } from "./adventure";
import { TICKS_PER_DAY, timeOfDay } from "./clock";
import { HERO_ACCOUNT, type Economy } from "./economy";
import { cargoRoom, foodRoom, landsOf, loaded, type Atlas } from "./expedition";
import { note } from "./knowledge";
import { balanceOf, emit, spend } from "./money";
import { nextRandom } from "./rng";
import { injure } from "./survival";
import type { World } from "./world";

export type Meet = "bandidos" | "ferido" | "tempestade" | "mascate" | "tormenta" | "piratas" | "calmaria";
const SEA_KINDS: Meet[] = ["tormenta", "piratas", "calmaria"];
const KINDS: Meet[] = ["bandidos", "ferido", "tempestade", "mascate"];
export const ROAD = { perDay: 0.3, most: 0.8, toll: 8, spoils: 6, bread: 3, ware: 2 };

export const MEETS: Record<Meet, { text: string; choices: [string, string][] }> = {
  tormenta: { text: "Uma tormenta levanta o mar.", choices: [["recolher", "Recolher as velas"], ["avancar", "Avançar"]] },
  piratas: { text: "Uma vela sem bandeira vem em cima de vocês.", choices: [["tributo", "Entregar parte da carga"], ["abordar", "Lutar"], ["velas", "Fugir a toda vela"]] },
  calmaria: { text: "O vento morre. O navio não sai do lugar.", choices: [["aguardar", "Aguardar o vento"], ["remar", "Remar"]] },
  bandidos: { text: "Três homens armados fecham a estrada e pedem pedágio.", choices: [["pagar", `Pagar (${ROAD.toll})`], ["lutar", "Enfrentar"], ["fugir", "Fugir"]] },
  ferido: { text: "Um viajante caído na beira do caminho pede ajuda.", choices: [["ajudar", "Dar um pão"], ["seguir", "Seguir viagem"]] },
  tempestade: { text: "O céu fecha e o rio sobe sobre a estrada.", choices: [["esperar", "Esperar um dia"], ["forcar", "Atravessar assim mesmo"]] },
  mascate: { text: "Um mascate armou a banca à sombra de uma árvore.", choices: [["mercadoria", `Comprar mercadoria (${ROAD.ware})`], ["pao", `Comprar pão (${ROAD.bread})`], ["seguir", "Seguir viagem"]] },
};

const roll = (atlas: Atlas) => {
  const rng = { state: atlas.chance ?? (atlas.seed ^ 0x2545f491) >>> 0 };
  const value = nextRandom(rng);
  atlas.chance = rng.state;
  return value;
};

/** Sorteado na partida: no meio do caminho, ou nada. */
export function planMeet(atlas: Atlas, days: number): void {
  const trip = atlas.trip!;
  if (roll(atlas) >= Math.min(ROAD.most, ROAD.perDay * days)) return;
  const kinds = trip.sea ? SEA_KINDS : KINDS;
  trip.meet = { left: Math.floor(trip.left / 2), kind: kinds[Math.floor(roll(atlas) * kinds.length)]! };
}

export const waiting = (atlas: Atlas | undefined): Meet | null =>
  atlas?.trip?.meet && atlas.trip.left <= atlas.trip.meet.left ? atlas.trip.meet.kind : null;

/** Força que o herói põe numa briga de estrada. */
export const fightOdds = (adventure: Adventure) =>
  Math.min(0.9, 0.4 + (adventure.bonus ?? 0) / 20 + 0.2 * (adventure.dungeon?.party.length ?? 0) - (adventure.hurt ? 0.1 : 0));

export function resolveMeet(state: Economy, adventure: Adventure, world: World, choice: string): string | null {
  const atlas = state.atlas!;
  const kind = waiting(atlas);
  if (!kind || !MEETS[kind].choices.some(([c]) => c === choice)) return null;
  const { day } = timeOfDay(world.tick);
  const coins = balanceOf(state.money, HERO_ACCOUNT);
  const hurt = () => {
    adventure.hp = Math.max(1, Math.round(adventure.hp / 4));
    injure(adventure, day, true, adventure.maxHp ?? 40);
  };
  const dropOne = () => {
    const good = Object.keys(atlas.cargo)[0];
    if (!good) return false;
    if (!--atlas.cargo[good]!) delete atlas.cargo[good];
    return true;
  };
  let said: string;
  const ship = atlas.ship;
  const damage = (n: number) => {
    if (ship) ship.hull = Math.max(5, ship.hull - n);
  };
  const jettison = (n: number) => {
    for (const good of Object.keys(ship?.hold ?? {})) {
      const lost = Math.min(n, ship!.hold[good]!);
      ship!.hold[good]! -= lost;
      n -= lost;
      if (!ship!.hold[good]) delete ship!.hold[good];
    }
  };
  const lateOneDay = () => {
    atlas.trip!.left += TICKS_PER_DAY;
    if (ship?.food) ship.food--;
    else hurt();
  };
  const brave = !!ship?.crew.some((s) => s.trait === "corajoso");
  const careful = !!ship?.crew.some((s) => s.trait === "prudente");
  if (choice === "recolher") {
    lateOneDay();
    damage(careful ? 3 : 10);
    said = "Vocês seguram o navio e perdem um dia.";
  } else if (choice === "avancar") {
    if (roll(atlas) < (careful ? 0.7 : 0.45)) said = "O navio corta as ondas e passa.";
    else {
      damage(35);
      jettison(2);
      said = "O casco range, e parte da carga vai ao mar.";
    }
  } else if (choice === "tributo") {
    jettison(3);
    said = "Eles levam o que querem e seguem.";
  } else if (choice === "abordar") {
    if (roll(atlas) < fightOdds(adventure) + (brave ? 0.2 : 0)) {
      emit(state.money, day, HERO_ACCOUNT, ROAD.spoils * 2, "presa de piratas");
      said = `Vocês rendem os piratas e tomam ${ROAD.spoils * 2} moedas.`;
    } else {
      jettison(99);
      damage(30);
      hurt();
      said = "Os piratas vencem: levam o porão e você sai ferido.";
    }
  } else if (choice === "velas") {
    if (roll(atlas) < (ship?.kind === "nau" || careful ? 0.75 : 0.45)) said = "O vento ajuda e a vela deles some atrás.";
    else {
      damage(25);
      jettison(3);
      said = "Alcançam vocês a tiros de flecha. Perde-se carga.";
    }
  } else if (choice === "aguardar") {
    lateOneDay();
    said = "Um dia inteiro até o vento voltar.";
  } else if (choice === "remar") {
    adventure.hp = Math.max(1, adventure.hp - 8);
    said = "Braços moídos, mas o navio anda.";
  } else if (choice === "pagar") {
    if (spend(state.money, day, HERO_ACCOUNT, ROAD.toll, "pedágio")) said = "Eles contam as moedas e abrem caminho.";
    else {
      atlas.cargo = {};
      said = "Sem moedas, levam toda a carga.";
    }
  } else if (choice === "lutar") {
    if (roll(atlas) < fightOdds(adventure)) {
      emit(state.money, day, HERO_ACCOUNT, ROAD.spoils, "espólio de estrada");
      said = `Eles fogem e deixam ${ROAD.spoils} moedas.`;
    } else {
      atlas.cargo = {};
      spend(state.money, day, HERO_ACCOUNT, Math.floor(coins / 2), "roubo");
      hurt();
      said = "Você apanha, perde a carga e metade das moedas.";
    }
  } else if (choice === "fugir") {
    if (roll(atlas) < (atlas.mounts.includes("cavalo") ? 0.85 : 0.5)) said = "Você escapa antes que cheguem perto.";
    else {
      dropOne();
      hurt();
      said = "Alcançam você. Sai ferido e deixa carga para trás.";
    }
  } else if (choice === "ajudar") {
    if (!adventure.provisions) return "Não há pão na mochila.";
    adventure.provisions--;
    const unknown = landsOf(atlas).find((l) => !atlas.known[l.id]?.visited);
    if (unknown) atlas.known[unknown.id] = { kind: unknown.kind, days: unknown.days, source: "o viajante ferido", day };
    said = unknown ? `Agradecido, ele conta o caminho certo para ${unknown.name}.` : "Ele agradece. Não há nada que você já não saiba.";
  } else if (choice === "esperar") {
    atlas.trip!.left += TICKS_PER_DAY;
    if (adventure.provisions) adventure.provisions--;
    else hurt();
    said = "A água baixa no dia seguinte.";
  } else if (choice === "forcar") {
    if (roll(atlas) < 0.5) {
      dropOne();
      hurt();
      said = "A correnteza derruba você. Sai ferido.";
    } else said = "Molhado até os ossos, mas do outro lado.";
  } else if (choice === "mercadoria") {
    if (loaded(atlas) >= cargoRoom(atlas)) return "Não cabe mais carga.";
    if (!spend(state.money, day, HERO_ACCOUNT, ROAD.ware, "mascate")) return "Faltam moedas.";
    const goods = Object.keys(WORLD.goods);
    const good = goods[Math.floor(roll(atlas) * goods.length)]!;
    atlas.cargo[good] = (atlas.cargo[good] ?? 0) + 1;
    said = `Você leva uma carga de ${WORLD.goods[good]}.`;
  } else if (choice === "pao") {
    if ((adventure.provisions ?? 0) >= foodRoom(atlas)) return "A mochila está cheia.";
    if (!spend(state.money, day, HERO_ACCOUNT, ROAD.bread, "mascate")) return "Faltam moedas.";
    adventure.provisions = (adventure.provisions ?? 0) + 1;
    said = "Um pão a mais na mochila.";
  } else said = "Você segue viagem.";
  note(state, world.tick, "Na estrada", `${MEETS[kind].text} ${said}`);
  delete atlas.trip!.meet;
  return said;
}
