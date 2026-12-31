/**
 * Som feito por código, sem arquivos: ambiente, passos, serviço e três temas
 * originais. Só começa depois do primeiro toque, como os navegadores exigem.
 */
export type SoundMode = "tudo" | "efeitos" | "nada";
export type Effect = "passo" | "botao" | "moeda" | "machado" | "martelo" | "golpe" | "dor" | "cura" | "vitoria" | "aviso";
export type Theme = "vila" | "noite" | "combate" | "longe";
const STORE = "legado:som", MODES: SoundMode[] = ["tudo", "efeitos", "nada"];
export const MODE_NAMES: Record<SoundMode, string> = { tudo: "Tudo", efeitos: "Sem música", nada: "Desligado" };

/** Notas da escala em semitons, a partir do tom; `.` é silêncio e `-` segura a nota. */
interface Song { beat: number; root: number; scale: number[]; wave: OscillatorType; melody: string[]; bass: string; gain: number }
const SONGS: Record<Theme, Song> = {
  vila: { beat: 0.27, root: 262, scale: [0, 2, 4, 7, 9, 12, 14, 16, 19], wave: "triangle", gain: 0.1, bass: "0-3-4-3-0-3-1-3-", melody: ["4-5-7-5-4-2-....", "2-4-5-4-2-1-0-..", "4-5-7-8-7-5-4-..", "5-4-2-1-0-......", "................"] },
  noite: { beat: 0.46, root: 220, scale: [0, 3, 5, 7, 10, 12, 15, 17, 19], wave: "sine", gain: 0.1, bass: "0---3---2---3---", melody: ["5---4-3-........", "3---2-0-....0-2-", "3-5-4---........", "................"] },
  combate: { beat: 0.17, root: 196, scale: [0, 2, 3, 5, 7, 8, 10, 12, 14], wave: "square", gain: 0.04, bass: "0.0.4.0.0.0.3.4.", melody: ["4.4.5.4.3.2.3.4.", "7.7.8.7.5.4.5.7.", "4.3.2.3.4.5.4.2.", "0...2...3...4..."] },
  longe: { beat: 0.34, root: 247, scale: [0, 2, 3, 7, 9, 12, 14, 15, 19], wave: "triangle", gain: 0.09, bass: "0---3---1---3---", melody: ["5-..4-3-..2-3-..", "0-2-3---........", "7-..5-4-..3-4-..", "................"] },
};

let audio: AudioContext | null = null, out: GainNode, tune: GainNode, hush: AudioBuffer, river: GainNode;
let mode: SoundMode = "tudo", theme: Theme = "vila", step = 0, line = 0, next = 0, chirp = 0;
const last: Partial<Record<Effect, number>> = {};
try {
  const kept = localStorage.getItem(STORE) as SoundMode;
  if (MODES.includes(kept)) mode = kept;
} catch {
  // Sem armazenamento, vale o padrão.
}

function open(): void {
  if (audio || mode === "nada" || typeof AudioContext === "undefined") return void audio?.resume();
  audio = new AudioContext();
  out = audio.createGain();
  out.gain.value = 0.7;
  out.connect(audio.destination);
  tune = audio.createGain();
  tune.connect(out);
  hush = audio.createBuffer(1, audio.sampleRate, audio.sampleRate);
  const data = hush.getChannelData(0);
  for (let n = 0; n < data.length; n++) data[n] = Math.random() * 2 - 1;
  // O riacho é um chiado abafado, que cresce perto da água.
  const water = audio.createBufferSource(), low = audio.createBiquadFilter();
  river = audio.createGain();
  water.buffer = hush;
  water.loop = true;
  low.type = "lowpass";
  low.frequency.value = 620;
  river.gain.value = 0;
  water.connect(low).connect(river).connect(out);
  water.start();
}

function tone(to: AudioNode, wave: OscillatorType, from: number, until: number, at: number, length: number, gain: number): void {
  const osc = audio!.createOscillator(), env = audio!.createGain();
  osc.type = wave;
  osc.frequency.setValueAtTime(from, at);
  if (until !== from) osc.frequency.exponentialRampToValueAtTime(until, at + length);
  env.gain.setValueAtTime(0.0001, at);
  env.gain.linearRampToValueAtTime(gain, at + Math.min(0.02, length / 4));
  env.gain.exponentialRampToValueAtTime(0.0001, at + length);
  osc.connect(env).connect(to);
  osc.start(at);
  osc.stop(at + length + 0.02);
}
function thud(frequency: number, at: number, length: number, gain: number): void {
  const src = audio!.createBufferSource(), band = audio!.createBiquadFilter(), env = audio!.createGain();
  src.buffer = hush;
  band.type = "bandpass";
  band.frequency.value = frequency;
  env.gain.setValueAtTime(gain, at);
  env.gain.exponentialRampToValueAtTime(0.0001, at + length);
  src.connect(band).connect(env).connect(out);
  src.start(at, Math.random() * 0.5, length + 0.02);
}

