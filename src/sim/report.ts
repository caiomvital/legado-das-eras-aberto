/** Textos de inspeção, calculados a partir do estado. */
import { growthToday, plotFor, type Plot } from "./crops";
import { calendar } from "./life";
import { isClosed } from "./society";
import { TICKS_PER_SECOND, timeOfDay } from "./clock";
import { HERO_ACCOUNT, tradesOf } from "./economy";
import { INVESTMENT, isOperating, RETURNED, totalsOf } from "./finance";
import {
  available, blueprintOf, canDo, canStart, committed, destinationName, funds, haulCost, hasMaterials, fishScarce, huntRests, idleWorkers, incoming, isActive, lakeRests, outOfSeason, treeKey, woodlot, woodRests, isWorn, keepersOf, payerOf, priceOf, recipesOf, repairOf,
  reserved, workingCapital, plentiful, type Amounts, type Economy, type EconomyContext, type EconomyData, type End, type Recipe, type Site,
} from "./economy";
import { isStall, isTrading, lodgers } from "./travelers";
import { balanceOf, totalCoins, type Transfer } from "./money";
import { nextVisit } from "./caravan";
import type { Point } from "./grid";
import type { World } from "./world";

export interface Report {
  title: string;
  subtitle: string;
  rows: [string, string][];
}

export function amounts(data: EconomyData, list: Amounts): string {
  const parts = Object.entries(list)
    .filter(([, n]) => n > 0)
    .map(([item, n]) => `${n} ${n === 1 ? data.items[item]!.name : data.items[item]!.plural}`);
  return parts.join(", ") || "nada";
}

const percent = (done: number, seconds: number) => `${Math.floor((100 * done) / (seconds * TICKS_PER_SECOND))}%`;

const nameOf = (data: EconomyData, state: Economy, id: string) => state.names?.[id] ?? (id === HERO_ACCOUNT ? "você" : data.workers.find((w) => w.id === id)?.name ?? "a vila");

const coins = (n: number) => `${n} ${n === 1 ? "moeda" : "moedas"}`;

/** Soma as transferências por motivo: "salário 4 · frete 3". */
function byReason(entries: Transfer[]): string {
  const totals = new Map<string, number>();
  for (const t of entries) totals.set(t.reason, (totals.get(t.reason) ?? 0) + t.amount);
  return [...totals].map(([reason, n]) => `${reason} ${n}`).join(" · ") || "nada ainda";
}

/** Caixa, faturamento, resultado e capital de giro de um estabelecimento. */
function cashRows(data: EconomyData, state: Economy, account: string, day: number): [string, string][] {
  const held = committed(data, state, account);
  const { ledger } = state.money;
  const { revenue, expense, result, withdrawn } = totalsOf(state.money, account);
  const invested = ledger.filter((t) => t.to === account && t.reason === INVESTMENT).reduce((n, t) => n + t.amount, 0);
  const returned = ledger.filter((t) => t.from === account && t.reason === RETURNED).reduce((n, t) => n + t.amount, 0);
  const operating = ledger.filter(isOperating);
  const earned = byReason(operating.filter((t) => t.to === account));
  const spent = byReason(operating.filter((t) => t.from === account));
  return [
    ["Caixa disponível", coins(funds(data, state, account)) + (held ? ` (${held} ${held === 1 ? "comprometida" : "comprometidas"})` : "")],
    ["Receita", revenue ? `${revenue}: ${earned}` : "nada ainda"],
    ["Despesas", expense ? `${expense}: ${spent}` : "nada ainda"],
    ["Resultado operacional", result < 0 ? `prejuízo de ${-result}` : `lucro de ${result}`],
    ["Capital de giro", `${coins(workingCapital(data, state, account, day))} a manter`],
    ["Retiradas do dono", coins(withdrawn) + (invested ? ` · aportou ${invested}, já recebeu de volta ${returned}` : "")],
  ];
}

/** Por que não há ninguém para uma função. */
function noWorker(data: EconomyData, state: Economy, world: World, profession: string): string | null {
  const able = world.villagers.filter((v) => !v.away && canDo(data, state, v.id, profession));
  if (!able.length) return `Não há ${profession} na vila`;
  if (able.every((v) => v.period !== "trabalho")) return "Fora do horário de trabalho";
  if (!idleWorkers(data, state, world, profession).length) return `Nenhum ${profession} livre`;
  return null;
}

