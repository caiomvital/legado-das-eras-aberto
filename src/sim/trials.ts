/**
 * As provas das ruínas. O estado fica em `realm.flags`, em inteiros não
 * negativos. Cada pedra devolve o que dizer e o que se pode fazer ali.
 */
import { ITEMS } from "../content/itens";
import { FEAST, NAMES, QUESTIONS, ruinOf, SIGNS, SOUNDS, TRIAL, VOWS, type Ruin } from "../content/ruinas";
import type { BattleAction } from "./battle";
import { gain, lose, type Realm } from "./realm";
import { nextRandom } from "./rng";

export interface TrialBody { hp: number; maxHp: number }
export interface TrialResult {
  text: string;
  /** Vida que custou. */
  cost?: number;
  /** A mata devolve o herói à entrada. */
  back?: true;
}
export interface TrialView { text: string; options: { label: string; run(): TrialResult }[] }

const key = (ruin: Ruin, part = "") => `prova:${ruin.id}${part}`;
const flag = (realm: Realm, id: string) => realm.flags[id] ?? 0;
const OPEN = "Lá no fundo, uma pedra se arrasta. A passagem está aberta.";

/** A passagem para o fundo já se abriu? */
export const trialDone = (realm: Realm, ruinId: string): boolean => {
  const ruin = ruinOf(ruinId);
  return !ruin || flag(realm, key(ruin, ":feita")) === 1;
};
const open = (realm: Realm, ruin: Ruin, text: string): TrialResult => {
  realm.flags[key(ruin, ":feita")] = 1;
  return { text: `${text} ${OPEN}` };
};
const pain = (body: TrialBody, amount: number) => Math.max(0, Math.min(body.hp - 1, amount));

const VIEWS: Record<Ruin["trial"], (realm: Realm, ruin: Ruin, stone: number, body: TrialBody) => TrialView> = {
  ouvir(realm, ruin, stone, body) {
    const order = key(ruin, ":ordem");
    if (stone === 0) {
      // Quatro notas em um número só, uma por algarismo.
      while (flag(realm, order) < 1000) realm.flags[order] = flag(realm, order) * 10 + 1 + Math.floor(nextRandom(realm.rng) * 3);
      const notes = String(flag(realm, order)).split("").map((n) => SOUNDS[Number(n) - 1]);
      return { text: `Você encosta o ouvido. A concha repete quatro sinos: ${notes.join(", ")}.`, options: [] };
    }
    if (!flag(realm, order)) return { text: "Um sino coberto de sal. Você não sabe por onde começar.", options: [] };
    return {
      text: `O sino ${SOUNDS[stone - 1]}. A água em volta espera.`,
      options: [{ label: "Tocar", run: () => {
        const notes = String(flag(realm, order)), done = flag(realm, key(ruin));
        if (Number(notes[done]) !== stone) {
          delete realm.flags[key(ruin)];
          return { text: "Não era este. A água bate nas suas pernas e tudo volta ao começo.", cost: pain(body, TRIAL.echo) };
        }
        realm.flags[key(ruin)] = done + 1;
        return done + 1 === notes.length ? open(realm, ruin, "Os quatro sinos ficam no ar, um esperando o outro.") : { text: `A água recua um pouco. ${done + 1} de ${notes.length}.` };
      } }],
    };
  },
  trilhas(realm, ruin, stone) {
    const done = flag(realm, key(ruin));
    if (stone < done) return { text: "Por aqui você já passou. As árvores ficaram onde estavam.", options: [] };
    if (stone > done) return { text: "As trilhas trocam de lugar enquanto você olha. Falta passar por uma encruzilhada antes desta.", options: [] };
    const sign = SIGNS[stone]!;
    return { text: sign.text, options: sign.options.map((label, n) => ({ label, run: () => {
      if (n !== sign.right) {
        delete realm.flags[key(ruin)];
        return { text: "Você anda, anda, e sai de novo na entrada da mata.", back: true as const };
      }
      realm.flags[key(ruin)] = done + 1;
      return done + 1 === SIGNS.length ? open(realm, ruin, "As árvores abrem passagem, como quem reconhece alguém.") : { text: "A trilha fica firme sob os pés." };
    } })) };
  },
  maos(realm, ruin, stone) {
    const took = (n: number) => key(ruin, `:mesa${n}`);
    if (stone < FEAST.length) {
      const item = FEAST[stone]!, { name } = ITEMS[item]!;
      if (flag(realm, took(stone))) {
        return { text: "O lugar vazio na mesa parece maior do que era.", options: [{ label: `Devolver ${name}`, run: () => {
          if (!lose(realm, { [item]: 1 })) return { text: "Você já não tem o que devolver." };
          delete realm.flags[took(stone)];
          return { text: "Você põe de volta. Em algum lugar, um peso sai de cima de alguma coisa." };
        } }] };
      }
      return { text: `${name}, posta num prato limpo, como se fosse para você.`, options: [{ label: "Pegar", run: () => {
        gain(realm, item);
        realm.flags[took(stone)] = 1;
        return { text: "É sua. Atrás de você, alguma coisa pesada desce um palmo." };
      } }] };
    }
    const taken = FEAST.filter((_, n) => flag(realm, took(n))).length;
    return { text: "Uma porta de ouro, sem fechadura. A placa ao lado diz: só passa quem não precisa.", options: [{ label: "Empurrar", run: () => taken
      ? { text: `Nem se mexe. ${taken === 1 ? "Falta uma coisa" : `Faltam ${taken} coisas`} nas mesas.` }
      : open(realm, ruin, "A porta cede com um dedo.") }] };
  },
  nomes(realm, ruin, stone) {
    if (stone < NAMES.length) return { text: NAMES[stone]!.text, options: [] };
    const done = flag(realm, key(ruin)), asked = key(ruin, ":pergunta");
    // A pergunta fica guardada: sair e voltar não a troca. Cada passo tira de um par diferente.
    if (!flag(realm, asked)) realm.flags[asked] = 1 + ((done * 2 + Math.floor(nextRandom(realm.rng) * 2)) % QUESTIONS.length);
    const question = QUESTIONS[flag(realm, asked) - 1]!;
    return { text: `Os pratos da balança balançam. ${question.text}`, options: NAMES.map(({ who }, n) => ({ label: who, run: () => {
      delete realm.flags[asked];
      if (n !== question.right) {
        delete realm.flags[key(ruin)];
        return { text: "O prato desce com força. Alguém ali foi esquecido. Leia as pedras e volte." };
      }
      realm.flags[key(ruin)] = done + 1;
      return done + 1 === NAMES.length ? open(realm, ruin, "Os pratos param, iguais.") : { text: `O prato sobe um pouco. ${done + 1} de ${NAMES.length}.` };
    } })) };
  },
  oferta(realm, ruin, stone, body) {
    const lit = (n: number) => key(ruin, `:fogo${n}`);
    if (flag(realm, lit(stone))) return { text: "Este já arde, sem lenha nenhuma.", options: [] };
    const cost = Math.ceil(body.maxHp * TRIAL.offering);
    return { text: `Um braseiro frio. Quando você chega perto, ele puxa o seu calor. Acender custa ${cost} de vida.`, options: [{ label: `Dar ${cost} de vida`, run: () => {
      if (body.hp <= cost) return { text: "Você não tem tanto para dar. Descanse e volte." };
      realm.flags[lit(stone)] = 1;
      const left = [0, 1, 2].filter((n) => !flag(realm, lit(n))).length;
      return { ...(left ? { text: `O fogo pega. ${left === 1 ? "Falta um" : `Faltam ${left}`}.` } : open(realm, ruin, "Os três fogos sobem juntos.")), cost };
    } }] };
  },
  jura(realm, ruin) {
    const vow = VOWS[flag(realm, VOW) - 1];
    if (vow) return { text: `Sua promessa está escrita no gelo: “${vow.label}.” Vale até a queda de quem guarda o salão.`, options: [] };
    if (trialDone(realm, ruin.id)) return { text: "O gelo da mesa está liso. Nada mais a prometer.", options: [] };
    return { text: "Uma mesa de gelo com lugar para uma mão. Ela espera uma promessa, e vai cobrar.", options: VOWS.map(({ label }, n) => ({ label, run: () => {
      realm.flags[VOW] = n + 1;
      return open(realm, ruin, "As palavras gelam no ar e ficam na mesa.");
    } })) };
  },
};

