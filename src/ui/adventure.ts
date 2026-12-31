/** Painéis da aventura: situação do herói, aviso de interação, diálogo e combate. */
import type { CombatAction } from "../sim/adventure";

export interface AdventureActions {
  interact(): void;
  choose(choice: string): void;
  fight(action: CombatAction): void;
  resume(): void;
}

export interface AdventureView {
  hp: number; maxHp: number; bandages: number; coins: number;
  mission: string | null;
  prompt: string | null;
  dialog: { speaker: string; text: string; choices: [string, string][] } | null;
  combat: { foe: string; foeHp: number; foeMax: number; log: string[]; over: string | null; canHeal: boolean; echo: boolean } | null;
}

const ACTIONS: [CombatAction, string][] = [
  ["atacar", "Atacar"], ["defender", "Defender"], ["curativo", "Curativo"], ["fugir", "Fugir"], ["eco", "Eco"],
];

export function createAdventureHud(root: HTMLElement, actions: AdventureActions) {
  const layer = document.createElement("div");
  layer.className = "aventura";
  layer.innerHTML = `
    <div class="placa situacao"><b class="vida"><i>♥</i> <span></span></b><b class="moedas"><i>●</i> <span></span></b><span class="missao"></span></div>
    <button class="placa convite" data-a="interact" hidden></button>
    <section class="placa dialogo" hidden><b></b><p></p><div></div></section>
    <section class="placa combate" hidden>
      <div class="lutadores"><b class="eu"></b><b class="ele"></b></div>
      <ul aria-live="polite"></ul>
      <p class="fim"></p>
      <div class="acoes">
        ${ACTIONS.map(([a, label], n) => `<button data-fight="${a}"><span class="tecla">${n + 1} · </span>${label}</button>`).join("")}
        <button data-a="resume">Continuar<span class="tecla"> (E)</span></button>
      </div>
    </section>`;
  root.append(layer);
  layer.addEventListener("click", (event) => {
    const button = (event.target as HTMLElement).closest("button");
    if (!button) return;
    const { a, fight, choice } = button.dataset;
    if (fight) actions.fight(fight as CombatAction);
    else if (choice) actions.choose(choice);
    else if (a === "interact") actions.interact();
    else if (a === "resume") actions.resume();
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
      root.classList.toggle("em-combate", view.combat !== null);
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
      const { combat } = view;
      get(".combate").hidden = !combat;
      if (!combat) return;
      get(".eu").textContent = `Você ${view.hp}/${view.maxHp}`;
      get(".ele").textContent = `${combat.foe} ${combat.foeHp}/${combat.foeMax}`;
      get(".combate ul").replaceChildren(
        ...combat.log.slice(-3).map((line) => Object.assign(document.createElement("li"), { textContent: line })),
      );
      get(".fim").textContent = combat.over ?? "";
      for (const button of layer.querySelectorAll<HTMLButtonElement>("[data-fight]")) {
        button.hidden = combat.over !== null || (button.dataset["fight"] === "eco" && !combat.echo);
        button.disabled = button.dataset["fight"] === "curativo" && !combat.canHeal;
      }
      get('[data-a="resume"]').hidden = combat.over === null;
    },
  };
}