const EFFECTS: Record<Effect, (t: number) => void> = {
  passo: (t) => thud(380 + Math.random() * 160, t, 0.06, 0.16),
  botao: (t) => tone(out, "triangle", 620, 520, t, 0.06, 0.09),
  moeda: (t) => [988, 1319].forEach((f, n) => tone(out, "square", f, f, t + n * 0.07, 0.14, 0.03)),
  machado: (t) => (thud(900, t, 0.09, 0.3), tone(out, "triangle", 190, 90, t, 0.1, 0.12)),
  martelo: (t) => (tone(out, "square", 1250, 1180, t, 0.09, 0.02), thud(2400, t, 0.04, 0.12)),
  golpe: (t) => (thud(620, t, 0.12, 0.45), tone(out, "sawtooth", 240, 80, t, 0.12, 0.07)),
  dor: (t) => tone(out, "sawtooth", 170, 70, t, 0.22, 0.1),
  cura: (t) => [523, 659, 784].forEach((f, n) => tone(out, "sine", f, f, t + n * 0.08, 0.25, 0.08)),
  vitoria: (t) => [523, 659, 784, 1047].forEach((f, n) => tone(out, "triangle", f, f, t + n * 0.13, n === 3 ? 0.6 : 0.2, 0.12)),
  aviso: (t) => [660, 880].forEach((f, n) => tone(out, "sine", f, f, t + n * 0.12, 0.25, 0.08)),
};
/** Menor intervalo entre dois sons iguais, em segundos. */
const GAP: Partial<Record<Effect, number>> = { passo: 0.24, machado: 0.7, martelo: 0.6, moeda: 0.4, aviso: 2, vitoria: 4 };

export function sfx(effect: Effect): void {
  if (!audio || mode === "nada" || audio.state !== "running") return;
  const now = audio.currentTime;
  if (now - (last[effect] ?? -9) < (GAP[effect] ?? 0.04)) return;
  last[effect] = now;
  EFFECTS[effect](now);
}

export interface Mood { theme: Theme; night: boolean; /** 0 longe da água, 1 na margem. */ water: number; outdoors: boolean }
/** A cada quadro: agenda as próximas notas e os sons do lugar. */
export function playMood(mood: Mood): void {
  if (!audio || mode === "nada" || audio.state !== "running") return;
  const now = audio.currentTime;
  river.gain.setTargetAtTime(mood.outdoors ? mood.water * 0.05 : 0, now, 0.6);
  if (mood.outdoors && now > chirp) {
    // De dia os pássaros, de noite os grilos.
    if (mood.night) for (let n = 0; n < 3; n++) tone(out, "square", 4200, 4200, now + n * 0.07, 0.04, 0.006);
    else for (let n = 0, f = 1900 + Math.random() * 1300; n < 2 + Math.random() * 3; n++) tone(out, "sine", f, f * (1.1 + Math.random() * 0.3), now + n * 0.13, 0.1, 0.022);
    chirp = now + (mood.night ? 0.9 + Math.random() : 3 + Math.random() * 7);
  }
  if (mode !== "tudo") return;
  if (mood.theme !== theme) {
    theme = mood.theme;
    step = line = 0;
    next = now + 0.5;
  }
  const song = SONGS[theme];
  if (next < now) next = now + 0.05;
  while (next < now + 0.35) {
    const melody = song.melody[line % song.melody.length]!, play = (score: string, octave: number, wave: OscillatorType, gain: number) => {
      const mark = score[step]!;
      if (mark === "." || mark === "-") return;
      let held = 1;
      while (score[step + held] === "-") held++;
      const pitch = song.root * octave * 2 ** (song.scale[Number(mark)]! / 12);
      tone(tune, wave, pitch, pitch, next, song.beat * held * 1.4, gain);
    };
    play(melody, 1, song.wave, song.gain);
    play(song.bass, 0.25, "triangle", song.gain * 0.9);
    next += song.beat;
    if (++step === 16) {
      step = 0;
      line++;
    }
  }
}

export const soundMode = (): SoundMode => mode;
export function cycleSound(): SoundMode {
  mode = MODES[(MODES.indexOf(mode) + 1) % MODES.length]!;
  try {
    localStorage.setItem(STORE, mode);
  } catch {
    // Vale até fechar o jogo.
  }
  if (mode === "nada") void audio?.suspend();
  else open();
  return mode;
}
/** Para o testador: se o som saiu do lugar. */
export const soundState = () => ({ mode, state: audio?.state ?? "fechado", theme, notes: line * 16 + step });

/** Liga o som no primeiro toque e o cala com o jogo em segundo plano. */
export function startSound(): void {
  const wake = () => open();
  for (const type of ["pointerup", "keydown"]) addEventListener(type, wake, { passive: true });
  addEventListener("click", (e) => (e.target as Element).closest?.("button") && sfx("botao"), { capture: true });
  document.addEventListener("visibilitychange", () => (document.hidden ? void audio?.suspend() : mode !== "nada" && void audio?.resume()));
}