/** Situação de uma receita: o texto da ficha e, quando algo falta e não está a caminho, o quê. */
interface Condition { text: string; working?: boolean; lack?: string }

function recipeStatus(data: EconomyData, state: Economy, world: World, end: End, recipe: Recipe): Condition {
  const job = state.jobs.find((j) => j.kind === "produce" && j.place === end.id);
  if (job) {
    const v = world.villagers.find((p) => p.id === job.worker)!;
    if (v.activity === "esperando") return { text: "Parado: caminho bloqueado" };
    if (job.kind === "produce" && job.phase === "guardar") return { text: "Trazendo a produção" };
    return v.activity === "trabalhando" ? { text: "Produzindo", working: true } : { text: "Trabalhador a caminho" };
  }
  const capacity = data.places.find((p) => p.id === end.id)!.capacity;
  // Sem espaço para a próxima leva inteira.
  const full = Object.entries(recipe.outputs).find(
    ([item, n]) => state.stock[end.id]![item]! + incoming(data, state, end, item) + n > capacity[item]!,
  )?.[0];
  if (full) return { text: `Parado: estoque de ${data.items[full]!.plural} cheio` };
  if (outOfSeason(data, state, recipe)) return { text: `Parado: só se colhe em ${recipe.seasons!.join(" e ").toLowerCase()}` };
  if (woodRests(data, state, data.places.find((p) => p.id === end.id)!, recipe)) return { text: recipe.at === "muda" ? "Nenhum toco por plantar" : "Parado: o bosque de corte está crescendo" };
  if (huntRests(data, state, recipe)) return { text: "Parado: é defeso, ou a caça está rara" };
  if (lakeRests(data, state, recipe)) return { text: "Parado: pouco peixe, o lago precisa descansar" };
  if (recipe.plot && plotFor(state, end.id, recipe) < 0) return { text: { maduro: "Nada no ponto ainda", lavrado: "Nenhum canteiro lavrado", restolho: "Nenhum canteiro por arar", semeado: "Parado" }[recipe.plot.from] };
  const missing = Object.entries(recipe.inputs).find(([item, n]) => available(data, state, end, item) < n);
  if (missing) {
    const item = missing[0];
    const coming = incoming(data, state, end, item);
    const place = data.places.find((p) => p.id === end.id)!;
    if (!coming && place.leaves?.[item] && !plentiful({ data } as EconomyContext, state, place, item).length) return { text: `Parado: há pouco ${data.items[item]!.name}, e o pão vem primeiro`, lack: item };
    const broke = !coming && funds(data, state, end.id) < priceOf(data, item) + data.money.carrierWage;
    if (broke) return { text: `Parado: sem moedas para comprar ${data.items[item]!.name}`, lack: "moedas" };
    return coming ? { text: `Parado: falta ${data.items[item]!.name} (a caminho)` } : { text: `Parado: falta ${data.items[item]!.name}`, lack: item };
  }
  const owner = state.owners[end.id];
  if (funds(data, state, end.id) < (recipe.wage ?? 0) && !(owner && canDo(data, state, owner, recipe.profession))) return { text: "Parado: sem moedas para o salário", lack: "moedas" };
  const reason = noWorker(data, state, world, recipe.profession);
  if (reason) return { text: `Parado: ${reason.toLowerCase()}` };
  return { text: canStart(data, state, end, recipe) ? "Aguardando início" : "Parado" };
}

export interface ShopSign {
  id: string;
  /** Alguém produz ali agora. */
  working: boolean;
  /** Há quem atenda: fecha quando todos os que sabem o ofício descansam. */
  open: boolean;
  /** Material em falta, ou "moedas". */
  lack: string | null;
  /** Linha lançada agora: de onde e para onde. */
  cast?: { from: Point; to: Point };
}

