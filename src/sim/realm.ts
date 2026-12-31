/**
 * O que a parte de aventura guarda: onde o herói está fora da vila, sacola,
 * equipamento, prática de combate e campos vencidos. Opcional no salvamento: partidas
 * antigas continuam valendo sem ele.
 */
import type { Art } from "../content/combate";
import type { Tale } from "./deeds";
import type { Point } from "./grid";
import type { Rng } from "./rng";

export type Gear = { arma?: string; armadura?: string; amuleto?: string };

export interface Realm {
  /** Id do mapa em que o herói anda; null na Vila do Cedro ou no Vau. */
  at: string | null;
  /** Posição no mapa, para retomar no mesmo lugar. */
  pos: Point | null;
  rng: Rng;
  /** Sacola: id do item e quantidade. */
  bag: Record<string, number>;
  gear: Gear;
  /** História das peças que o herói já usou para vencer. */
  tales?: Record<string, Tale>;
  /** Prática acumulada em cada habilidade de combate. */
  arts: Record<Art, number>;
  /** Vitórias em cada campo; ao chegar ao necessário, a passagem fica livre. */
  fields: Record<string, { wins: number; conquered: boolean }>;
  /** Criaturas já vencidas e quantas vezes. */
  seen: Record<string, number>;
  /** Lugares do mapa-múndi já alcançados. */
  visited: string[];
  /** Marcas de história e conversas: chave livre, valor numérico. */
  flags: Record<string, number>;
  /** Só para teste: o herói não perde vida. */
  invincible?: boolean;
}

export const noArts = (): Record<Art, number> => ({ golpe: 0, vigor: 0, tecnica: 0 });

export const newRealm = (seed: number): Realm => ({
  at: null, pos: null, rng: { state: (seed ^ 0x5eed) >>> 0 }, bag: {}, gear: {}, arts: noArts(), fields: {}, seen: {}, visited: [], flags: {},
});

export const has = (realm: Realm, item: string, n = 1) => (realm.bag[item] ?? 0) >= n;

export function gain(realm: Realm, item: string, n = 1): void {
  realm.bag[item] = (realm.bag[item] ?? 0) + n;
}

/** Tira tudo ou nada. */
export function lose(realm: Realm, cost: Record<string, number>): boolean {
  if (!Object.entries(cost).every(([item, n]) => has(realm, item, n))) return false;
  for (const [item, n] of Object.entries(cost)) if (!(realm.bag[item] = realm.bag[item]! - n)) delete realm.bag[item];
  return true;
}
