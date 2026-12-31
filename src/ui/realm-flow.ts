/**
 * O herói no reino e nos campos: que mapa está aberto, conversas, lojas, pouso,
 * viagens pelo mapa-múndi e batalhas. Andar usa o mesmo passeio dos lugares distantes.
 */
import { fieldMap } from "../content/campos";
import { ARTS, SKILLS, type Art } from "../content/combate";
import { duelCreature } from "../content/duelos";
import type { Creature } from "../content/criaturas";
import type { PlaceMap, Spot } from "../content/lugares";
import { coinlessMap, coinlessName, COIN_STALLS, LODGING } from "../content/escambo";
import { INNS, itemById, realmMap, realmName, SHOPS } from "../content/reino";
import { RUINS, ruinOf, TRIAL } from "../content/ruinas";
import { foeOf, mirrorDuel } from "../sim/adventure";
import { artisanOf, barterState, choicesOf, choose as answer, deliver, endingOf, favorOf, orderOf, payLodging, promise, promises, rumor, settlePromises, storyStep, trade } from "../sim/barter";
import { act as play, artValue, equip, finishBattle, startBattle, type Battle } from "../sim/battle";
import { setPause, TICKS_PER_DAY, timeOfDay } from "../sim/clock";
import { recordDeeds, storyOf } from "../sim/deeds";
import { relicBonus, type Ally } from "../sim/dungeon";
import { HERO_ACCOUNT } from "../sim/economy";
import { bossSpot, fieldCard, findNear, gather, openChest, setCalm, stepField, usedFinds, winField } from "../sim/field";
import type { Game } from "../sim/game";
import type { Point } from "../sim/grid";
import { commandMoveTo } from "../sim/hero";
import { balanceOf, emit, spend } from "../sim/money";
import { hereOf, nodeById, nodeOfMap, routeTo } from "../sim/mundi";
import { gain, lose, newRealm, type Realm } from "../sim/realm";
import { ticksUntilMorning } from "../sim/sleep";
import { injure } from "../sim/survival";
import { acceptErrand, completeErrand, createTown, errandAt, lineOf, shopOffer, stepTown } from "../sim/town";
import type { Visit } from "../sim/visit";
import { claimRuin, cursedDays, keepVow, trialDone, trialView, vowNow } from "../sim/trials";
import { note } from "../sim/knowledge";
import { createBarter } from "./barter";
import { face, nerve, scare, shape } from "../sim/nature";
import { perish } from "../sim/survival";
import { createBattle } from "./battle";
import type { HudState } from "./hud";
import { createWorldMap } from "./mundi";

type Card = NonNullable<HudState["card"]>;
type Choices = [string, string][];
/** Resposta de uma conversa e o que ela faz; o texto devolvido continua a conversa. */
type Reply = [label: string, run?: () => string | null];

export interface RealmHost {
  root: HTMLElement;
  game: Game;
  portrait(creature: Creature, canvas: HTMLCanvasElement): void;
  visit(): Visit | null;
  /** O mapa mudou: monta o novo já no próximo quadro. */
  reload(): void;
  /** Região da vila em que o corpo do herói está. */
  region(): string;
  /** Põe o herói de volta na vila, no ponto de chegada. */
  home(node: "cedro" | "vau"): void;
  rescue(): void;
  /** A luta fora dos campos acabou: aplica o desfecho. */
  duelEnd(): void;
  party(): Ally[];
  echo(): boolean;
  /** Um passo do mundo, para o tempo passar depressa. */
  step(): void;
  /** Viagem antiga, para as cidades distantes. */
  depart(id: string): void;
  open(kind: "spot" | "bag" | null, id?: string): void;
  talk(name: string, text: string, choices: Choices): void;
  hint(text: string): void;
  autosave(): void;
}

const REACH = 1.5;
const BANDAGE = "curativo";

