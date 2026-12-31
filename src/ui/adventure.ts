/** Painéis da aventura: situação do herói, aviso de interação e diálogo. */
export interface AdventureActions {
  interact(): void;
  choose(choice: string): void;
}

export interface AdventureView {
  hp: number; maxHp: number; bandages: number; coins: number;
  mission: string | null;
  prompt: string | null;
  dialog: { speaker: string; text: string; choices: [string, string][] } | null;
}

export function createAdventureHud(root: HTMLElement, actions: AdventureActions) {
  const layer = document.createElement("div");
  layer.className = "aventura";
  layer.innerHTML = `
    <div class="placa situacao"><b class="vida"><i>♥</i> <span></span></b><b class="moedas"><i>●</i> <span></span></b><span class="missao"></span></div>
    <button class="placa convite" data-a="interact" hidden></button>
    <section class="placa dialogo" hidden><b></b><p></p><div></div></section>`;
  root.append(layer);
  layer.addEventListener("click", (event) => {
    const button = (event.target as HTMLElement).closest("button");
    if (!button) return;
    const { a, choice } = button.dataset;
    if (choice) actions.choose(choice);
    else if (a === "interact") actions.interact();
    button.blur();
  });

  const get = <T extends HTMLElement>(selector: string) => layer.querySelector<T>(selector)!;
  let previous = "";
  return {
    update(view: AdventureView, hidden: boolean) {
      const key = JSON.stringify([view, hidden]);
      if (key === previous) return;
      previous = key;
      layer.hidden = hidden;
      root.classList.toggle("em-dialogo", view.dialog !== null);
      get(".vida span").textContent = `${view.hp}/${view.maxHp}`;
      get(".vida").title = `Vida · ${view.bandages} curativo(s)`;
      get(".vida").classList.toggle("baixa", view.hp * 3 <= view.maxHp);
      get(".moedas span").textContent = String(view.coins);
      get(".moedas").title = "Moedas";
      get(".missao").textContent = view.mission ?? "";
      get(".missao").hidden = !view.mission;
      get(".convite").hidden = !view.prompt;
      get(".convite").textContent = view.prompt;
      const dialog = get(".dialogo");
      dialog.hidden = !view.dialog;
      if (view.dialog) {
        dialog.querySelector("b")!.textContent = view.dialog.speaker;
        dialog.querySelector("p")!.textContent = view.dialog.text;
        dialog.querySelector("div")!.replaceChildren(
          ...view.dialog.choices.map(([choice, label]) => {
            const button = document.createElement("button");
            button.dataset["choice"] = choice;
            button.textContent = label;
            return button;
          }),
        );
      }
    },
  };
}
