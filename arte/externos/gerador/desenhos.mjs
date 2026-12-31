/** Ícones desenhados por código para este jogo. Edite aqui e rode gerar.mjs. */
import { T, and, box, ell, line, not, or, poly, tilt } from "./pincel.mjs";

const W = "#ffffff", K = "#0c0a14";
const shaft = (p, t, top = 0, w = 3) => p.form(tilt(box(16 - w / 2, top, 16 + w / 2, 35)), t);
const mark = (p, f, c) => p.mark(tilt(f), c);
/** Encolhe e desce uma arma em pé, para caber na diagonal. */
const fit = (k, dy) => (f) => tilt((x, y) => f(16 + (x - 16) * k, 16 + (y - 16 - dy) * k));

// ---------- armas ----------
const spear = (t, head, shape, extra) => (p) => { shaft(p, t, 6); extra?.(p); p.form(fit(1.1, 1.5)(shape), head); };
const blade = (t, shape, guard, grip, extra) => (p) => {
  const turn = fit(1.12, 1.5);
  p.form(turn(box(14, 24, 18, 34)), grip);
  p.form(turn(shape), t);
  p.form(turn(guard[1]), guard[0]);
  extra?.((f, c) => p.mark(turn(f), c));
};
const armas = {
  vara_junco: (p) => {
    shaft(p, T.areia, 0, 3.4);
    for (const y of [4, 13, 22, 30]) mark(p, box(13, y, 19, y + 1.3), T.areia[0]);
    p.form(ell(12, 11, 5, 2.4), T.verde);
    p.form(ell(20, 20, 2.4, 4.6), T.verde);
  },
  lanca_canal: spear(T.marrom, T.azul, poly([16, -5], [21, 5], [16, 12], [11, 5]), (p) => { p.form(tilt(box(12, 11, 20, 14)), T.areia); }),
  lanca_salina: spear(T.cinza, T.branco, poly([16, -6], [19, 3], [24, 6], [19, 8], [18, 13], [14, 13], [13, 8], [8, 6], [13, 3]), (p) => { p.form(tilt(box(13, 13, 19, 16)), T.turquesa); }),
  lanca_palmar: spear(T.dourado, T.verde, or(poly([16, -7], [20, 2], [16, 13], [12, 2]), poly([17, 13], [25, 2], [22, 13]), poly([15, 13], [7, 2], [10, 13])), (p) => { p.form(tilt(box(11, 13, 21, 16)), T.vermelho); }),
  bastao_fita: (p) => {
    shaft(p, T.marrom, 0, 3.6);
    for (const y of [17, 22, 27]) mark(p, poly([13, y], [19, y - 2], [19, y], [13, y + 2]), T.vermelho[2]);
    p.form(or(poly([22, 10], [14, 4], [13, 11]), poly([22, 10], [29, 16], [22, 19])), T.vermelho);
    p.form(ell(22, 10, 2.6), T.vermelho);
  },
  bastao_sinos: (p) => {
    shaft(p, T.marrom, 0, 3.4);
    p.form(line(3, [13, 5], [27, 19]), T.ambar);
    for (const [x, y] of [[11, 9], [25, 22]]) {
      p.form(or(ell(x, y, 3.6, 3.6), box(x - 4.6, y + 1, x + 4.6, y + 4)), T.dourado);
      p.form(ell(x, y + 5.4, 1.4), T.ambar);
    }
  },
  bastao_ambar: (p) => {
    shaft(p, T.marrom, 8, 3.6);
    p.form(line(3, [18, 14], [16, 7], [20, 3]), T.marrom);
    p.form(line(3, [18, 14], [25, 16], [29, 12]), T.marrom);
    p.form(ell(23.5, 8.5, 5.4), T.laranja);
    p.dots(T.laranja[4], [21, 6], [22, 6], [21, 7], [22, 5]);
  },
  bastao_palavra: (p) => {
    shaft(p, T.branco, 6, 3.6);
    for (const y of [16, 30]) mark(p, box(13, y, 19, y + 2), T.dourado[2]);
    p.form(and(ell(22, 10, 8.6), not(ell(22, 10, 4.6))), T.dourado);
    p.form(ell(22, 10, 2.8), T.azul);
    p.dots(W, [21, 8]);
  },
  faca_trilha: blade(T.cinza, poly([13, 24], [13, 6], [16, 0], [19, 6], [19, 24]), [T.dourado, box(10, 22, 22, 25)], T.marrom),
  faca_casca: blade(T.marrom, and(ell(9, 14, 14, 17), not(ell(4, 14, 11, 18)), box(0, -3, 32, 25)), [T.areia, box(12, 22, 23, 25)], T.verde, (on) => {
    for (const y of [5, 10, 15]) on(box(17, y, 24, y + 1.2), T.marrom[4]);
  }),
  facao_feira: blade(T.cinza, poly([13, 25], [12, 1], [20, -3], [24, 2], [23, 16], [19, 25]), [T.vermelho, box(12, 23, 21, 26)], T.marrom, (on) => on(ell(20, 3, 1.4), K)),
  sabre_vidro: blade(T.turquesa, and(ell(1.5, 14, 18, 20), not(ell(-3.5, 14, 17, 24)), box(0, -8, 32, 25)), [T.dourado, or(box(13, 22, 26, 25), ell(24, 27, 2))], T.roxo, (on) => {
    on(box(16.5, -1, 18, 7), W); on(box(17.5, 11, 18.7, 14), W);
  }),
  sabre_claro: blade(T.branco, and(ell(0, 13, 20, 24), not(ell(-5, 13, 18.6, 28)), box(0, -10, 32, 25)), [T.dourado, or(box(12, 21, 27, 24), ell(11, 23, 2.4), ell(27, 23, 2.4))], T.azul, (on) => {
    on(box(18, -2, 19.2, 18), T.azul[3]); on(ell(19, 22.6, 1.6), T.azul[2]);
  }),
};
const hammer = (t, head, shape, extra) => (p) => {
  const turn = fit(1.15, 4.5);
  p.form(tilt(box(14.2, 8, 17.8, 35)), t);
  p.form(turn(shape), head);
  extra?.((f, c) => p.mark(turn(f), c), (f, c) => p.form(turn(f), c));
};
Object.assign(armas, {
  malho_osso: hammer(T.marrom, T.areia, or(box(8, 1, 24, 8), ell(7, 1.6, 3.4), ell(7, 7.6, 3.4), ell(25, 1.6, 3.4), ell(25, 7.6, 3.4)), (on) => on(box(13.5, 0, 18.5, 9), T.marrom[2])),
  malho_oleiro: hammer(T.ambar, T.laranja, box(7, -1, 25, 10), (on) => { on(box(10, -2, 11.6, 11), T.laranja[1]); on(box(20.4, -2, 22, 11), T.laranja[1]); }),
  malho_chifre: hammer(T.marrom, T.cinza, box(11, 0, 21, 10), (on, form) => {
    form(poly([21, 0], [28, 2], [31, 10], [26, 8], [21, 9]), T.areia);
    form(poly([11, 0], [4, 2], [1, 10], [6, 8], [11, 9]), T.areia);
  }),
  malho_brasa: hammer(T.preto, T.preto, box(5, -2, 27, 11), (on) => {
    on(or(line(2, [8, 1], [13, 6], [18, 2], [24, 8]), line(2, [13, 6], [11, 10])), T.laranja[2]);
    on(line(0.9, [8, 1], [13, 6], [18, 2], [24, 8]), T.dourado[3]);
  }),
});