/** O que uma pedra da prova diz e oferece agora. */
export function trialView(realm: Realm, ruinId: string, stone: number, body: TrialBody): TrialView {
  const ruin = ruinOf(ruinId)!;
  const settled = trialDone(realm, ruinId) && (ruin.trial === "ouvir" && stone > 0 || ruin.trial === "trilhas" || (ruin.trial === "maos" || ruin.trial === "nomes") && stone === 3);
  if (settled) return { text: "Está quieto. A passagem já se abriu.", options: [] };
  return VIEWS[ruin.trial](realm, ruin, stone, body);
}

// ---------- jura e maldição ----------

const VOW = "jura", CURSE = "maldicao";
const BREAKS: ((action: BattleAction) => boolean)[] = [
  (a) => a.kind === "item" || (a.kind === "habilidade" && a.skill === "folego"),
  (a) => a.kind === "fugir",
  (a) => a.kind === "defender",
];

export const vowNow = (realm: Realm): string | null => VOWS[flag(realm, VOW) - 1]?.label ?? null;
export const cursedDays = (realm: Realm, day: number): number => Math.max(0, flag(realm, CURSE) - day);

/** Chamar depois de cada ação aceita na luta: quebrar a palavra traz a maldição. Devolve o aviso. */
export function keepVow(realm: Realm, action: BattleAction, day: number): string | null {
  const vow = flag(realm, VOW);
  if (!vow || !BREAKS[vow - 1]!(action)) return null;
  delete realm.flags[VOW];
  realm.flags[CURSE] = Math.floor(day) + TRIAL.curse;
  return `${VOWS[vow - 1]!.broken} O frio entra no peito e fica por ${TRIAL.curse} dias.`;
}

/** Venceu quem guarda a ruína: a magia, a peça e o fim da jura. Só paga uma vez. */
export function claimRuin(realm: Realm, ruinId: string): Ruin | null {
  const ruin = ruinOf(ruinId);
  if (!ruin || flag(realm, `magia:${ruin.magic}`)) return null;
  realm.flags[`magia:${ruin.magic}`] = 1;
  gain(realm, ruin.relic);
  if (ruin.trial === "jura") delete realm.flags[VOW];
  return ruin;
}
