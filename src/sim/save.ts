/**
 * O que é salvo de uma partida, como conferir e como restaurar.
 * Sem navegador: quem grava em disco é src/storage.
 */
import { teamsError } from "./teams";
import { quotasValid } from "./quotas";
import { fieldsValid } from "./crops";
import { sealNotes } from "../content/arquivo";
import type { Adventure } from "./adventure";
import { SPEEDS, type Speed } from "./clock";
import { HERO_ACCOUNT, accountsOf, occupy, setTrees, totalOf, treeKey, type Economy } from "./economy";
import type { Game } from "./game";
import type { Point } from "./grid";
import type { Hero } from "./hero";
import { deedError } from "./homes";
import { homeError } from "./homestead";
import { moneyError } from "./money";
import { crownError } from "./crown";
import { ordersError } from "./orders";
import { grovesOf, landError, openFarms, setLand } from "./quarters";
import type { World } from "./world";

export interface SaveState {
  /** Só a pausa do jogador é salva; as demais pertencem à tela aberta. */
  clock: { speed: Speed; paused: boolean; pending: number };
  hero: Hero;
  heroPrev: Point;
  heroPending: number;
  world: World;
  economy: Economy | null;
  adventure: Adventure | null;
}

export function captureState(game: Game): SaveState {
  if (game.adventure?.state.encounter) throw new Error("Não dá para salvar durante uma batalha");
  return structuredClone({
    clock: { speed: game.clock.speed, paused: game.clock.pauses.includes("manual"), pending: game.clock.pending },
    hero: game.hero,
    heroPrev: game.heroPrev,
    heroPending: game.heroPending,
    world: game.world,
    economy: game.economy?.state ?? null,
    adventure: game.adventure?.state ?? null,
  });
}

/** Substitui a partida em andamento, mantendo os mesmos objetos. */
export function restoreState(game: Game, saved: SaveState): void {
  const state = structuredClone(saved);
  const { economy, adventure } = game;
  if (state.economy?.journal) state.economy.journal = sealNotes(state.economy.journal);
  if (economy && state.economy) {
    // A colisão das obras não é salva: é refeita a partir delas.
    for (const site of economy.state.sites) occupy(economy.context, site, false);
    setTrees(economy.context.grid, economy.state, true);
    setLand(economy.context, economy.context.grid, economy.state, false);
    delete economy.state.felled;
    delete economy.state.quarters;
    delete economy.state.cleared;
    delete economy.state.shops;
    Object.assign(economy.state, state.economy);
    setLand(economy.context, economy.context.grid, economy.state, true);
    setTrees(economy.context.grid, economy.state, false);
    for (const site of economy.state.sites) occupy(economy.context, site, true);
  }
  if (adventure && state.adventure) Object.assign(adventure.state, state.adventure);
  Object.assign(game.hero, state.hero);
  Object.assign(game.world, state.world);
  game.heroPrev = state.heroPrev;
  game.heroPending = state.heroPending;
  game.clock.speed = state.clock.speed;
  game.clock.pending = state.clock.pending;
  game.clock.pauses = [
    ...game.clock.pauses.filter((r) => r === "oculta"),
    ...(state.clock.paused ? (["manual"] as const) : []),
  ];
}

const finite = (...values: unknown[]) => values.every((v) => Number.isFinite(v));
const count = (value: unknown) => Number.isInteger(value) && (value as number) >= 0;
const amounts = (value: object, items: Set<string>) =>
  Object.entries(value).every(([item, n]) => items.has(item) && count(n));
const sameAmounts = (a: object, b: object) =>
  JSON.stringify(Object.entries(a).sort()) === JSON.stringify(Object.entries(b).sort());

