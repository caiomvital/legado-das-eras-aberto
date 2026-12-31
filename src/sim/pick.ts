/** Volumes de clique. São regras do jogo e não dependem dos modelos ou sprites. */
export interface Vec3 {
  x: number;
  y: number;
  z: number;
}

export interface Box {
  id: string;
  min: Vec3;
  max: Vec3;
}

/** Área clicável de uma pessoa, em células, a partir dos pés. */
export const PERSON_HITBOX = { width: 1.15, height: 1.6 };

/** Caixa atravessada pelo raio mais perto da origem, ou null. */
export function pickBox(origin: Vec3, direction: Vec3, boxes: Box[]): string | null {
  let best: string | null = null;
  let nearest = Infinity;
  for (const box of boxes) {
    let enter = 0;
    let exit = Infinity;
    for (const axis of ["x", "y", "z"] as const) {
      const inverse = 1 / direction[axis];
      const a = (box.min[axis] - origin[axis]) * inverse;
      const b = (box.max[axis] - origin[axis]) * inverse;
      enter = Math.max(enter, Math.min(a, b));
      exit = Math.min(exit, Math.max(a, b));
    }
    if (enter <= exit && enter < nearest) {
      nearest = enter;
      best = box.id;
    }
  }
  return best;
}