/** O que se percebe de um estabelecimento sem abrir a ficha, pelas mesmas regras dela. */
export function shopSign(data: EconomyData, state: Economy, world: World, id: string): ShopSign {
  const place = data.places.find((p) => p.id === id)!;
  const recipes = recipesOf(data, place).filter((r) => isActive(data, state, world, r));
  const now = recipes.map((r) => recipeStatus(data, state, world, { kind: "place", id }, r));
  const working = now.some((c) => c.working);
  const job = state.jobs.find((j) => j.kind === "produce" && j.place === id && data.recipes.find((r) => r.id === j.recipe)!.at === "agua");
  const line = working && job ? world.villagers.find((v) => v.id === job.worker)!.errand : null;
  return {
    id,
    ...(line?.look ? { cast: { from: line.spot, to: line.look } } : {}),
    working,
    open: !isClosed(state, id) && (working || world.villagers.some((v) => !v.away && v.period !== "descanso" && recipes.some((r) => canDo(data, state, v.id, r.profession, false)))),
    // Com mais de um prato possível, só falta algo quando nenhum pode ser feito.
    lack: working || !now.every((c) => c.lack) ? null : (now[0]?.lack ?? null),
  };
}

const HUNGER = { dinheiro: "sem moedas (pobreza)", estoque: "sem pão à venda (escassez)", acesso: "sem caminho até a venda" };

/** O que o morador ganhou, gastou, comeu e faz. */
export function personReport(data: EconomyData, state: Economy, id: string): [string, string][] {
  const worker = data.workers.find((w) => w.id === id)!;
  // O dinheiro de quem governa não se vê: é o que o jogador tem de deduzir.
  if (data.government?.candidates.some((c) => c.id === id)) return [["Contas pessoais", "Não são mostradas a ninguém"]];
  const { ledger } = state.money;
  const owns = data.places.filter((p) => state.owners[p.id] === id).map((p) => p.name);
  const meals = state.meals[id]!;
  const missed = (Object.keys(HUNGER) as (keyof typeof HUNGER)[])
    .filter((k) => meals.missed[k])
    .map((k) => `${meals.missed[k]} ${HUNGER[k]}`);
  const job = state.jobs.find((j) => j.worker === id);
  const rows: [string, string][] = [
    ["Patrimônio", coins(balanceOf(state.money, id))],
    ["Profissão principal", tradesOf(data, state, id)[0] ?? "nenhuma"],
    ["Bicos", worker.aux?.join(", ") || "nenhum"],
    ["Emprego", job?.kind === "buy" ? "fazendo compras" : job ? "com serviço" : "sem serviço agora"],
  ];
  if (owns.length) rows.push(["É dono de", owns.join(", ")]);
  rows.push(
    ["Rendimentos", byReason(ledger.filter((t) => t.to === id && t.from !== null))],
    ["Despesas", byReason(ledger.filter((t) => t.from === id))],
    ["Última refeição", (meals.last ? `dia ${meals.last}` : "nenhuma ainda") + ` · ${meals.eaten} almoços, ${meals.suppers} ceias`],
  );
  if (meals.trying) rows.push(["Com fome", HUNGER[meals.trying.reason]]);
  if (missed.length) rows.push(["Almoços perdidos", missed.join(" · ")]);
  return rows;
}

