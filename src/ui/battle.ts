/** Tela da batalha de campo: mostra o estado e devolve a ação escolhida. */
import "./battle.css";
import type { Creature } from "../content/criaturas";
import { ITEMS } from "../content/itens";
import { sfx } from "./sound";
import { skillBlock, skillsOf, type Battle, type BattleAction, type BattleEvent } from "../sim/battle";
import { ARTS, SKILLS } from "../content/combate";

export interface BattleScreenOptions {
  /** Desenha a criatura em um canvas quadrado, apoiada na base. */
  portrait(creature: Creature, canvas: HTMLCanvasElement): void;
  /** Quem chama joga a ação (`act`), fecha a luta se decidida e chama `update`. */
  onAction(action: BattleAction): void;
  /** O jogador leu o resultado. */
  onEnd(): void;
}

type Menu = "principal" | "habilidades" | "itens";
interface Entry { label: string; note?: string; key?: string; run(): void; off?: boolean; title?: string; style?: string }

const STEP = 260;
const FAST_STEP = 120;
/** A repetição para sozinha abaixo desta parte da vida. */
const CAREFUL = 0.35;
const ENDINGS = { vitoria: "Vitória!", derrota: "Você desmaiou.", fuga: "Você escapou." };

const make = <K extends keyof HTMLElementTagNameMap>(tag: K, className = "", text = ""): HTMLElementTagNameMap[K] => {
  const e = document.createElement(tag);
  if (className) e.className = className;
  if (text) e.textContent = text;
  return e;
};

/** Barra com texto opcional. */
function meter(kind: string) {
  const bar = make("span", `barra ${kind}`);
  const fill = make("i");
  bar.append(fill);
  return { bar, set: (value: number, max: number) => (fill.style.width = `${Math.max(0, Math.min(100, (value / max) * 100))}%`) };
}

