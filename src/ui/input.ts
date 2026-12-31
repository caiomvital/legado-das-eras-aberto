import { isDrag } from "../view/camera-math";

export interface InputActions {
  /** `touch`: veio de um dedo, que não tem como apontar antes de tocar. */
  click(x: number, y: number, touch: boolean): void;
  /** Dois dedos: fator de aproximação desde o último movimento. */
  pinch(factor: number): void;
  /** Ponteiro sobre a cena, sem arrastar. */
  hover(x: number, y: number): void;
  drag(dx: number, dy: number): void;
  wheel(deltaY: number): void;
  recenter(): void;
  /** Demais atalhos, por código de tecla. */
  key(code: string): void;
}

export function createInput(canvas: HTMLCanvasElement, actions: InputActions) {
  const held = new Set<string>();
  let pointer: { id: number; x: number; y: number; lastX: number; lastY: number; dragging: boolean } | null = null;

  window.addEventListener("keydown", (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (/^Key[WASD]$/.test(e.code)) held.add(e.code);
    else if (e.code === "Space") {
      e.preventDefault();
      actions.recenter();
    } else if (!e.repeat) {
      actions.key(e.code);
    }
  });
  window.addEventListener("keyup", (e) => held.delete(e.code));
  window.addEventListener("blur", () => held.clear());

  /** Dedos na tela, para a pinça. */
  const fingers = new Map<number, { x: number; y: number }>();
  let spread = 0;
  const distance = () => {
    const [a, b] = [...fingers.values()];
    return a && b ? Math.hypot(a.x - b.x, a.y - b.y) : 0;
  };

  canvas.addEventListener("pointerdown", (e) => {
    if (e.pointerType === "touch") {
      fingers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (fingers.size === 2) {
        // O segundo dedo transforma o gesto em pinça: nada de clique ou arrasto.
        spread = distance();
        pointer = null;
        return;
      }
    }
    if (pointer || fingers.size > 1 || (e.button !== 0 && e.button !== 2)) return;
    canvas.setPointerCapture(e.pointerId);
    pointer = { id: e.pointerId, x: e.clientX, y: e.clientY, lastX: e.clientX, lastY: e.clientY, dragging: false };
  });
  canvas.addEventListener("pointermove", (e) => {
    if (fingers.has(e.pointerId)) fingers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (fingers.size >= 2) {
      const next = distance();
      if (spread > 0 && next > 0) actions.pinch(next / spread);
      spread = next;
      return;
    }
    if (!pointer && e.pointerType !== "touch") actions.hover(e.clientX, e.clientY);
    if (!pointer || e.pointerId !== pointer.id) return;
    // O dedo treme mais que o mouse: precisa andar um pouco mais para ser arrasto.
    const slack = e.pointerType === "touch" ? 0.5 : 1;
    if (!pointer.dragging && isDrag((e.clientX - pointer.x) * slack, (e.clientY - pointer.y) * slack)) {
      pointer.dragging = true;
      canvas.style.cursor = "grabbing";
    }
    if (pointer.dragging) actions.drag(e.clientX - pointer.lastX, e.clientY - pointer.lastY);
    pointer.lastX = e.clientX;
    pointer.lastY = e.clientY;
  });
  const release = (e: PointerEvent, cancelled: boolean) => {
    fingers.delete(e.pointerId);
    if (!pointer || e.pointerId !== pointer.id) return;
    if (!cancelled && !pointer.dragging && e.button === 0) actions.click(e.clientX, e.clientY, e.pointerType === "touch");
    pointer = null;
    canvas.style.cursor = "";
  };
  canvas.addEventListener("pointerup", (e) => release(e, false));
  canvas.addEventListener("pointercancel", (e) => release(e, true));
  canvas.addEventListener("contextmenu", (e) => e.preventDefault());
  canvas.addEventListener(
    "wheel",
    (e) => {
      e.preventDefault();
      actions.wheel(e.deltaMode === 1 ? e.deltaY * 33 : e.deltaY);
    },
    { passive: false },
  );

  return {
    /** Direção pedida no referencial da tela, ou null. */
    direction(): { right: number; up: number } | null {
      const right = Number(held.has("KeyD")) - Number(held.has("KeyA"));
      const up = Number(held.has("KeyW")) - Number(held.has("KeyS"));
      return right || up ? { right, up } : null;
    },
  };
}
