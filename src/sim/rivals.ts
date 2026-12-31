/** Quem mais procura o Arquivo. Avança sozinho; o jogador pode barrar ou chegar antes. */
import { timeOfDay } from "./clock";
import type { DungeonData, Dungeon } from "./dungeon";
import type { Economy } from "./economy";
import { note } from "./knowledge";
import type { World } from "./world";

export interface RivalState { stage: "rumor" | "acampados" | "entraram" | "vencidos"; day: number }

/** Uma vez por chamada, no máximo um passo. Começa quando a primeira inscrição é lida. */
export function tickRivals(data: DungeonData, dungeon: Dungeon, state: Economy, world: World): void {
  const rules = data.rival;
  if (!rules) return;
  const { day } = timeOfDay(world.tick);
  const rival = dungeon.rival;
  const tell = (text: string) => note(state, world.tick, "Rumor na estrada", text);
  if (!rival) {
    if (!dungeon.read.includes(rules.after)) return;
    dungeon.rival = { stage: "rumor", day };
    return tell(rules.rumor);
  }
  if (rival.stage === "rumor" && day >= rival.day + rules.campDays) {
    dungeon.rival = { stage: "acampados", day };
    tell(rules.camped);
  } else if (rival.stage === "acampados") {
    if (dungeon.defeated.includes(rules.leader.id)) {
      dungeon.rival = { stage: "vencidos", day };
      note(state, world.tick, "Você venceu", rules.beaten);
    } else if (day >= rival.day + rules.enterDays) {
      // Levam a arma, se ainda estiver lá. As inscrições ficam: a verdade não se carrega.
      const last = data.tablets.find((t) => t.id === data.relic.after)!;
      const taken = !dungeon.read.includes(last.id) && !dungeon.defeated.includes(last.guardian);
      if (taken) dungeon.relicTaken = true;
      for (const g of data.guardians) if (!dungeon.defeated.includes(g.id)) dungeon.defeated.push(g.id);
      dungeon.defeated.push(rules.leader.id);
      dungeon.rival = { stage: "entraram", day };
      tell(taken ? rules.took : rules.late);
    }
  }
}
