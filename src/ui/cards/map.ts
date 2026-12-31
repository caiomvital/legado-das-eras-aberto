/** A ficha de mapa, viagens, cidades e mar, e o que os botões dela fazem. */
import { PEOPLES } from "../../content/povos";
import { SEA } from "../../content/mar";
import { WORLD } from "../../content/mundo";
import type { Adventure } from "../../sim/adventure";
import { TICKS_PER_DAY, timeOfDay } from "../../sim/clock";
import { HERO_ACCOUNT, type Economy } from "../../sim/economy";
import { aid, atlasOf, buyGood, buyMap, buyMount, buyPrice, cargoRoom, depart, explore, foodRoom, joinGuild, landsOf, loaded, placeName, portOf, sellGood, sellPrice, tripDays } from "../../sim/expedition";
import { balanceOf } from "../../sim/money";
import { MEETS, resolveMeet, waiting } from "../../sim/road";
import { buyShip, candidates, chartValue, delegate, fire, hire, holdUsed, isleOf, isles, loadGood, portPrice, repair, sail, sailDays, sellChart, spec, stock, unload } from "../../sim/sea";
import type { World } from "../../sim/world";
import type { HudState } from "../hud";
import type { Service } from "../../content/lugares";

export interface Trip { economy: Economy; world: World; adventure: Adventure }

/** Executa a ordem, se for de viagem. `said` é o aviso a mostrar; null se não era. */
export function travelAction({ economy, world, adventure }: Trip, what: string, who: string): { said: string | null } | null {
    let said: string | null = null;
    if (what === "go") said = depart(economy, adventure, world, who === "casa" ? null : who);
    else if (what === "mount") said = buyMount(economy, world, who) ?? "Negócio fechado.";
    else if (what === "buygood") said = buyGood(economy, world, who);
    else if (what === "sellgood") said = sellGood(economy, world, who);
    else if (what === "buymap") said = buyMap(economy, world) ?? "Um mapa, com cara de velho.";
    else if (what === "explore") said = explore(economy, adventure, world);
    else if (what === "ship") said = buyShip(economy, world, who) ?? "O navio é seu.";
    else if (what === "hire") said = hire(economy, world, who) ?? `${who} embarca.`;
    else if (what === "fire") fire(atlasOf(economy).ship!, who);
    else if (what === "stock") said = stock(economy, world) ?? "Mantimentos no porão.";
    else if (what === "repair") said = repair(economy, world) ?? "Casco consertado.";
    else if (what === "sail") said = sail(economy, world, who, portOf(atlasOf(economy)));
    else if (what === "load") said = loadGood(economy, world);
    else if (what === "unload") said = unload(economy, world, who, portOf(atlasOf(economy)));
    else if (what === "chart") said = sellChart(economy, world, who) ?? "Os cartógrafos pagam na hora.";
    else if (what === "captain") said = delegate(economy, world, who) ?? "O capitão zarpa.";
    else if (what === "guild") said = joinGuild(economy, world) ?? "Bem-vindo à guilda.";
    else if (what === "aid") said = aid(economy, adventure, world) ?? "O pão é repartido ali mesmo.";
    else if (what === "road") said = resolveMeet(economy, adventure, world, who);
    else return null;
  return { said };
}

/** Que ordens e linhas cabem a cada ponto de um lugar visitado. */
const AT: Record<Service, { orders: string[]; rows: string[] }> = {
  saida: { orders: ["go"], rows: ["Carga", "Comida", "Moedas"] },
  mercado: { orders: ["buygood", "sellgood"], rows: ["Carga", "Moedas", "Mercado"] },
  sede: { orders: ["aid"], rows: ["O lugar", "Governo", "Povo", "Guerra"] },
  cartografo: { orders: ["buymap", "chart"], rows: ["Moedas"] },
  guilda: { orders: ["guild"], rows: ["Moedas"] },
  estaleiro: { orders: ["ship", "repair"], rows: ["Navio", "Moedas"] },
  taberna: { orders: ["hire", "fire", "stock"], rows: ["Tripulação", "Navio", "Moedas"] },
  cais: { orders: ["sail", "captain", "unload"], rows: ["Navio", "Porão", "Tripulação"] },
  carga: { orders: ["load"], rows: ["A ilha", "Porão", "Moedas"] },
  ruina: { orders: ["explore"], rows: ["O lugar", "Moedas"] },
  marco: { orders: [], rows: [] },
  // Do reino em diante: a ficha destes vem de outros módulos.
  passagem: { orders: [], rows: [] },
  mundi: { orders: [], rows: [] },
  troca: { orders: [], rows: [] },
  descanso: { orders: [], rows: [] },
  loja: { orders: [], rows: [] },
  prova: { orders: [], rows: [] },
};

