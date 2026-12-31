/**
 * O "corpo" do jogador testador: abre o jogo, olha a tela e age só com
 * mouse e teclado. O estado interno é apenas lido, para saber onde clicar
 * e conferir o que aconteceu.
 */
import { mkdirSync, mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { chromium } from "playwright-core";
import { build } from "vite";

export const URL_BASE = "http://jogo.local/";
export const SAIDA = join("e2e", "relatorio");

/** Compila o jogo como no build final; o modo "teste" só acrescenta a leitura do estado. */
export async function compilar(mode) {
  const outDir = mkdtempSync(join(tmpdir(), `legado-${mode}-`));
  await build({ mode, logLevel: "error", build: { outDir, emptyOutDir: true } });
  return { outDir, apagar: () => rmSync(outDir, { recursive: true, force: true }) };
}

export async function abrirNavegador(ver) {
  const options = { headless: !ver, args: ["--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist"] };
  try {
    return await chromium.launch({ channel: "chrome", ...options });
  } catch {
    return chromium.launch({ channel: "msedge", ...options });
  }
}

const TIPOS = { js: "text/javascript", css: "text/css", html: "text/html; charset=utf-8" };

export async function servir(context, dir) {
  await context.route(`${URL_BASE}**`, (route) => {
    const path = new URL(route.request().url()).pathname.slice(1) || "index.html";
    try {
      route.fulfill({ body: readFileSync(join(dir, path)), contentType: TIPOS[path.split(".").pop()] });
    } catch {
      route.fulfill({ status: 404, body: "" });
    }
  });
}

/** Relógio controlado: o teste decide quando cada quadro acontece. */
const RELOGIO = () => {
  let now = 0;
  let queue = [];
  performance.now = () => now;
  window.requestAnimationFrame = (f) => queue.push(f);
  window.__quadros = (n, ms) => {
    for (let i = 0; i < n; i++) {
      now += ms;
      const due = queue;
      queue = [];
      due.forEach((f) => f(now));
    }
  };
};

export class Jogador {
  constructor(context, { ver, nome, falhas, novoContexto }) {
    Object.assign(this, { context, ver, nome, falhas, novoContexto, page: null, avisos: new Set(), toque: false });
  }

  static preparar(context) {
    return context.addInitScript(RELOGIO);
  }

  falhar(mensagem) {
    this.falhas.push(`[${this.nome}] ${mensagem}`);
    console.log(`  FALHA: ${mensagem}`);
  }

  exigir(condicao, mensagem) {
    if (!condicao) this.falhar(mensagem);
    return Boolean(condicao);
  }

  /** Troca para um perfil novo, sem nada salvo, na mesma tela. */
  async outroNavegador() {
    const viewport = this.page.viewportSize();
    await this.context.close();
    this.context = await this.novoContexto(viewport);
    this.page = null;
  }

  /** Sem dizer outra coisa, pula a tela inicial; "?" passa por ela. */
  async abrir(query = "?direto") {
    await this.page?.close();
    this.page = await this.context.newPage();
    this.page.on("pageerror", (e) => this.falhar(`erro na página: ${e.message}`));
    this.page.on("console", (m) => m.type() === "error" && this.falhar(`erro no console: ${m.text()}`));
    await this.page.goto(URL_BASE + query);
    // A leitura dos salvamentos é assíncrona e demora mais numa máquina ocupada.
    await this.page.waitForTimeout(250);
    await this.page.waitForFunction(() => window.legado && !window.legado.reading, null, { timeout: 30000, polling: 100 });
    await this.quadros(5);
  }

  // ---------- olhos ----------

  async quadros(n, ms = 100) {
    if (!this.ver) return this.page.evaluate(([n, ms]) => window.__quadros(n, ms), [n, ms]);
    for (let i = 0; i < n; i++) {
      await this.page.evaluate((ms) => window.__quadros(1, ms), ms);
      await this.page.waitForTimeout(16);
    }
  }

  /** Texto visível de um elemento da interface, ou null. A ficha é lida inteira. */
  async texto(seletor) {
    if (seletor === ".ficha") await this.verMais();
    return this.page.evaluate((s) => {
      const e = document.querySelector(s);
      return e && e.getClientRects().length ? e.innerText.replace(/\n+/g, " | ") : null;
    }, seletor);
  }

  estado() {
    return this.page.evaluate(() => {
      const { game } = window.legado;
      const economy = game.economy.state;
      const { state: adventure, data } = game.adventure;
      return {
        tick: game.world.tick,
        speed: game.clock.speed,
        pauses: [...game.clock.pauses],
        hero: { x: game.hero.x, z: game.hero.z },
        walking: game.hero.path.length > 0,
        hp: adventure.hp,
        bandages: adventure.bandages,
        coins: economy.money.balances.heroi,
        totalCoins: Object.values(economy.money.balances).reduce((n, v) => n + v, 0),
        balances: { ...economy.money.balances },
        quest: adventure.quest,
        wolfAlive: adventure.creatureAlive,
        combat: adventure.encounter && { over: adventure.encounter.outcome, foeHp: adventure.encounter.creatureHp },
        wolfAt: data.creature.at,
        itemAt: data.quest.itemAt,
        rancho: { ...economy.stock.rancho }, servico: economy.home?.work?.chore ?? null, peixe: economy.home?.fish, caca: economy.home?.hunt.wild.length, tiro: economy.home?.hunt.news?.text ?? null, horta: economy.home?.garden.map((p) => p.stage),
        sites: economy.sites.map((s) => ({ id: s.id, blueprint: s.blueprint, state: s.state, x: s.x, z: s.z, delivered: { ...s.delivered }, progress: s.progress })),
        stock: structuredClone(economy.stock),
        cargo: structuredClone(economy.cargo),
        villagers: game.world.villagers.map((v) => ({ id: v.id, x: v.x, z: v.z })),
      };
    });
  }

  tela(point) {
    return this.page.evaluate((p) => window.legado.scene.project(p), point);
  }

  /** Um clique aqui seria um passo no chão (não em botão, pessoa ou construção)? */
  chao(x, y) {
    // O navegador do celular puxa para um botão o toque que cai ao lado dele.
    const folga = this.toque ? 36 : 0;
    return this.page.evaluate(([x, y, folga]) => {
      const livre = (dx, dy) => document.elementFromPoint(x + dx, y + dy)?.id === "cena";
      if (![[0, 0], [folga, 0], [-folga, 0], [0, folga], [0, -folga]].every(([dx, dy]) => livre(dx, dy))) return false;
      const { scene } = window.legado;
      const hit = scene.pick(x, y);
      return Boolean(hit) && !hit.buildingId && !scene.pickActor(x, y);
    }, [x, y, folga]);
  }

  // ---------- mãos ----------

  async tecla(tecla, quadros = 2) {
    await this.page.keyboard.press(tecla);
    await this.quadros(quadros);
  }

  apertar(seletor) {
    return this.toque ? this.page.tap(seletor, { timeout: 12000 }) : this.page.click(seletor, { timeout: 12000 });
  }

  async verMais() {
    if (!(await this.page.$('.ficha:not([hidden]) .mais[aria-expanded="false"]:not([hidden])'))) return;
    if (await this.page.evaluate(() => document.querySelector(".ficha").getClientRects().length === 0)) return;
    await this.apertar(".ficha .mais");
    // O jogo ignora quadros a menos de 10 ms um do outro.
    await this.quadros(1, 10);
  }

  /** Um botão da ficha, esteja ou não atrás de "Ver mais". */
  async acao(seletor) {
    if (!(await this.page.$(seletor))) await this.verMais();
    return this.page.$(seletor);
  }

  /** O que está no menu ou depois de "Ver mais" precisa ser aberto antes. */
  async alcancar(seletor) {
    const onde = await this.page.evaluate((s) => {
      const e = document.querySelector(s);
      if (e?.getClientRects().length) return null;
      if (e?.closest(".menu")) return document.querySelector(".menu").hidden ? "menu" : "lista";
      return !e || e.closest(".ficha") ? "ficha" : null;
    }, seletor);
    if (onde === "menu") {
      await this.apertar('[data-a="menu"]');
      if (seletor.includes("data-id")) await this.apertar('[data-a="lista"]');
    } else if (onde === "lista") await this.apertar('[data-a="lista"]');
    else if (onde === "ficha") await this.verMais();
  }

  async botao(seletor, quadros = 2) {
    await this.alcancar(seletor);
    if (this.toque) await this.page.tap(seletor, { timeout: 3000 });
    else await this.page.click(seletor, { timeout: 3000 });
    await this.page.waitForTimeout(120);
    await this.quadros(quadros);
  }

  async clicar(x, y, quadros = 2) {
    if (this.toque) await this.page.touchscreen.tap(x, y);
    else await this.page.mouse.click(x, y);
    await this.quadros(quadros);
  }

  /** Tira uma pausa manual, como um jogador que quer que o tempo ande. */
  /** Espera o descanso terminar: o mundo corre alguns passos por quadro. */
  async dormir(quadros = 4000) {
    for (let i = 0; i < quadros && (await this.page.evaluate(() => window.legado.resting)); i += 5) await this.quadros(5);
    this.exigir(!(await this.page.evaluate(() => window.legado.resting)), "o descanso não terminou");
  }

  async soltarTempo() {
    if (!(await this.estado()).pauses.includes("manual")) return;
    if (this.toque) await this.botao(".pausa");
    else await this.tecla("p");
  }

  /**
   * Anda clicando no chão, como um jogador: se o destino estiver fora da tela,
   * clica no caminho e deixa a câmera acompanhar.
   */
  async andarAte(alvo, { perto = 0.8, ate, tentativas = 30 } = {}) {
    await this.soltarTempo();
    const chegou = async () => {
      if (ate && (await ate())) return true;
      const { hero } = await this.estado();
      const goal = typeof alvo === "function" ? await alvo() : alvo;
      return !ate && Math.hypot(hero.x - goal.x, hero.z - goal.z) <= perto;
    };
    for (let t = 0; t < tentativas; t++) {
      if (await chegou()) return true;
      // Um toque ao lado do botão de conversa pode reabri-la: fecha e segue.
      if (this.toque && (await this.texto(".dialogo")) && (await this.page.$('[data-choice="fechar"]'))) await this.botao('[data-choice="fechar"]');
      const goal = typeof alvo === "function" ? await alvo() : alvo;
      const before = (await this.estado()).hero;
      const from = await this.tela(before);
      const to = await this.tela(goal);
      let clicked = false;
      for (const f of [1, 0.8, 0.6, 0.4, 0.25]) {
        for (const [dx, dy] of [[0, 0], [0, 24], [24, 0], [-24, 0], [0, -24]]) {
          const x = from.x + (to.x - from.x) * f + dx;
          const y = from.y + (to.y - from.y) * f + dy;
          if (!(await this.chao(x, y))) continue;
          await this.clicar(x, y, 1);
          clicked = true;
          break;
        }
        if (clicked) break;
      }
      // Cercado de gente e botões, um jogador toca em qualquer chão livre na direção certa.
      const lean = Math.atan2(to.y - from.y, to.x - from.x);
      for (const far of clicked ? [] : [70, 110, 150]) {
        for (const turn of [0, 0.5, -0.5, 1, -1, 1.5, -1.5]) {
          const x = from.x + Math.cos(lean + turn) * far, y = from.y + Math.sin(lean + turn) * far;
          if (!(await this.chao(x, y))) continue;
          await this.clicar(x, y, 1);
          clicked = true;
          break;
        }
        if (clicked) break;
      }
      // Sem chão clicável à vista: um passo pelo teclado resolve.
      if (!clicked && !this.toque) await this.page.keyboard.down(to.x > from.x ? "d" : "a");
      for (let i = 0; i < 25; i++) {
        await this.quadros(2);
        if (ate && (await ate())) break;
        if (clicked && !(await this.estado()).walking) break;
      }
      if (!clicked && !this.toque) await this.page.keyboard.up(to.x > from.x ? "d" : "a");
    }
    return chegou();
  }

  // ---------- conferências ----------

  /** Regras que valem em qualquer instante. */
  async conferirMundo(onde) {
    const problemas = await this.page.evaluate(() => {
      const { game, village } = window.legado;
      const { stock, cargo, sites, ledger, jobs } = game.economy.state;
      const list = [];
      const holders = [...Object.values(stock), ...Object.values(cargo), ...sites.filter((s) => s.state !== "pronta").map((s) => s.delivered)];
      for (const item of Object.keys(game.economy.context.data.items)) {
        const physical = holders.reduce((n, h) => n + (h[item] ?? 0), 0);
        const recorded = ledger.reduce((n, e) => n + (e.item === item ? e.amount : 0), 0);
        if (physical !== recorded) list.push(`${item}: ${physical} no mundo, ${recorded} no registro`);
        if (holders.some((h) => (h[item] ?? 0) < 0)) list.push(`${item} negativo`);
      }
      const { balances, ledger: coins } = game.economy.state.money;
      const total = Object.values(balances).reduce((n, v) => n + v, 0);
      // Entra por emissão e sai pelo que se gasta fora da vila.
      const issued = coins.reduce((n, t) => n + (t.from === null ? t.amount : 0) - (t.to === null ? t.amount : 0), 0);
      if (total !== issued) list.push(`moedas: ${total} em contas, ${issued} emitidas`);
      if (Object.values(balances).some((v) => v < 0)) list.push("conta negativa");
      if (new Set(jobs.map((j) => j.worker)).size !== jobs.length) list.push("alguém com duas tarefas");
      // A grade da partida cobre as duas regiões.
      const { grid } = game.economy.context;
      const walkable = (p) => !grid.blocked[Math.floor(p.z) * grid.width + Math.floor(p.x)];
      for (const p of [game.hero, ...game.world.villagers]) if (!walkable(p)) list.push("pessoa dentro de obstáculo");
      return list;
    });
    for (const p of problemas) this.falhar(`${onde}: ${p}`);
  }

  /** Painéis da interface não podem se sobrepor nem sair da tela. */
  async conferirTela(onde) {
    const problemas = await this.page.evaluate(() => {
      const names = [".sair", ".relogio", ".situacao", ".botoes", ".menu", ".ficha", ".obra", ".convite", ".dialogo", ".combate", ".dica.visivel"];
      const boxes = names
        .map((name) => [name, document.querySelector(name)])
        .filter(([, e]) => e && e.getClientRects().length)
        .map(([name, e]) => [name, e.getBoundingClientRect()]);
      const list = [];
      for (const [i, [a, ra]] of boxes.entries()) {
        if (ra.left < -1 || ra.top < -1 || ra.right > innerWidth + 1 || ra.bottom > innerHeight + 1) list.push(`${a} sai da tela`);
        for (const [b, rb] of boxes.slice(i + 1)) {
          const w = Math.min(ra.right, rb.right) - Math.max(ra.left, rb.left);
          const h = Math.min(ra.bottom, rb.bottom) - Math.max(ra.top, rb.top);
          if (w > 2 && h > 2) list.push(`${a} cobre ${b}`);
        }
      }
      const card = document.querySelector(".ficha");
      const scroll = card?.getClientRects().length && card.scrollHeight > card.clientHeight + 2;
      return { list, scroll };
    });
    for (const p of problemas.list) if (!this.avisos.has(p)) {
      this.avisos.add(p);
      this.falhar(`${onde}: ${p}`);
    }
    if (problemas.scroll) this.avisos.add("ficha com rolagem");
  }

  /** Pinça com dois dedos no meio da tela; fator > 1 aproxima. */
  /** Arrasta a vista com um dedo, em pixels. */
  async arrastar(dx, dy) {
    const { width, height } = this.page.viewportSize();
    const cdp = await this.context.newCDPSession(this.page);
    const touch = (type, n) =>
      cdp.send("Input.dispatchTouchEvent", { type, touchPoints: type === "touchEnd" ? [] : [{ x: width / 2 + dx * (n - 0.5), y: height / 2 + dy * (n - 0.5), id: 0 }] });
    await touch("touchStart", 0);
    for (let i = 1; i <= 6; i++) await touch("touchMove", i / 6);
    await touch("touchEnd");
    await cdp.detach();
    await this.quadros(3);
  }

  async pinca(fator) {
    const { width, height } = this.page.viewportSize();
    const cdp = await this.context.newCDPSession(this.page);
    const touch = (type, gap) =>
      cdp.send("Input.dispatchTouchEvent", {
        type,
        touchPoints: type === "touchEnd" ? [] : [-1, 1].map((side, id) => ({ x: width / 2 + side * gap, y: height / 2, id })),
      });
    await touch("touchStart", 60);
    for (let i = 1; i <= 5; i++) await touch("touchMove", 60 * (1 + ((fator - 1) * i) / 5));
    await touch("touchEnd");
    await cdp.detach();
    await this.quadros(3);
  }

  async foto(nome) {
    // O jogo ignora quadros a menos de 10 ms um do outro.
    await this.quadros(1, 10);
    mkdirSync(SAIDA, { recursive: true });
    await this.page.screenshot({ path: join(SAIDA, `${this.nome}-${nome}.png`) });
  }
}
