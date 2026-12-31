/**
 * Espaços de salvamento com revisão anterior, versão e verificação.
 * O banco em si vem de fora (SlotStore), para testar sem navegador.
 */
import type { Game } from "../sim/game";
import { captureState, validateState, type SaveState } from "../sim/save";

/** Mudar o formato muda SCHEMA; mudar mapa ou regras de forma incompatível muda RULES. */
export const SCHEMA = 28;
export const RULES = "c21-organizacoes-e-reino";

export type Slot = "manual" | "auto";
export const SLOTS: Slot[] = ["manual", "auto"];

export interface Snapshot {
  schema: number;
  rules: string;
  worldId: string;
  line: string;
  revision: number;
  parentRevision: number | null;
  /** Só para exibir; nunca decide qual revisão vale. */
  savedAt: string;
  checksum: string;
  state: SaveState;
}

/** Revisões da mais nova para a mais antiga. */
export interface SlotRecord { revisions: Snapshot[] }

export interface SlotStore {
  read(key: string): Promise<SlotRecord | undefined>;
  /** Precisa ser atômico: ou grava tudo ou nada. */
  write(key: string, record: SlotRecord): Promise<void>;
  /** Executa sem que outra aba grave no meio, quando o navegador permite. */
  exclusive?<T>(task: () => Promise<T>): Promise<T>;
}

/** Identidade da linha em andamento. */
export interface Lineage {
  worldId: string;
  line: string;
  /** Última revisão que chegou a ser gravada. */
  revision: number | null;
  /** Gravações das quais a partida em andamento descende. */
  known?: string[];
}

/** Identifica uma gravação específica, mesmo que o número de revisão se repita. */
export const snapshotId = (s: Snapshot) => [s.worldId, s.line, s.revision, s.savedAt, s.checksum].join("|");

/** Partidas que um espaço deixaria de guardar; ficam aqui para poder voltar. */
const KEPT = "anteriores";
/** Limite por mundo. Nenhum mundo é removido por causa de outro. */
const KEPT_PER_WORLD = 3;

/** FNV-1a do estado, para perceber gravação truncada ou alterada. */
export function checksum(state: unknown): string {
  const text = JSON.stringify(state);
  let hash = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) hash = Math.imul(hash ^ text.charCodeAt(i), 0x01000193);
  return (hash >>> 0).toString(16);
}

type Check = { ok: true; snapshot: Snapshot } | { ok: false; reason: string; incompatible: boolean };

export function checkSnapshot(game: Game, snapshot: Snapshot): Check {
  const bad = (reason: string, incompatible = false): Check => ({ ok: false, reason, incompatible });
  try {
    if (!snapshot || typeof snapshot !== "object") return bad("dados ilegíveis");
    if (snapshot.schema !== SCHEMA || snapshot.rules !== RULES) {
      return bad("feito em outra versão do jogo; não abre mais nesta", true);
    }
    const { worldId, line, revision, savedAt, state } = snapshot;
    const complete =
      typeof worldId === "string" && typeof line === "string" && typeof savedAt === "string" &&
      Number.isInteger(revision) && typeof snapshot.checksum === "string" && !!state && typeof state === "object";
    if (!complete) return bad("dados incompletos");
    if (snapshot.checksum !== checksum(state)) return bad("arquivo danificado");
    const error = validateState(game, state);
    return error ? bad(error) : { ok: true, snapshot };
  } catch {
    return bad("dados ilegíveis");
  }
}

export type LoadResult =
  | { ok: true; snapshot: Snapshot; recovered: boolean }
  | { ok: false; reason: string };

/** Marca que identifica um arquivo exportado por este jogo. */
const FILE_FORMAT = "legado-das-eras";
/** Muito acima de uma partida real; evita ler um arquivo enorme por engano. */
export const MAX_FILE_BYTES = 20_000_000;

export const toFile = (snapshot: Snapshot): string => JSON.stringify({ format: FILE_FORMAT, snapshot });

/** Confere um arquivo importado com as mesmas regras de um salvamento local. */
export function fromFile(game: Game, text: string): LoadResult {
  let data: { format?: unknown; snapshot?: Snapshot };
  try {
    data = JSON.parse(text);
  } catch {
    return { ok: false, reason: "o arquivo não é um salvamento (texto ilegível)" };
  }
  if (data?.format !== FILE_FORMAT || !data.snapshot) return { ok: false, reason: "o arquivo não é um salvamento deste jogo" };
  const check = checkSnapshot(game, data.snapshot);
  return check.ok ? { ok: true, snapshot: check.snapshot, recovered: false } : { ok: false, reason: check.reason };
}