// ---------- armaduras ----------
const cape = poly([11, 5], [21, 5], [25, 10], [29, 28], [24, 30], [20, 28], [16, 30], [12, 28], [8, 30], [3, 28], [7, 10]);
const manto = (t, clasp, extra) => (p) => {
  p.form(cape, t);
  for (const [a, b] of [[12, 9.5], [16, 16], [20, 22.5]]) p.mark(line(1.1, [a, 14], [b, 27]), t[1]);
  extra?.(p);
  p.form(poly([9, 5], [12, 2], [20, 2], [23, 5], [20, 9], [12, 9]), t);
  p.form(ell(16, 9, 2.4), clasp);
};
const vestShape = poly([7, 3], [12, 3], [16, 10], [20, 3], [25, 3], [23, 10], [27, 15], [27, 29], [5, 29], [5, 15], [9, 10]);
const gibao = (t, extra) => (p) => { p.form(vestShape, t); extra(p); };
const plateShape = poly([9, 4], [12, 3], [16, 8], [20, 3], [23, 4], [26, 12], [25, 18], [23, 21], [25, 28], [16, 31], [7, 28], [9, 21], [7, 18], [6, 12]);
const couraca = (t, pad, extra) => (p) => {
  p.form(plateShape, t); extra(p);
  p.form(poly([11, 5], [6, 6], [2, 11], [1, 17], [8, 15]), pad); p.form(poly([21, 5], [26, 6], [30, 11], [31, 17], [24, 15]), pad);
};
const lace = (p, c) => { for (const y of [13, 17, 21]) p.mark(or(line(1, [13, y], [19, y + 3]), line(1, [19, y], [13, y + 3])), c); };
const armaduras = {
  manto_linho: manto(T.areia, T.marrom),
  manto_tingido: manto(T.roxo, T.dourado, (p) => { p.dye(box(0, 21, 32, 25), T.roxo, T.rosa); }),
  manto_mare: manto(T.turquesa, T.branco, (p) => { for (const [x, y] of [[7, 25], [12, 25], [16, 27], [20, 25], [25, 25], [10, 18], [22, 18]]) { p.mark(ell(x, y, 1.5), T.branco[2]); } }),
  manto_tres_maos: manto(T.vermelho, T.dourado, (p) => {
    p.dye(box(0, 14, 32, 19), T.vermelho, T.dourado); p.dye(box(0, 19, 32, 24), T.vermelho, T.azul);
  }),
  colete_couro: gibao(T.ambar, (p) => { p.mark(line(1, [16, 10], [16, 29]), T.ambar[0]); for (const y of [15, 20, 25]) p.mark(box(17, y, 19, y + 2), T.dourado[3]); }),
  gibao_curtido: gibao(T.marrom, (p) => { p.mark(line(1, [16, 10], [16, 29]), T.marrom[0]); lace(p, T.areia[3]); }),
  gibao_escama: gibao(T.turquesa, (p) => {
    for (let r = 0; r < 5; r++) for (let c = -1; c < 7; c++) {
      const x = 6 + c * 4 + (r % 2) * 2, y = 11 + r * 4;
      p.mark(and(ell(x, y, 2.4, 3), not(ell(x, y - 1, 2, 2.6)), box(0, y, 32, y + 4)), T.turquesa[0]);
    }
  }),
  gibao_ferrado: gibao(T.marrom, (p) => {
    for (const x of [9.5, 14, 18, 22.5]) for (const y of [14, 19, 26]) p.mark(ell(x, y, 1.3), T.cinza[3]);
    p.mark(box(5, 21.5, 27, 23.6), T.cinza[1]); p.form(box(14, 21, 18, 24), T.cinza);
  }),
  gibao_estrada: gibao(T.azul, (p) => {
    p.mark(or(line(1.8, [12, 3], [16, 11]), line(1.8, [20, 3], [16, 11]), box(15, 11, 17, 29), box(5, 27, 27, 30)), T.dourado[2]);
    p.mark(box(5, 20, 27, 22.6), T.marrom[1]); p.form(box(14, 19, 18, 23), T.dourado);
  }),
  couraca_casca: couraca(T.ambar, T.marrom, (p) => { p.mark(box(15.4, 8, 16.6, 30), T.ambar[0]); for (const y of [14, 19, 24]) p.mark(or(line(1, [16, y], [8, y + 3]), line(1, [16, y], [24, y + 3])), T.ambar[0]); }),
  couraca_louca: couraca(T.branco, T.azul, (p) => {
    for (const [x, y] of [[16, 14], [16, 21], [12.5, 17.5], [19.5, 17.5]]) p.mark(ell(x, y, 2.3), T.azul[2]);
    p.mark(ell(16, 17.5, 1.6), T.dourado[2]); p.mark(or(line(1, [9, 25], [16, 28]), line(1, [23, 25], [16, 28])), T.azul[1]);
  }),
  couraca_cristal: couraca(T.azul, T.branco, (p) => {
    p.mark(poly([16, 9], [21, 14], [16, 27], [11, 14]), T.azul[3]); p.mark(poly([16, 9], [16, 27], [11, 14]), T.azul[4]); p.mark(line(1, [11, 14], [21, 14]), W);
  }),
  couraca_forno: couraca(T.preto, T.vermelho, (p) => {
    p.mark(ell(16, 18, 5.4, 6), T.vermelho[1]); p.mark(ell(16, 19, 4, 4.4), T.laranja[2]); p.mark(ell(16, 20, 2.2, 2.6), T.dourado[3]);
    for (const x of [12.5, 16, 19.5]) p.mark(box(x - 0.6, 11, x + 0.6, 25), T.preto[0]);
  }),
};