export function placeReport(data: EconomyData, state: Economy, world: World, id: string): Report {
  const place = data.places.find((p) => p.id === id)!;
  const end: End = { kind: "place", id };
  // Só o que vale agora: a ferraria muda de receita quando há minério.
  const recipes = recipesOf(data, place).filter((r) => isActive(data, state, world, r));
  const stock = Object.entries(place.capacity).map(([item, capacity]) => {
    const held = reserved(data, state, end, item);
    return `${data.items[item]!.plural} ${state.stock[id]![item]}/${capacity}${held ? ` (${held} reservada)` : ""}`;
  });
  const owner = state.owners[id];
  const rows: [string, string][] = place.trade
    ? [
        ["Situação", state.caravan?.open ? `Parada aqui até as ${place.trade.until}h` : `Na estrada; volta no dia ${nextVisit(place, world.tick)}`],
        ["Compra", place.trade.buys.map((i) => `${data.items[i]!.name} por ${priceOf(data, i)}`).join(" · ")],
        ["Vende", Object.keys(place.trade.brings).map((i) => `${data.items[i]!.name} por ${priceOf(data, i) + (place.markup ?? 0)}`).join(" · ")],
        ...(state.caravan?.open ? ([["Carga", stock.join(" · ")], ["Bolsa", coins(balanceOf(state.money, id))]] as [string, string][]) : []),
      ]
    : [
        ["Proprietário", owner ? nameOf(data, state, owner) : "a vila"],
        ["Estoque", stock.join(" · ") || "não armazena materiais"],
      ];
  const stall = isStall(data.travel, id);
  if (stall) rows.splice(0, 1, ["Situação", isTrading(data.travel, state, id) ? "Parado aqui até seguir viagem" : "Foi embora"]);
  const waits = recipes.length ? undefined : recipesOf(data, place).find((r) => r.living !== undefined);
  if (waits) rows.push(["Situação", `Parada: falta ${waits.profession} morando no Vau`]);
  else if (!recipes.length && !place.trade && !stall) rows.push(["Produção", "nenhuma configurada"]);
  for (const recipe of recipes) {
    const running = state.production[id];
    const flow = !Object.keys(recipe.outputs).length ? "um canteiro por vez" : `${Object.keys(recipe.inputs).length ? amounts(data, recipe.inputs) + " → " : ""}${amounts(data, recipe.outputs)}`;
    const progress = running?.recipe === recipe.id ? ` · ${percent(running.progress, recipe.seconds)}` : "";
    rows.push(["Produção", `${recipe.name} (${flow})${progress}`]);
    const { text } = recipeStatus(data, state, world, end, recipe);
    // Com várias receitas, cada situação aparece uma vez só.
    if (!rows.some(([k, v]) => k === "Situação" && v === text)) rows.push(["Situação", text]);
  }
  const here = state.jobs.flatMap((j) => {
    if (j.kind === "produce" && j.place === id) return [`${nameOf(data, state, j.worker)} (produção)`];
    if (j.kind === "transport" && j.to.kind === "place" && j.to.id === id) return [`${nameOf(data, state, j.worker)} (trazendo)`];
    if (j.kind === "transport" && j.phase === "buscar" && j.from.kind === "place" && j.from.id === id) return [`${nameOf(data, state, j.worker)} (retirando)`];
    return [];
  });
  if (recipes.length) {
    const able = data.workers.filter((w) => state.meals[w.id] && !state.gone?.includes(w.id) && recipes.some((r) => (r.living === undefined || (w.side ?? 0) === r.living) && canDo(data, state, w.id, r.profession))).map((w) => nameOf(data, state, w.id));
    rows.push(["Funcionários", able.join(", ") || "ninguém"]);
  }
  rows.push(["Trabalhando aqui", here.join(", ") || "ninguém"]);
  const guests = state.jobs.filter((j) => j.kind === "buy" && j.place === id).map((j) => nameOf(data, state, j.worker));
  guests.push(...(state.travelers?.here ?? []).filter((t) => t.step?.place === id).map((t) => t.name));
  if (guests.length) rows.push(["Fregueses", guests.join(", ")]);
  if (state.travelers && data.travel?.inn.place === id) {
    const { inn } = data.travel;
    rows.push(["Hóspedes", `${lodgers(state)} de ${inn.bed} camas · ${coins(inn.price)} por noite`]);
    rows.push(["Fama na estrada", `${state.travelers.fame} de 10 · passaram ${state.travelers.passed}, ${state.travelers.pleased} satisfeitos`]);
  }
  const plots = state.fields?.[id];
  if (plots) {
    const n = (stage: Plot["stage"]) => plots.filter((p) => p.stage === stage).length;
    const parts: [number, string][] = [[n("maduro"), "no ponto"], [n("semeado"), "crescendo"], [n("lavrado"), n("lavrado") === 1 ? "lavrado" : "lavrados"], [n("restolho"), "em restolho"]];
    rows.push(["Plantação", `${plots.length} canteiros: ${parts.filter(([k]) => k).map(([k, what]) => `${k} ${what}`).join(" · ")}`]);
    const pace = growthToday(data, state, world);
    rows.push(["Crescimento", pace >= 1.1 ? "rápido" : pace >= 0.8 ? "bom" : pace >= 0.4 ? "lento" : "quase parado"]);
  }
  if (data.hens?.place === id && data.life) rows.push(["Galinhas", `põem ${data.hens.lay[calendar(data.life, timeOfDay(world.tick).day).season] ?? 0} por dia nesta estação`]);
  if (data.fish && recipes.some((r) => r.at === "agua")) {
    const n = state.fish ?? 0;
    rows.push(["Peixe no lago", `${n * 4 >= data.fish.full * 3 ? "muito" : fishScarce(data, state) ? "pouco: demora mais a morder" : "bastante"} (${n} de ${data.fish.full})`]);
  }
  if (recipes.some((r) => r.at === "arvore")) {
    const wood = woodlot(data, state, data.places.find((p) => p.id === id)!), trees = wood.map((w) => state.felled?.[treeKey(w)]);
    const up = trees.filter((t) => t?.day === undefined).length, young = trees.filter((t) => t?.planted !== undefined).length, stumps = trees.length - up - young;
    rows.push(["Bosque de corte", `${up} de ${trees.length} árvores em pé${young ? ` · ${young} crescendo` : ""}${stumps ? ` · ${stumps} por plantar` : ""}`]);
  }
  if (id in state.wear) {
    const { every } = data.maintenance;
    rows.push(["Ferramentas", isWorn(data, state, id) ? "gastas: produção mais lenta até chegar uma nova" : `boas (${state.wear[id]} de ${every} usos)`]);
  }
  const repair = repairOf(state, id);
  if (repair) rows.push(["Reparo pendente", `produção mais lenta · ${siteStatus(data, state, world, repair).toLowerCase()}`]);
  const sold = Object.keys(place.capacity).filter(
    (item) => priceOf(data, item) && !recipes.some((r) => item in r.inputs),
  );
  if (sold.length) rows.push(["Preços", sold.map((item) => `${data.items[item]!.name} ${priceOf(data, item)}`).join(" · ")]);
  rows.push(...cashRows(data, state, id, timeOfDay(world.tick).day));
  if (data.money.reserve?.from === id && balanceOf(state.money, data.money.escrow)) {
    rows.push(["Recompensa separada", coins(balanceOf(state.money, data.money.escrow))]);
  }
  // Com um prefeito longe, o total contaria o que ninguém relatou.
  if (!state.mayor) rows.push(["Moedas na vila toda", `${totalCoins(state.money)} (só muda com quem vem de fora)`]);
  // De quem está de passagem não há contas a mostrar.
  if (stall) return { title: place.name, subtitle: "Só até seguir viagem", rows: rows.filter(([k]) => ["Situação", "Fregueses", "Estoque", "Preços"].includes(k)) };
  // O que se quer saber primeiro fica no alto: no celular o resto pede rolagem.
  const first = ["Proprietário", "Produção", "Situação", "Caixa disponível", "Resultado operacional", "Receita", "Despesas", "Capital de giro", "Retiradas do dono"];
  const rank = ([label]: [string, string]) => (first.indexOf(label) + 1 || first.length + 1);
  rows.sort((a, b) => rank(a) - rank(b));
  return { title: place.name, subtitle: "Estabelecimento", rows };
}