/** A ficha de um ponto do lugar: só a parte da viagem que se faz ali. */
export function placeCard(trip: Trip, spot: { id: string; service: Service; name: string; text?: string }): NonNullable<HudState["card"]> {
  const full = mapCard(trip);
  const { orders, rows } = AT[spot.service];
  const shown = full.rows.filter(([label]) => rows.includes(label));
  const actions = (full.actions ?? []).filter((a) => orders.includes(a.id.split(":")[0]!));
  if (spot.text) shown.push(["Inscrição", spot.text]);
  if ((spot.service === "cais" || spot.service === "taberna") && !atlasOf(trip.economy).ship) shown.push(["Navio", "você não tem: veja o estaleiro do porto"]);
  if (spot.service === "guilda") shown.push(["Guilda", atlasOf(trip.economy).guild ? "você é membro e não paga imposto" : "membros não pagam imposto nas vendas"]);
  return { ...full, id: spot.id, title: spot.name, subtitle: full.title, rows: shown, actions };
}

export function mapCard({ economy, world, adventure }: Trip): NonNullable<HudState["card"]> {
  const atlas = atlasOf(economy);
  const lands = landsOf(atlas);
  const kinds = { cidade: "cidade", porto: "porto", ruina: "ruína", ilha: "ilha" };
  const goodName = (g: string) => WORLD.goods[g] ?? SEA.goods[g]!;
  const base = { id: "mapa", follow: false, cancel: false };
  const meet = waiting(atlas);
  if (meet) {
    const rows: [string, string][] = [["Encontro", MEETS[meet].text], ["Mochila", `${adventure.provisions ?? 0} pães`], ["Moedas", String(balanceOf(economy.money, HERO_ACCOUNT))]];
    return { ...base, title: "Na estrada", subtitle: "A viagem parou", rows, actions: MEETS[meet].choices.map(([c, label]) => ({ id: `road:${c}`, label })) };
  }
  if (atlas.trip) {
    const to = atlas.trip.to;
    const sea = !!atlas.trip.sea;
    return { ...base, title: sea ? "No mar" : "Na estrada", subtitle: to === "mar" ? "Procurando terra" : to ? `Rumo a ${placeName(atlas, to)}` : "Voltando para casa", rows: [["Faltam", `${Math.ceil(atlas.trip.left / TICKS_PER_DAY)} dia(s)`]], actions: [] };
  }
  const carried = Object.entries(atlas.cargo).map(([g, n]) => `${n} ${goodName(g)}`).join(" · ") || "nada";
  const rows: [string, string][] = [
    ["Carga", `${carried} (${loaded(atlas)} de ${cargoRoom(atlas)})`],
    ["Comida", `${adventure.provisions ?? 0} de ${foodRoom(atlas)} pães`],
    ["Moedas", String(balanceOf(economy.money, HERO_ACCOUNT))],
  ];
  const actions: { id: string; label: string }[] = [];
  const ship = atlas.ship;
  if (ship) {
    const hold = Object.entries(ship.hold).map(([g, n]) => `${n} ${goodName(g)}`).join(" · ") || "vazio";
    rows.push(["Navio", ship.route ? `${spec(ship).name} no mar com o capitão, volta no dia ${ship.route.back}` : `${spec(ship).name} · casco ${ship.hull} · mantimentos ${ship.food}`]);
    rows.push(["Porão", `${hold} (${holdUsed(ship)} de ${spec(ship).hold})`]);
    rows.push(["Tripulação", ship.crew.map((s) => `${s.name} (${s.trait}, ${"★".repeat(s.skill)})`).join(" · ") || "ninguém"]);
  }
  if (Object.keys(atlas.cargo).length || (ship && holdUsed(ship))) rows.push(["Mercado", "quanto mais se vende num lugar, menos ele paga; o preço volta com os dias"]);
  /** Destinos pelo mar a partir de onde o navio está. */
  const voyages = (here: string) => {
    if (!ship || ship.route) return;
    for (const isle of isles(atlas.seed).filter((i) => ship.found.includes(i.id) && i.id !== here)) actions.push({ id: `sail:${isle.id}`, label: `Navegar até ${isle.name} · ${sailDays(ship, isle.days)} dia(s)` });
    if (ship.found.length < SEA.isles) actions.push({ id: "sail:mar", label: `Explorar o mar · ${sailDays(ship, SEA.explore)} dia(s)` });
  };
  const isle = isleOf(atlas, atlas.at);
  if (isle && ship) {
    rows.unshift(["A ilha", `Aqui há ${goodName(isle.good)}. A ${isle.days} dia(s) do porto.`]);
    actions.push({ id: `sail:${portOf(atlas)}`, label: `Voltar ao porto · ${sailDays(ship, isle.days)} dia(s)` });
    actions.push({ id: "load:x", label: `Carregar ${goodName(isle.good)} (${SEA.buy})` });
    voyages(isle.id);
    return { ...base, title: isle.name, subtitle: "ilha", rows, actions };
  }
  if (atlas.at !== null) {
    const land = lands.find((l) => l.id === atlas.at)!;
    actions.push({ id: "go:casa", label: `Voltar para casa · ${tripDays(economy, world, land.days)} dia(s)` });
    rows.unshift(["O lugar", land.history]);
    // Dali se segue direto para outro lugar conhecido, sem passar por casa.
    for (const other of lands) {
      const known = atlas.known[other.id];
      if (!known || other.id === land.id) continue;
      const fare = known.kind === "ilha" ? ` · passagem ${WORLD.passage}` : "";
      actions.push({ id: `go:${other.id}`, label: `Seguir para ${other.name} · ${tripDays(economy, world, known.days)} dia(s)${fare}` });
    }
    const city = atlas.civ?.cities[land.id];
    if (city && !city.fallen) {
      rows.push(["Governo", `${city.ruler.name}, ${city.ruler.trait} · imposto de ${PEOPLES.traits[city.ruler.trait]} por venda${atlas.guild ? " (a guilda isenta)" : ""}`]);
      const size = city.pop < 60 ? "poucos moradores" : city.pop < 160 ? "cidade movimentada" : "cidade cheia";
      rows.push(["Povo", `${size} (${city.pop})${city.food <= 2 ? " · passando fome" : ""}${city.faith ? ` · segue ${city.faith}` : ""}`]);
      if (city.war) rows.push(["Guerra", `contra ${lands.find((l) => l.id === city.war)!.name}: pagam mais e cobram mais`]);
      if (city.food <= 2 || city.war) actions.push({ id: "aid:x", label: "Doar um pão" });
    }
    if (land.kind === "porto") {
      for (const [id, s] of Object.entries(SEA.ships)) if (!ship || s.price > spec(ship).price) actions.push({ id: `ship:${id}`, label: `Comprar ${s.name.toLowerCase()} (${s.price}) · ${s.crew} marinheiros` });
      if (ship && !ship.route) {
        for (const s of candidates(atlas, timeOfDay(world.tick).day)) actions.push({ id: `hire:${s.name}`, label: `Contratar ${s.name} (${s.trait}, ${"★".repeat(s.skill)})` });
        for (const s of ship.crew) actions.push({ id: `fire:${s.name}`, label: `Desembarcar ${s.name}` });
        actions.push({ id: "stock:x", label: `Mantimentos (+5 por ${5 * SEA.food})` });
        if (ship.hull < 100) actions.push({ id: "repair:x", label: "Consertar o casco" });
        for (const g of Object.keys(ship.hold)) actions.push({ id: `unload:${g}`, label: `Vender ${goodName(g)} do porão (${portPrice(atlas, land.id, g, timeOfDay(world.tick).day)})` });
        for (const i of isles(atlas.seed).filter((x) => ship.found.includes(x.id))) {
          if (!ship.sold.includes(i.id)) actions.push({ id: `chart:${i.id}`, label: `Vender a carta de ${i.name} (${chartValue(i)})` });
          actions.push({ id: `captain:${i.id}`, label: `Capitão: rota até ${i.name}` });
        }
        voyages(land.id);
      }
    }
    if (land.kind === "porto" && !atlas.guild) actions.push({ id: "guild:x", label: `Entrar para a guilda (${PEOPLES.guildPrice})` });
    if (land.sells) {
      actions.push({ id: `buygood:${land.sells}`, label: `Comprar ${goodName(land.sells)} (${buyPrice(atlas, land.id, land.sells)})` });
      for (const g of Object.keys(atlas.cargo)) actions.push({ id: `sellgood:${g}`, label: `Vender ${goodName(g)} (${sellPrice(atlas, land.id, g, timeOfDay(world.tick).day)})` });
      actions.push({ id: "buymap:x", label: `Comprar mapa (${WORLD.mapPrice})` });
    } else actions.push({ id: "explore:x", label: "Explorar a ruína" });
    return { ...base, title: land.name, subtitle: kinds[land.kind], rows, actions };
  }
  rows.push(["Montaria", atlas.mounts.map((m) => WORLD.mounts[m as keyof typeof WORLD.mounts].name).join(" e ") || "a pé"]);
  for (const land of lands) {
    const known = atlas.known[land.id];
    if (!known) continue;
    const days = tripDays(economy, world, known.days);
    rows.push([land.name, `${kinds[known.kind]} · ${days} dia(s) · ${known.source}, dia ${known.day}`]);
    const fare = known.kind === "ilha" ? ` · passagem ${WORLD.passage}` : "";
    actions.push({ id: `go:${land.id}`, label: `Ir a ${land.name} · ${days * 2} dias ida e volta${fare}` });
  }
  if (!actions.length) rows.push(["Destinos", "Nenhum conhecido: ouça os viajantes na estalagem."]);
  for (const [id, m] of Object.entries(WORLD.mounts)) if (!atlas.mounts.includes(id)) actions.push({ id: `mount:${id}`, label: `Comprar ${m.name.toLowerCase()} (${m.price})` });
  for (const g of Object.keys(atlas.cargo)) actions.push({ id: `sellgood:${g}`, label: `Vender ${goodName(g)} aqui (${WORLD.homePrice})` });
  return { ...base, title: "Mapa e viagens", subtitle: "Além da Vila do Cedro", rows, actions };
}