/** Devolve o que está errado num estado salvo, ou null se ele serve para esta partida. */
export function validateState(game: Game, state: SaveState): string | null {
  try {
    const { clock, hero, world, economy, adventure } = state;
    const grid = game.economy?.context.grid;
    /** Dentro do mapa; sem mapa conhecido, basta ser um número. */
    const point = (p: Point) =>
      finite(p.x, p.z) && (!grid || (p.x >= 0 && p.z >= 0 && p.x <= grid.width && p.z <= grid.depth));
    const path = (list: Point[]) => Array.isArray(list) && list.every(point);

    if (!SPEEDS.includes(clock.speed) || typeof clock.paused !== "boolean") return "relógio inválido";
    if (!finite(clock.pending, state.heroPending)) return "relógio inválido";
    if (!point(hero) || !point(state.heroPrev) || !path(hero.path) || !finite(hero.dirX, hero.dirZ, hero.travelled)) return "herói inválido";
    if (!count(world.tick) || !finite(world.rng.state)) return "mundo inválido";

    const people = game.world.villagers.map((v) => v.id);
    if (world.villagers.map((v) => v.id).join() !== people.join()) return "moradores diferentes";
    const person = (v: World["villagers"][number]) =>
      point(v) && path(v.path) && finite(v.prevX, v.prevZ, v.remaining, v.retry) &&
      count(v.step) && v.step < (game.routineSteps[v.id] ?? 0) &&
      ["trabalho", "almoco", "descanso"].includes(v.period) &&
      ["andando", "trabalhando", "descansando", "esperando"].includes(v.activity) &&
      (v.home === undefined || point(v.home)) && (v.errand === null || (point(v.errand.spot) && typeof v.errand.doing === "string"));
    if (!world.villagers.every(person)) return "morador inválido";

    if (game.economy) {
      if (!economy) return "economia ausente";
      const { data } = game.economy.context;
      const items = new Set(Object.keys(data.items));
      const places = data.places.map((p) => p.id);
      if (Object.keys(economy.stock).sort().join() !== [...places].sort().join()) return "estabelecimentos diferentes";
      if (![...Object.values(economy.stock), ...Object.values(economy.cargo)].every((a) => amounts(a, items))) return "estoque ou carga inválidos";
      if (!Object.keys(economy.cargo).every((id) => people.includes(id))) return "carga sem dono";
      if (!count(economy.nextId) || !count(economy.harvests)) return "economia inválida";

      if (!quotasValid(economy, places, items)) return "cotas inválidas";
      const land = landError(game.economy.context, economy, accountsOf(data));
      if (land) return land;
      const trees = new Set([...[...data.worksites, ...grovesOf(game.economy.context, economy)].map(treeKey), ...(data.home?.trees ?? []).map((t) => `${t.x},${t.z}`)]);
      const home = homeError(game.economy.context, economy);
      if (home) return home;
      if (!Object.entries(economy.felled ?? {}).every(([key, t]) => trees.has(key) && count(t.cuts) && (t.day === undefined || count(t.day)) && (t.planted === undefined || (t.day !== undefined && count(t.planted))))) return "mata inválida";
      if (data.fish ? !count(economy.fish ?? -1) || economy.fish! > data.fish.full : economy.fish !== undefined) return "lago inválido";

      if (!fieldsValid(data, economy.fields, openFarms(game.economy.context, economy))) return "roça inválida";
      const plots = (id: string) => economy.fields?.[id]?.length ?? 0;
      if (!Object.entries(economy.production).every(([id, p]) => p.plot === undefined || (count(p.plot) && p.plot < plots(id)))) return "canteiro inválido";

      const sites = economy.sites.map((s) => s.id);
      if (new Set(sites).size !== sites.length) return "obras repetidas";
      // Entre as regiões não há terreno.
      const road = game.economy.context.grid.road;
      const onLand = (x: number, w: number) => !road || road.land.some(([from, until]) => x >= from && x + w <= until);
      const site = (s: Economy["sites"][number]) => {
        const plan = data.blueprints.find((b) => b.id === s.blueprint);
        return (
          !!plan && amounts(s.delivered, items) && count(s.progress) && count(s.x) && count(s.z) &&
          point({ x: s.x + plan.w, z: s.z + plan.d }) && onLand(s.x, plan.w) && ["obra", "pronta", "cancelada"].includes(s.state)
        );
      };
      if (!economy.sites.every(site)) return "obra inválida";
      const deed = deedError(data, economy, point);
      if (deed) return deed;

      for (const [place, running] of Object.entries(economy.production)) {
        if (!places.includes(place) || !count(running.progress) || !data.recipes.some((r) => r.id === running.recipe)) return "produção inválida";
      }

      const busy = new Set<string>();
      const end = (e: { kind: string; id: string }) => (e.kind === "place" ? places : sites).includes(e.id);
      const fits = (job: Economy["jobs"][number]) => {
        const cargo = economy.cargo[job.worker] ?? {};
        if (job.kind === "build") return sites.includes(job.site);
        if (job.kind === "buy") return items.has(job.item) && places.includes(job.place) && point(job.spot) && count(job.left) && typeof job.paid === "boolean";
        if (job.kind === "transport") {
          if (!items.has(job.item) || !end(job.from) || !end(job.to)) return false;
          const amount = job.amount ?? 1;
          if (!count(amount)) return false;
          return job.phase === "levar" ? sameAmounts(cargo, { [job.item]: amount }) : job.phase === "buscar";
        }
        const recipe = data.recipes.find((r) => r.id === job.recipe);
        const place = data.places.find((p) => p.id === job.place);
        if (!recipe || !place || recipe.placeType !== place.type) return false;
        // Trazendo da mata, a produção já acabou: o que existe é a carga nos braços.
        if (job.phase === "guardar") return recipe.at !== "local" && sameAmounts(cargo, recipe.outputs);
        return job.phase === "trabalhar" && economy.production[job.place]?.recipe === recipe.id;
      };
      for (const job of economy.jobs) {
        if (!people.includes(job.worker) || busy.has(job.worker)) return "tarefa sem responsável único";
        busy.add(job.worker);
        if (!fits(job)) return "tarefa aponta para algo que não existe";
      }

      if (!economy.ledger.every((e) => items.has(e.item) && Number.isInteger(e.amount))) return "registro inválido";
      for (const item of items) {
        const recorded = economy.ledger.reduce((n, e) => n + (e.item === item ? e.amount : 0), 0);
        if (totalOf(economy, item) !== recorded) return `quantidade de ${item} não confere com o registro`;
      }
      const coins = moneyError(economy.money, accountsOf(data));
      if (coins) return coins;
      const accounts = accountsOf(data);
      if (!Object.entries(economy.owners).every(([place, owner]) => places.includes(place) && accounts.includes(owner))) return "proprietário inválido";
      if (!count(economy.suppedDay) || !count(economy.closedDay) || !finite(economy.chance.state) || !Object.values(economy.wear).every(count)) return "economia inválida";
      if (!economy.sites.every((s) => !s.repair || (accounts.includes(s.repair.payer) && point(s.repair.at)))) return "reparo inválido";
      if (!economy.sites.every((s) => !s.payer || accounts.includes(s.payer))) return "obra sem pagador";
      if (economy.works && !Object.values(economy.works).every((w) => typeof w.done === "boolean" && Object.values(w.bought).every(count))) return "obras públicas inválidas";
      if (economy.children && !economy.children.every((c) => Array.isArray(c.parents) && Number.isInteger(c.born) && (!c.slot || c.slot === HERO_ACCOUNT || people.includes(c.slot)))) return "família inválida";
      if (!Object.entries(economy.bought ?? {}).every(([id, days]) => people.includes(id) && Object.values(days).every(count))) return "compras inválidas";
      if (!Object.entries(economy.trades ?? {}).every(([id, list]) => people.includes(id) && Array.isArray(list))) return "ofícios inválidos";
      if (!Object.entries(economy.kin ?? {}).every(([id, k]) => people.includes(id) && Number.isInteger(k.born))) return "família inválida";
      const { society } = economy;
      if (!!society !== !!data.society) return "vida da vila inválida";
      if (society) {
        const ok = finite(society.rng.state, society.seed, ...Object.values(society.bonds)) && [society.day, society.drought].every(count) &&
          [society.met, society.joy, society.low, society.ill, society.missed, society.bad, society.sale, society.closed, society.traded].every((m) => Object.values(m).every(count)) &&
          [society.sale, society.closed, society.bad, society.traded].every((m) => Object.keys(m).every((p) => places.includes(p))) &&
          society.loans.every((l) => people.includes(l.from) && people.includes(l.to) && count(l.amount) && count(l.day)) &&
          society.deals.every((d) => places.includes(d.place) && people.includes(d.seller) && people.includes(d.buyer) && count(d.price) && count(d.day)) &&
          Object.keys(society.goals).every((id) => people.includes(id)) && society.chronicle.every((h) => count(h.day) && typeof h.text === "string" && Array.isArray(h.who));
        if (!ok) return "vida da vila inválida";
      }
      if (!!economy.travelers !== !!data.travel) return "viajantes inválidos";
      if (economy.travelers && data.travel) {
        const { here, due, fame, rng, day, passed, pleased } = economy.travelers;
        const slots = data.travel.kinds.flatMap((k) => k.slots.map((s) => `${k.id}/${s}`));
        const ok = finite(fame, rng.state) && [day, passed, pleased].every(count) && new Set(here.map((t) => t.id)).size === here.length &&
          due.every((d) => finite(d.hour) && slots.includes(`${d.kind}/${d.slot}`)) &&
          here.every((t) => slots.includes(`${t.kind}/${t.id}`) && point(t) && path(t.path) && finite(t.prevX, t.prevZ, t.retry, t.content) && [...t.list, ...t.bought].every((i) => items.has(i)) && (!t.step || point(t.step.spot)));
        if (!ok) return "viajantes inválidos";
      }
      const { mayor } = economy;
      if (mayor && !(data.government?.candidates.some((c) => c.id === mayor.id) && count(mayor.skim) && count(mayor.day) && count(mayor.inheritance))) return "prefeito inválido";
      const { atlas } = economy;
      if (atlas && !(count(atlas.seed) && Object.values(atlas.cargo).every(count) && Array.isArray(atlas.mounts) && (!atlas.trip || (count(atlas.trip.left) && (!atlas.trip.meet || count(atlas.trip.meet.left)))) && Object.values(atlas.known).every((k) => count(k.days) && count(k.day)))) return "mapa inválido";
      if (!Object.values(economy.techniques ?? {}).every((t) => people.includes(t.holder) && typeof t.written === "boolean")) return "saber inválido";
      if (atlas?.civ && !(count(atlas.civ.day) && finite(atlas.civ.rng) && Array.isArray(atlas.civ.news) && Object.values(atlas.civ.cities).every((c) => count(c.pop) && count(c.food) && count(c.wealth) && !!c.ruler))) return "povos inválidos";
      const { realm } = economy;
      if (realm && !((realm.at === null || typeof realm.at === "string") && finite(realm.rng?.state) && !!realm.arts && [realm.arts.golpe, realm.arts.vigor, realm.arts.tecnica].every(count) && !!realm.gear && Array.isArray(realm.visited)
        && [realm.bag, realm.seen, realm.flags].every((r) => !!r && Object.values(r).every(count)) && !!realm.fields && Object.values(realm.fields).every((x) => count(x.wins))
        && Object.values(realm.tales ?? {}).every((t) => count(t.wins) && count(t.day) && Array.isArray(t.foes)))) return "aventura inválida";
      const ship = atlas?.ship;
      if (ship && !(count(ship.hull) && count(ship.food) && Array.isArray(ship.crew) && Object.values(ship.hold).every(count) && Array.isArray(ship.found) && Array.isArray(ship.sold) && (!ship.route || count(ship.route.back)))) return "navio inválido";
      if (atlas?.glut && !Object.values(atlas.glut).every((g) => count(g.units) && count(g.day))) return "mercado inválido";
      const rule = economy.rule;
      if (rule && !(count(rule.since) && count(rule.review) && count(rule.approval) && rule.approval <= 100 && [0, 1, 2].includes(rule.tax) && [0, 1, 2].includes(rule.stipend) && Array.isArray(rule.services))) return "governo inválido";
      if (rule && !((!rule.laws || Array.isArray(rule.laws)) && (!rule.case || people.includes(rule.case.who)) && (!rule.rival || (people.includes(rule.rival.id) && finite(rule.rival.appeal))))) return "governo inválido";
      if (rule?.steward && !(people.includes(rule.steward.id) && count(rule.steward.since) && typeof rule.steward.careful === "boolean")) return "governo inválido";
      const broken = teamsError(economy, (id) => id in economy.money.balances) ?? ordersError(economy, people) ?? crownError(economy, people);
      if (broken) return broken;
      const fed = (m: Economy["meals"][string]) => !!m && count(m.last) && count(m.eaten) && count(m.suppers) && Object.values(m.missed).every(count);
      if (!people.every((id) => fed(economy.meals[id]!))) return "refeições inválidas";
    }

    if (game.adventure) {
      if (!adventure || adventure.encounter !== null) return "aventura inválida";
      if (!["disponivel", "aceita", "com_item", "concluida"].includes(adventure.quest)) return "missão desconhecida";
      if (!count(adventure.hp) || !count(adventure.bandages) || !finite(adventure.rng.state, adventure.rest)) return "inventário inválido";
    }
    return null;
  } catch {
    return "dados incompletos";
  }
}