/** Diz se o material vai voltar ou se falta onde guardá-lo, e como resolver. */
function payerName(data: EconomyData, account: string): string {
  if (account === HERO_ACCOUNT) return "Você";
  if (account === data.government?.treasury) return "O tesouro do povoado";
  return data.workers.find((w) => w.id === account)?.name ?? "A vila";
}

function payerText(data: EconomyData, state: Economy, account: string): string {
  const name = payerName(data, account);
  return data.government?.candidates.some((c) => c.id === account) ? name : `${name} · ${coins(balanceOf(state.money, account))}`;
}

function cancelledStatus(data: EconomyData, state: Economy, site: Site): string {
  const returning = state.jobs.some((j) => j.kind === "transport" && (j.from.id === site.id || j.to.id === site.id));
  const room = Object.entries(site.delivered).some(
    ([item, n]) =>
      n > 0 &&
      keepersOf(data, state, item).some((p) => (state.stock[p.id]![item] ?? 0) + incoming(data, state, { kind: "place", id: p.id }, item) < (p.capacity[item] ?? 0)),
  );
  if (returning || room) return "Cancelada: devolvendo o material";
  return `Cancelada: sem espaço para guardar ${amounts(data, site.delivered)}. Uma nova obra usa este material primeiro e libera o lote`;
}

