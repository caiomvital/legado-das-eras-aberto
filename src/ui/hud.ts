import { iconStyle } from "../view/pixel/icones";
import type { Person } from "../content/moradores";
import { type Speed } from "../sim/clock";
import { FEW_ACTIONS } from "./brief";

export interface HudActions {
  zoomIn(): void;
  zoomOut(): void;
  zoomReset(): void;
  recenter(): void;
  minimap(): void;
  togglePause(): void;
  /** Passa à próxima velocidade e volta a 1x depois da última. */
  nextSpeed(): void;
  open(): void;
  select(id: string | null): void;
  contemplate(): void;
  build(): void;
  cancelSite(): void;
  diary(): void;
  self(): void;
  /** Abre o mapa-múndi. */
  worldMap(): void;
  /** Botão próprio da ficha aberta. */
  act(id: string): void;
  /** Desenha o rosto de alguém; false se o desenho ainda não carregou. */
  portrait(id: string, canvas: HTMLCanvasElement): boolean;
  exitMode(): void;
  fullscreen(): void;
  sound(): void;
}

export interface HudState {
  /** Região em que está quem a câmera acompanha. */
  place: string;
  /** Quem ainda não chegou e não aparece na lista. */
  absent: string[];
  names?: Record<string, string>;
  /** Cartas ainda não lidas. */
  unread: number;
  day: number;
  hour: number;
  minute: number;
  paused: boolean;
  speed: Speed;
  zoom: number;
  card: { id: string; title: string; subtitle: string; rows: [string, string][]; follow: boolean; cancel: boolean; brief?: string[]; /** De quem é o retrato. */ face?: string; bars?: [label: string, percent: number][]; actions?: { id: string; label: string; icon?: string }[] } | null;
  /** Modo de construção: instrução e motivo de recusa do lote. */
  building: { text: string; error: string | null } | null;
  contemplating: boolean;
}

const item = (action: string, icon: string, label: string, key: string, kind = "") =>
  `<button data-a="${action}" class="${kind}" title="${label}${key ? ` (${key})` : ""}"><i>${icon}</i>${label}<small></small></button>`;

const two = (n: number) => String(n).padStart(2, "0");