export function createBattle(root: HTMLElement, options: BattleScreenOptions) {
  const layer = make("section", "batalha");
  layer.hidden = true;
  layer.setAttribute("aria-label", "Batalha");
  const field = make("div", "campo");
  const foesRow = make("div", "inimigos");
  const partyRow = make("div", "grupo");
  const panel = make("div", "painel");
  const log = make("ul");
  log.setAttribute("aria-live", "polite");
  const commands = make("div", "comandos");
  field.append(foesRow, partyRow);
  panel.append(log, commands);
  layer.append(field, panel);
  root.append(layer);

  interface Card { node: HTMLElement; hp: number; max: number; set(hp: number): void; state(marks: string[]): void }
  let battle: Battle | null = null;
  let cards = new Map<string, Card>();
  let entries: Entry[] = [];
  let menu: Menu = "principal";
  let target = 0;
  let repeating = false;
  let serial = -1;
  let playing: BattleEvent[] = [];
  let timer = 0;
  let lines: string[] = [];

  const over = () => battle?.outcome ?? null;

  // ---------- figuras ----------

  function foeCard(n: number): Card {
    const foe = battle!.foes[n]!;
    const node = make("button", `inimigo ${foe.creature.size}`);
    const canvas = make("canvas");
    canvas.width = canvas.height = 128;
    options.portrait(foe.creature, canvas);
    const hp = meter("vida");
    const marks = make("small", "marcas");
    node.append(canvas, make("b", "", foe.name), hp.bar, marks);
    node.addEventListener("click", () => {
      if ((battle?.foes[n]?.hp ?? 0) <= 0) return;
      target = n;
      showTarget();
    });
    const card: Card = {
      node, hp: foe.hp, max: foe.creature.hp,
      set(value) {
        card.hp = value;
        hp.set(value, card.max);
        node.setAttribute("aria-label", `${foe.name}, vida ${value} de ${card.max}`);
        node.classList.toggle("caiu", value <= 0);
      },
      state: (list) => (marks.textContent = list.join(" · ")),
    };
    return card;
  }

  function personCard(name: string, hero: boolean): Card {
    const node = make("div", hero ? "gente heroi" : "gente");
    const title = make("b", "", name);
    const marks = make("small", "marcas");
    node.append(title);
    const card: Card = { node, hp: 0, max: 1, set: (value) => (card.hp = value), state: (list) => (marks.textContent = list.join(" · ")) };
    if (hero) {
      const count = make("span", "numero");
      const hp = meter("vida");
      node.append(count, hp.bar);
      card.set = (value) => {
        card.hp = value;
        hp.set(value, card.max);
        count.textContent = `Vida ${value}/${card.max}`;
      };
    }
    node.append(marks);
    return card;
  }

  function build(): void {
    const b = battle!;
    cards = new Map();
    b.foes.forEach((_, n) => cards.set(`criatura${n}`, foeCard(n)));
    cards.set("heroi", personCard("Você", true));
    b.allies.forEach((a, n) => cards.set(`aliado${n}`, personCard(a.name, false)));
    layout();
  }

  function layout(): void {
    const all = [...cards.entries()].sort(([a], [b]) => a.localeCompare(b));
    foesRow.replaceChildren(...all.filter(([k]) => k.startsWith("criatura")).map(([, c]) => c.node));
    partyRow.replaceChildren(cards.get("heroi")!.node, ...all.filter(([k]) => k.startsWith("aliado")).map(([, c]) => c.node));
    foesRow.dataset["n"] = String(foesRow.childElementCount);
  }

  function showTarget(): void {
    const b = battle!;
    if ((b.foes[target]?.hp ?? 0) <= 0) target = Math.max(0, b.foes.findIndex((f) => f.hp > 0));
    b.foes.forEach((_, n) => cards.get(`criatura${n}`)?.node.classList.toggle("alvo", n === target && !b.outcome));
  }

  /** Põe a tela no estado final, sem animação. */
  function settle(): void {
    const b = battle!;
    b.foes.forEach((foe, n) => {
      const card = cards.get(`criatura${n}`)!;
      card.set(foe.hp);
      card.state([foe.poison && "veneno", foe.stunned && "atordoado", foe.guarding && "protegido"].filter((m) => typeof m === "string"));
    });
    const hero = cards.get("heroi")!;
    hero.max = b.hero.maxHp;
    hero.set(b.hero.hp);
    hero.state([b.hero.invincible && "invencível", `fôlego ${b.hero.breath}/${b.hero.maxBreath}`, b.hero.poison && "veneno"].filter((m) => typeof m === "string"));
    hero.node.classList.toggle("fraco", b.hero.hp <= b.hero.maxHp * 0.3);
    lines = b.log.slice(-3);
    showLog();
    showTarget();
  }

  const showLog = () => log.replaceChildren(...lines.slice(-3).map((l) => make("li", "", l)));

  // ---------- movimento ----------

  function pulse(node: HTMLElement | undefined, name: string): void {
    if (!node) return;
    node.classList.remove(name);
    void node.offsetWidth;
    node.classList.add(name);
  }

  function show(event: BattleEvent): void {
    lines.push(event.text);
    showLog();
    pulse(cards.get(event.actor)?.node, "age");
    if (event.arrives) {
      const n = Number(event.target!.replace("criatura", ""));
      const card = foeCard(n);
      cards.set(event.target!, card);
      card.set(card.max);
      layout();
      return;
    }
    const card = event.target ? cards.get(event.target) : undefined;
    if (!card || event.amount === undefined) return;
    if (!event.heal) pulse(card.node, "apanha");
    sfx(event.heal ? "cura" : event.target?.startsWith("criatura") ? "golpe" : "dor");
    const max = event.heal ? card.max : card.hp;
    card.set(Math.max(0, Math.min(max, card.hp + (event.heal ? event.amount : -event.amount))));
    const number = make("span", `salto ${event.heal ? "cura" : event.hit ?? ""}`, `${event.heal ? "+" : ""}${event.amount}`);
    number.addEventListener("animationend", () => number.remove());
    card.node.append(number);
  }

  function next(): void {
    const event = playing.shift();
    if (event) {
      show(event);
      // Rodada cheia de golpes passa mais depressa.
      timer = window.setTimeout(next, repeating ? FAST_STEP : Math.min(STEP, 1500 / (playing.length + 1)));
      return;
    }
    timer = 0;
    settle();
    render();
    if (repeating) again();
  }

  /** Pula o que falta mostrar. */
  function skip(): void {
    if (!timer) return;
    clearTimeout(timer);
    timer = 0;
    playing.filter((e) => e.arrives).forEach(show);
    playing = [];
    settle();
  }

  // ---------- comandos ----------

  function send(action: BattleAction): void {
    skip();
    if (!battle || battle.outcome) return render();
    menu = "principal";
    options.onAction(action);
  }

  function again(): void {
    const b = battle;
    if (!b || b.outcome || b.hero.hp < b.hero.maxHp * CAREFUL) {
      repeating = false;
      return render();
    }
    showTarget();
    options.onAction({ kind: "atacar", target });
  }

  function toggleRepeat(): void {
    if (repeating) {
      repeating = false;
      return render();
    }
    skip();
    menu = "principal";
    repeating = true;
    again();
  }

  const open = (to: Menu) => () => {
    menu = to;
    render();
  };

  function list(): Entry[] {
    const b = battle!;
    if (b.outcome) return timer ? [] : [{ label: "Continuar", key: "E", style: "largo principal", run: options.onEnd }];
    if (repeating) return [{ label: "Parar", key: "R", style: "largo principal", run: toggleRepeat }];
    const back: Entry = { label: "Voltar", key: "Esc", style: "largo", run: open("principal") };
    if (menu === "habilidades") {
      return [...skillsOf(b).map((s): Entry => {
        const block = skillBlock(b, s);
        return {
          label: s.name, note: `${s.cost ? `Fôlego ${s.cost}` : "Sem custo"} · ${block ?? s.note}`, off: block !== null, title: s.note,
          run: () => send({ kind: "habilidade", skill: s.id, target }),
        };
      }), back];
    }
    if (menu === "itens") {
      const full = b.hero.hp >= b.hero.maxHp && !b.hero.poison;
      return [...b.cures.map(({ id, n }): Entry => ({
        label: `${ITEMS[id]?.name ?? id} × ${n}`, note: full ? "A vida já está cheia" : `Recupera ${ITEMS[id]?.power ?? 0} de vida`, off: full,
        run: () => send({ kind: "item", item: id }),
      })), back];
    }
    return [
      { label: "Atacar", style: "principal", run: () => send({ kind: "atacar", target }) },
      { label: "Habilidades", run: open("habilidades") },
      { label: "Itens", run: open("itens"), off: !b.cures.length, ...(!b.cures.length && { title: "Nenhuma cura na sacola" }) },
      { label: "Defender", run: () => send({ kind: "defender" }) },
      { label: "Fugir", run: () => send({ kind: "fugir" }), off: b.boss, ...(b.boss && { title: "Não dá para fugir deste adversário" }) },
      { label: "Repetir ataque", key: "R", run: toggleRepeat },
    ];
  }

  function ending(): HTMLElement {
    const b = battle!;
    const box = make("div", "resultado");
    box.append(make("b", "", ENDINGS[b.outcome!]));
    if (b.outcome === "vitoria") sfx("vitoria");
    const { reward } = b;
    if (!reward) return box;
    const drops = [...new Set([...Object.keys(reward.drops), ...Object.keys(b.stolen)])]
      .map((id) => `${ITEMS[id]?.name ?? id} × ${(reward.drops[id] ?? 0) + (b.stolen[id] ?? 0)}`);
    box.append(make("span", "", [...reward.grew.map((g) => `${ARTS[g.art].name} ${g.from} → ${g.to}`), ...drops].join(" · ")));
    if (reward.learned.length) {
      const learned = reward.learned.map((id) => SKILLS.find((s) => s.id === id)!.name);
      box.append(make("strong", "", `Aprendeu ${learned.join(", ")}!`));
    }
    return box;
  }

  function render(): void {
    if (!battle) return;
    entries = list();
    // Depois do 9 vêm as duas teclas seguintes do teclado.
    const digits = [..."1234567890-"];
    const nodes: HTMLElement[] = entries.map((entry) => {
      const button = make("button", entry.style ?? "");
      const key = entry.key ?? digits.shift() ?? "";
      entry.key = key;
      button.append(make("span", "tecla", key), make("b", "", entry.label));
      if (entry.note) button.append(make("small", "", entry.note));
      button.disabled = !!entry.off;
      if (entry.title) button.title = entry.title;
      button.addEventListener("click", () => {
        button.blur();
        entry.run();
      });
      return button;
    });
    const ended = over() && !timer;
    commands.dataset["menu"] = ended ? "fim" : menu;
    log.hidden = menu === "principal" ? !!ended && !!battle.reward : true;
    commands.replaceChildren(...(ended ? [ending()] : []), ...nodes);
  }

  window.addEventListener("keydown", (event) => {
    if (!battle || event.ctrlKey || event.metaKey || event.altKey || /^F\d/.test(event.key)) return;
    // Enquanto a luta está aberta, nenhuma tecla chega ao mapa.
    event.stopImmediatePropagation();
    // Tab e Enter seguem servindo a quem navega pelos botões.
    const onButton = document.activeElement instanceof HTMLButtonElement && layer.contains(document.activeElement);
    if (event.key === "Tab" || (onButton && (event.key === "Enter" || event.key === " "))) return;
    event.preventDefault();
    if (event.repeat) return;
    if (event.key === "ArrowLeft" || event.key === "ArrowRight") {
      const step = event.key === "ArrowLeft" ? -1 : 1;
      const { foes } = battle;
      for (let n = 1; n <= foes.length; n++) {
        const to = (target + step * n + foes.length * n) % foes.length;
        if (foes[to]!.hp <= 0) continue;
        target = to;
        break;
      }
      return showTarget();
    }
    if (over() && timer) {
      skip();
      return render();
    }
    if (repeating && event.key === "Escape") return toggleRepeat();
    const pressed = event.key === "Enter" || event.key === " " ? "E" : event.key === "Escape" ? "Esc" : event.key.toUpperCase();
    const entry = entries.find((e) => e.key === pressed);
    if (entry && !entry.off) entry.run();
  }, { capture: true });

  // Tocar no campo depois da última rodada adianta o resultado.
  field.addEventListener("click", () => {
    if (!over() || !timer) return;
    skip();
    render();
  });

  return {
    /** Chamar depois de cada `act` (e `finishBattle`); null fecha a tela. */
    update(state: Battle | null): void {
      if (!state) {
        clearTimeout(timer);
        timer = 0;
        playing = [];
        repeating = false;
        battle = null;
        layer.hidden = true;
        return;
      }
      const fresh = battle !== state;
      if (fresh) {
        clearTimeout(timer);
        timer = 0;
        playing = [];
        repeating = false;
        menu = "principal";
        target = 0;
        battle = state;
        layer.dataset["bioma"] = state.biome;
        layer.hidden = false;
        build();
        settle();
      } else if (state.serial !== serial) {
        skip();
        playing = [...state.events];
        lines = [];
        next();
      } else if (!timer) settle();
      serial = state.serial;
      render();
    },
  };
}
