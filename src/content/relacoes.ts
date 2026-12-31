/** Gostos e disposição de cada morador. Valores provisórios. */
import { FAMILIES } from "./colonos";
import type { SocialRules } from "../sim/social";
import { LIFE } from "./vida";

const GIFTS = ["pao", "ceia", "ferramenta"];

export const SOCIAL: SocialRules = {
  reach: 1.8,
  talkTrust: 4,
  gifts: GIFTS,
  friend: 30,
  dating: 55,
  marriage: 85,
  /** Dias de namoro antes de um pedido. */
  courtship: 7,
  /** `open`: aceita namorar; há quem nunca queira. */
  tastes: {
    bento: { likes: "ceia", dislikes: "ferramenta", open: true },
    dora: { likes: "ceia", dislikes: "pao", open: true },
    rosa: { likes: "ferramenta", dislikes: "pao", open: false },
    tome: { likes: "ceia", dislikes: "ferramenta", open: false },
    lia: { likes: "ferramenta", dislikes: "ceia", open: true },
    nilo: { likes: "pao", dislikes: "ferramenta", open: true },
    marta: { likes: "ceia", dislikes: "pao", open: true },
    olivia: { likes: "ferramenta", dislikes: "ceia", open: true },
    ivo: { likes: "ceia", dislikes: "ferramenta", open: true },
    gilda: { likes: "pao", dislikes: "ceia", open: true },
    selma: { likes: "ferramenta", dislikes: "pao", open: true },
    lauro: { likes: "ceia", dislikes: "ferramenta", open: true },
    otilia: { likes: "pao", dislikes: "ceia", open: false },
    braulio: { likes: "ceia", dislikes: "pao", open: false },
    dirce: { likes: "ferramenta", dislikes: "ceia", open: true },
    zeca: { likes: "pao", dislikes: "ferramenta", open: true },
    iara: { likes: "pao", dislikes: "ceia", open: true },
    ...Object.fromEntries(LIFE.youths.map((id, n) => [id, { likes: GIFTS[n % 3]!, dislikes: GIFTS[(n + 1) % 3]!, open: n % 4 !== 3 }])),
    davi: { likes: "ceia", dislikes: "pao", open: true },
    ...Object.fromEntries(FAMILIES.map((p, n) => [p.id, { likes: GIFTS[(n + 1) % 3]!, dislikes: GIFTS[n % 3]!, open: n % 3 !== 2 }])),
  },
};
