/** Gravar, carregar, importar e exportar: o fluxo e o estado do painel de salvamentos. */
import { setPause, timeOfDay } from "../sim/clock";
import type { Game } from "../sim/game";
import { captureState, restoreState } from "../sim/save";
import { idbStore } from "../storage/idb";
import { createSaves, fromFile, MAX_FILE_BYTES, SLOTS, snapshotId, toFile, type Lineage, type LoadResult, type Slot, type Snapshot } from "../storage/saves";
import type { SavesView } from "./saves";

/** Segundos reais de jogo andando entre gravações automáticas. */
const AUTOSAVE_SECONDS = 60;
const SLOT_NAMES: Record<Slot, string> = { manual: "Salvamento manual", auto: "Salvamento automático" };

export interface SaveHost {
  game: Game;
  /** Nome do banco: cada cenário de teste tem o seu. */
  store: string;
  /** Partida de cenário começa pausada. */
  paused: boolean;
  hint(text: string): void;
  fighting(): boolean;
  /** Limpa o que é só da tela antes de trocar de partida. */
  resetScreen(): void;
  /** A partida trocada já está no lugar. */
  restored(): void;
  /** Nome do lugar de uma partida salva. */
  placeOf(state: Snapshot["state"]): string;
}

export function createSaveFlow(host: SaveHost) {
  const { game } = host;
  const { clock, hero } = game;
  const saves = createSaves(idbStore(host.store), game);
  const newLineage = (): Lineage => ({
    worldId: `mundo-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`, line: "principal", revision: null,
  });
  let lineage = newLineage();
  const fresh = captureState(game);
  let menu: SavesView["panel"] = null;
  /** Falso até saber o que há no banco: nada de gravar por cima antes da escolha. */
  let ready = false;
  let sinceSave = 0;
  const reason = (error: unknown) => (error instanceof Error ? error.message : "o navegador recusou a gravação");
  const when = (s: Snapshot) => {
    const { day, hour, minute } = timeOfDay(s.state.world.tick);
    const two = (n: number) => String(n).padStart(2, "0");
    return `Dia ${day} ${two(hour)}:${two(minute - (minute % 10))} · gravado em ${new Date(s.savedAt).toLocaleString("pt-BR")}`;
  };
  const KEPT_PREFIX = "anterior:";
  const stored = (slot: string) =>
    slot.startsWith(KEPT_PREFIX) ? saves.loadKept(slot.slice(KEPT_PREFIX.length)) : saves.load(slot as Slot);
  const slotList = async () => [
    ...(await Promise.all(
      SLOTS.map(async (id) => {
        const found = await saves.load(id);
        const detail = found.ok
          ? `${when(found.snapshot)}${found.recovered ? " (revisão anterior: a última falhou)" : ""}`
          : found.reason;
        return { id: id as string, label: SLOT_NAMES[id], detail, usable: found.ok, any: found.ok || found.reason !== "não há jogo salvo" };
      }),
    )),
    ...(await Promise.all(
      (await saves.kept()).map(async (s) => {
        const id = KEPT_PREFIX + snapshotId(s);
        const found = await stored(id);
        const detail = found.ok ? when(found.snapshot) : found.reason;
        return { id, label: "Partida anterior", detail, usable: found.ok, any: true };
      }),
    )),
  ];
  const showMenu = async (atStart: boolean, status = "") => {
    setPause(clock, "menu", true);
    hero.path = [];
    menu = { title: atStart ? "Há um jogo salvo" : "Salvar e carregar", slots: [], status: "Lendo…", atStart, canSave: ready && !host.fighting() };
    try {
      const slots = await slotList();
      if (menu) menu = { ...menu, slots, status };
    } catch (error) {
      if (menu) menu = { ...menu, status: `Não foi possível ler os salvamentos: ${reason(error)}`, atStart: false };
    }
  };
  const closeMenu = () => {
    menu = null;
    setPause(clock, "menu", false);
  };
  const save = async (slot: Slot) => {
    if (!ready) return;
    if (host.fighting()) return host.hint("Não dá para salvar durante uma batalha.");
    sinceSave = 0;
    try {
      await saves.save(slot, lineage);
      host.hint(slot === "manual" ? "Jogo salvo." : "Salvo automaticamente.");
      if (menu && slot === "manual") await showMenu(false, "Jogo salvo.");
    } catch (error) {
      console.error(error);
      const text = `Falha ao salvar: ${reason(error)}. O salvamento anterior foi mantido.`;
      host.hint(text);
      if (menu) menu = { ...menu, status: text };
    }
  };
  const autosave = () => {
    if (!host.fighting()) void save("auto");
  };
  const resetScreen = () => {
    host.resetScreen();
    closeMenu();
  };
  /** Troca a partida atual por uma já conferida. */
  const resumeFrom = (found: Extract<LoadResult, { ok: true }>, message: string) => {
    resetScreen();
    restoreState(game, found.snapshot.state);
    const { worldId, line, revision } = found.snapshot;
    lineage = { worldId, line, revision, known: [snapshotId(found.snapshot)] };
    ready = true;
    sinceSave = 0;
    host.restored();
    host.hint(message);
  };
  const refused = (what: string, why: string) => {
    if (menu) menu = { ...menu, status: `Não foi possível ${what}: ${why}.` };
  };
  const exportSlot = async (slot: string) => {
    try {
      const found = await stored(slot);
      if (!found.ok) return refused("exportar", found.reason);
      const link = document.createElement("a");
      link.href = URL.createObjectURL(new Blob([toFile(found.snapshot)], { type: "application/json" }));
      link.download = `legado-das-eras-dia${timeOfDay(found.snapshot.state.world.tick).day}-${found.snapshot.savedAt.slice(0, 10)}.json`;
      link.click();
      setTimeout(() => URL.revokeObjectURL(link.href), 10_000);
      if (menu) menu = { ...menu, status: "Arquivo exportado para a pasta de downloads." };
    } catch (error) {
      refused("exportar", reason(error));
    }
  };
  /** Só troca a partida em andamento; os salvamentos do navegador ficam como estão até o G. */
  const importFile = async (file: File) => {
    try {
      if (file.size > MAX_FILE_BYTES) return refused("importar", "o arquivo é grande demais");
      const found = fromFile(game, await file.text());
      if (!found.ok) return refused("importar", found.reason);
      resumeFrom(found, "Partida importada. Aperte G para guardar neste navegador.");
    } catch (error) {
      refused("importar", reason(error));
    }
  };
  const load = async (slot: string) => {
    try {
      const found = await stored(slot);
      if (!found.ok) {
        refused("carregar", found.reason);
        return false;
      }
      resumeFrom(found, found.recovered ? "A última gravação estava danificada; retomada a anterior." : "Jogo carregado.");
      return true;
    } catch (error) {
      if (menu) menu = { ...menu, status: `Não foi possível carregar: ${reason(error)}.` };
      return false;
    }
  };
  const newGame = () => {
    const atStart = menu?.atStart;
    resetScreen();
    if (!atStart) restoreState(game, fresh);
    if (host.paused) setPause(clock, "manual", true);
    lineage = newLineage();
    ready = true;
    sinceSave = 0;
    host.restored();
  };

  return {
    /** Já há partida em andamento, que pode ser gravada. */
    get ready() {
      return ready;
    },
    /** O salvamento mais recente, para "Continuar". */
    async latest(): Promise<{ id: string; label: string } | null> {
      const found = (await Promise.all(SLOTS.map(async (id) => ({ id, found: await saves.load(id) }))))
        .flatMap(({ id, found }) => (found.ok ? [{ id, snapshot: found.snapshot }] : []))
        .sort((a, b) => b.snapshot.savedAt.localeCompare(a.snapshot.savedAt))[0];
      if (!found) return null;
      const { day, hour, minute } = timeOfDay(found.snapshot.state.world.tick);
      return { id: found.id, label: `Dia ${day}, ${hour}:${String(minute).padStart(2, "0")} · ${host.placeOf(found.snapshot.state)}` };
    },
    /** Ainda lendo o que há no banco. */
    get reading() {
      return menu === null ? !ready : menu.status === "Lendo…";
    },
    get menu() {
      return menu;
    },
    showMenu,
    closeMenu,
    save,
    autosave,
    load,
    newGame,
    exportSlot,
    importFile,
    /** Conta o tempo andando e grava de tempos em tempos. */
    elapsed(seconds: number) {
      if ((sinceSave += seconds) >= AUTOSAVE_SECONDS) autosave();
    },
    /** Com algo salvo, a partida espera a escolha; sem nada, começa direto. */
    start() {
      setPause(clock, "menu", true);
      slotList()
        .then((slots) => {
          if (slots.some((s) => s.any)) return showMenu(true);
          ready = true;
          closeMenu();
        })
        .catch((error) => {
          console.error(error);
          closeMenu();
          host.hint(`Salvamento indisponível neste navegador: ${reason(error)}.`);
        });
    },
  };
}