// ---------- amuletos ----------
const amuletos = {
  trevo_prensado: (p) => {
    p.form(box(4, 3, 28, 29), T.areia); p.mark(box(6, 5, 26, 27), T.areia[4]);
    p.form(line(2, [16, 16], [19, 26]), T.verde);
    for (const [x, y] of [[11.8, 11], [20.2, 11], [11.8, 18.4], [20.2, 18.4]]) p.form(ell(x, y, 3.8, 3.5), T.verde);
    p.mark(ell(16, 14.7, 1.4), T.verde[1]);
  },
  no_fita: (p) => {
    p.form(poly([14, 16], [6, 30], [12, 28], [18, 18]), T.vermelho); p.form(poly([18, 16], [26, 30], [20, 28], [14, 18]), T.vermelho);
    p.form(and(ell(8.5, 11, 6.5, 6), not(ell(8.5, 11, 2, 1.8))), T.vermelho); p.form(and(ell(23.5, 11, 6.5, 6), not(ell(23.5, 11, 2, 1.8))), T.vermelho);
    p.form(box(12.5, 9, 19.5, 17), T.vermelho);
  },
  broche_pluma: (p) => {
    p.form(poly([12, 20], [14, 8], [24, 1], [28, 3], [27, 12], [18, 21]), T.dourado);
    p.mark(line(1, [14, 20], [26, 4]), T.dourado[0]); p.mark(or(line(1, [18, 14], [18, 9]), line(1, [21, 11], [26, 11])), T.dourado[1]);
    p.form(ell(12, 21, 8), T.ambar); p.form(ell(12, 21, 4.4), T.vermelho); p.dots(W, [10, 19], [11, 18]);
  },
  sineta_louca: (p) => {
    p.form(and(ell(16, 6, 4), not(ell(16, 6, 1.8))), T.dourado); p.form(ell(16, 27, 2.8), T.dourado);
    p.form(or(ell(16, 15, 7.5, 7), poly([8.5, 14], [23.5, 14], [27, 26], [5, 26])), T.branco);
    p.mark(box(4, 22, 28, 24), T.azul[2]); for (const x of [11, 16, 21]) p.mark(ell(x, 17.5, 1.7), T.azul[2]);
  },
  tornozeleira: (p) => {
    p.form(and(ell(16, 14, 13, 9.5), not(ell(16, 13, 8.6, 5.4))), T.areia);
    for (let a = 0; a < 6.28; a += 0.45) p.mark(line(1, [16 + 8.6 * Math.cos(a), 13 + 5.4 * Math.sin(a)], [16 + 13 * Math.cos(a + 0.25), 14 + 9.5 * Math.sin(a + 0.25)]), T.areia[1]);
    p.form(line(2.4, [16, 23], [16, 27]), T.areia); p.form(ell(16, 27, 3.2), T.turquesa); p.form(ell(9, 23, 2.6), T.laranja); p.form(ell(23, 23, 2.6), T.laranja);
  },
  fivela_vidro: (p) => {
    p.form(box(1, 12, 31, 20), T.marrom);
    p.form(and(poly([9, 5], [23, 5], [27, 9], [27, 23], [23, 27], [9, 27], [5, 23], [5, 9]), not(box(10, 10, 22, 22))), T.turquesa);
    p.form(box(8, 14.5, 24, 17.5), T.dourado); p.dots(W, [8, 7], [9, 6], [7, 8], [7, 9]);
  },
  frasco_manso: (p) => {
    p.form(box(12.5, 2, 19.5, 8), T.ambar); p.form(or(ell(16, 20, 10, 9.6), box(12, 7, 20, 14)), T.branco);
    p.mark(and(ell(16, 20, 8, 7.8), box(0, 17, 32, 32)), T.azul[2]); p.mark(and(ell(16, 20, 8, 7.8), box(0, 17, 32, 18.4)), T.azul[3]);
    p.mark(ell(19, 23, 1.2), T.azul[4]); p.mark(ell(12, 21, 1), T.azul[4]); p.form(box(11, 8.5, 21, 11), T.verde);
  },
};