/** HUD em pixels CSS: não muda de tamanho com o zoom da câmera. */
export function createHud(root: HTMLElement, people: (Person & { color: string })[], actions: HudActions) {
  root.innerHTML = `
    <div class="hud">
      <div class="placa relogio">
        <span class="titulo">Vila do Cedro</span>
        <span class="hora"></span>
        <button data-a="togglePause" class="pausa" title="Pausar ou continuar (P)" aria-label="Pausar ou continuar"></button>
        <button data-a="nextSpeed" class="ritmo" title="Velocidade do tempo (teclas 1 2 4 8 6)" aria-label="Velocidade do tempo"></button>
      </div>
      <div class="placa obra" hidden><b></b><span></span><button data-a="exitMode" class="so-toque">Cancelar</button></div>
      <section class="placa ficha" hidden>
        <button data-a="fechar" class="fechar" title="Fechar (Esc)" aria-label="Fechar">✕</button>
        <canvas class="retrato" width="44" height="44" hidden></canvas>
        <b class="nome"></b> <span class="funcao"></span>
        <div class="barras"></div>
        <dl class="linhas"></dl>
        <div class="acoes"></div>
        <div class="extras">
          <button data-a="contemplate" title="Esconde a interface e acompanha (C)">Contemplar<span class="tecla"> (C)</span></button>
          <button data-a="cancelSite">Cancelar obra</button>
          <button data-a="more" class="mais" aria-expanded="false">Ver mais</button>
        </div>
      </section>
      <div class="botoes">
        <button data-a="worldMap" title="Mapa do mundo (M)"><i>⚑</i>Mapa</button>
        <button data-a="menu" class="abre-menu" title="Menu (Esc)" aria-expanded="false"><i>☰</i>Menu</button>
      </div>
      <section class="placa menu" hidden aria-label="Menu">
        <div class="itens">
          ${item("self", "☺", "Você", "K")}
          ${item("diary", "✉", "Diário", "J", "diario")}
          ${item("lista", "☷", "Moradores", "", "lista")}
          ${item("build", "⚒", "Construir", "B")}
          ${item("open", "▤", "Salvar", "")}
          ${item("minimap", "◈", "Minimapa", "N")}
          ${item("fullscreen", "⛶", "Tela cheia", "", "so-toque")}
          ${item("sound", "♪", "Som", "")}
          ${item("help", "?", "Teclas", "", "so-mouse")}
        </div>
        <div class="camera" role="group" aria-label="Câmera">
          <button data-a="recenter" title="Centralizar (Espaço)" aria-label="Centralizar">◎</button>
          <button data-a="zoomOut" title="Afastar" aria-label="Afastar">−</button>
          <button data-a="zoomReset" title="Zoom padrão" aria-label="Zoom padrão" class="zoom"></button>
          <button data-a="zoomIn" title="Aproximar" aria-label="Aproximar">+</button>
        </div>
        <div class="ajuda" hidden><b>WASD</b> ou <b>clique</b> andar · <b>E</b> interagir · <b>arraste</b> câmera · <b>roda</b> zoom · <b>P</b> pausa · <b>1 2 4 8 6</b> velocidade · <b>G</b> salvar</div>
        <a class="codigo" href="https://github.com/caiomvital/legado-das-eras-aberto" target="_blank" rel="noopener">Código-fonte (AGPL-3.0)</a>
        <nav class="moradores" aria-label="Moradores" hidden>
          ${people.map((p) => `<button data-id="${p.id}" style="--cor:${p.color}"><i></i>${p.name} <small>${p.role}</small></button>`).join("")}
        </nav>
      </section>
    </div>
    <button class="placa sair" data-a="exitMode" hidden>Voltar</button>
    <div class="dica" aria-live="polite"></div>`;

  /** A ficha aberta mostra tudo, e não só o essencial. */
  let expanded = false;
  let previous = "";
  const menu = root.querySelector<HTMLElement>(".menu")!;
  const list = root.querySelector<HTMLElement>(".moradores")!;
  const help = root.querySelector<HTMLElement>(".ajuda")!;
  const openMenu = (open: boolean) => {
    menu.hidden = !open;
    list.hidden = help.hidden = true;
    root.classList.toggle("com-menu", open);
    root.querySelector(".abre-menu")!.setAttribute("aria-expanded", String(open));
  };
  for (const button of root.querySelectorAll<HTMLButtonElement>("button")) {
    button.addEventListener("click", () => {
      const { a, id } = button.dataset;
      button.blur(); // Espaço deve recentralizar, não repetir o último botão.
      if (a === "menu") return openMenu(!!menu.hidden);
      if (a === "lista" || a === "help") {
        const [show, other] = a === "lista" ? [list, help] : [help, list];
        show.hidden = !show.hidden;
        other.hidden = true;
        return;
      }
      if (a === "more") {
        expanded = !expanded;
        previous = "";
        return;
      }
      // A câmera se ajusta com o menu aberto; o resto o fecha.
      if (menu.contains(button) && !button.closest(".camera")) openMenu(false);
      if (id) actions.select(id);
      else if (a === "fechar") actions.select(null);
      else actions[a as "recenter"]();
    });
  }
  document.querySelector("#cena")?.addEventListener("pointerdown", () => openMenu(false));

  const get = <T extends HTMLElement>(selector: string) => root.querySelector<T>(selector)!;
  get(".acoes").addEventListener("click", (event) => {
    const button = (event.target as HTMLElement).closest<HTMLButtonElement>("[data-act]");
    if (button) actions.act(button.dataset["act"]!);
  });
  const panel = get(".hud");
  const card = get(".ficha");
  const hint = get(".dica");
  let shownActions = "";
  let hintTimer = 0;
  let contemplated = false;
  /** O aviso fica abaixo do quadro de vida e missão, que cresce quando a missão ocupa duas linhas. */
  let watching = false;
  const placeHint = () => {
    // O quadro é da parte de aventura, montada depois desta; pode mudar com um aviso já na tela.
    const status = root.querySelector(".situacao");
    if (!status) return;
    if (!watching) new ResizeObserver(() => hint.classList.contains("visivel") && placeHint()).observe(status);
    watching = true;
    hint.style.top = "";
    const box = status.getBoundingClientRect(), own = hint.getBoundingClientRect();
    if (box.height && own.right > box.left && own.top < box.bottom + 6) hint.style.top = `${Math.ceil(box.bottom + 6)}px`;
  };
  let shownCard = "";
  let shownFace = "", shownBars = "";

  return {
    /** Fecha o menu; diz se ele estava aberto. */
    closeMenu() {
      const open = !menu.hidden;
      openMenu(false);
      return open;
    },
    openMenu: () => openMenu(true),
    /** Aviso temporário, usado quando a interface está oculta. */
    hint(text: string) {
      hint.textContent = text;
      hint.classList.add("visivel");
      placeHint();
      clearTimeout(hintTimer);
      hintTimer = window.setTimeout(() => hint.classList.remove("visivel"), 3500);
    },
    update(state: HudState) {
      if (!state.card) shownCard = "";
      const key = JSON.stringify(state);
      if (key === previous) return;
      previous = key;
      panel.hidden = state.contemplating;
      get(".sair").hidden = !state.contemplating;
      // Em "Cidade: bairro" basta o bairro; o nome inteiro fica na dica.
      get(".titulo").textContent = state.place.split(": ").pop()!;
      get(".titulo").title = state.place;
      if (state.contemplating || state.building) openMenu(false);
      const diary = get(".diario");
      diary.querySelector("small")!.textContent = state.unread ? String(state.unread) : "";
      diary.classList.toggle("nova", state.unread > 0);
      get(".abre-menu").classList.toggle("nova", state.unread > 0);
      root.classList.toggle("construindo", state.building !== null);
      root.classList.toggle("com-ficha", state.card !== null);
      // Só ao sair da contemplação: os demais avisos somem sozinhos, no tempo deles.
      if (contemplated && !state.contemplating) hint.classList.remove("visivel");
      contemplated = state.contemplating;
      get(".hora").textContent = `Dia ${state.day} · ${two(state.hour)}:${two(state.minute - (state.minute % 10))}`;
      get(".pausa").textContent = state.paused ? "▶" : "❚❚";
      get(".pausa").setAttribute("aria-pressed", String(state.paused));
      get(".ritmo").textContent = `${state.speed}x`;
      get(".ritmo").setAttribute("aria-pressed", String(state.speed > 1));
      get(".zoom").textContent = `${state.zoom.toFixed(1).replace(".", ",")}x`;
      for (const b of root.querySelectorAll<HTMLButtonElement>("[data-id]")) {
        b.setAttribute("aria-pressed", String(b.dataset["id"] === state.card?.id));
        b.hidden = state.absent.includes(b.dataset["id"]!);
        const renamed = state.names?.[b.dataset["id"]!];
        // O primeiro texto do botão é o nome.
        const label = b.childNodes[1];
        if (renamed && label && label.textContent !== `${renamed} `) label.textContent = `${renamed} `;
      }
      card.hidden = !state.card;
      if (state.card) {
        if (state.card.id !== shownCard) {
          shownCard = state.card.id;
          expanded = false;
          card.scrollTop = 0;
        }
        const { brief } = state.card;
        const allActions = state.card.actions ?? [];
        const few = brief !== undefined && allActions.length > FEW_ACTIONS && !allActions.some((a) => a.icon);
        const rows = brief && !expanded ? state.card.rows.filter(([label]) => brief.includes(label)) : state.card.rows;
        const shown = few && !expanded ? allActions.slice(0, FEW_ACTIONS) : allActions;
        const more = get(".mais");
        more.hidden = !brief || (!expanded && rows.length === state.card.rows.length && !few);
        more.textContent = expanded ? "Ver menos" : "Ver mais";
        more.setAttribute("aria-expanded", String(expanded));
        get(".nome").textContent = state.card.title;
        get(".funcao").textContent = state.card.subtitle === state.card.title ? "" : state.card.subtitle;
        const { face = "", bars = [] } = state.card;
        const canvas = get<HTMLCanvasElement>(".retrato");
        if (face !== shownFace) {
          canvas.getContext("2d")!.clearRect(0, 0, canvas.width, canvas.height);
          shownFace = face && actions.portrait(face, canvas) ? face : "";
        }
        canvas.hidden = !shownFace;
        const barsKey = JSON.stringify(bars);
        if (barsKey !== shownBars) {
          shownBars = barsKey;
          get(".barras").replaceChildren(...bars.map(([label, percent]) => {
            const line = document.createElement("div"), fill = document.createElement("i");
            line.className = percent < 30 ? "barra baixa" : "barra";
            line.title = `${label}: ${percent}%`;
            fill.style.width = `${Math.max(0, Math.min(100, percent))}%`;
            line.append(label, document.createElement("span"));
            line.lastElementChild!.append(fill);
            return line;
          }));
        }
        get(".linhas").replaceChildren(
          ...rows.flatMap(([label, value]) => {
            const term = document.createElement("dt");
            const text = document.createElement("dd");
            term.textContent = label;
            text.textContent = value;
            return [term, text];
          }),
        );
        get('[data-a="contemplate"]').hidden = !state.card.follow || (!!brief && !expanded);
        get('[data-a="cancelSite"]').hidden = !state.card.cancel;
        // Só recria os botões quando mudam; recriar a cada minuto do relógio perdia cliques.
        const actionsKey = JSON.stringify(shown);
        if (actionsKey !== shownActions) {
          shownActions = actionsKey;
          get(".acoes").replaceChildren(
            ...shown.map(({ id, label, icon }) => {
              const button = document.createElement("button");
              button.dataset["act"] = id;
              button.textContent = label;
              if (icon) {
                button.dataset["icon"] = icon;
                const art = document.createElement("i");
                art.style.cssText = iconStyle(icon);
                button.prepend(art);
              }
              return button;
            }),
          );
        }
      }
      const banner = get(".obra");
      banner.hidden = !state.building;
      if (state.building) {
        banner.querySelector("b")!.textContent = state.building.text;
        const reason = banner.querySelector("span")!;
        const confirm = document.body.classList.contains("toque") ? "toque de novo para confirmar" : "clique para confirmar";
        reason.textContent = state.building.error ?? `Lote válido: ${confirm}`;
        reason.className = state.building.error ? "recusa" : "aceite";
      }
    },
  };
}