function siteStatus(data: EconomyData, state: Economy, world: World, site: Site): string {
  const blueprint = blueprintOf(data, site);
  if (site.state === "pronta") return "Concluída";
  if (site.state === "cancelada") return cancelledStatus(data, state, site);
  if (site.byHand) return "Sendo erguida por quem mora aqui: chegue perto e ajude";
  if (blueprint.own) return state.home?.work?.chore === "erguer" ? "Você está erguendo" : hasMaterials(data, site) ? "Esperando você" : "Esperando você e a lenha do rancho";
  const job = state.jobs.find((j) => (j.kind === "build" && j.site === site.id) || (j.kind === "transport" && j.to.id === site.id));
  if (job && world.villagers.find((v) => v.id === job.worker)!.activity === "esperando") return "Parada: caminho bloqueado";
  const treasury = funds(data, state, payerOf(data, state, site.id));
  if (hasMaterials(data, site)) {
    if (!job && treasury < (blueprint.wage ?? 0)) return "Esperando: a vila não tem moedas para o construtor";
    if (job) return world.villagers.find((v) => v.id === job.worker)!.activity === "trabalhando" ? "Em construção" : "Construtor a caminho";
    return `Esperando: ${(noWorker(data, state, world, blueprint.profession) ?? "distribuição do serviço").toLowerCase()}`;
  }
  const [item, needed] = Object.entries(blueprint.cost).find(([i, n]) => (site.delivered[i] ?? 0) < n)!;
  const missing = needed - (site.delivered[item] ?? 0);
  const what = `Aguardando ${missing} ${missing === 1 ? data.items[item]!.name : data.items[item]!.plural}`;
  if (job) return `${what} (entrega em andamento)`;
  const sources: End[] = [
    ...data.places.map((p): End => ({ kind: "place", id: p.id })),
    ...state.sites.filter((s) => s.state === "cancelada").map((s): End => ({ kind: "site", id: s.id })),
  ];
  const stocked = sources.some((from) => available(data, state, from, item) > 0);
  if (!stocked) return `${what}: nenhuma disponível em estoque`;
  const costs = sources
    .filter((from) => available(data, state, from, item) > 0)
    .map((from) => haulCost(data, state, item, from, { kind: "site", id: site.id }))
    .map((c) => c.price + c.wage);
  if (Math.min(...costs) > treasury) return `${what}: a vila não tem moedas`;
  return `${what}: ${(noWorker(data, state, world, data.carrier) ?? "aguardando distribuição da entrega").toLowerCase()}`;
}

export function siteReport(data: EconomyData, state: Economy, world: World, id: string): Report {
  const site = state.sites.find((s) => s.id === id)!;
  const blueprint = blueprintOf(data, site);
  const delivered = Object.entries(blueprint.cost).map(
    ([item, n]) => `${data.items[item]!.plural} ${site.delivered[item] ?? 0}/${n}`,
  );
  const workers = state.jobs.flatMap((j) =>
    (j.kind === "build" && j.site === id) || (j.kind === "transport" && (j.to.id === id || j.from.id === id))
      ? [`${nameOf(data, state, j.worker)} → ${destinationName(data, state, j)}`]
      : [],
  );
  return {
    title: blueprint.name,
    subtitle: site.state === "pronta" ? "Construção" : "Obra",
    rows: [
      ...(site.resident ? [["Mora aqui", nameOf(data, state, site.resident)] as [string, string]] : []),
      ["Material entregue", delivered.join(" · ")],
      ["Construção", site.state === "pronta" ? "100%" : percent(site.progress, blueprint.seconds)],
      ["Situação", siteStatus(data, state, world, site)],
      ["Trabalhando aqui", workers.join(", ") || "ninguém"],
      ["Quem paga", payerText(data, state, payerOf(data, state, site.id))],
    ],
  };
}
