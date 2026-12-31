/**
 * Ícones dos itens de aventura, numa folha só. A folha e o índice saem de
 * arte/externos/gerador/gerar.mjs; as origens estão em arte/externos/FONTES.md.
 */
import sheetUrl from "../../assets/icones/icones.png?url";
import sheet from "../../assets/icones/icones.json";
import { ITEMS } from "../../content/itens";
import { BARTER_ITEMS } from "../../content/itens-escambo";

const cells = sheet.at as unknown as Record<string, [column: number, row: number] | undefined>;

/** Lugar do ícone na folha, em pixels. Item sem desenho usa a reserva do seu tipo. */
export function iconCell(itemId: string): { x: number; y: number; size: number } {
  const own = Object.hasOwn(cells, itemId) ? cells[itemId] : undefined;
  const kind = (ITEMS[itemId] ?? BARTER_ITEMS[itemId])?.kind ?? "material";
  const [column, row] = own ?? cells[`_${kind}`]!;
  return { x: column * sheet.cell, y: row * sheet.cell, size: sheet.cell };
}

let loading: Promise<HTMLImageElement> | undefined;
/** Carrega a folha uma vez só. */
function loadSheet(): Promise<HTMLImageElement> {
  return (loading ??= new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => {
      loading = undefined;
      reject(new Error("folha de ícones não carregou"));
    };
    image.src = sheetUrl;
  }));
}

/** Ícone de 32x32 num canvas próprio. Sai vazio e se pinta assim que a folha chega. */
export function icon(itemId: string): HTMLCanvasElement {
  const { x, y, size } = iconCell(itemId);
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = size;
  canvas.style.imageRendering = "pixelated";
  loadSheet().then((image) => canvas.getContext("2d")!.drawImage(image, x, y, size, size, 0, 0, size, size), console.warn);
  return canvas;
}

/** CSS para o atributo style (ou cssText) de um elemento. Tamanhos múltiplos de 32 ficam mais nítidos. */
export function iconStyle(itemId: string, size: number = sheet.cell): string {
  const { x, y } = iconCell(itemId);
  const k = size / sheet.cell;
  return `display:inline-block;width:${size}px;height:${size}px;background:url('${sheetUrl}') ${-x * k}px ${-y * k}px / ${sheet.width * k}px ${sheet.height * k}px no-repeat;image-rendering:pixelated`;
}
