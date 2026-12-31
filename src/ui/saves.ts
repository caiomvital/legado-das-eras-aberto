/** Botão e painel de salvar, carregar e começar de novo. */
export interface SavesActions {
  close(): void;
  save(): void;
  load(slot: string): void;
  newGame(): void;
  exportSlot(slot: string): void;
  importFile(file: File): void;
}

export interface SavesView {
  /** null: painel fechado. */
  panel: {
    title: string;
    slots: { id: string; label: string; detail: string; usable: boolean }[];
    status: string;
    /** Na abertura só há "continuar" ou "nova partida". */
    atStart: boolean;
    canSave: boolean;
  } | null;
}

export function createSavesHud(root: HTMLElement, actions: SavesActions) {
  const layer = document.createElement("div");
  layer.className = "salvar";
  layer.innerHTML = `
    <section class="placa painel" hidden role="dialog">
      <b></b>
      <div class="espacos"></div>
      <p class="estado" aria-live="polite"></p>
      <div class="rodape">
        <button data-a="save">Salvar agora<span class="tecla"> (G)</span></button>
        <button data-a="newGame">Nova partida</button>
        <button data-a="pick">Importar arquivo</button>
        <input type="file" accept=".json,application/json" hidden>
        <button data-a="close">Voltar<span class="tecla"> (Esc)</span></button>
      </div>
    </section>`;
  root.append(layer);
  layer.addEventListener("click", (event) => {
    const button = (event.target as HTMLElement).closest("button");
    if (!button) return;
    const { a, slot, exportar } = button.dataset;
    if (slot) actions.load(slot);
    else if (exportar) actions.exportSlot(exportar);
    else if (a === "pick") file.click();
    else actions[a as "save"]();
    button.blur();
  });

  const get = <T extends HTMLElement>(selector: string) => layer.querySelector<T>(selector)!;
  const file = get<HTMLInputElement>('input[type="file"]');
  file.addEventListener("change", () => {
    const chosen = file.files?.[0];
    file.value = ""; // permite escolher o mesmo arquivo outra vez
    if (chosen) actions.importFile(chosen);
  });
  let previous = "";
  return {
    update(view: SavesView, hidden: boolean) {
      const key = JSON.stringify([view, hidden]);
      if (key === previous) return;
      previous = key;
      layer.hidden = hidden;
      const { panel } = view;
      get(".painel").hidden = !panel;
      if (!panel) return;
      get(".painel > b").textContent = panel.title;
      get(".estado").textContent = panel.status;
      get(".espacos").replaceChildren(
        ...panel.slots.map((s) => {
          const row = document.createElement("div");
          const text = document.createElement("span");
          text.append(Object.assign(document.createElement("strong"), { textContent: s.label }), s.detail);
          const button = document.createElement("button");
          button.dataset["slot"] = s.id;
          button.textContent = "Carregar";
          button.disabled = !s.usable;
          const out = document.createElement("button");
          out.dataset["exportar"] = s.id;
          out.textContent = "Exportar";
          out.disabled = !s.usable;
          row.append(text, button, out);
          return row;
        }),
      );
      get('[data-a="save"]').hidden = panel.atStart;
      get<HTMLButtonElement>('[data-a="save"]').disabled = !panel.canSave;
      get('[data-a="close"]').hidden = panel.atStart;
    },
  };
}
