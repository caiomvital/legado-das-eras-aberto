/**
 * Nitidez da imagem: pontos desenhados por ponto da tela. Se o aparelho não dá conta, ela baixa um degrau;
 * se baixar não adiantou, o gargalo é outro, e a nitidez volta.
 */
export class Sharpness {
  ratio: number;
  private since = 0;
  private frames = 0;
  private before: { ratio: number; ms: number } | null = null;
  private settled = false;
  private readonly least: number;

  constructor(device: number, touch: boolean) {
    // A arte tem pontos grandes: num celular, acima de 1,5 a diferença não se vê.
    this.ratio = Math.min(device, touch ? 1.5 : 2);
    this.least = Math.min(1, device);
  }

  /** Chamado a cada quadro; diz se a nitidez mudou. */
  watch(now: number): boolean {
    if (this.settled) return false;
    // O começo e a volta de uma pausa não contam.
    if (!this.since || now - this.last > 500) return this.restart(now);
    this.last = now;
    this.frames++;
    if (now - this.since < 3000) return false;
    const ms = (now - this.since) / this.frames;
    this.restart(now);
    if (this.before && ms > this.before.ms * 0.9) {
      this.ratio = this.before.ratio;
      this.settled = true;
      return true;
    }
    this.before = null;
    if (ms < 24 || this.ratio <= this.least) return false;
    this.before = { ratio: this.ratio, ms };
    this.ratio = Math.max(this.least, this.ratio - 0.25);
    return true;
  }

  private last = 0;
  private restart(now: number): false {
    this.since = this.last = now;
    this.frames = 0;
    return false;
  }
}
