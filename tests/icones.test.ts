import { describe, expect, it } from "vitest";
import png from "../src/assets/icones/icones.png?inline";
import sheet from "../src/assets/icones/icones.json";
import { ITEMS } from "../src/content/itens";
import { BARTER_ITEMS } from "../src/content/itens-escambo";
import { iconCell, iconStyle } from "../src/view/pixel/icones";

const at = sheet.at as unknown as Record<string, [number, number]>;

describe("ícones dos itens", () => {
  it("todo item tem ícone próprio no índice", () => {
    const missing = [...Object.keys(ITEMS), ...Object.keys(BARTER_ITEMS)].filter((id) => !Object.hasOwn(at, id));
    expect(missing).toEqual([]);
  });

  it("o índice cabe na folha de verdade, sem dois itens na mesma célula", () => {
    // Largura e altura vêm do cabeçalho do PNG.
    const head = atob(png.slice(png.indexOf(",") + 1).slice(0, 32));
    const number = (from: number) => [0, 1, 2, 3].reduce((n, i) => n * 256 + head.charCodeAt(from + i), 0);
    expect([number(16), number(20)]).toEqual([sheet.width, sheet.height]);
    for (const [id, [column, row]] of Object.entries(at)) {
      expect(column >= 0 && (column + 1) * sheet.cell <= sheet.width, id).toBe(true);
      expect(row >= 0 && (row + 1) * sheet.cell <= sheet.height, id).toBe(true);
    }
    expect(new Set(Object.values(at).map(String)).size).toBe(Object.keys(at).length);
  });

  it("item sem desenho usa a reserva, e o fundo acompanha o tamanho", () => {
    const [column, row] = at._material!;
    for (const id of ["item_que_nao_existe", "constructor"]) expect(iconCell(id)).toEqual({ x: column * 32, y: row * 32, size: 32 });
    for (const kind of ["material", "cura", "arma", "armadura", "amuleto"]) expect(at[`_${kind}`], kind).toBeDefined();
    const { x, y } = iconCell("mel");
    expect(iconStyle("mel", 64)).toContain(`${-x * 2}px ${-y * 2}px / ${sheet.width * 2}px`);
  });
});
