/**
 * Escambo: trocas, confiança, promessas e a questão da moeda. Regras puras sobre
 * `Realm`; tudo fica na sacola, no equipamento e em `flags`, só com inteiros
 * não negativos. Quem recusa devolve o motivo; null quer dizer que deu certo.
 */
import { ARTISANS, ENDINGS, LODGING, ORDERS, PROMISES, STORY, TRADES, TRUST, TRUST_NAMES, WHEEL, type Artisan, type Choice, type Ending, type Order, type StoryStep, type Trade } from "../content/escambo";
import { ITEMS, type AdventureItem } from "../content/itens";
import { BARTER_ITEMS, GEAR_LINES } from "../content/itens-escambo";
import { gain, has, lose, type Realm } from "./realm";

const PLACE = "semmoeda";
const TRUST_FLAG = `confianca:${PLACE}`;
const STORY_FLAG = `historia:${PLACE}`;
const ENDING_FLAG = `desfecho:${PLACE}`;
const RUMOR_FLAG = `rumor:${PLACE}`;
const due = (id: string) => `promessa:${PLACE}:${id}`;
const again = (id: string) => `pede_de_novo:${PLACE}:${id}`;
const side = (name: "povo" | "moeda") => `lado_${name}:${PLACE}`;

const flag = (realm: Realm, key: string) => realm.flags[key] ?? 0;
const slots = ["arma", "armadura", "amuleto"] as const;

export const barterItem = (id: string): AdventureItem | undefined => BARTER_ITEMS[id] ?? ITEMS[id];
export const itemName = (id: string) => barterItem(id)?.name ?? id;
export const artisanOf = (id: string): Artisan | undefined => ARTISANS.find((a) => a.id === id);

/** Quantos o herói tem, contando o que está vestindo. */
export const owned = (realm: Realm, item: string) => (realm.bag[item] ?? 0) + (slots.some((s) => realm.gear[s] === item) ? 1 : 0);

// ---------- confiança ----------

export const trustOf = (realm: Realm) => flag(realm, TRUST_FLAG);
export const trustName = (value: number) => TRUST_NAMES.find(([from]) => value >= from)![1];

function addTrust(realm: Realm, n: number): void {
  realm.flags[TRUST_FLAG] = Math.max(0, Math.min(TRUST.max, trustOf(realm) + n));
}

export const endingOf = (realm: Realm): Ending | null => ENDINGS[flag(realm, ENDING_FLAG) - 1] ?? null;

// ---------- trocas ----------

/** A roda: qualquer equipamento por outro do mesmo tipo e degrau. */
const spins: Trade[] = GEAR_LINES.flatMap((line) => line.steps.flatMap((item, step) =>
  GEAR_LINES.filter((other) => other !== line && other.kind === line.kind && other.steps[step]).map((other) => ({
    id: `roda:${item}:${other.steps[step]!}`, artisan: WHEEL.artisan, trust: 0, give: { [item]: 1, ...WHEEL.fee }, get: { [other.steps[step]!]: 1 },
  }))));
const byId = new Map([...TRADES, ...spins].map((t) => [t.id, t]));

const offered = (realm: Realm, t: Trade) => !t.only || t.only.includes(endingOf(realm)!);

/** O que o artesão aceita hoje, inclusive o que ainda pede mais confiança. A roda só mostra o que o herói pode girar. */
export function tradesOf(realm: Realm, artisanId: string): Trade[] {
  if (artisanId === WHEEL.artisan) return spins.filter((t) => owned(realm, Object.keys(t.give)[0]!) > 0);
  return TRADES.filter((t) => t.artisan === artisanId && offered(realm, t));
}

/** Null se a troca pode ser feita agora; senão, o motivo. */
export function canTrade(realm: Realm, tradeId: string): string | null {
  const t = byId.get(tradeId);
  if (!t || !offered(realm, t)) return "Essa troca não existe mais";
  if (trustOf(realm) < t.trust) return `Só para quem é "${trustName(t.trust)}"`;
  const missing = Object.entries(t.give).filter(([item, n]) => owned(realm, item) < n);
  if (missing.length) return `Falta ${missing.map(([item, n]) => `${n - owned(realm, item)} ${itemName(item)}`).join(", ")}`;
  return null;
}