export function createSaves(store: SlotStore, game: Game, now: () => Date = () => new Date()) {
  // Uma gravação por vez, para duas não lerem a mesma revisão anterior.
  let queue: Promise<unknown> = Promise.resolve();

  const revisionsOf = async (key: string) => (await store.read(key))?.revisions ?? [];

  const pick = (revisions: Snapshot[]): LoadResult => {
    let reason = "não há jogo salvo";
    for (const [index, snapshot] of revisions.entries()) {
      const check = checkSnapshot(game, snapshot);
      if (check.ok) return { ok: true, snapshot: check.snapshot, recovered: index > 0 };
      if (index === 0) reason = check.reason;
    }
    return { ok: false, reason };
  };

  const load = async (slot: Slot): Promise<LoadResult> => pick(await revisionsOf(slot));

  /** Partidas preservadas ao trocar de mundo, importar ou usar outra aba. */
  const kept = () => revisionsOf(KEPT);
  const loadKept = async (id: string): Promise<LoadResult> =>
    pick((await kept()).filter((s) => snapshotId(s) === id));

  /** Junta ao que já existe no espaço, sem repetir o mesmo conteúdo. */
  const setAside = async (key: string, snapshots: Snapshot[], limit: (list: Snapshot[]) => Snapshot[]) => {
    const old = await revisionsOf(key);
    const fresh = snapshots.filter((s) => !old.some((o) => o?.checksum === s?.checksum && o?.worldId === s?.worldId));
    if (fresh.length) await store.write(key, { revisions: limit([...fresh, ...old]) });
  };
  const perWorld = (list: Snapshot[]) =>
    list.filter((s, i) => list.slice(0, i).filter((o) => o.worldId === s.worldId).length < KEPT_PER_WORLD);

  const write = async (slot: Slot, lineage: Lineage, state: SaveState, savedAt: string): Promise<Snapshot> => {
    const old = await revisionsOf(slot);
    const checked = old.map((snapshot) => ({ snapshot, check: checkSnapshot(game, snapshot) }));
    // O que não pode ser lido é guardado à parte, não descartado.
    const foreign = checked.filter(({ check }) => !check.ok && check.incompatible).map((c) => c.snapshot);
    const broken = checked.filter(({ check }) => !check.ok && !check.incompatible).map((c) => c.snapshot);
    if (foreign.length) await setAside(`${slot}:outra-versao`, foreign, (l) => l);
    if (broken.length) await setAside(`${slot}:recusados`, broken, (l) => l.slice(0, 3));

    const head = checked.find(({ check }) => check.ok);
    let previous = head?.snapshot;
    if (head?.check.ok && previous) {
      const current = head.check.snapshot;
      // O automático nunca passa por cima de uma partida da qual esta não descende.
      const replaced =
        slot === "auto" ? !lineage.known?.includes(snapshotId(current)) : previous.worldId !== lineage.worldId;
      if (replaced) {
        // Se não der para preservar, a gravação falha e nada é substituído.
        await setAside(KEPT, [previous], perWorld);
        previous = undefined;
      }
    }
    // O pai é a última revisão que de fato foi gravada.
    const revision = (lineage.revision ?? 0) + 1;
    const snapshot: Snapshot = {
      schema: SCHEMA, rules: RULES, worldId: lineage.worldId, line: lineage.line,
      revision, parentRevision: lineage.revision, savedAt, checksum: checksum(state), state,
    };
    await store.write(slot, { revisions: previous ? [snapshot, previous] : [snapshot] });
    lineage.revision = revision;
    (lineage.known ??= []).push(snapshotId(snapshot));
    return snapshot;
  };

  /** Grava o estado atual. A captura é feita já na chamada, antes de qualquer espera. */
  const save = (slot: Slot, lineage: Lineage): Promise<Snapshot> => {
    const state = captureState(game);
    const savedAt = now().toISOString();
    // Um estado que não poderia ser reaberto nunca substitui uma gravação boa.
    const error = validateState(game, state);
    if (error) return Promise.reject(new Error(`o estado do jogo está inconsistente (${error})`));
    const task = () => write(slot, lineage, state, savedAt);
    const done = queue.then(() => (store.exclusive ? store.exclusive(task) : task()));
    queue = done.catch(() => {});
    return done;
  };

  return { load, save, kept, loadKept };
}