export function createRealmFlow(host: RealmHost) {
  const { game } = host;
  const economy = () => game.economy!.state;
  const adventure = game.adventure!.state;
  const realm = (): Realm => (economy().realm ??= newRealm(game.world.rng.state));
  const at = () => economy().realm?.at ?? null;
  const today = () => timeOfDay(game.world.tick);
  const coins = () => balanceOf(economy().money, HERO_ACCOUNT);
  const itemName = (id: string) => itemById(id)?.name ?? id;
  const maxHp = () => adventure.maxHp ?? 40;

  let battle: { state: Battle; boss: boolean; duel?: true } | null = null;
  let passing: { left: number; text: string; then(): void } | null = null;
  /** Aonde o clique mandou: ao chegar, usa. */
  let goal: { spot?: Spot; act?: true } | null = null;
  let replies: Reply[] = [];
  let dayBefore = 0;
  const chats = new Map<string, number>();
  let last: Point | null = null;

  const mapOf = (id: string): PlaceMap | null => realmMap(id) ?? fieldMap(id) ?? coinlessMap(id, endingOf(realm()));
  /** Promessa vencida é palavra quebrada, e a cidade fica sabendo. */
  const settle = () => {
    dayBefore = today().day;
    for (const o of settlePromises(realm(), dayBefore)) host.hint(`Você não cumpriu a palavra dada a ${folkName(o.who)}. A cidade ficou sabendo.`);
  };
  const folkName = (id: string) => artisanOf(id)?.name ?? ["semmoeda", "semmoeda_oficinas", "semmoeda_alto"].flatMap((m) => mapOf(m)!.folk).find((p) => p.id === id)?.name ?? "alguém";
  const enter = (id: string, pos: Point | null) => {
    const r = realm();
    r.at = id;
    r.pos = pos;
    const node = nodeOfMap(id);
    if (node && !r.visited.includes(node)) r.visited.push(node);
    goal = null;
    last = null;
    settle();
    host.reload();
  };
  const wait = (ticks: number, text: string, then: () => void) => {
    passing = { left: ticks, text, then };
    host.hint(text);
  };
  const leaveTo = (node: "cedro" | "vau") => {
    const r = realm();
    r.at = r.pos = null;
    if (!r.visited.includes(node)) r.visited.push(node);
    host.reload();
    host.home(node);
  };

  const here = () => hereOf(realm(), economy().atlas, host.region());
  const worldMap = createWorldMap(host.root, {
    onClose: () => setPause(game.clock, "mapa", false),
    onTravel(id) {
      setPause(game.clock, "mapa", false);
      const from = here();
      const field = at() && fieldMap(at()!);
      const visit = host.visit();
      // De um campo só se sai pelas trilhas.
      if (field && visit && !visit.map.spots.some((s) => s.service === "mundi" && Math.hypot(s.access.x - visit.hero.x, s.access.z - visit.hero.z) <= 3)) {
        return host.hint("Vá até a saída do campo para seguir viagem.");
      }
      if (!nodeById(id)) return host.depart(id);
      // De uma cidade distante só se volta pela estrada da vila.
      if (!nodeById(from)) return host.depart("casa");
      const route = routeTo(realm(), from, id);
      if (!route) return host.hint("Não há caminho aberto até lá.");
      wait(Math.round((route.hours * TICKS_PER_DAY) / 24), `Na trilha para ${nodeById(id)!.name}...`, () => {
        if (id === "cedro" || id === "vau") leaveTo(id);
        else enter(id, null);
        host.hint(`Você chegou: ${nodeById(id)!.name}.`);
        host.autosave();
      });
    },
  });
  const openMap = () => {
    if (battle || passing) return;
    const r = realm();
    if (!r.visited.includes("cedro") && at() === null) r.visited.push("cedro");
    setPause(game.clock, "mapa", true);
    worldMap.open({ realm: r, atlas: economy().atlas, here: here() });
  };

  // ---------- batalha ----------
  const screen = createBattle(host.root, {
    portrait: host.portrait,
    onAction(action) {
      if (!battle) return;
      const refused = play(battle.state, realm(), action);
      const broken = !refused && keepVow(realm(), action, today().day);
      if (broken) battle.state.events.push({ actor: "heroi", text: broken });
      if (battle.state.outcome) finishBattle(battle.state, realm());
      if (battle.duel) mirror(battle.state);
      screen.update(battle.state);
    },
    onEnd() {
      if (!battle) return;
      const { state, boss } = battle;
      const reward = state.reward!;
      const r = realm();
      recordDeeds(r, state, today().day, at() ? nodeById(nodeOfMap(at())!)?.name ?? "terra distante" : host.region() === "cedro" ? "Vila do Cedro" : "Vau das Pedras");
      const { duel } = battle;
      battle = null;
      screen.update(null);
      if (duel) {
        delete r.bag[BANDAGE];
        return host.duelEnd();
      }
      setPause(game.clock, "combate", false);
      adventure.maxHp = reward.maxHp;
      adventure.hp = Math.max(1, reward.hp);
      const { person } = economy();
      if (reward.outcome === "fuga") shape(person, "coragem", -2);
      if (reward.outcome === "derrota") {
        if (perish(economy(), adventure, today().day)) {
          leaveTo("cedro");
          host.rescue();
          host.hint("Desta vez, ninguém chegou a tempo.");
          return host.autosave();
        }
        scare(person, state.biome);
        const days = injure(adventure, today().day, true, reward.maxHp);
        adventure.hp = Math.ceil(reward.maxHp / 2);
        if (r.visited.includes("capital")) enter("capital", null);
        else {
          leaveTo("cedro");
          host.rescue();
        }
        host.hint(`Encontraram você desmaiado e trouxeram para a cidade. Ferido por ${days} dias.`);
      } else if (reward.outcome === "vitoria" && at()) {
        const brave = face(person, state.biome);
        shape(person, "coragem", boss ? 10 : 1);
        const won = winField(r, at()!, boss);
        const name = nodeById(nodeOfMap(at())!)?.name ?? "O campo";
        const ruin = ruinOf(at());
        const prize = boss && won?.conquered ? claimRuin(r, at()!) : null;
        if (prize) converse(prize.name, `${prize.ending} Você aprende ${SKILLS.find((s) => s.id === prize.magic)!.name} e leva ${itemName(prize.relic)}.`, [["Seguir"]]);
        else if (won?.conquered && boss) host.hint(`${name}: caminho livre! Dá para seguir viagem além daqui.`);
        else if (won?.bossAppeared) host.hint("O dono do lugar apareceu, no fundo do campo.");
        else if (brave) host.hint("Você voltou onde caiu e venceu. O medo daqui passou.");
        else if (won && !ruin && !r.fields[nodeOfMap(at())!]?.conquered) host.hint(`Vitórias aqui: ${won.wins} de ${won.needed}.`);
      }
      host.autosave();
    },
  });
  /** Bônus do corpo e da peça achada no Vau, iguais em qualquer luta. */
  const might = () => (adventure.bonus ?? 0) + relicBonus(game.adventure!.data.dungeon!, adventure.dungeon);
  const night = () => today().hour < 6 || today().hour >= 20;
  const calm = (biome: string) => nerve(economy().person, biome) - (cursedDays(realm(), today().day) ? TRIAL.curseBreath : 0);
  const mirror = (state: Battle) => mirrorDuel(adventure, {
    foeHp: state.foes[0]!.hp, hp: state.outcome === "derrota" ? 0 : state.reward?.hp ?? state.hero.hp, bandages: realm().bag[BANDAGE] ?? 0, outcome: state.outcome,
  });
  /** Lobo, sentinelas e Cinzentos: a mesma tela e as mesmas regras dos campos. */
  const duel = () => {
    const met = adventure.encounter!, creature = duelCreature(foeOf(game.adventure!.data, met));
    const r = realm(), biome = creature.biomes[0]!;
    if (adventure.bandages) r.bag[BANDAGE] = adventure.bandages;
    else delete r.bag[BANDAGE];
    const state = startBattle(r, { hp: adventure.hp, maxHp: maxHp(), bonus: might() }, host.party(), [creature], { biome, echo: host.echo(), nerve: calm(biome), night: biome !== "caverna" && night() });
    // Partida retomada no meio da luta: a criatura segue ferida.
    state.foes[0]!.hp = met.creatureHp;
    host.open(null);
    battle = { boss: false, duel: true, state };
    screen.update(state);
  };
  const fight = (group: Creature[], boss = false) => {
    const r = realm();
    const visit = host.visit();
    if (visit) visit.hero.path = [];
    goal = null;
    setPause(game.clock, "combate", true);
    battle = {
      boss,
      state: startBattle(r, { hp: adventure.hp, maxHp: maxHp(), bonus: might() }, host.party(), group, { biome: fieldMap(at()!)?.biome, echo: host.echo(), nerve: calm(fieldMap(at()!)?.biome ?? ""), night: !fieldMap(at()!)?.closed && night() }),
    };
    host.open(null);
    screen.update(battle.state);
  };

  // ---------- escambo ----------
  let artisan: string | null = null;
  const showBarter = (said?: string) => barter.update(artisan ? barterState(realm(), artisan, today().day, said) : null);
  const barter = createBarter(host.root, {
    onTrade(id) {
      const no = trade(realm(), id);
      showBarter(no ?? artisanOf(artisan!)!.thanks);
      if (!no) host.autosave();
    },
    onPromise(id) {
      showBarter(promise(realm(), id, today().day) ?? "Está dito, então. Eu espero.");
      host.autosave();
    },
    onDeliver(id) {
      const order = orderOf(realm(), artisan!, today().day);
      showBarter(deliver(realm(), id, today().day) ?? order?.thanks);
      host.autosave();
    },
    onClose() {
      artisan = null;
      barter.update(null);
      setPause(game.clock, "mapa", false);
    },
  });
  const openBarter = (id: string) => {
    artisan = id;
    settle();
    host.open(null);
    setPause(game.clock, "mapa", true);
    showBarter();
  };
  const converse = (name: string, text: string, options: Reply[]) => {
    replies = options;
    host.talk(name, text, options.map(([label], i) => [String(i), label]));
  };

  // ---------- o que se faz em cada ponto ----------
  const use = (spot: Spot) => {
    if (spot.service === "troca" && artisanOf(spot.ref ?? "")) return openBarter(spot.ref!);
    const ruin = ruinOf(at());
    if (ruin && spot.service === "prova") {
      const view = trialView(realm(), ruin.id, Number(spot.ref), { hp: adventure.hp, maxHp: maxHp() });
      return converse(spot.name, view.text, [...view.options.map(({ label, run }): Reply => [label, () => {
        const { text, cost = 0, back } = run();
        if (!realm().invincible) adventure.hp = Math.max(1, adventure.hp - cost);
        if (back) enter(ruin.id, null);
        return text;
      }]), [view.options.length ? "Agora não" : "Seguir"]]);
    }
    if (ruin && spot.service === "passagem" && at() === ruin.id && !trialDone(realm(), ruin.id)) return host.hint("Uma pedra fecha a passagem. Falta passar pela prova deste lugar.");
    if (spot.service === "passagem" && spot.to) {
      enter(spot.to.map, spot.to.at);
      host.autosave();
    } else if (spot.service === "mundi") openMap();
    else host.open("spot", spot.id);
  };
  const near = () => {
    const visit = host.visit();
    if (!visit || at() === null) return null;
    const close = (p: Point, reach = REACH) => Math.hypot(visit.hero.x - p.x, visit.hero.z - p.z) <= reach;
    const boss = bossSpot(realm(), at()!);
    if (boss && close(boss.at, 2.2)) return { boss };
    const find = findNear(realm(), at()!, visit.hero, today().day);
    if (find) return { find };
    return null;
  };
  const greet = (id: string) => {
    const person = host.visit()?.map.folk.find((p) => p.id === id);
    if (!person) return;
    host.visit()!.hero.path = [];
    const found = errandAt(realm(), id);
    if (found?.state === "oferta") {
      return converse(person.name, found.errand.text, [["Aceitar", () => (acceptErrand(realm(), id), null)], ["Agora não"]]);
    }
    if (found?.state === "pronta") {
      return converse(person.name, found.errand.reminder, [["Está feito", () => {
        const reward = completeErrand(realm(), id);
        if (!reward) return null;
        if (reward.coins) emit(economy().money, today().day, HERO_ACCOUNT, reward.coins, `missão: ${found.errand.title}`);
        const items = Object.entries(reward.items ?? {}).map(([i, n]) => `${n} ${itemName(i)}`);
        host.hint(`Você recebeu ${[reward.coins ? `${reward.coins} moedas` : "", ...items].filter(Boolean).join(" e ")}.`);
        return found.errand.thanks;
      }], ["Depois"]]);
    }
    const coinless = nodeOfMap(at()!) === "semmoeda";
    if (coinless) {
      const step = storyStep(realm());
      if (step?.who === id) {
        return converse(person.name, step.text, [...choicesOf(realm()).map((c): Reply => [c.label, () => {
          const no = answer(realm(), c.id);
          // A assembleia muda a cidade.
          if (!no && c.ending) host.reload();
          return no ?? c.reply;
        }]), ["Preciso pensar"]]);
      }
      if (artisanOf(id)) return openBarter(id);
      const order = orderOf(realm(), id, today().day);
      const list = (pile: Record<string, number>) => Object.entries(pile).map(([i, n]) => `${n} ${itemName(i)}`).join(", ");
      if (order && promises(realm()).includes(order)) {
        return converse(person.name, `Você prometeu: ${list(order.want)}.`, [["Entregar", () => deliver(realm(), order.id, today().day) ?? order.thanks], ["Ainda não"]]);
      }
      if (order && (chats.get(id) ?? 0) % 2 === 0) {
        chats.set(id, (chats.get(id) ?? 0) + 1);
        return converse(person.name, `${order.text} (Pede ${list(order.want)} em até ${order.days} dias. Dá ${list(order.reward)}.)`, [["Dou a minha palavra", () => promise(realm(), order.id, today().day) ?? "Está dito, então."], ["Agora não"]]);
      }
    }
    const n = chats.get(id) ?? 0;
    chats.set(id, n + 1);
    const step = coinless ? storyStep(realm()) : null;
    // Cada povo conta a sua versão das ruínas; nenhuma é a certa.
    if (n % 6 === (coinless ? 4 : 2)) {
      const ruin = RUINS[(Math.floor(n / 6) + [...id].reduce((h, c) => h + c.charCodeAt(0), 0)) % RUINS.length]!;
      const side = coinless ? "coinless" : "coin", heard = `lenda:${ruin.id}:${side}`;
      if (!realm().flags[heard]) {
        realm().flags[heard] = 1;
        note(economy(), game.world.tick, `${person.name} contou: ${ruin.name}`, ruin.legends[side]);
      }
      return converse(person.role ? `${person.name}, ${person.role}` : person.name, ruin.legends[side], [["Até mais"]]);
    }
    const said = !coinless || n % 3 === 0 ? lineOf(person, realm(), n) : n % 3 === 2 && step ? step.hint : rumor(realm());
    converse(person.role ? `${person.name}, ${person.role}` : person.name, said, [["Até mais"]]);
  };
  /** Com quem ou com o que o herói está frente a frente. O balcão vem antes do lojista, salvo se ele tem um pedido. */
  const aim = () => {
    const visit = host.visit();
    if (!visit) return null;
    const close = (p: Point) => Math.hypot(visit.hero.x - p.x, visit.hero.z - p.z) <= REACH;
    const body = visit.folk.find((w) => close(w.body));
    const folk = body && visit.map.folk.find((p) => p.id === body.id);
    const spot = visit.map.spots.find((s) => close(s.access));
    const waiting = folk && (["oferta", "pronta"].includes(errandAt(realm(), folk.id)?.state ?? "") || (nodeOfMap(at()!) === "semmoeda" && storyStep(realm())?.who === folk.id));
    if (folk && (waiting || !spot || spot.service === "marco")) return { folk };
    return spot ? { spot } : null;
  };
  /** Baú, planta ou chefe ao alcance. */
  const touch = (): boolean => {
    const what = near();
    if (!what) return false;
    if (what.boss) fight([what.boss.creature], true);
    else {
      const got = what.find!.kind === "bau" ? openChest(realm(), what.find!.id) : gather(realm(), what.find!.id, today().day);
      if (got) host.hint(`Você pegou ${got.n} ${got.name}.`);
      host.autosave();
    }
    return true;
  };

  // ---------- fichas ----------
  const shopOf = (id = "") => SHOPS[id] ?? COIN_STALLS[id];
  const sleep = (chores = 0) => {
    host.open(null);
    wait(chores + ticksUntilMorning(game.world.tick + chores), "Dormindo...", () => {
      adventure.hp = maxHp();
      host.hint(`Bom dia. Dia ${today().day}.`);
      host.autosave();
    });
  };
  const shopCard = (spot: Spot, base: Card): Card => {
    const shop = shopOf(spot.ref)!;
    const r = realm();
    return {
      ...base, subtitle: shop.name,
      rows: [["Moedas", String(coins())]],
      actions: [
        ...shop.sells.map((s) => ({ icon: s.item, id: `rbuy:${spot.ref}/${s.item}`, label: `Comprar ${itemName(s.item)} (${s.price})` })),
        ...(SHOPS[spot.ref!] ? Object.keys(r.bag) : []).filter((i) => shopOffer(spot.ref!, i) !== null).map((i) => ({ icon: i, id: `rsell:${spot.ref}/${i}`, label: `Vender ${itemName(i)} · tem ${r.bag[i]} (${shopOffer(spot.ref!, i)})` })),
      ],
    };
  };
  const spotCard = (spot: Spot): Card => {
    const base: Card = { id: spot.id, title: spot.name, subtitle: "", rows: [], follow: false, cancel: false, actions: [] };
    if (spot.service === "loja" && shopOf(spot.ref)) return shopCard(spot, base);
    const inn = spot.service === "descanso" && INNS[spot.ref!];
    if (inn) return { ...base, subtitle: inn.name, rows: [["Moedas", String(coins())], ["Vida", `${adventure.hp} de ${maxHp()}`]], actions: [{ id: `rsleep:${spot.ref}`, label: `Dormir até amanhã (${inn.price})` }] };
    if (spot.ref === LODGING.id) {
      const favor = favorOf(realm());
      return {
        ...base, subtitle: LODGING.name, rows: [["Paga", "Aqui moeda não serve. Troca-se por uma coisa ou por um favor."], ["Vida", `${adventure.hp} de ${maxHp()}`]],
        actions: [
          { id: "rlodge:favor", label: `${favor.text} e dormir` },
          ...LODGING.pay.map((p, i) => ({ p, i })).filter(({ p }) => Object.entries(p).every(([item, n]) => (realm().bag[item] ?? 0) >= n))
            .map(({ p, i }) => ({ id: `rlodge:${i}`, label: `Dormir por ${Object.entries(p).map(([item, n]) => `${n} ${itemName(item)}`).join(", ")}` })),
        ],
      };
    }
    if (spot.text) base.rows.push(["Está escrito", spot.text]);
    return base;
  };
  const NOTES = { arma: "dano +", armadura: "defesa ", amuleto: "" };
  const bagCard = (): Card => {
    const r = realm();
    const field = at() && fieldMap(at()!) ? nodeOfMap(at())! : null;
    const gear = (["arma", "armadura", "amuleto"] as const).map((s): [string, string] => [s[0]!.toUpperCase() + s.slice(1), r.gear[s] ? itemName(r.gear[s]!) : "nenhum"]);
    const owned = Object.entries(r.bag).map(([id, n]) => ({ item: itemById(id), id, n })).filter((x) => x.item);
    const list = (kind: string) => owned.filter((x) => x.item!.kind === kind).map((x) => `${x.n} ${x.item!.name}`).join(" · ");
    return {
      id: "sacola", title: "Sacola e equipamento", subtitle: "O que você leva", follow: false, cancel: false,
      rows: [
        ["Vida", `${adventure.hp} de ${maxHp()}`],
        ["Combate", (Object.keys(ARTS) as Art[]).map((a) => `${ARTS[a].name} ${artValue(r.arts[a])}`).join(" · ")],
        ...gear,
        ...Object.values(r.gear).flatMap((id): [string, string][] => { const story = id && storyOf(r, id); return story ? [[itemName(id), story]] : []; }),
        ...(SKILLS.some((s) => r.flags[`magia:${s.id}`]) ? [["Magias", SKILLS.filter((s) => r.flags[`magia:${s.id}`]).map((s) => s.name).join(" · ")] as [string, string]] : []),
        ...(vowNow(r) ? [["Jura", vowNow(r)!] as [string, string]] : []),
        ...(cursedDays(r, today().day) ? [["Maldição", `Menos fôlego nas lutas por ${cursedDays(r, today().day)} dia(s)`] as [string, string]] : []),
        ["Materiais", list("material") || "nada"],
        ...(list("cura") ? [["Curas", list("cura")] as [string, string]] : []),
        ...(field ? fieldCard(r, field) : []),
      ],
      actions: [
        ...owned.filter((x) => x.item!.kind === "cura").map((x) => ({ icon: x.id, id: `rcure:${x.id}`, label: `Usar ${x.item!.name}` })),
        ...owned.filter((x) => ["arma", "armadura", "amuleto"].includes(x.item!.kind)).map((x) => ({
          icon: x.id, id: `requip:${x.id}`, label: `Equipar ${x.item!.name} (${NOTES[x.item!.kind as "arma"]}${x.item!.kind === "amuleto" ? x.item!.effect : x.item!.power})`,
        })),
        { id: "rinv:x", label: `Invencível (teste): ${r.invincible ? "ligado" : "desligado"}` },
        ...(field && r.fields[field]?.conquered ? [{ id: `rcalm:${field}`, label: r.flags[`calma:${field}`] ? "Voltar a encontrar criaturas" : "Evitar criaturas aqui" }] : []),
      ],
    };
  };

  return {
    at,
    realm,
    mapOf,
    /** Batalha, viagem ou mapa aberto: o resto espera. */
    get busy() {
      return battle !== null || passing !== null || worldMap.isOpen || artisan !== null;
    },
    get battling() {
      return battle !== null;
    },
    get travelling() {
      return passing !== null;
    },
    open: (): Visit => createTown(mapOf(at()!)!, today().hour, realm().pos ?? undefined),
    enter,
    openMap,
    greet,
    use,
    touch,
    near,
    aim,
    /** Nome do lugar, para o alto da tela. */
    placeName: (id = at()!) => realmName(id) ?? coinlessName(id) ?? nodeById(nodeOfMap(id) ?? "")?.name ?? "",
    spotCard,
    bagCard,
    used: () => (at() && fieldMap(at()!) ? usedFinds(realm(), at()!, today().day) : null),
    boss: () => (at() ? bossSpot(realm(), at()!) : null),
    /** Clique num ponto: anda até lá e usa ao chegar. */
    walkTo(spot: Spot | null, point: Point) {
      const visit = host.visit()!;
      goal = spot ? { spot } : { act: true };
      commandMoveTo(visit.map.grid, visit.hero, spot?.access ?? point);
    },
    /** Quadro antes do passeio: tempo rápido e rotina. */
    before(manual: boolean) {
      if (manual) goal = null;
      if (adventure.encounter && !battle) {
        if (adventure.encounter.outcome) host.duelEnd();
        else duel();
      }
      if (passing) {
        const started = Date.now();
        const now = passing;
        while (now.left > 0 && Date.now() - started < 60) {
          host.step();
          now.left--;
        }
        if (now.left <= 0) {
          passing = null;
          now.then();
        }
        return;
      }
      const visit = host.visit();
      if (today().day !== dayBefore) settle();
      if (visit && at()) {
        stepTown(visit, today().hour + today().minute / 60);
        last = { x: visit.hero.x, z: visit.hero.z };
      }
    },
    /** Quadro depois do passeio: encontros, chegada e posição a guardar. */
    after() {
      const visit = host.visit();
      if (!visit || !at() || !last) return;
      const { x, z } = visit.hero;
      realm().pos = { x, z };
      const group = stepField(realm(), at()!, last, { x, z });
      if (group) return fight(group);
      if (goal && !visit.hero.path.length && !visit.hero.moving) {
        const { spot } = goal;
        goal = null;
        if (!spot) touch();
        else if (Math.hypot(spot.access.x - x, spot.access.z - z) <= REACH) use(spot);
      }
    },
    /** Responde à conversa aberta; o texto devolvido, se houver, a continua. */
    choose(choice: string): string | null {
      const run = replies[Number(choice)]?.[1];
      replies = [];
      const next = run?.() ?? null;
      if (run) host.autosave();
      return next;
    },
    /** Botões das fichas daqui; falso se não é com o reino. */
    act(id: string): boolean {
      const [what, who = ""] = [id.slice(0, id.indexOf(":")), id.slice(id.indexOf(":") + 1)];
      const r = realm();
      const { day } = today();
      const [shop, item] = who.split("/") as [string, string];
      if (what === "rmap") openMap();
      else if (what === "rbag") host.open("bag", "sacola");
      else if (what === "rbuy") {
        const price = shopOf(shop)!.sells.find((s) => s.item === item)!.price;
        if (spend(economy().money, day, HERO_ACCOUNT, price, `compra: ${itemName(item)}`)) {
          gain(r, item);
          host.hint(`${itemName(item)} na sacola.`);
        } else host.hint("Faltam moedas.");
      } else if (what === "rsell") {
        const price = shopOffer(shop, item);
        if (price !== null && lose(r, { [item]: 1 })) emit(economy().money, day, HERO_ACCOUNT, price, `venda: ${itemName(item)}`);
      } else if (what === "rsleep") {
        const inn = INNS[who]!;
        if (!spend(economy().money, day, HERO_ACCOUNT, inn.price, "pouso")) host.hint("Faltam moedas para o quarto.");
        else sleep();
      } else if (what === "rlodge") {
        const { hours } = favorOf(r);
        const no = payLodging(r, who === "favor" ? "favor" : Number(who));
        if (no) host.hint(no);
        else sleep(who === "favor" ? (hours * TICKS_PER_DAY) / 24 : 0);
      } else if (what === "rcure") {
        const cure = itemById(who)!;
        if (adventure.hp >= maxHp()) host.hint("A vida já está cheia.");
        else if (lose(r, { [who]: 1 })) adventure.hp = Math.min(maxHp(), adventure.hp + (cure.power ?? 0));
      } else if (what === "requip") host.hint(equip(r, who) ?? `${itemName(who)} em uso.`);
      else if (what === "rinv") r.invincible = !r.invincible;
      else if (what === "rcalm") setCalm(r, who, !r.flags[`calma:${who}`]);
      else return false;
      host.autosave();
      return true;
    },
    /** Partida trocada: nada do que estava na tela vale. */
    reset() {
      battle = passing = goal = artisan = last = null;
      replies = [];
      dayBefore = today().day;
      chats.clear();
      barter.update(null);
      screen.update(null);
      if (worldMap.isOpen) worldMap.close();
      setPause(game.clock, "mapa", false);
    },
  };
}