/** Tudo ou nada. Equipamento vestido também serve, e o novo já vai para o lugar dele. */
export function trade(realm: Realm, tradeId: string): string | null {
  const reason = canTrade(realm, tradeId);
  if (reason) return reason;
  const t = byId.get(tradeId)!;
  let worn: (typeof slots)[number] | undefined;
  const cost = { ...t.give };
  for (const [item, n] of Object.entries(cost)) {
    if (has(realm, item, n)) continue;
    worn = slots.find((s) => realm.gear[s] === item)!;
    if (n > 1) cost[item] = n - 1;
    else delete cost[item];
  }
  lose(realm, cost);
  if (worn) delete realm.gear[worn];
  for (const [item, n] of Object.entries(t.get)) {
    if (worn && barterItem(item)?.kind === worn && !realm.gear[worn]) {
      realm.gear[worn] = item;
      if (n > 1) gain(realm, item, n - 1);
    } else gain(realm, item, n);
  }
  // Cada troca nova apresenta o herói à cidade; a roda, não.
  const known = `trocou:${t.id}`;
  if (t.artisan !== WHEEL.artisan && !flag(realm, known)) {
    realm.flags[known] = 1;
    addTrust(realm, TRUST.firstTrade);
  }
  return null;
}

/** Uma dica por conversa: quem quer algo, de preferência o que o herói já carrega. */
export function rumor(realm: Realm): string {
  const open = TRADES.filter((t) => offered(realm, t) && t.trust <= trustOf(realm) && !flag(realm, `trocou:${t.id}`));
  const close = open.filter((t) => Object.keys(t.give).some((item) => owned(realm, item) > 0));
  const list = close.length ? close : open;
  const turn = flag(realm, RUMOR_FLAG);
  realm.flags[RUMOR_FLAG] = turn + 1;
  if (!list.length) return "Você já trocou com a cidade inteira. Agora são os outros que perguntam a você.";
  // O passo largo evita ouvir três dicas seguidas da mesma pessoa.
  const t = list[(turn * 7) % list.length]!;
  const who = artisanOf(t.artisan)!;
  const wants = Object.keys(t.give), item = wants.find((i) => owned(realm, i) > 0) ?? wants[0]!;
  const [what] = Object.keys(t.get);
  return [
    `Ouvi ${who.name} perguntar por ${itemName(item).toLowerCase()}. Dizem que dá ${itemName(what!).toLowerCase()} em troca.`,
    `Quer ${itemName(what!).toLowerCase()}? Leve ${itemName(item).toLowerCase()} a ${who.name}. Só isso não basta, mas a conversa começa.`,
    `${who.name}, ${who.role}: ${who.taste}`,
  ][turn % 3]!;
}

// ---------- promessas ----------

/** Dias que faltam; null se não prometeu. */
export function daysLeft(realm: Realm, orderId: string, day: number): number | null {
  const at = flag(realm, due(orderId));
  return at ? at - day : null;
}

export const promises = (realm: Realm): Order[] => ORDERS.filter((o) => flag(realm, due(o.id)));

/** O pedido desta pessoa hoje: o que já foi prometido ou o que ela está pedindo. */
export const orderOf = (realm: Realm, personId: string, day: number): Order | null =>
  ORDERS.find((o) => o.who === personId && (flag(realm, due(o.id)) > 0 || day >= flag(realm, again(o.id)))) ?? null;

/** Dá a palavra: o prazo começa a contar hoje. */
export function promise(realm: Realm, orderId: string, day: number): string | null {
  const o = ORDERS.find((x) => x.id === orderId);
  if (!o) return "Ninguém pediu isso";
  if (flag(realm, due(o.id))) return "Você já deu a sua palavra";
  if (day < flag(realm, again(o.id))) return "Por enquanto ninguém pede isso";
  if (promises(realm).length >= PROMISES.open) return "Cumpra antes o que já prometeu";
  realm.flags[due(o.id)] = day + o.days;
  return null;
}

/** Entrega até o último dia do prazo, inclusive. */
export function deliver(realm: Realm, orderId: string, day: number): string | null {
  settlePromises(realm, day);
  const o = ORDERS.find((x) => x.id === orderId);
  if (!o || !flag(realm, due(o.id))) return "Não há promessa em aberto";
  if (!lose(realm, o.want)) return "Ainda falta alguma coisa";
  for (const [item, n] of Object.entries(o.reward)) gain(realm, item, n);
  delete realm.flags[due(o.id)];
  realm.flags[again(o.id)] = day + PROMISES.again;
  addTrust(realm, o.trust);
  return null;
}

/** Fecha as promessas vencidas e desce a confiança. Chamar ao virar o dia e ao entrar na cidade. */
export function settlePromises(realm: Realm, day: number): Order[] {
  const broken = promises(realm).filter((o) => flag(realm, due(o.id)) < day);
  for (const o of broken) {
    delete realm.flags[due(o.id)];
    realm.flags[again(o.id)] = day + PROMISES.hurt;
    addTrust(realm, -TRUST.broken);
  }
  return broken;
}

// ---------- hospedagem ----------

