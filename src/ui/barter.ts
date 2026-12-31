/** Tela de troca: o que o artesão quer, o que ele dá e o que falta. Não muda o estado; só avisa a escolha. */
import "./barter.css";
import type { BarterPart, BarterState } from "../sim/barter";

export interface BarterOptions {
  /** Quem chama faz `trade` e devolve o novo estado por `update`. */
  onTrade(tradeId: string): void;
  onClose(): void;
  /** Encomendas: sem estas funções, o pedido aparece só para leitura. */
  onPromise?(orderId: string): void;
  onDeliver?(orderId: string): void;
}

const make = <K extends keyof HTMLElementTagNameMap>(tag: K, className = "", text = ""): HTMLElementTagNameMap[K] => {
  const e = document.createElement(tag);
  if (className) e.className = className;
  if (text) e.textContent = text;
  return e;
};
const days = (n: number) => (n <= 0 ? "é hoje" : n === 1 ? "falta 1 dia" : `faltam ${n} dias`);

/** Um item: nome, quantidade e, no que se dá, quanto o herói tem. */
function chip(part: BarterPart, giving: boolean): HTMLElement {
  const enough = part.have >= part.need;
  const e = make("li", giving ? (enough ? "tem" : "falta") : "vem");
  e.append(make("b", "", `${part.need} ${part.name}`));
  if (giving) e.append(make("small", "", enough ? `✓ tem ${part.have}` : `✗ tem ${part.have}`));
  else if (part.note) e.append(make("small", "", part.note));
  return e;
}

const pile = (parts: BarterPart[], giving: boolean, label: string) => {
  const list = make("ul");
  list.setAttribute("aria-label", label);
  list.append(...parts.map((p) => chip(p, giving)));
  const side = make("div", "lado");
  side.append(make("span", "rotulo", label), list);
  return side;
};

export function createBarter(root: HTMLElement, options: BarterOptions) {
  const layer = make("section", "escambo");
  layer.hidden = true;
  layer.setAttribute("role", "dialog");
  layer.setAttribute("aria-modal", "true");
  const box = make("div", "caixa");
  const head = make("header");
  const title = make("h2");
  const trust = make("span", "confianca");
  const close = make("button", "fechar", "Fechar");
  close.type = "button";
  const speech = make("p", "escambo-fala");
  speech.setAttribute("aria-live", "polite");
  const taste = make("p", "gosto");
  const list = make("div", "trocas");
  head.append(title, trust, close);
  box.append(head, speech, taste, list);
  layer.append(box);
  root.append(layer);
  let state: BarterState | null = null;
  let back: Element | null = null;

  const button = (text: string, act: () => void, off = false) => {
    const b = make("button", "fazer", text);
    b.type = "button";
    b.disabled = off;
    b.addEventListener("click", act);
    return b;
  };

  function orderCard(o: NonNullable<BarterState["order"]>): HTMLElement {
    const card = make("article", "encomenda");
    const promised = o.left !== null;
    card.append(make("h3", "", promised ? `Sua promessa: ${days(o.left!)}` : `Encomenda para ${o.days} dias`), make("p", "", o.text));
    const row = make("div", "linha");
    row.append(pile(o.want, true, "Pede"), pile(o.reward, false, "Agradece com"));
    card.append(row);
    const act = promised ? options.onDeliver : options.onPromise;
    if (act) card.append(button(promised ? "Entregar" : "Dar a palavra", () => act(o.id), promised ? !o.ready : !!o.reason));
    if (o.reason) card.append(make("small", "motivo", o.reason));
    return card;
  }

  function tradeCard(t: BarterState["trades"][number]): HTMLElement {
    const card = make("article", t.locked ? "trancada" : t.reason ? "faltando" : "pronta");
    const row = make("div", "linha");
    row.append(pile(t.give, true, "Você dá"), pile(t.get, false, "Você recebe"));
    const act = button("Trocar", () => options.onTrade(t.id), !!t.reason);
    act.dataset["troca"] = t.id;
    act.setAttribute("aria-label", `Trocar por ${t.get.map((p) => p.name).join(" e ")}`);
    card.append(row, act);
    // O que falta já está em vermelho; aqui só o que não se resolve com itens.
    if (t.locked) card.append(make("small", "motivo", t.reason ?? ""));
    return card;
  }

  function update(next: BarterState | null): void {
    const opening = !!next && state?.artisan.id !== next.artisan.id;
    const focused = (document.activeElement as HTMLElement | null)?.dataset?.["troca"];
    if (next && !state) back = document.activeElement;
    const scroll = list.scrollTop;
    const closing = !next && !!state;
    state = next;
    layer.hidden = !next;
    if (!next) {
      if (closing && back instanceof HTMLElement) back.focus();
      return;
    }
    title.textContent = `${next.artisan.name}, ${next.artisan.role}`;
    layer.setAttribute("aria-label", `Trocas com ${next.artisan.name}`);
    trust.textContent = `Confiança ${next.trust} · ${next.trustName}`;
    speech.textContent = `“${next.line}”`;
    taste.textContent = `Gosta de: ${next.artisan.taste}`;
    list.replaceChildren(...(next.order ? [orderCard(next.order)] : []), ...next.trades.map(tradeCard));
    if (!next.trades.length) list.append(make("p", "vazio", "Nada na sua sacola serve aqui ainda."));
    list.scrollTop = opening ? 0 : scroll;
    // Depois da troca o cartão é outro: o foco volta para o mesmo lugar.
    const same = focused ? list.querySelector<HTMLButtonElement>(`[data-troca="${focused}"]:not(:disabled)`) : null;
    if (same) same.focus({ preventScroll: true });
    else if (opening || focused) close.focus({ preventScroll: true });
  }

  close.addEventListener("click", () => options.onClose());
  layer.addEventListener("click", (e) => { if (e.target === layer) options.onClose(); });
  const onKey = (e: KeyboardEvent) => {
    if (!state) return;
    if (e.key === "Escape") {
      e.preventDefault();
      e.stopImmediatePropagation();
      options.onClose();
    } else if (e.key === "Tab") {
      // O foco não sai da tela aberta.
      const all = [...layer.querySelectorAll<HTMLButtonElement>("button:not(:disabled)")];
      const at = all.indexOf(document.activeElement as HTMLButtonElement);
      e.preventDefault();
      all[(at + (e.shiftKey ? -1 : 1) + all.length) % all.length]?.focus();
    }
  };
  window.addEventListener("keydown", onKey, true);

  return {
    update,
    get open() { return !!state; },
    dispose() {
      window.removeEventListener("keydown", onKey, true);
      layer.remove();
    },
  };
}
