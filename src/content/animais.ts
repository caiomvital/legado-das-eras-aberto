/** Os bichos da Vila do Cedro. Valores provisórios. */
import type { HerdData } from "../sim/animals";
import { town } from "./vila";

const yard = [town(15.5, 25), town(16.5, 22), town(13, 21.5), town(18, 17.5), town(16, 27), town(9.5, 21.5)];
const hen = (id: string, x: number, z: number) => ({ id, kind: "galinha" as const, home: town(x, z), spots: yard });

export const HERD: HerdData = {
  rules: {
    cavalo: { walk: 1.1, run: 4, shy: 0.7, night: [21, 6], follow: 0, rest: [["cisca", 6, [5, 14]], ["parado", 4, [3, 8]]] },
    porco: { walk: 0.5, run: 1.6, shy: 0.6, night: [20, 6], follow: 0, rest: [["cisca", 6, [4, 12]], ["parado", 3, [2, 6]], ["dorme", 1, [10, 24]]] },
    galinha: { walk: 0.9, run: 3.2, shy: 1.1, night: [19, 6], follow: 0, rest: [["cisca", 6, [3, 9]], ["parado", 2, [1, 4]], ["senta", 1, [6, 14]]] },
    gato: { walk: 1.2, run: 3.6, shy: 0, night: [22, 5], follow: 0.35, rest: [["senta", 5, [6, 16]], ["dorme", 3, [20, 45]], ["parado", 2, [2, 5]]] },
  },
  beasts: [
    // A praça, a banca, a porta da padaria, a da estalagem, a da casa e a do restaurante.
    { id: "gato", kind: "gato", home: town(15.5, 26.5), spots: [town(15, 16.5), town(12, 19.5), town(18.5, 12.5), town(9, 10), town(15.5, 26), town(18, 6)] },
    ...[[11.5, 35.6], [10.6, 36.3], [12.3, 36.4]].map(([x, z], n) => ({ id: `porco${n + 1}`, kind: "porco" as const, home: town(x!, z!), spots: [town(11, 36), town(12, 35.6)] })),
  ...[[34.5, 11.5], [35.5, 13]].map(([x, z], n) => ({ id: `cavalo${n + 1}`, kind: "cavalo" as const, home: town(x!, z!), spots: [town(34.5, 12), town(35.5, 10.5), town(34.5, 9.5)] })),
  hen("galinha1", 12.7, 27.6), hen("galinha2", 13.5, 27.9), hen("galinha3", 13, 28.5), hen("galinha4", 10.6, 28.4),
  ],
};