/** Paga a noite com a opção `n` de `LODGING.pay` ou com um favor. Quem chama faz o descanso e conta as horas do favor. */
export function payLodging(realm: Realm, how: number | "favor"): string | null {
  if (how === "favor") {
    const key = `favor:${PLACE}`;
    if (!flag(realm, key)) addTrust(realm, TRUST.firstFavor);
    realm.flags[key] = flag(realm, key) + 1;
    return null;
  }
  const price = LODGING.pay[how];
  if (!price) return "Isso não serve de paga";
  return lose(realm, price) ? null : "Você não tem isso na sacola";
}

/** O favor de hoje, em rodízio. */
export const favorOf = (realm: Realm) => LODGING.favors[flag(realm, `favor:${PLACE}`) % LODGING.favors.length]!;

// ---------- a questão da moeda ----------

/** A etapa em curso; null quando a assembleia já decidiu. */
export const storyStep = (realm: Realm): StoryStep | null => STORY[flag(realm, STORY_FLAG)] ?? null;

/** As respostas possíveis: as da assembleia dependem do que o herói fez antes. */
export const choicesOf = (realm: Realm): Choice[] =>
  storyStep(realm)?.choices.filter((c) => flag(realm, side("povo")) >= (c.asks?.povo ?? 0) && flag(realm, side("moeda")) >= (c.asks?.moeda ?? 0)) ?? [];

/** Responde e passa à etapa seguinte. */
export function choose(realm: Realm, choiceId: string): string | null {
  const c = choicesOf(realm).find((x) => x.id === choiceId);
  if (!c) return "Essa resposta não cabe agora";
  if (c.needs && !lose(realm, c.needs)) return `Falta ${Object.entries(c.needs).map(([item, n]) => `${n} ${itemName(item)}`).join(", ")}`;
  for (const [item, n] of Object.entries(c.gains ?? {})) gain(realm, item, n);
  for (const s of ["povo", "moeda"] as const) if (c[s]) realm.flags[side(s)] = flag(realm, side(s)) + c[s];
  if (c.trust) addTrust(realm, c.trust);
  if (c.ending) realm.flags[ENDING_FLAG] = ENDINGS.indexOf(c.ending) + 1;
  realm.flags[STORY_FLAG] = flag(realm, STORY_FLAG) + 1;
  return null;
}

// ---------- estado da tela ----------

export interface BarterPart { item: string; name: string; note: string; need: number; have: number }
export interface BarterState {
  artisan: Artisan;
  /** O que ele diz agora. */
  line: string;
  trust: number;
  trustName: string;
  /** Primeiro as que dá para fazer, por fim as que pedem mais confiança. */
  trades: { id: string; gear: boolean; give: BarterPart[]; get: BarterPart[]; reason: string | null; locked: boolean }[];
  order: { id: string; text: string; want: BarterPart[]; reward: BarterPart[]; days: number; left: number | null; ready: boolean; reason: string | null } | null;
}

/** O que o item faz, em poucas palavras. */
export function itemNote(id: string): string {
  const i = barterItem(id);
  if (!i) return "";
  if (i.kind === "arma") return `Dano +${i.power}`;
  if (i.kind === "armadura") return `Defesa +${i.power}`;
  if (i.kind === "cura") return `Cura ${i.power}`;
  if (i.effect === "sorte") return `Achados +${i.power}%`;
  if (i.effect === "agilidade") return `Agilidade +${i.power}`;
  if (i.effect === "encontros") return "Menos encontros";
  return "";
}

export function barterState(realm: Realm, artisanId: string, day: number, said?: string): BarterState | null {
  const artisan = artisanOf(artisanId);
  if (!artisan) return null;
  const parts = (pile: Record<string, number>): BarterPart[] =>
    Object.entries(pile).map(([item, need]) => ({ item, name: itemName(item), note: itemNote(item), need, have: owned(realm, item) }));
  const trust = trustOf(realm);
  const trades = tradesOf(realm, artisanId).map((t) => ({
    id: t.id, gear: Object.keys(t.get).some((i) => slots.includes(barterItem(i)?.kind as "arma")),
    give: parts(t.give), get: parts(t.get), reason: canTrade(realm, t.id), locked: trust < t.trust,
  }));
  const rank = (t: (typeof trades)[number]) => (t.locked ? 2 : t.reason ? 1 : 0);
  const o = orderOf(realm, artisanId, day);
  const left = o && daysLeft(realm, o.id, day);
  return {
    artisan, line: said ?? artisan.hello, trust, trustName: trustName(trust),
    trades: trades.sort((x, y) => rank(x) - rank(y)),
    order: o && {
      id: o.id, text: o.text, want: parts(o.want), reward: parts(o.reward), days: o.days, left, ready: Object.entries(o.want).every(([i, n]) => has(realm, i, n)),
      reason: left === null && promises(realm).length >= PROMISES.open ? "Cumpra antes o que já prometeu" : null,
    },
  };
}