// ---------- materiais e curas ----------
const feather = (t) => (p) => {
  p.form(line(2.2, [3, 29], [14, 18]), T.areia);
  p.form(poly([8, 25], [6, 21], [8, 19], [7, 15], [10, 14], [10, 9], [17, 4], [30, 1], [29, 9], [25, 12], [26, 15], [21, 17], [21, 20], [16, 21], [14, 24]), t);
  p.mark(line(1.2, [7, 25], [21, 11], [27, 3]), t[1]);
  p.mark(or(line(1, [11, 21], [10, 15]), line(1, [17, 15], [15, 9]), line(1, [12, 21], [17, 20]), line(1, [18, 15], [24, 14])), t[1]);
};
const jar = (t, lid, extra) => (p) => { p.form(or(ell(16, 20, 11, 9), box(5, 14, 27, 21)), t); extra?.(p); p.form(box(6, 7, 26, 13), lid); };
const lump = (x, y, r, t) => (p) => p.form(poly([x - r, y + r * 0.6], [x - r * 0.7, y - r * 0.5], [x, y - r], [x + r * 0.8, y - r * 0.4], [x + r, y + r * 0.6], [x + r * 0.3, y + r * 0.9], [x - r * 0.6, y + r * 0.9]), t);
const materiais = {
  couro: (p) => {
    p.form(poly([5, 3], [11, 6], [21, 6], [27, 3], [30, 8], [25, 12], [25, 20], [30, 25], [26, 30], [20, 26], [12, 26], [6, 30], [2, 25], [7, 20], [7, 12], [2, 8]), T.marrom);
    p.mark(ell(16, 16, 6, 7), T.marrom[3]); p.mark(or(ell(13, 13, 1.4), ell(19, 18, 1.8)), T.marrom[1]);
  },
  pena: feather(T.branco),
  pluma_rara: feather(T.dourado),
  gosma: (p) => {
    p.form(or(ell(15, 21, 12, 8.4), poly([6, 17], [13, 4], [23, 17])), T.verde); p.form(ell(27, 10, 3), T.verde);
    p.mark(ell(10, 18, 2.6, 1.7), T.verde[4]); p.mark(ell(19, 23, 1.6), T.verde[3]);
  },
  casca: (p) => {
    p.form(or(and(ell(16, 23, 13.5, 17), box(0, 0, 32, 23)), box(1.5, 22, 30.5, 26)), T.marrom);
    p.mark(or(line(1.2, [16, 6], [16, 23]), line(1.2, [10, 9], [7, 23]), line(1.2, [22, 9], [25, 23]), line(1.2, [3, 16], [29, 16])), T.marrom[0]);
    p.mark(or(ell(12.5, 11, 1.6), ell(19, 11, 1)), T.marrom[4]);
  },
  fibra: (p) => {
    for (const [a, b, c] of [[6, 13, 8], [26, 19, 24], [11, 14.5, 12], [21, 17.5, 20], [16, 16, 16]]) p.form(line(3.6, [a, 3], [b, 17], [c, 29]), T.verde);
    p.form(box(9.5, 14, 22.5, 19), T.areia); p.mark(or(line(1, [12, 14], [10, 19]), line(1, [17, 14], [15, 19]), line(1, [22, 14], [20, 19])), T.areia[1]);
  },
  cogumelo: (p) => {
    p.form(or(box(11.5, 16, 20.5, 28), ell(16, 27, 6, 3)), T.areia);
    p.form(or(and(ell(16, 17, 13.5, 14), box(0, 0, 32, 17)), ell(16, 17, 13.5, 3)), T.vermelho);
    p.mark(or(ell(11, 9, 2.8, 2.4), ell(20, 7.5, 2), ell(23, 14, 2.6, 2.2), ell(15, 15, 2, 1.6), ell(6, 15.5, 1.6)), T.areia[4]);
  },
  sal_bruto: (p) => { lump(20, 13, 10, T.branco)(p); lump(10, 20, 8.6, T.branco)(p); lump(22, 24, 6.6, T.branco)(p); p.mark(or(line(1, [20, 4], [21, 12]), line(1, [21, 12], [28, 14]), line(1, [10, 12], [11, 20]), line(1, [11, 20], [5, 24])), T.branco[1]); },
  mel: (p) => {
    const hex = (x, y, r) => poly([x - r, y - r / 2], [x, y - r], [x + r, y - r / 2], [x + r, y + r / 2], [x, y + r], [x - r, y + r / 2]);
    const cells = [[11, 8], [20, 8], [7, 15.5], [16, 15.5], [25, 15.5], [11, 23], [20, 23]];
    p.form(or(...cells.map(([x, y]) => hex(x, y, 5.6))), T.ambar);
    for (const [x, y] of cells) { p.mark(hex(x, y, 3.4), T.dourado[2]); p.mark(ell(x - 1, y - 1, 1.3), T.dourado[4]); }
    p.form(or(ell(26, 28, 2.6), poly([24, 27], [26, 21], [28, 27])), T.dourado);
  },
  escama: (p) => {
    const s = (x, y) => or(ell(x, y, 7, 6), poly([x - 7, y], [x + 7, y], [x, y + 11]));
    p.form(s(21, 9), T.azul); p.form(s(10, 11), T.turquesa); p.form(s(19, 18), T.turquesa);
    p.mark(or(line(1, [10, 9], [10, 19]), line(1, [19, 16], [19, 26])), T.turquesa[1]); p.dots(W, [6, 8], [15, 15], [7, 7], [16, 14]);
  },
  veneno: (p) => {
    p.form(or(ell(16, 19, 11, 10), poly([8, 14], [13, 5], [19, 5], [24, 14])), T.roxo); p.form(box(11.5, 5, 20.5, 8), T.areia); p.form(poly([12, 5], [10, 1], [16, 3], [22, 1], [20, 5]), T.roxo);
    p.mark(or(ell(16, 20, 4, 3.6), box(14, 22, 18, 25)), T.verde[3]); p.mark(or(ell(14.4, 20, 1.1), ell(17.6, 20, 1.1)), T.roxo[0]);
  },
  seda: (p) => {
    p.form(box(7, 2, 25, 7), T.marrom); p.form(box(7, 25, 25, 30), T.marrom); p.form(or(box(9, 8, 23, 24), ell(16, 16, 9, 8)), T.branco);
    for (const y of [10, 13, 16, 19, 22]) p.mark(line(1, [7, y + 1], [25, y - 1]), T.branco[1]); p.form(line(1.8, [23, 20], [28, 23], [27, 29]), T.branco);
  },
  argila: (p) => { p.form(or(ell(15, 21, 13, 7.6), ell(13, 15, 8, 7), ell(21, 18, 7, 6)), T.azul); p.mark(or(line(1.2, [10, 21], [17, 24]), line(1.2, [19, 15], [24, 18])), T.azul[1]); p.mark(ell(11, 12, 2.4, 1.6), T.azul[4]); },
  perola: (p) => {
    const fan = (cy) => and(ell(16, cy, 14, 12));
    p.form(and(fan(15), box(0, 0, 32, 17)), T.rosa); for (const x of [6, 11, 16, 21, 26]) p.mark(line(1, [16, 18], [x, 2]), T.rosa[1]);
    p.form(and(fan(18), box(0, 19, 32, 32)), T.rosa); p.form(ell(16, 17, 6), T.branco); p.mark(ell(14, 15, 1.6), W); p.mark(ell(18, 20, 1.6), T.branco[1]);
  },
  brasa: (p) => {
    p.form(or(poly([5, 17], [9, 9], [11, 13], [16, 1], [20, 10], [23, 7], [27, 18]), ell(16, 18, 11, 6)), T.laranja); p.mark(poly([10, 18], [16, 8], [21, 18]), T.dourado[3]);
    lump(16, 21, 10, T.preto)(p); p.mark(or(line(1.8, [8, 22], [13, 19], [17, 24], [24, 21]), line(1.6, [17, 24], [16, 30])), T.laranja[2]); p.mark(line(0.8, [8, 22], [13, 19], [17, 24], [24, 21]), T.dourado[3]);
  },
  elixir: (p) => {
    p.form(box(12.5, 1, 19.5, 6), T.marrom); p.form(or(poly([13, 7], [19, 7], [29, 18], [24, 30], [8, 30], [3, 18]), box(13, 6, 19, 12)), T.dourado);
    p.mark(poly([14.6, 13], [17.4, 13], [26, 19], [22.4, 28], [9.6, 28], [6, 19]), T.vermelho[2]); p.mark(poly([12, 16], [15, 14], [10, 22], [7, 20]), T.vermelho[4]);
    p.mark(poly([16, 16], [17.5, 20], [21, 21.5], [17.5, 23], [16, 27], [14.5, 23], [11, 21.5], [14.5, 20]), T.dourado[4]); p.form(box(11, 7, 21, 10), T.dourado);
  },
  unguento: jar(T.verde, T.areia, (p) => { p.mark(box(9, 17, 23, 25), T.areia[4]); p.mark(or(ell(16, 21, 1.4, 3.4), ell(16, 21, 4, 1.4)), T.verde[1]); }),
  fita: (p) => {
    p.form(poly([14, 20], [27, 22], [30, 30], [26, 28], [23, 31], [20, 26], [12, 27]), T.vermelho);
    p.form(ell(14, 15, 12), T.vermelho); p.mark(and(ell(14, 15, 9), not(ell(14, 15, 7.8))), T.vermelho[1]); p.form(ell(14, 15, 5), T.areia); p.mark(ell(14, 15, 2), K);
  },
  sabao: (p) => { p.form(poly([3, 14], [9, 9], [29, 9], [29, 20], [23, 26], [3, 26]), T.verde); p.mark(poly([3, 14], [9, 9], [29, 9], [23, 14]), T.verde[3]); p.mark(ell(13, 20, 5, 2.6), T.verde[1]); p.form(ell(25, 6, 3.6), T.branco); p.form(ell(17, 4, 2.4), T.branco); },
  corda: (p) => {
    p.form(line(4, [22, 22], [28, 29]), T.areia);
    for (const y of [23, 17, 11]) { p.form(and(ell(15, y, 13, 6.5), not(ell(15, y - 1, 6, 1.8))), T.areia); for (let x = 4; x < 28; x += 4) p.mark(line(1, [x, y + 1], [x + 2, y + 7]), T.areia[1]); }
  },
  sal_lavado: (p) => { p.form(poly([4, 18], [10, 9], [16, 4], [22, 9], [28, 18]), T.branco); p.mark(or(ell(13, 13, 1), ell(18, 10, 1), ell(20, 15, 1)), T.turquesa[3]); p.form(and(ell(16, 17, 14, 12), box(0, 17, 32, 32)), T.turquesa); p.mark(box(2, 20, 30, 22), T.branco[2]); },
  queijo: (p) => {
    p.form(poly([2, 17], [21, 5], [30, 14], [30, 17]), T.areia); p.form(box(2, 17, 30, 27), T.cinza); p.dye(box(3.5, 18.5, 28.5, 25.5), T.cinza, T.areia);
    p.mark(or(ell(9, 22, 2.2), ell(18, 21, 1.6), ell(24, 24, 1.8), ell(20, 11, 2, 1.4)), T.areia[1]);
  },
  tinta: (p) => { p.form(or(ell(16, 20, 12, 9.6), box(5, 13, 27, 18)), T.preto); p.form(ell(16, 12, 12, 4), T.preto); p.mark(ell(16, 12, 10, 2.8), T.roxo[2]); p.mark(ell(13, 11.4, 4, 1), T.roxo[3]); p.mark(or(box(8, 14, 11, 22), ell(9.5, 22, 1.5)), T.roxo[2]); p.form(line(2.6, [19, 11], [26, 2]), T.ambar); },
  curtido: (p) => { p.form(or(box(5, 11, 27, 24), ell(27, 17.5, 3, 6.6)), T.marrom); p.form(ell(6, 17.5, 4, 6.6), T.ambar); p.mark(and(ell(6, 17.5, 2.6, 4.4), not(ell(6, 17.5, 1.3, 2.6))), T.marrom[1]); p.form(box(12, 10, 15, 25), T.areia); p.form(box(20, 10, 23, 25), T.areia); },
  pano: (p) => { for (const [y, t] of [[21, T.azul], [14, T.branco], [7, T.azul]]) { p.form(or(box(6, y, 28, y + 6), ell(6, y + 3, 3)), t); p.mark(line(1, [9, y + 3.2], [27, y + 3.2]), t[1]); } },
  vidro: (p) => { p.form(poly([6, 6], [24, 2], [27, 25], [9, 30]), T.turquesa); p.mark(poly([8, 8], [22.5, 4.6], [25, 23], [10.6, 27.4]), T.turquesa[3]); p.mark(or(line(2, [11, 20], [21, 8]), line(1.2, [14, 23], [23, 13])), W); },
  tapete: (p) => {
    for (const x of [6, 10, 14, 18, 22, 26]) p.form(or(line(1.6, [x, 2], [x, 5]), line(1.6, [x, 27], [x, 30])), T.areia);
    p.form(box(3.5, 5, 28.5, 27), T.vermelho); p.dye(box(3.5, 9, 28.5, 12), T.vermelho, T.dourado); p.dye(box(3.5, 20, 28.5, 23), T.vermelho, T.azul);
    p.mark(poly([16, 11], [21, 16], [16, 21], [11, 16]), T.areia[4]); p.mark(ell(16, 16, 1.8), T.vermelho[2]);
  },
};

/** Reserva por tipo, para um item novo que ainda não tenha ícone. */
const reservas = {
  _material: (p) => { p.form(or(ell(16, 21, 12, 9), poly([7, 16], [13, 8], [19, 8], [25, 16])), T.areia); p.form(poly([11, 8], [9, 2], [16, 5], [23, 2], [21, 8]), T.areia); p.form(box(10.5, 7.5, 21.5, 10), T.marrom); },
  _cura: jar(T.rosa, T.areia, (p) => p.mark(or(ell(14, 19, 2.4), ell(18, 19, 2.4), poly([11.6, 20], [20.4, 20], [16, 25])), W)),
  _arma: blade(T.cinza, poly([13, 24], [13, 0], [16, -5], [19, 0], [19, 24]), [T.cinza, box(8, 21, 24, 24)], T.marrom),
  _armadura: couraca(T.cinza, T.cinza, (p) => p.mark(box(15.4, 9, 16.6, 29), T.cinza[1])),
  _amuleto: (p) => { p.form(and(ell(16, 11, 10, 9.6), not(ell(16, 10, 7.6, 7.4))), T.dourado); p.form(ell(16, 23, 6), T.dourado); p.form(ell(16, 23, 3), T.roxo); },
};

export const DESENHOS = { ...materiais, ...armas, ...armaduras, ...amuletos, ...reservas };
