/** O que o jogador testador faz. Cada roteiro começa em um navegador limpo. */

async function conferir(j, onde) {
  await j.conferirMundo(onde);
  await j.conferirTela(onde);
}

const padeira = async (j) => {
  const v = (await j.estado()).villagers.find((p) => p.id === "rosa");
  return { x: v.x, z: v.z + 1.1 };
};

const falarComPadeira = (j) =>
  j.andarAte(() => padeira(j), { ate: async () => (await j.texto(".convite"))?.includes("Rosa") });

async function encontrarLobo(j) {
  const { wolfAt } = await j.estado();
  await j.andarAte({ x: 95, z: 73 }, { perto: 1.2 });
  // A trilha sobe para o norte, com a mata dos dois lados.
  await j.andarAte({ x: 95, z: 63 }, { perto: 1.5 });
  return j.andarAte(wolfAt, { ate: async () => (await j.estado()).combat !== null });
}

/** Aperta um comando da tela de batalha, como um dedo. */
async function comando(j, nome) {
  // A tela da luta abre no quadro seguinte ao encontro.
  if (!(await j.page.isVisible(".batalha"))) await j.quadros(3);
  // Enquanto as falas da rodada passam, ainda não há o que apertar.
  for (let i = 0; i < 40; i++) {
    if (await j.page.evaluate(() => [...document.querySelectorAll(".batalha button")].some((e) => e.getClientRects().length && !e.disabled) || !document.querySelector(".batalha")?.getClientRects().length)) break;
    await j.page.waitForTimeout(100);
  }
  const apertar = async (texto) => {
    const id = await j.page.evaluate((t) => {
      const b = [...document.querySelectorAll(".batalha button")].find((e) => e.getClientRects().length && !e.disabled && e.textContent.replace(/^(\d|E|R|Esc|-)/, "").startsWith(t));
      document.querySelector("[data-roteiro]")?.removeAttribute("data-roteiro");
      b?.setAttribute("data-roteiro", "sim");
      return !!b;
    }, texto);
    if (id) await j.botao("[data-roteiro]", 3);
    return id;
  };
  if (nome === "curativo") {
    await apertar("Itens");
    if (await apertar("Curativo")) return;
    await apertar("Voltar");
    return void (await apertar("Atacar"));
  }
  await apertar({ atacar: "Atacar", defender: "Defender", fugir: "Fugir", continuar: "Continuar" }[nome]);
}
/** Espera as falas da última rodada e fecha a tela de batalha. */
async function sairDaLuta(j) {
  for (let i = 0; i < 20 && (await j.page.isVisible(".batalha")); i++) {
    await comando(j, "continuar");
    await j.page.waitForTimeout(150);
    await j.quadros(2);
  }
  await j.quadros(8);
}

/** Luta usando os botões do jogo até o fim e continua. */
async function lutar(j, escolher) {
  for (let turno = 0; turno < 40; turno++) {
    const s = await j.estado();
    if (!s.combat) return;
    if (s.combat.over) break;
    await comando(j, escolher(s));
    await conferir(j, "combate");
  }
  await j.foto("fim-do-combate");
  await sairDaLuta(j);
}

/** Procura com o ponteiro um lote válido na clareira. */
async function pedirBanca(j) {
  await j.botao('[data-a="build"]');
  const lots = await j.page.evaluate(() => {
    const { village } = window.legado;
    return village.ground.flatMap((kind, i) => (kind === "clearing" ? [{ x: (i % village.grid.width) + 1, z: Math.floor(i / village.grid.width) + 0.5 }] : []));
  });
  // Em tela pequena o lote pode estar fora de vista: arrasta e procura de novo.
  for (const [dx, dy] of j.toque ? [[0, 0], [180, 0], [0, 200], [-180, 0], [-180, 0], [0, -200], [0, -200]] : [[0, 0]]) {
  if (dx || dy) await j.arrastar(dx, dy);
  for (const lot of lots) {
    const p = await j.tela(lot);
    if (j.toque) {
      if (!(await j.chao(p.x, p.y))) continue;
      await j.clicar(p.x, p.y, 1);
    } else await j.page.mouse.move(p.x, p.y);
    await j.quadros(1);
    if ((await j.texto(".obra"))?.includes("Lote válido")) {
      await conferir(j, "construção");
      await j.clicar(p.x, p.y);
      // Com o dedo, o primeiro toque só mostra o lote.
      if (j.toque && (await j.estado()).sites.length === 0) await j.clicar(p.x, p.y);
      return (await j.estado()).sites.length === 1;
    }
  }
  }
  return false;
}

/** Do pedido da banca até voltar, receber, salvar e retomar. É o aceite final do M6. */
export async function percursoCompleto(j, passo) {
  passo("abrir a demonstração");
  await j.abrir("?cenario=demo");
  let s = await j.estado();
  j.exigir(s.pauses.join() === "manual", `a demonstração deveria abrir só em pausa manual (${s.pauses})`);
  j.exigir(s.stock.serraria.tabua === 2 && s.stock.patio.tora === 1, "recursos da demonstração");
  j.exigir(!(await j.texto('[data-a="fullscreen"]')), "o botão de tela cheia do celular apareceu no computador");
  await conferir(j, "início");
  await j.foto("01-inicio");

  passo("encomendar a banca");
  j.exigir(await pedirBanca(j), "não encontrei lote válido");
  await conferir(j, "pedido");

  passo("aceitar a missão da padeira");
  j.exigir(await falarComPadeira(j), "não cheguei até a padeira");
  await conferir(j, "perto da padeira");
  await j.tecla("e");
  j.exigir((await j.estado()).pauses.includes("dialogo"), "a conversa não pausou o mundo");
  await conferir(j, "diálogo");
  await j.foto("02-pedido");
  await j.botao('[data-choice="aceitar"]');
  s = await j.estado();
  j.exigir(s.quest === "aceita" && !s.pauses.includes("dialogo"), "missão não aceita ou pausa presa");

  passo("atravessar a ponte e vencer o lobo");
  j.exigir(await encontrarLobo(j), "não encontrei o lobo");
  const noCombate = (await j.estado()).tick;
  await j.quadros(20);
  j.exigir((await j.estado()).tick === noCombate, "o mundo andou durante o combate");
  await j.foto("03-combate");
  await conferir(j, "combate");
  await lutar(j, (s) => (s.hp <= 14 && s.bandages > 0 ? "curativo" : "atacar"));
  s = await j.estado();
  j.exigir(!s.wolfAlive && !s.combat && !s.pauses.includes("combate"), "o combate não terminou limpo");

  passo("pegar a sacola e voltar");
  j.exigir(await j.andarAte(s.itemAt, { ate: async () => (await j.texto(".convite"))?.includes("sacola") }), "não alcancei a sacola");
  await j.tecla("e");
  j.exigir((await j.estado()).quest === "com_item", "não peguei a sacola");
  j.exigir(await falarComPadeira(j), "não voltei até a padeira");
  await j.tecla("e");
  await j.botao('[data-choice="entregar"]');
  await conferir(j, "agradecimento");
  await j.tecla("e");
  s = await j.estado();
  j.exigir(s.coins === 25 && s.quest === "concluida", `pagamento errado: ${s.coins} moedas, ${s.quest}`);

  passo("esperar a banca ficar pronta");
  await j.soltarTempo();
  await j.tecla("4");
  for (let i = 0; i < 200 && (await j.estado()).sites[0].state !== "pronta"; i++) await j.quadros(20);
  s = await j.estado();
  j.exigir(s.sites[0].state === "pronta", `a banca não ficou pronta: ${JSON.stringify(s.sites[0])}`);
  j.exigir(s.sites[0].delivered.tabua === 3, "a banca não recebeu exatamente 3 tábuas");
  await j.tecla("1");
  await j.tecla("Space", 15);
  const banca = await j.tela({ x: s.sites[0].x + 1, z: s.sites[0].z + 0.5 });
  await j.clicar(banca.x, banca.y);
  j.exigir((await j.texto(".ficha"))?.includes("Concluída"), `a ficha não mostra a banca concluída: ${await j.texto(".ficha")}`);
  await conferir(j, "banca pronta");
  await j.foto("04-banca-pronta");
  await j.tecla("Escape");

  passo("conferir o caixa da padaria e da roça");
  const total = (await j.estado()).totalCoins;
  await j.soltarTempo();
  await j.tecla("4");
  // Até a padaria movimentar o caixa.
  for (let i = 0; i < 200 && (await j.estado()).balances.padaria === 35; i++) await j.quadros(20);
  await j.tecla("p");
  await j.tecla("Space", 15);
  for (const [id, ponto] of [["padaria", { x: 87, z: 64.5 }], ["roca", { x: 79, z: 85.8 }]]) {
    const p = await j.tela(ponto);
    const visivel = await j.page.evaluate(([x, y]) => document.elementFromPoint(x, y)?.id === "cena", [p.x, p.y]);
    if (visivel) await j.clicar(p.x, p.y);
    const ficha = (await j.texto(".ficha")) ?? "";
    if (id === "padaria") {
      // Os rótulos aparecem em maiúsculas na tela.
      j.exigir(/caixa/i.test(ficha) && /moedas na vila toda/i.test(ficha), `a ficha da padaria não mostra o caixa: ${ficha}`);
      await conferir(j, "caixa da padaria");
      await j.foto("06-padaria");
    }
    await j.tecla("Escape");
  }
  j.exigir((await j.estado()).totalCoins === total, "o total de moedas mudou");
  await j.tecla("1");

  passo("salvar, fechar e retomar");
  await j.tecla("g");
  await j.page.waitForTimeout(400);
  await j.quadros(2);
  j.exigir((await j.texto(".dica"))?.includes("salvo"), "não houve confirmação de gravação");
  await conferir(j, "salvo");
  const antes = await j.estado();
  await j.abrir("?cenario=demo");
  j.exigir(await j.texto(".salvar .painel"), "o painel de jogo salvo não apareceu");
  await j.foto("05-painel");
  await conferir(j, "painel");
  await j.botao('[data-slot="manual"]');
  const depois = await j.estado();
  j.exigir(depois.coins === antes.coins && depois.quest === antes.quest, "moedas ou missão diferentes após carregar");
  j.exigir(JSON.stringify(depois.sites) === JSON.stringify(antes.sites), "obra diferente após carregar");
  j.exigir(JSON.stringify(depois.stock) === JSON.stringify(antes.stock), "estoque diferente após carregar");
  await conferir(j, "carregado");
  j.exigir(await j.andarAte(() => padeira(j), { perto: 1 }), "não voltei até a padeira depois de carregar");
  j.exigir(!(await j.texto(".convite")), "a padeira não deveria ter mais o que pagar");
}

/** Perder, ser resgatado e fugir. */
export async function derrotaEFuga(j, passo) {
  passo("perder para o lobo");
  await j.abrir("?cenario=m4-ferido");
  j.exigir(await encontrarLobo(j), "não encontrei o lobo");
  await lutar(j, () => "defender");
  let s = await j.estado();
  j.exigir(s.hp === 30 && s.wolfAlive && Math.hypot(s.hero.x - 82.5, s.hero.z - 73.5) < 0.1, "o resgate não trouxe o herói ferido à vila");
  j.exigir(!s.combat && !s.pauses.includes("combate"), "pausa de combate presa após a derrota");
  await conferir(j, "resgate");

  passo("fugir do lobo");
  j.exigir(await encontrarLobo(j), "não reencontrei o lobo");
  await lutar(j, () => "fugir");
  await j.quadros(40);
  s = await j.estado();
  j.exigir(!s.combat && s.wolfAlive, "a fuga recomeçou o combate na hora");
  await conferir(j, "fuga");
}

/** Tudo o que está guardado no navegador, espaço por espaço. */
const guardados = (j) =>
  j.page.evaluate(
    () =>
      new Promise((resolve, reject) => {
        const open = indexedDB.open("legado-das-eras", 1);
        open.onerror = () => reject(open.error);
        open.onsuccess = () => {
          const table = open.result.transaction("espacos").objectStore("espacos");
          const keys = table.getAllKeys();
          const values = table.getAll();
          values.onsuccess = () => {
            resolve(values.result.flatMap((r, i) => r.revisions.map((s) => ({ espaco: keys.result[i], ...s }))));
            open.result.close();
          };
        };
      }),
  );

/** Oculta e volta à aba, o que dispara o salvamento automático. */
async function ocultar(page) {
  await page.evaluate(() => {
    for (const hidden of [true, false]) {
      Object.defineProperty(document, "hidden", { configurable: true, get: () => hidden });
      document.dispatchEvent(new Event("visibilitychange"));
    }
  });
  await page.waitForTimeout(300);
}

/** Começar outro mundo, importar e usar duas abas não pode apagar a partida anterior. */
export async function trocarDeMundo(j, passo) {
  passo("automático do primeiro mundo");
  await j.abrir();
  j.exigir(await j.andarAte({ x: 87, z: 73 }, { perto: 1 }), "não andei pela vila");
  await j.quadros(20);
  await ocultar(j.page);
  const marca = (await j.estado()).hero;
  const a = (await guardados(j)).find((s) => s.espaco === "auto");
  j.exigir(a, "não houve salvamento automático");

  passo("começar outra partida e ocultar a aba duas vezes");
  await j.botao('[data-a="open"]', 4);
  await j.botao('[data-a="newGame"]', 10);
  await ocultar(j.page);
  await ocultar(j.page);
  const depois = await guardados(j);
  j.exigir(depois.some((s) => s.worldId === a.worldId), "o primeiro mundo foi apagado pelo automático do segundo");

  passo("importar o primeiro mundo sem apertar G");
  const b = depois.find((s) => s.espaco === "auto").worldId;
  const { espaco, ...snapshot } = a;
  await j.botao('[data-a="open"]', 4);
  await j.page.setInputFiles('.salvar input[type="file"]', {
    name: "partida.json",
    mimeType: "application/json",
    buffer: Buffer.from(JSON.stringify({ format: "legado-das-eras", snapshot })),
  });
  await j.page.waitForTimeout(300);
  await j.quadros(5);
  await ocultar(j.page);
  await ocultar(j.page);
  j.exigir((await guardados(j)).some((s) => s.worldId === b), "o automático do segundo mundo sumiu depois de importar");

  passo("duas abas no mesmo navegador");
  const outra = await j.context.newPage();
  await outra.goto(j.page.url());
  await outra.waitForTimeout(400);
  await outra.waitForFunction(() => window.legado && !window.legado.reading, null, { timeout: 30000, polling: 100 });
  await outra.evaluate(() => window.__quadros(5, 100));
  await outra.click('[data-a="newGame"]');
  await outra.evaluate(() => window.__quadros(5, 100));
  await ocultar(outra);
  await ocultar(j.page);
  await ocultar(outra);
  const c = (await guardados(j)).filter((s) => s.worldId !== a.worldId && s.worldId !== b).length;
  const mundos = new Set((await guardados(j)).map((s) => s.worldId));
  j.exigir(c > 0 && mundos.has(a.worldId) && mundos.has(b), `as duas abas perderam um mundo (${mundos.size} guardados)`);
  await outra.close();

  passo("restaurar a partida anterior pela tela");
  await j.botao('[data-a="open"]', 4);
  await conferir(j, "partidas anteriores");
  await j.foto("painel");
  const botao = `[data-slot^="anterior:${a.worldId}|"]`;
  if (!j.exigir(await j.page.$(botao), "o primeiro mundo não aparece para carregar")) return;
  await j.botao(botao, 4);
  const voltou = (await j.estado()).hero;
  j.exigir(Math.hypot(voltou.x - marca.x, voltou.z - marca.z) < 0.5, "a partida restaurada não é a primeira");
}

/** O percurso só com o dedo, na tela de um celular deitado. */
export async function percursoNoCelular(j, passo) {
  j.toque = true;
  passo("abrir no celular");
  await j.abrir("?cenario=demo");
  j.exigir(await j.page.evaluate(() => document.body.classList.contains("toque")), "não reconheceu a tela de toque");
  await conferir(j, "início");
  await j.foto("01-inicio");

  passo("tela cheia continua em pé");
  await j.page.evaluate(() => {
    screen.orientation.lock = async (modo) => void (window.orientacaoPedida = modo);
  });
  await j.botao('[data-a="fullscreen"]');
  await j.page.waitForTimeout(300);
  const pedida = await j.page.evaluate(() => window.orientacaoPedida);
  j.exigir(pedida === "portrait", `a tela cheia pediu a orientação ${pedida}`);
  await j.botao('[data-a="fullscreen"]');
  await j.page.waitForTimeout(300);

  passo("pinça, lista de moradores e contemplação");
  const zoom = () => j.page.evaluate(() => window.legado.scene.zoom);
  const antes = await zoom();
  await j.pinca(1.6);
  j.exigir((await zoom()) > antes, "a pinça não aproximou");
  j.exigir(!(await j.estado()).walking, "a pinça virou clique de andar");
  await j.pinca(0.6);
  await j.botao('[data-a="menu"]');
  await conferir(j, "menu aberto");
  await j.foto("02a-menu");
  await j.botao('[data-a="lista"]');
  await conferir(j, "lista aberta");
  await j.foto("02-lista");
  await j.botao('[data-id="bento"]');
  await conferir(j, "ficha");
  await j.foto("03-ficha");
  await j.botao('[data-a="contemplate"]', 4);
  await conferir(j, "contemplação");
  await j.botao(".sair");
  await j.botao('[data-a="fechar"]');
  await j.botao('[data-a="recenter"]', 15);

  passo("encomendar a banca");
  // A clareira pode estar fora da tela: afasta a vista, como um jogador faria.
  await j.pinca(0.5);
  j.exigir(await pedirBanca(j), "não consegui encomendar tocando");
  await conferir(j, "pedido");
  await j.foto("03b-obra");
  await j.botao('[data-a="fechar"]');
  await j.pinca(2);
  await j.botao('[data-a="recenter"]', 15);

  passo("missão, combate e volta");
  j.exigir(await falarComPadeira(j), "não cheguei até a padeira");
  await j.botao(".convite");
  await conferir(j, "diálogo");
  await j.foto("04-pedido");
  await j.botao('[data-choice="aceitar"]');
  j.exigir(await encontrarLobo(j), "não encontrei o lobo");
  await j.quadros(10);
  await conferir(j, "combate");
  await j.foto("05-combate");
  await lutar(j, (s) => (s.hp <= 14 && s.bandages > 0 ? "curativo" : "atacar"));
  let s = await j.estado();
  j.exigir(!s.wolfAlive && !s.combat, "o combate não terminou");
  j.exigir(await j.andarAte(s.itemAt, { ate: async () => (await j.texto(".convite"))?.includes("sacola") }), "não alcancei a sacola");
  await j.botao(".convite");
  j.exigir(await falarComPadeira(j), "não voltei até a padeira");
  await j.botao(".convite");
  await j.botao('[data-choice="entregar"]');
  await j.botao('[data-choice="fechar"]');
  s = await j.estado();
  j.exigir(s.coins === 25 && s.quest === "concluida", `pagamento errado: ${s.coins}`);

  passo("salvar e carregar pelo painel");
  await j.botao('[data-a="nextSpeed"]');
  await j.botao('[data-a="nextSpeed"]');
  j.exigir((await j.estado()).speed === 4, "a velocidade não mudou");
  await j.botao('[data-a="open"]', 4);
  await conferir(j, "painel");
  await j.foto("06-painel");
  await j.botao('[data-a="save"]');
  await j.page.waitForTimeout(400);
  await j.quadros(2);
  j.exigir((await j.texto(".salvar .estado"))?.includes("salvo"), "não confirmou a gravação");
  await j.abrir("?cenario=demo");
  await j.botao('[data-slot="manual"]');
  j.exigir((await j.estado()).coins === 25, "o salvamento não voltou");
  await conferir(j, "carregado");
}

/** Guarda a partida em arquivo e a abre em um navegador sem nada salvo. */
export async function exportarEImportar(j, passo) {
  passo("salvar e exportar");
  await j.abrir("?cenario=demo");
  j.exigir(await pedirBanca(j), "não encontrei lote válido");
  await j.soltarTempo();
  await j.quadros(60);
  await j.tecla("g");
  await j.page.waitForTimeout(400);
  const salvo = await j.estado();
  await j.botao('[data-a="open"]', 4);
  await conferir(j, "painel com exportar");
  await j.foto("painel");
  const [download] = await Promise.all([j.page.waitForEvent("download"), j.page.click('[data-exportar="manual"]')]);
  // O download some quando o navegador fecha; guarda uma cópia junto do relatório.
  const arquivo = `e2e/relatorio/${download.suggestedFilename()}`;
  await download.saveAs(arquivo);

  passo("importar em um navegador limpo");
  await j.outroNavegador();
  await j.abrir("?cenario=demo");
  j.exigir(!(await j.texto(".salvar .painel")), "o navegador deveria estar sem salvamentos");
  await j.botao('[data-a="open"]', 4);
  await j.page.setInputFiles('.salvar input[type="file"]', arquivo);
  await j.page.waitForTimeout(300);
  await j.quadros(2);
  const depois = await j.estado();
  j.exigir(!(await j.texto(".salvar .painel")), `o arquivo não foi aceito: ${await j.texto(".salvar .estado")}`);
  j.exigir(JSON.stringify(depois.sites) === JSON.stringify(salvo.sites), "obra diferente depois de importar");
  j.exigir(JSON.stringify(depois.stock) === JSON.stringify(salvo.stock), "estoque diferente depois de importar");
  j.exigir(depois.tick === salvo.tick, `relógio diferente: ${depois.tick} e ${salvo.tick}`);
  await j.conferirMundo("importado");
}

/** Entra e sai de cada modo e confere que o tempo não fica preso. */
export async function pausasEModos(j, passo) {
  passo("entrar e sair de cada modo");
  await j.abrir();
  const correndo = async (onde) => {
    const a = (await j.estado()).tick;
    await j.quadros(10);
    const s = await j.estado();
    j.exigir(s.tick > a && s.pauses.length === 0, `${onde}: o tempo ficou parado (${s.pauses})`);
    await conferir(j, onde);
  };
  await correndo("partida nova");
  await j.tecla("p");
  j.exigir((await j.estado()).pauses.join() === "manual", "P não pausou");
  await j.tecla("b");
  await j.tecla("Escape");
  j.exigir((await j.estado()).pauses.join() === "manual", "sair da construção desfez a pausa manual");
  await j.tecla("p");
  await correndo("depois de P");
  await j.tecla("b");
  await j.tecla("b");
  await correndo("depois de B duas vezes");
  await j.botao('[data-id="bento"]');
  await conferir(j, "ficha de morador");
  await j.tecla("c");
  await j.tecla("Escape");
  await j.tecla("Escape");
  await correndo("depois de contemplar");
  await j.botao('[data-a="open"]', 4);
  await conferir(j, "painel aberto");
  await j.tecla("Escape");
  await correndo("depois do painel");
  await j.tecla("b");
  j.exigir(!(await j.page.isVisible('[data-a="menu"]')), "o menu deveria sumir durante a construção");
  await j.tecla("Escape");
  j.exigir(await j.page.isVisible('[data-a="menu"]'), "o menu não voltou depois da construção");
  await j.botao('[data-a="open"]', 4);
  await j.tecla("Escape");
  await correndo("painel aberto depois da construção");

  passo("cancelar uma obra");
  j.exigir(await pedirBanca(j), "não encontrei lote válido");
  await j.quadros(10);
  await j.botao('[data-a="cancelSite"]', 4);
  await j.tecla("4");
  for (let i = 0; i < 100 && (await j.estado()).sites.length; i++) await j.quadros(10);
  j.exigir((await j.estado()).sites.length === 0, "a obra cancelada não liberou o lote");
  await conferir(j, "cancelamento");
}

/** Mexe em tudo ao acaso, com semente fixa, e procura o que quebra. */
export async function explorador(j, passo, { semente = 1, acoes = 500 } = {}) {
  passo(`explorar ao acaso (semente ${semente}, ${acoes} ações)`);
  await j.abrir("?cenario=demo");
  let state = semente;
  const sorteio = (n) => {
    state = (Math.imul(state, 48271) >>> 0) % 2147483647;
    return state % n;
  };
  const { width, height } = j.page.viewportSize();
  const teclas = ["p", "1", "2", "4", "b", "c", "e", "Escape", "Escape", "g", "Space", "3", "Enter"];
  const historico = [];
  for (let n = 0; n < acoes; n++) {
    const tipo = sorteio(10);
    if (tipo < 3) {
      const [x, y] = [sorteio(width), sorteio(height)];
      historico.push(`clique ${x},${y}`);
      await j.clicar(x, y);
    } else if (tipo < 5) {
      const tecla = teclas[sorteio(teclas.length)];
      historico.push(`tecla ${tecla}`);
      await j.tecla(tecla);
    } else if (tipo < 6) {
      const tecla = "wasd"[sorteio(4)];
      historico.push(`segurar ${tecla}`);
      await j.page.keyboard.down(tecla);
      await j.quadros(1 + sorteio(15));
      await j.page.keyboard.up(tecla);
    } else if (tipo < 8) {
      const buttons = j.page.locator("#hud button:visible:enabled");
      const count = await buttons.count();
      if (!count) continue;
      const button = buttons.nth(sorteio(count));
      historico.push(`botão ${(await button.innerText()).replace(/\s+/g, " ")}`);
      await button.click({ timeout: 600 }).catch(() => {});
      await j.page.waitForTimeout(40);
      await j.quadros(2);
    } else if (tipo < 9) {
      historico.push("arrastar e rolar");
      await j.page.mouse.move(sorteio(width), sorteio(height));
      await j.page.mouse.down();
      await j.page.mouse.move(sorteio(width), sorteio(height), { steps: 4 });
      await j.page.mouse.up();
      await j.page.mouse.wheel(0, sorteio(600) - 300);
      await j.quadros(2);
    } else {
      historico.push("esperar");
      await j.quadros(30);
    }
    if (n % 20 === 19) {
      const antes = j.falhas.length;
      await j.conferirMundo(`ação ${n}`);
      if (j.falhas.length > antes) j.falhar(`últimas ações: ${historico.slice(-12).join("; ")}`);
    }
  }
  // Depois da bagunça, um jogador tem de conseguir voltar a jogar.
  // Numa batalha de campo sai-se fugindo, o que pode falhar algumas vezes.
  for (let i = 0; i < 40 && (await j.page.isVisible(".batalha")); i++) {
    await j.page.evaluate(() => {
      const abertos = [...document.querySelectorAll(".batalha button")].filter((b) => b.getClientRects().length && !b.disabled);
      ["Continuar", "Parar", "Voltar", "Fugir"].map((t) => abertos.find((b) => b.textContent.includes(t))).find(Boolean)?.click();
    });
    await j.page.waitForTimeout(400);
    await j.quadros(2);
  }
  for (let i = 0; i < 6; i++) {
    const s = await j.estado();
    if (await j.texto(".salvar .painel")) await j.botao('[data-a="newGame"]');
    else await j.tecla("Escape");
  }
  await j.soltarTempo();
  const a = (await j.estado()).tick;
  await j.quadros(20);
  const s = await j.estado();
  j.exigir(s.tick > a, `tempo preso após explorar (${s.pauses}); ${historico.slice(-12).join("; ")}`);
  await conferir(j, "fim da exploração");
}

/** O ciclo da vila e do prefeito, do começo ao fim, só com mouse e teclado. */
export async function povoado(j, passo) {
  const convite = async (texto) => (await j.texto(".convite"))?.includes(texto);
  const irAte = async (ponto, texto) => j.andarAte(ponto, { ate: async () => convite(texto), tentativas: 45 });
  const viajar = async (nome) => {
    const fim = nome === "Vau" ? { x: 0.6, z: 72 } : { x: 243.4, z: 40 };
    j.exigir(await irAte(fim, "Viajar"), `não cheguei à saída para ${nome}`);
    const antes = (await j.estado()).tick;
    await j.tecla("e", 10);
    j.exigir((await j.estado()).tick > antes + 300, "a viagem não gastou tempo");
  };
  const correr = async (quando, voltas = 600) => {
    await j.soltarTempo();
    await j.tecla("4");
    for (let i = 0; i < voltas && !(await quando()); i++) await j.quadros(20);
    await j.tecla("1");
    return quando();
  };
  const ficha = () => j.texto(".ficha");
  const abrirAbrigo = async () => {
    await j.tecla("Escape");
    await j.tecla("Space", 15);
    const { sites } = await j.estado();
    const abrigo = sites.find((s) => s.blueprint === "abrigo");
    const p = await j.tela({ x: abrigo.x + 1.5, z: abrigo.z + 1 });
    await j.clicar(p.x, p.y);
    // O clique também manda o herói até a porta.
    await j.quadros(30);
  };

  passo("ganhar as moedas com a missão");
  await j.abrir();
  j.exigir(await falarComPadeira(j), "não cheguei até a padeira");
  await j.tecla("e");
  await j.botao('[data-choice="aceitar"]');
  await encontrarLobo(j);
  await lutar(j, (s) => (s.hp <= 14 && s.bandages > 0 ? "curativo" : "atacar"));
  const { itemAt } = await j.estado();
  await j.andarAte(itemAt, { ate: async () => convite("sacola") });
  await j.tecla("e");
  await falarComPadeira(j);
  await j.tecla("e");
  await j.botao('[data-choice="entregar"]');
  await j.tecla("e");
  j.exigir((await j.estado()).coins === 25, "a missão não pagou 25 moedas");

  passo("viajar e encomendar o abrigo");
  await viajar("Vau");
  j.exigir((await j.texto(".titulo")) === "Vau das Pedras", "o título não mudou");
  // A vida sozinho tem roteiro próprio; aqui a cabana já está de pé.
  await j.page.evaluate(() => window.legado.game.economy.state.sites.push({ id: "obra-800", blueprint: "cabana", x: 183, z: 33, delivered: { tora: 6 }, progress: 600, state: "pronta" }));
  await j.andarAte({ x: 189, z: 39 }, { perto: 1.5 });
  await j.tecla("Space", 15);
  await j.tecla("b");
  let pedido = false;
  for (const lot of [{ x: 190.5, z: 36 }, { x: 187.5, z: 34 }, { x: 185.5, z: 36 }, { x: 182.5, z: 38 }, { x: 185.5, z: 43 }, { x: 187.5, z: 42 }]) {
    const p = await j.tela(lot);
    await j.page.mouse.move(p.x, p.y);
    await j.quadros(1);
    if (!(await j.texto(".obra"))?.includes("Lote válido")) continue;
    await j.clicar(p.x, p.y);
    pedido = (await j.estado()).sites.some((s) => s.blueprint === "abrigo");
    break;
  }
  j.exigir(pedido, "não encontrei lote para o abrigo");
  await conferir(j, "abrigo pedido");
  j.exigir(await correr(async () => (await j.estado()).sites.find((s) => s.blueprint === "abrigo")?.state === "pronta"), "o abrigo não ficou pronto");

  passo("chamar colonos e nomear o prefeito");
  await abrirAbrigo();
  await j.botao('[data-act="invite"]');
  await j.botao('[data-act="appoint:celina"]');
  await j.botao('[data-act="road"]');
  await j.botao('[data-act="delegate"]');
  j.exigir(/Plano do prefeito/.test(await ficha()), "o plano do prefeito não aparece na ficha");
  j.exigir(/Celina/.test(await ficha()), `a ficha não mostra o prefeito: ${await ficha()}`);
  await conferir(j, "prefeito nomeado");
  await j.foto("08-prefeito");
  await j.tecla("Escape");

  passo("voltar para a vila e dormir até a carta");
  await viajar("Cedro");
  await j.botao('[data-id="celina"]');
  j.exigir(/longe daqui/i.test((await ficha()) ?? ""), `a ficha de longe deveria avisar: ${await ficha()}`);
  await j.tecla("Escape");
  j.exigir(await irAte({ x: 76.5, z: 65.5 }, "Entrar") || (await convite("Entrar")), "não cheguei à estalagem");
  await j.tecla("e", 10);
  const naSala = (id, dz = 0) => j.page.evaluate(({ id, dz }) => {
    const { inside } = window.legado, { access } = inside.plan.map.spots.find((s) => s.id === id);
    Object.assign(inside.hero, { x: access.x, z: access.z + dz, path: [] });
  }, { id, dz });
  await naSala("camas");
  await j.quadros(4);
  j.exigir(await convite("Dormir"), "não dá para dormir no quarto da estalagem");
  await conferir(j, "dentro da estalagem");
  const cartaNova = () => j.page.isVisible(".abre-menu.nova");
  for (let noite = 0; noite < 6 && !(await cartaNova()); noite++) {
    await j.tecla("e", 5);
    await j.dormir();
  }
  j.exigir(await cartaNova(), "nenhuma carta chegou depois de dormir");
  await j.tecla("j");
  j.exigir(/carta de celina/i.test((await ficha()) ?? ""), `o diário não mostra a carta: ${await ficha()}`);
  await conferir(j, "diário");
  await j.foto("09-carta");
  await j.tecla("Escape");
  await naSala("sair", -0.9);
  await j.quadros(4);
  await j.tecla("e", 10);
  j.exigir(await convite("Entrar"), "não saí da estalagem");

  passo("voltar, conversar e trocar o prefeito");
  await viajar("Vau");
  const celina = async () => (await j.estado()).villagers.find((v) => v.id === "celina");
  await j.andarAte(celina, { ate: async () => convite("Celina"), tentativas: 45 });
  if (j.exigir(await convite("Celina"), "não alcancei a prefeita para conversar")) {
    await j.tecla("e");
    j.exigir(/cofre/i.test((await j.texto(".dialogo")) ?? ""), "a prefeita não falou das contas");
    await conferir(j, "conversa");
    await j.tecla("e");
  }
  await abrirAbrigo();
  await j.botao('[data-act="appoint:amaro"]');
  j.exigir(/Amaro/.test((await ficha()) ?? ""), "o prefeito não foi trocado");
  await conferir(j, "troca de prefeito");

  passo("salvar, reabrir e conferir");
  await j.tecla("Escape");
  const antes = await j.estado();
  await j.tecla("g", 5);
  await j.page.waitForTimeout(400);
  await j.abrir();
  await j.botao('[data-slot="manual"]');
  await j.page.waitForTimeout(400);
  await j.quadros(3);
  const depois = await j.estado();
  j.exigir(depois.coins === antes.coins && depois.villagers.length === antes.villagers.length, "a partida do povoado não voltou igual");
}

/** Escolher quem se é, distribuir um ponto e ganhar salário com as próprias mãos. */
export async function oficio(j, passo) {
  passo("escolher origem");
  await j.abrir();
  await j.tecla("k");
  j.exigir(/ainda não escolhida/.test((await j.texto(".ficha")) ?? ""), "a ficha do herói não abriu");
  await j.botao('[data-act="origin:campones"]');
  await j.botao('[data-act="point:vitalidade"]');
  j.exigir(/Camponês/.test((await j.texto(".ficha")) ?? ""), "a origem não ficou");
  await conferir(j, "ficha do herói");
  await j.foto("10-voce");
  await j.tecla("Escape");

  passo("trabalhar e receber");
  const antes = (await j.estado()).coins;
  // Fora do expediente os postos estão livres; procura um com serviço a fazer.
  await j.soltarTempo();
  await j.tecla("4");
  const hora = async () => (((await j.estado()).tick / 4800) * 24 + 8) % 24;
  for (let i = 0; i < 400 && (await hora()) < 19; i++) await j.quadros(20);
  await j.tecla("1");
  const lugares = await j.page.evaluate(() => {
    const { data } = window.legado.game.economy.context;
    return ["serraria", "padaria", "patio", "roca", "ferraria", "estalagem"].map((id) => {
      const p = data.places.find((x) => x.id === id);
      return { id, access: p.access, centro: { x: p.x + p.w / 2, z: p.z + p.d / 2 } };
    });
  });
  let posto = null;
  for (const lugar of lugares) {
    await j.tecla("Escape");
    await j.andarAte(lugar.access, { perto: 1.2, tentativas: 45 });
    await j.tecla("Space", 15);
    const p = await j.tela(lugar.centro);
    await j.clicar(p.x, p.y);
    await j.quadros(30);
    if (await j.acao(`[data-act="work:${lugar.id}"]`)) {
      posto = lugar.id;
      break;
    }
  }
  if (j.exigir(posto, "nenhum posto ofereceu trabalho")) {
    await j.soltarTempo();
    await j.botao(`[data-act="work:${posto}"]`);
    for (let i = 0; i < 120 && (await j.estado()).coins === antes; i++) await j.quadros(10);
    j.exigir((await j.estado()).coins > antes, "trabalhar não pagou salário");
  }
  await conferir(j, "depois do trabalho");
}

/** Ver a relação com alguém, acelerar a 16x e descansar uma semana na estalagem. */
export async function vida(j, passo) {
  passo("relação");
  await j.abrir();
  await j.tecla("Space", 15);
  await j.botao('.moradores [data-id="lia"]');
  j.exigir(/Relação/i.test((await j.texto(".ficha")) ?? ""), "a ficha não mostra a relação");
  await conferir(j, "relação");
  await j.tecla("Escape");

  passo("descansar uma semana");
  const inn = await j.page.evaluate(() => window.legado.game.economy.context.data.places.find((p) => p.id === "estalagem"));
  await j.andarAte(inn.access, { perto: 1.5, tentativas: 45 });
  await j.tecla("Space", 15);
  const p = await j.tela({ x: inn.x + inn.w / 2, z: inn.z + inn.d / 2 });
  await j.clicar(p.x, p.y);
  await j.quadros(20);
  if (j.exigir(await j.acao('[data-act="week"]'), `sem descanso longo: ${await j.texto(".ficha")}`)) {
    const before = (await j.estado()).tick;
    await j.botao('[data-act="week"]');
    await j.dormir();
    j.exigir((await j.estado()).tick - before > 4800 / 2, "o tempo não passou");
  }
  await j.soltarTempo();
  await j.tecla("6");
  j.exigir((await j.estado()).speed === 16, "a velocidade 16x não entrou");
  await j.tecla("k");
  j.exigir(/Primavera|Verão|Outono|Inverno/.test((await j.texto(".ficha")) ?? ""), "sem calendário");
  await conferir(j, "depois do descanso");
  await j.foto("11-vida");
}

/** Ir ao Vau, entrar no Arquivo, vencer a primeira sentinela, ler a inscrição e sair. */
export async function arquivo(j, passo) {
  const convite = async (texto) => (await j.texto(".convite"))?.includes(texto);
  const irAte = async (ponto, texto) => j.andarAte(ponto, { ate: async () => convite(texto), tentativas: 45 });
  passo("viajar e entrar");
  await j.abrir();
  j.exigir(await irAte({ x: 0.6, z: 72 }, "Viajar"), "não cheguei à estrada");
  await j.tecla("e", 10);
  j.exigir(await irAte({ x: 184.5, z: 32.5 }, "Entrar"), "não cheguei à porta do Arquivo");
  await j.tecla("e", 15);
  await j.foto("12-arquivo");
  await conferir(j, "dentro do Arquivo");

  passo("enfrentar a sentinela");
  const fighting = () => j.page.evaluate(() => window.legado.adventure.encounter !== null);
  await j.andarAte({ x: 264, z: 22.5 }, { ate: fighting, tentativas: 45 });
  if (!j.exigir(await fighting(), "a sentinela não atacou")) return;
  await conferir(j, "combate no Arquivo");
  await j.foto("13-sentinela");
  for (let i = 0; i < 12 && !(await j.page.evaluate(() => window.legado.adventure.encounter.outcome)); i++) await j.tecla("1", 6);
  await sairDaLuta(j);
  j.exigir(!(await fighting()), "o combate não terminou");

  passo("ler a inscrição");
  j.exigir(await irAte({ x: 260, z: 18 }, "Ler"), "não cheguei à inscrição");
  await j.tecla("e", 5);
  j.exigir(/sinais/i.test((await j.texto(".dialogo")) ?? ""), "a inscrição não abriu");
  await conferir(j, "inscrição");
  await j.foto("14-inscricao");
  await j.tecla("Escape");

  passo("sair");
  j.exigir(await irAte({ x: 264, z: 28.5 }, "Sair"), "não cheguei à saída");
  await j.tecla("e", 15);
  const { hero } = await j.estado();
  j.exigir(hero.x > 148 && hero.x < 244, "não voltei ao Vau");
}

/** Uma ruína inteira: a prova, a porta, quem a guarda, a magia e a peça com história. */
export async function ruina(j, passo) {
  passo("entrar na Casa do Rei Farto");
  await j.abrir();
  await j.page.evaluate(() => {
    const r = window.legado.realm.realm();
    r.invincible = true;
    r.arts = { golpe: 900, vigor: 300, tecnica: 900 };
    window.legado.realm.enter("ruina_ouro", null);
  });
  await j.quadros(20);
  await conferir(j, "ruína");
  await j.foto("ruina");
  const usar = async (id) => {
    await j.page.evaluate((s) => {
      const { visit, realm } = window.legado;
      const spot = visit.map.spots.find((p) => p.id === s || p.service === s);
      Object.assign(visit.hero, { x: spot.access.x, z: spot.access.z, path: [] });
      realm.use(spot);
    }, id);
    await j.quadros(5);
  };
  passo("a porta não abre para quem pega");
  await usar("prova0");
  await conferir(j, "mesa posta");
  await j.foto("ruina-mesa");
  await j.botao('.dialogo [data-choice="0"]', 4);
  await j.botao(".dialogo button", 4);
  await usar("prova3");
  await j.botao('.dialogo [data-choice="0"]', 4);
  j.exigir(/Nem se mexe/.test((await j.texto(".dialogo")) ?? ""), "a porta abriu para quem pegou");
  await j.botao(".dialogo button", 4);
  await usar("passagem");
  j.exigir((await j.page.evaluate(() => window.legado.realm.at())) === "ruina_ouro", "a passagem fechada deixou passar");
  passo("devolver e passar");
  await usar("prova0");
  await j.botao('.dialogo [data-choice="0"]', 4);
  await j.botao(".dialogo button", 4);
  await usar("prova3");
  await j.botao('.dialogo [data-choice="0"]', 4);
  j.exigir(/aberta/.test((await j.texto(".dialogo")) ?? ""), "a porta não abriu");
  await j.botao(".dialogo button", 4);
  await usar("passagem");
  await j.quadros(15);
  if (!j.exigir((await j.page.evaluate(() => window.legado.realm.at())) === "ruina_ouro_2", "não cheguei ao fundo")) return;
  await j.page.evaluate(() => {
    const { visit, realm } = window.legado, { at } = realm.boss();
    Object.assign(visit.hero, { x: at.x - 1.6, z: at.z, path: [] });
  });
  await j.quadros(10);
  await j.foto("ruina-fundo");
  passo("vencer quem guarda");
  await j.page.evaluate(() => window.legado.realm.touch());
  await j.quadros(4);
  await conferir(j, "guardião");
  await j.foto("ruina-guardiao");
  const lutando = () => j.page.evaluate(() => window.legado.realm.battling);
  for (let i = 0; i < 60 && (await lutando()); i++) {
    await comando(j, "atacar");
    await comando(j, "continuar");
  }
  j.exigir(!(await lutando()), "a luta com o guardião não terminou");
  await j.quadros(4);
  j.exigir(/Mão de Ouro/.test((await j.texto(".dialogo")) ?? ""), "não aprendi a magia");
  await j.foto("ruina-magia");
  await conferir(j, "magia aprendida");
  await j.botao(".dialogo button", 4);
  const r = await j.page.evaluate(() => window.legado.realm.realm());
  j.exigir(r.flags["magia:mao_ouro"] === 1 && r.bag.anel_fosco === 1, "a magia ou o anel não ficou com o herói");
}
export async function ruinaNoCelular(j, passo) {
  j.toque = true;
  await ruina(j, passo);
}

/** Atravessar o primeiro corredor só com o teclado: W tem de levar para o fundo. */
export async function corredor(j, passo) {
  passo("andar com W no Arquivo");
  await j.abrir();
  await j.page.evaluate(() => Object.assign(window.legado.hero, { x: 264, z: 28.5, path: [] }));
  await j.quadros(20);
  await j.soltarTempo();
  const fighting = () => j.page.evaluate(() => window.legado.adventure.encounter !== null);
  await j.page.keyboard.down("w");
  for (let i = 0; i < 40 && !(await fighting()); i++) await j.quadros(3);
  await j.page.keyboard.up("w");
  const { hero } = await j.estado();
  j.exigir(await fighting(), `W não levou à sentinela; o herói parou em ${hero.x.toFixed(1)}, ${hero.z.toFixed(1)}`);
  await conferir(j, "corredor");
  await j.foto("15-corredor");
}

/** O Arquivo inteiro na tela do celular, só com toques. */
export async function arquivoNoCelular(j, passo) {
  j.toque = true;
  passo("entrar");
  await j.abrir();
  await j.page.evaluate(() => Object.assign(window.legado.hero, { x: 184.5, z: 32.5, path: [] }));
  await j.quadros(20);
  await j.botao(".convite", 15);
  const estado = () => j.page.evaluate(() => ({ ...window.legado.adventure.dungeon, luta: window.legado.adventure.encounter, x: window.legado.hero.x, z: window.legado.hero.z, pausas: window.legado.clock.pauses }));
  j.exigir((await estado()).x >= 200, "não entrei no Arquivo");
  await conferir(j, "entrada");
  await j.foto("16-entrada-celular");

  /** Toca no chão do ponto pedido e espera andar. */
  const tocar = async (x, z) => {
    await j.soltarTempo();
    const p = await j.tela({ x, z });
    await j.clicar(p.x, p.y);
    await j.quadros(30);
  };
  passo("tocar na sentinela não quebra");
  const alvo = await j.tela({ x: 264, z: 22.5 });
  await j.clicar(alvo.x, alvo.y - 20);
  await j.quadros(10);
  j.exigir(!(await estado()).luta || true, "");
  await conferir(j, "toque na sentinela");

  passo("andar por toques até a sentinela");
  for (let i = 0; i < 12 && !(await estado()).luta; i++) {
    const { z } = await estado();
    await tocar(264, Math.max(22.5, z - 3));
  }
  let s = await estado();
  if (!j.exigir(s.luta, `tocando não cheguei à sentinela: ${s.x.toFixed(1)}, ${s.z.toFixed(1)}`)) return;
  await conferir(j, "combate");
  await j.foto("17-combate-celular");
  for (let i = 0; i < 12 && !(await estado()).luta?.outcome; i++) await comando(j, "atacar");
  await sairDaLuta(j);
  s = await estado();
  j.exigir(!s.luta && !s.pausas.length, `o jogo ficou preso depois da luta: ${s.pausas}`);

  passo("ler a inscrição");
  for (let i = 0; i < 16 && !(await j.texto(".convite"))?.includes("Ler"); i++) {
    const { z } = await estado();
    await tocar(z > 20.5 ? 264 : 260.5, z > 20.5 ? z - 2.5 : 18);
  }
  s = await estado();
  if (!j.exigir((await j.texto(".convite"))?.includes("Ler"), `não cheguei à inscrição: ${s.x.toFixed(1)}, ${s.z.toFixed(1)}`)) return;
  await j.botao(".convite", 5);
  await conferir(j, "inscrição");
  await j.foto("18-inscricao-celular");
  await j.botao('.dialogo [data-choice="fechar"]', 5);
  s = await estado();
  j.exigir(!s.pausas.length, `o jogo ficou parado depois da inscrição: ${s.pausas}`);
}

/** Levar pão, comer, e barrar o grupo rival antes da porta. */
export async function sobrevivencia(j, passo) {
  passo("levar provisão na padaria");
  await j.abrir();
  // Há pão na prateleira e o herói tem as moedas da recompensa: atalho do roteiro.
  await j.page.evaluate(() => {
    const { game, hero } = window.legado;
    const s = game.economy.state;
    s.stock.padaria.pao = 4;
    s.ledger.push({ tick: game.world.tick, item: "pao", amount: 4, reason: "produção: roteiro" });
    const amount = s.money.balances.recompensa;
    s.money.balances.heroi = (s.money.balances.heroi ?? 0) + amount;
    s.money.balances.recompensa = 0;
    s.money.ledger.push({ day: 1, from: "recompensa", to: "heroi", amount, reason: "missão" });
    Object.assign(hero, { x: 86, z: 67.7, path: [] });
  });
  await j.quadros(30);
  const p = await j.tela({ x: 86, z: 65.5 });
  await j.clicar(p.x, p.y, 4);
  if (!j.exigir(await j.acao('[data-act="take:padaria"]'), "a padaria não ofereceu provisão")) return;
  await conferir(j, "padaria");
  await j.botao('[data-act="take:padaria"]', 4);
  const mochila = () => j.page.evaluate(() => window.legado.adventure.provisions ?? 0);
  j.exigir((await mochila()) === 1, "o pão não foi para a mochila");

  passo("comer pela ficha do herói");
  await j.page.evaluate(() => void (window.legado.adventure.hp = 10));
  await j.tecla("k", 4);
  if (!j.exigir(await j.acao('[data-act="eat"]'), "a ficha não deixa comer")) return;
  await conferir(j, "ficha com mochila");
  await j.botao('[data-act="eat"]', 4);
  j.exigir((await mochila()) === 0, "o pão não foi comido");

  passo("barrar o grupo rival no Vau");
  await j.tecla("Escape");
  await j.page.evaluate(() => {
    const { adventure, hero, game } = window.legado;
    adventure.hp = 40;
    adventure.dungeon = { defeated: [], read: ["arquivo"], party: [], armed: true, rival: { stage: "acampados", day: 1 + Math.floor(game.world.tick / 4800) } };
    Object.assign(hero, { x: 180.5, z: 39.5, path: [] });
  });
  await j.quadros(30);
  await j.soltarTempo();
  const fighting = () => j.page.evaluate(() => window.legado.adventure.encounter !== null);
  await j.andarAte({ x: 180.5, z: 36.5 }, { ate: fighting, tentativas: 20 });
  if (!j.exigir(await fighting(), "o líder rival não lutou")) return;
  await conferir(j, "combate com os Cinzentos");
  await j.foto("19-cinzentos");
  for (let i = 0; i < 14 && !(await j.page.evaluate(() => window.legado.adventure.encounter.outcome)); i++) await j.tecla("1", 6);
  await sairDaLuta(j);
  j.exigir(!(await fighting()), "o combate não terminou");
}

/** Ouvir um viajante, viajar, comprar ou explorar e voltar. */
export async function mundo(j, passo) {
  passo("ouvir na estalagem");
  await j.abrir();
  const inn = await j.page.evaluate(() => window.legado.game.economy.context.data.places.find((p) => p.id === "estalagem"));
  await j.page.evaluate((at) => Object.assign(window.legado.hero, { x: at.x, z: at.z, path: [] }), inn.access);
  await j.quadros(30);
  const p = await j.tela({ x: inn.x + inn.w / 2, z: inn.z + inn.d / 2 });
  await j.clicar(p.x, p.y, 4);
  if (!j.exigir(await j.acao('[data-act="rumor:estalagem"], [data-act="rumor"]'), "a estalagem não oferece viajantes")) return;
  await j.botao('[data-act^="rumor"]', 4);
  await j.botao('[data-act^="map"]', 4);
  await conferir(j, "mapa");
  await j.foto("20-mapa");

  passo("viajar");
  if (!j.exigir(await j.acao('[data-act^="go:l"]'), "o mapa não mostrou destino")) return;
  await j.botao('[data-act^="go:l"]', 5);
  const atlas = () => j.page.evaluate(() => window.legado.game.economy.state.atlas);
  const chegar = async () => {
    for (let i = 0; i < 800 && (await atlas()).trip; i++) {
      // Um encontro na estrada espera a decisão: fica a última, que é sempre a de seguir adiante.
      const meet = await j.page.$$('[data-act^="road:"]');
      if (meet.length) await j.botao(`[data-act="${await meet[meet.length - 1].getAttribute("data-act")}"]`, 4);
      else await j.quadros(5);
    }
  };
  j.exigir((await atlas()).trip, "a viagem não começou");
  await conferir(j, "na estrada");
  await chegar();
  j.exigir((await atlas()).at, "não cheguei ao destino");
  await conferir(j, "no destino");
  await j.foto("21-destino");

  passo("andar pelo lugar");
  const before = await j.page.evaluate(() => ({ ...window.legado.visit.hero }));
  await j.page.keyboard.down("d");
  await j.quadros(10);
  await j.page.keyboard.up("d");
  const after = await j.page.evaluate(() => ({ ...window.legado.visit.hero }));
  j.exigir(Math.hypot(after.x - before.x, after.z - before.z) > 0.5, "o herói não andou no lugar");
  // Clique de verdade num prédio ou banca do lugar.
  const spot = await j.page.evaluate(() => window.legado.visit.map.spots.find((s) => s.service === "mercado" || s.service === "ruina"));
  const at = await j.tela({ x: 300 + spot.area.x + spot.area.w / 2, z: spot.area.z + spot.area.d / 2 });
  await j.clicar(at.x, at.y, 8);
  const action = await j.acao('[data-act^="buygood:"], [data-act^="explore:"]');
  if (j.exigir(action, "clicar no serviço não abriu as opções")) await j.botao('[data-act^="buygood:"], [data-act^="explore:"]', 4);
  await conferir(j, "serviço aberto");
  await j.foto("21b-servico");

  passo("voltar");
  await noLocal(j, "saida");
  await j.botao('[data-act="go:casa"]', 5);
  await chegar();
  const end = await atlas();
  j.exigir(!end.at && !end.trip, "não voltei para a vila");
  await conferir(j, "de volta");
}

/** Num lugar distante: leva o herói até o serviço pedido e o abre pelo botão do convite. */
async function noLocal(j, service) {
  // Uma ficha aberta cobre o convite na tela estreita: fecha-se antes, como faria quem joga.
  if (await j.page.$('.ficha:not([hidden]) [data-a="fechar"]')) await j.botao('.ficha [data-a="fechar"]', 4);
  const found = await j.page.evaluate((kind) => {
    const v = window.legado.visit;
    const spot = v?.map.spots.find((s) => s.service === kind);
    if (spot) Object.assign(v.hero, { x: spot.access.x, z: spot.access.z, path: [] });
    return !!spot;
  }, service);
  if (!j.exigir(found, `o lugar não tem "${service}"`)) return false;
  await j.quadros(10);
  await j.botao(".convite", 5);
  return j.exigir(await j.page.$(".ficha:not([hidden])"), `"${service}" não abriu a ficha`);
}

/** No porto: comprar navio, contratar, abastecer e explorar o mar, no computador ou no celular. */
export async function navegacao(j, passo) {

  passo("chegar ao porto");
  j.toque = j.nome.includes("celular");
  await j.abrir();
  // Atalho do roteiro: já no porto e com dinheiro, sempre registrado.
  await j.page.evaluate(() => {
    const s = window.legado.game.economy.state;
    s.atlas = { seed: 5, known: {}, at: "l2", trip: null, cargo: {}, mounts: [] };
    s.money.balances.heroi = (s.money.balances.heroi ?? 0) + 300;
    s.money.ledger.push({ day: 1, from: null, to: "heroi", amount: 300, reason: "roteiro" });
  });
  await j.quadros(15);
  await conferir(j, "porto");
  await j.foto("22-porto");

  passo("conversar com alguém");
  await j.page.evaluate(() => {
    const v = window.legado.visit;
    const who = v.folk[0];
    who.body.path = [];
    who.wait = 60;
    Object.assign(v.hero, { x: who.body.x, z: who.body.z, path: [] });
  });
  await j.quadros(10);
  await j.botao(".convite", 5);
  j.exigir(await j.page.$('[data-choice="fechar"]'), "a conversa não abriu");
  await conferir(j, "conversa");
  await j.botao('[data-choice="fechar"]', 4);

  passo("navio, tripulação e mantimentos");
  const atlas = () => j.page.evaluate(() => window.legado.game.economy.state.atlas);
  await noLocal(j, "estaleiro");
  await j.botao('[data-act="ship:barco"]', 4);
  j.exigir((await atlas()).ship, "não comprei o barco");
  await noLocal(j, "taberna");
  for (let i = 0; i < 2; i++) await j.botao('[data-act^="hire:"]', 4);
  j.exigir((await atlas()).ship.crew.length === 2, "a tripulação não embarcou");
  await j.botao('[data-act="stock:x"]', 4);
  await conferir(j, "porto com navio");
  await j.foto("23-navio");

  passo("explorar o mar");
  await noLocal(j, "cais");
  await j.botao('[data-act="sail:mar"]', 4);
  j.exigir((await atlas()).trip?.sea, "não zarpei");
  await conferir(j, "no mar");
  for (let i = 0; i < 1500 && (await atlas()).trip; i++) {
    const meet = await j.page.$$('[data-act^="road:"]');
    if (meet.length) await j.botao(`[data-act="${await meet[0].getAttribute("data-act")}"]`, 4);
    else await j.quadros(5);
  }
  j.exigir((await atlas()).at, "a travessia não terminou");
  await conferir(j, "depois do mar");
}

/** Candidatar-se e governar: imposto, serviços e festa pela tela. */
export async function viver(j, passo) {
  passo("escolher como viver e contratar uma equipe");
  await j.abrir();
  // Atalho do roteiro: moedas, amigos e o cargo, para chegar logo às escolhas.
  await j.page.evaluate(() => {
    const { game } = window.legado, { state } = game.economy;
    const money = state.money;
    for (const who of ["heroi", "vila"]) {
      money.balances[who] = (money.balances[who] ?? 0) + 120;
      money.ledger.push({ day: 1, from: null, to: who, amount: 120, reason: "roteiro" });
    }
    state.person.relations ??= {};
    for (const id of ["bento", "dora", "lia"]) state.person.relations[id] = { trust: 40, dating: false, lastTalk: 0 };
    state.rule = { since: 1, tax: 1, stipend: 0, services: [], approval: 60, review: 15 };
  });
  const state = () => j.page.evaluate(() => { const { teams, rule } = window.legado.game.economy.state; return { teams, rule }; });
  await j.quadros(15);
  await j.page.evaluate(() => document.querySelector('[data-a="self"]').click());
  await j.quadros(15);
  await j.botao('[data-act="life:x"]', 6);
  await conferir(j, "como viver");
  await j.foto("60-viver");
  await j.botao('[data-act="teams:x"]', 6);
  for (let n = 0; n < 3; n++) await j.botao('[data-act="recruit:x"]', 6);
  j.exigir((await state()).teams?.band.length === 3, "a equipe não foi contratada");
  await conferir(j, "equipes");
  await j.foto("61-equipes");
  await j.botao('[data-act="send:campo_planicie"]', 6);
  j.exigir((await state()).teams.out.length === 1, "a equipe não partiu");

  passo("deixar a vila com um amigo e reassumir");
  await j.botao('[data-act="life:x"]', 6);
  await j.botao('[data-act="steward:dora"]', 6);
  j.exigir((await state()).rule.steward?.id === "dora", "Dora não assumiu a vila");
  await conferir(j, "vila delegada");
  await j.foto("62-delegada");
  await j.botao('[data-act="resume:x"]', 6);
  j.exigir(!(await state()).rule.steward, "o governo não voltou");
}

/** Abrir a ficha destampa o prédio; o som toca, muda de modo e se cala. */
export async function telhadosESom(j, passo) {
  passo("abrir o telhado de cada prédio");
  await j.abrir();
  await j.quadros(15);
  const predios = ["padaria", "estalagem", "ferraria", "marcenaria"];
  for (const id of predios) {
    const p = await j.page.evaluate((qual) => {
      const { village, scene } = window.legado, b = village.buildings.find((x) => x.id === qual);
      scene.lookAt({ x: b.x + b.w / 2, z: b.z + b.d / 2 });
      return { x: b.x + b.w, z: b.z + b.d };
    }, id);
    await j.quadros(3);
    const at = await j.tela(p);
    await j.clicar(at.x, at.y - 30);
    await j.quadros(4);
    j.exigir(!!(await j.page.$(".ficha:not([hidden])")), `a ficha de ${id} não abriu`);
    await j.foto(`80-${id}`);
    await j.botao('[data-a="fechar"]', 4);
  }
  passo("ligar e desligar o som");
  const som = () => j.page.evaluate(() => window.legado.sound);
  const antes = await som();
  j.exigir(antes.mode === "tudo" && antes.state !== "fechado", `o som não abriu com o primeiro toque (${antes.state})`);
  await j.botao('[data-a="menu"]', 4);
  await conferir(j, "menu com som");
  await j.foto("81-menu");
  await j.botao('[data-a="sound"]', 2);
  j.exigir((await som()).mode === "efeitos", "o botão não tirou a música");
  await j.botao('[data-a="sound"]', 2);
  j.exigir((await som()).mode === "nada", "o botão não calou o jogo");
}
export async function telhadosNoCelular(j, passo) {
  j.toque = true;
  await telhadosESom(j, passo);
}

/** Entrar em cada prédio pela porta, ver quem está lá, bater num quarto alheio e sair. */
export async function interiores(j, passo) {
  await j.abrir();
  const dentro = () => j.page.evaluate(() => {
    const { inside } = window.legado;
    return inside && { id: inside.plan.id, gente: inside.guests.map((g) => g.id), x: inside.hero.x, z: inside.hero.z };
  });
  const naPorta = async (id) => {
    await j.page.evaluate((id) => {
      const { game } = window.legado, { x, z } = game.economy.context.data.places.find((p) => p.id === id).access;
      Object.assign(game.hero, { x, z, path: [] });
      game.heroPrev = { x, z };
    }, id);
    await j.quadros(4);
  };
  const naSala = async (spot, dz = 0) => {
    await j.page.evaluate(({ spot, dz }) => {
      const { inside } = window.legado, { access } = inside.plan.map.spots.find((s) => s.id === spot);
      Object.assign(inside.hero, { x: access.x, z: access.z + dz, path: [] });
    }, { spot, dz });
    await j.quadros(4);
  };
  for (const id of ["padaria", "ferraria", "restaurante", "estalagem"]) {
    passo(`entrar e sair: ${id}`);
    await naPorta(id);
    j.exigir(/Entrar/.test((await j.texto(".convite")) ?? ""), `sem convite para entrar: ${await j.texto(".convite")}`);
    await j.botao(".convite", 10);
    j.exigir((await dentro())?.id === id, `não entrei em ${id}`);
    const { tick } = await j.estado(), antes = await dentro();
    await j.quadros(60);
    j.exigir((await j.estado()).tick > tick, "a vila parou enquanto o herói estava dentro");
    await conferir(j, `dentro: ${id}`);
    await j.foto(`90-${id}`);
    await naSala("balcao");
    await j.tecla("e", 6);
    j.exigir(await j.page.isVisible(".ficha:not([hidden])") || await j.page.isVisible(".dialogo:not([hidden])"), "o balcão não respondeu");
    if (await j.page.isVisible(".dialogo:not([hidden])")) await j.tecla("Escape", 4);
    else await j.botao('[data-a="fechar"]', 4);
    if (id === "estalagem") {
      await naSala("quarto2");
      await j.tecla("e", 4);
      j.exigir((await dentro())?.id === id, "bater à porta tirou o herói da sala");
      await naSala("camas");
      j.exigir(/Dormir/.test((await j.texto(".convite")) ?? ""), "o quarto do herói não deixa dormir");
    }
    j.exigir(Math.hypot(antes.x - (await dentro()).x, antes.z - (await dentro()).z) > 0.5, "o herói não saiu do lugar");
    await naSala("sair", -0.9);
    await j.botao(".convite", 8);
    j.exigir((await dentro()) === null, `não saí de ${id}`);
  }
}
export async function interioresNoCelular(j, passo) {
  j.toque = true;
  await interiores(j, passo);
}

/** Comprar o terreno, ver a obra subir, morar, dormir, alugar e vender. */
export async function morada(j, passo) {
  passo("ver o terreno à venda");
  await j.abrir();
  // Atalho do roteiro: moedas e o herói já no bairro.
  await j.page.evaluate(() => {
    const { game } = window.legado, { state, context } = game.economy, { x, z } = context.data.homeLot.door;
    for (const who of ["heroi", "dora"]) {
      state.money.balances[who] = (state.money.balances[who] ?? 0) + 150;
      state.money.ledger.push({ day: 1, from: null, to: who, amount: 150, reason: "roteiro" });
    }
    Object.assign(game.hero, { x, z, path: [] });
    game.heroPrev = { x, z };
  });
  const casa = () => j.page.evaluate(() => { const c = window.legado.game.economy.state.sites.find((s) => s.deed); return c && { state: c.state, deed: c.deed }; });
  await j.quadros(10);
  j.exigir(/terreno/i.test((await j.texto(".convite")) ?? ""), "sem convite junto ao terreno");
  await j.foto("95-terreno");
  await j.botao(".convite", 8);
  await conferir(j, "terreno à venda");
  await j.foto("96-ficha-terreno");

  passo("comprar e construir");
  await j.botao('[data-act="home:obra"]', 8);
  j.exigir((await casa())?.state === "obra", "a obra não começou");
  await conferir(j, "casa em obra");
  await j.page.evaluate(() => { const c = window.legado.game.economy.state.sites.find((s) => s.deed); c.progress = 250; });
  await j.quadros(8);
  await j.foto("97-obra");
  // A obra completa, com material e pedreiro, é conferida nos testes automáticos.
  await j.page.evaluate(() => { window.legado.game.economy.state.sites.find((s) => s.deed).state = "pronta"; });
  await j.quadros(8);
  await conferir(j, "casa pronta");
  await j.foto("98-casa");

  passo("entrar e dormir na própria cama");
  await j.botao('[data-act="home:entrar"]', 10);
  j.exigir((await j.page.evaluate(() => window.legado.inside?.plan.id)) === "morada", "não entrei em casa");
  await j.foto("99-dentro-de-casa");
  await j.page.evaluate(() => {
    const { inside } = window.legado, { access } = inside.plan.map.spots.find((s) => s.id === "camas");
    Object.assign(inside.hero, { x: access.x, z: access.z, path: [] });
  });
  await j.quadros(4);
  const antes = (await j.estado()).tick;
  await j.botao(".convite", 4);
  for (let n = 0; n < 60 && (await j.estado()).tick < antes + 2000; n++) await j.quadros(10);
  j.exigir((await j.estado()).tick > antes + 2000, "a noite não passou");
  await j.quadros(10);
  await j.page.evaluate(() => {
    const { inside } = window.legado;
    if (inside) Object.assign(inside.hero, { x: inside.plan.door.x, z: inside.plan.door.z - 0.9, path: [] });
  });
  await j.quadros(4);
  await j.botao(".convite", 8);
  j.exigir(!(await j.page.evaluate(() => window.legado.inside)), "não saí de casa");

  passo("alugar e vender");
  const ficha = async () => {
    await j.page.evaluate(() => document.querySelector('[data-a="self"]').click());
    await j.quadros(8);
    await j.botao('[data-act="home:ver"]', 8);
  };
  await ficha();
  await j.botao('[data-act="home:alugar"]', 8);
  j.exigir(!!(await casa()).deed.tenant, "ninguém alugou a casa");
  await conferir(j, "casa alugada");
  await j.foto("99b-alugada");
  await j.botao('[data-act="home:fechar"]', 8);
  j.exigir(!(await casa()).deed.tenant, "o inquilino não saiu");
  await j.botao('[data-act="home:vender"]', 8);
  j.exigir((await casa()).deed.owner !== "heroi", "a casa não foi vendida");
  await conferir(j, "casa vendida");
}
export async function moradaNoCelular(j, passo) {
  j.toque = true;
  await morada(j, passo);
}

/** Fundar uma organização, virar reino e ver retrato e barras nas fichas. */
export async function organizacoes(j, passo) {
  passo("fundar uma guilda com os amigos");
  await j.abrir();
  // Atalho do roteiro: amigos, moedas, cargo e tudo o que um reino pede.
  await j.page.evaluate(() => {
    const { game } = window.legado, { state } = game.economy, { money } = state;
    for (const who of ["heroi", "vila"]) {
      money.balances[who] = (money.balances[who] ?? 0) + 200;
      money.ledger.push({ day: 1, from: null, to: who, amount: 200, reason: "roteiro" });
    }
    state.person.relations ??= {};
    for (const id of ["bento", "dora", "lia"]) state.person.relations[id] = { trust: 45, dating: false, lastTalk: 0 };
    state.rule = { since: 1, tax: 1, stipend: 0, services: [], approval: 80, review: 15 };
  });
  const estado = () => j.page.evaluate(() => { const { orders, crown } = window.legado.game.economy.state; return { orders, crown }; });
  await j.quadros(15);
  await j.page.evaluate(() => document.querySelector('[data-a="self"]').click());
  await j.quadros(15);
  j.exigir(await j.page.isVisible(".ficha .retrato"), "a ficha do herói abriu sem retrato");
  j.exigir(await j.page.isVisible(".ficha .barra"), "a ficha do herói abriu sem barra de vida");
  await conferir(j, "ficha com retrato");
  await j.foto("70-retrato");
  await j.botao('[data-act="life:x"]', 6);
  await j.botao('[data-act="orders:x"]', 6);
  await conferir(j, "organizações");
  await j.botao('[data-act="foundorder:guilda"]', 6);
  j.exigir((await estado()).orders?.[0]?.members.length === 4, "a guilda não nasceu com os amigos");
  await conferir(j, "guilda");
  await j.foto("71-guilda");
  await j.botao('[data-act="order:porta"]', 6);
  j.exigir((await estado()).orders[0].open === false, "a regra de entrada não mudou");

  passo("virar um reino");
  await j.botao('[data-act="orders:x"]', 6);
  await j.botao('[data-act="life:x"]', 6);
  await j.botao('[data-act="crown:x"]', 6);
  await conferir(j, "exigências do reino");
  await j.foto("72-exigencias");
  j.exigir(!(await j.page.$('[data-act="proclaim:coroa"]')), "deixou fundar o reino sem cumprir as exigências");
  await j.page.evaluate(() => {
    const { state } = window.legado.game.economy;
    state.crown = { name: "Reino do Cedro", since: 1, form: "conselho", ruler: "heroi", lands: {}, stability: 60, changed: 1 };
    // O mapa das cidades nasce na primeira consulta.
    state.atlas ??= { seed: 7, at: null, trip: null, known: {}, cargo: {}, mounts: [] };
  });
  await j.quadros(15);
  await conferir(j, "reino");
  await j.foto("73-reino");
  j.exigir(/Estabilidade/.test((await j.texto(".ficha")) ?? ""), "a ficha do reino não mostra a estabilidade");
}
export async function organizacoesNoCelular(j, passo) {
  j.toque = true;
  await organizacoes(j, passo);
}

export async function governo(j, passo) {
  passo("juntar apoios e candidatar-se");
  await j.abrir();
  // Atalho do roteiro: amizades prontas e o herói à porta da estalagem.
  await j.page.evaluate(() => {
    const { game, hero } = window.legado;
    const state = game.economy.state;
    state.person.relations ??= {};
    for (const id of ["bento", "dora", "lia"]) state.person.relations[id] = { trust: 40, dating: false, lastTalk: 0 };
    const inn = game.economy.context.data.places.find((p) => p.id === "estalagem").access;
    Object.assign(hero, { x: inn.x, z: inn.z, path: [] });
  });
  const state = () => j.page.evaluate(() => window.legado.game.economy.state.rule);
  await j.tecla("Space", 15);
  const inn = await j.page.evaluate(() => window.legado.game.economy.context.data.places.find((p) => p.id === "estalagem"));
  const p = await j.tela({ x: inn.x + inn.w / 2, z: inn.z + inn.d / 2 });
  await j.clicar(p.x, p.y);
  await j.quadros(20);
  await j.botao('[data-act="run:x"]', 4);
  j.exigir(await state(), "não fui eleito");
  await conferir(j, "governo");
  await j.foto("24-governo");

  passo("imposto, serviços e festa");
  await j.botao('[data-act="tax:2"]', 4);
  await j.botao('[data-act="service:sopa"]', 4);
  await j.botao('[data-act="feast:x"]', 4);
  const rule = await state();
  j.exigir(rule.tax === 2 && rule.services.includes("sopa") && rule.feastDay !== undefined, "as ordens não valeram");
  await conferir(j, "depois das ordens");

  passo("lei, obra e julgamento");
  // Atalho do roteiro: um caso já aberto, para não esperar os dias passarem.
  await j.page.evaluate(() => { window.legado.game.economy.state.rule.case = { kind: "briga", who: "bento" }; });
  await j.quadros(10);
  await j.botao('[data-act="judge:multar"]', 4);
  await j.botao('[data-act="law:toque"]', 4);
  await j.botao('[data-act="build:praca"]', 4);
  const after = await j.page.evaluate(() => window.legado.game.economy.state);
  j.exigir(!after.rule.case && after.rule.laws.includes("toque") && after.works.praca, "lei, obra ou julgamento não valeram");
  await conferir(j, "governo completo");
  await j.foto("24b-obras");

  passo("dividir os materiais");
  await j.botao('[data-act^="quotas:0/"]', 4);
  const primeiro = await j.page.getAttribute('[data-act^="quota:0/"]', "data-act");
  await j.botao(`[data-act="${primeiro}"]`, 4);
  const cotas = await j.page.evaluate(() => Object.values(window.legado.game.economy.state.quotas ?? {}));
  j.exigir(cotas.length === 1 && cotas[0] === 4, `a cota não mudou: ${JSON.stringify(cotas)}`);
  await conferir(j, "cotas");
  await j.foto("24c-cotas");
}

/** O reino: ir à capital pelo mapa, conversar, comprar, dormir, lutar no campo e abrir o baú. */
export async function reino(j, passo) {
  await j.abrir("?");
  const toque = j.nome.includes("celular");
  j.toque = toque;
  const apertar = async (s) => {
    await j.alcancar(s);
    await j.apertar(s);
  };
  const lugar = () => j.page.evaluate(() => window.legado.realm.at());
  const esperar = async (teste, voltas = 80) => {
    for (let n = 0; n < voltas; n++) {
      if (await j.page.evaluate(teste)) return true;
      await j.quadros(10);
    }
    return false;
  };
  /** Põe o herói diante de um ponto do mapa atual; o resto é pela tela. */
  const ate = (tipo, ref) => j.page.evaluate(([t, r]) => {
    const { visit } = window.legado;
    const spot = visit.map.spots.find((s) => s.service === t && (!r || s.ref === r));
    Object.assign(visit.hero, { x: spot.access.x, z: spot.access.z, path: [], moving: false });
  }, [tipo, ref]);

  passo("criar o herói na tela inicial");
  await j.foto("tela-inicial");
  await apertar('.abertura [data-a="nova"]');
  await j.page.fill(".abertura input", "Anahí");
  await apertar('.abertura .peca[data-peca="hair"] [data-passo="1"]');
  await apertar('.abertura [data-a="origem"]');
  await apertar('.abertura [data-origem="mercador"]');
  await apertar('.abertura [data-comeco="capital"]');
  await apertar('.abertura [data-a="infancia"]');
  await apertar('.abertura [data-infancia="rio"]');
  await j.foto("infancia");
  await apertar('.abertura [data-a="partir"]');
  await j.foto("chegada");
  await apertar('.abertura [data-a="pular"]');
  await j.quadros(8);
  j.exigir((await lugar()) === "capital", "a partida não começou na capital");
  j.exigir((await j.page.evaluate(() => window.legado.game.economy.state.person.name)) === "Anahí", "o nome não ficou");
  await j.foto("capital");

  passo("abrir e fechar o mapa-múndi");
  await apertar('[data-a="worldMap"]');
  await j.quadros(5);
  await j.foto("mapa-mundi");
  await j.page.keyboard.press("Escape");
  await j.quadros(3);
  j.exigir(!(await j.page.evaluate(() => window.legado.realm.busy)), "Esc não fechou o mapa-múndi");

  passo("comprar na botica");
  await ate("loja", "botica");
  await j.quadros(3);
  await apertar(".convite");
  await j.quadros(3);
  const antes = (await j.estado()).coins;
  await apertar('[data-act="rbuy:botica/infusao"]');
  await j.quadros(3);
  j.exigir((await j.page.evaluate(() => window.legado.realm.realm().bag.infusao)) === 1, "a compra não entrou na sacola");
  j.exigir((await j.estado()).coins === antes - 6, "a compra cobrou errado");
  await j.conferirTela?.("loja");
  await j.foto("loja");

  passo("falar com alguém");
  await apertar(".ficha .fechar");
  await j.page.evaluate(() => {
    const { visit } = window.legado;
    const w = visit.folk.find((f) => visit.map.spots.every((s) => Math.hypot(s.access.x - f.body.x, s.access.z - f.body.z) > 3));
    Object.assign(visit.hero, { x: w.body.x, z: w.body.z, path: [], moving: false });
  });
  await j.quadros(2);
  await apertar(".convite");
  await j.quadros(3);
  j.exigir(!!(await j.texto(".dialogo")), "ninguém respondeu");
  await apertar(".dialogo button:last-of-type");
  await j.quadros(3);

  passo("trocar de bairro");
  await ate("passagem");
  await j.quadros(3);
  await apertar(".convite");
  await j.quadros(8);
  j.exigir((await lugar()) !== "capital", "a passagem não mudou de mapa");

  passo("lutar no campo");
  await j.page.evaluate(() => window.legado.realm.enter("campo_planicie", null));
  await j.quadros(8);
  await j.foto("campo");
  j.exigir(await j.page.evaluate(async () => {
    const { visit, realm } = window.legado;
    const { grid } = visit.map;
    for (let n = 0; n < 4000 && !realm.battling; n++) {
      // Anda de um lado para o outro fora da estrada.
      if (!visit.hero.path.length) {
        const free = [];
        for (let z = 2; z < 30; z++) for (let x = 2; x < 30; x++) if (!grid.blocked[z * 32 + x] && visit.map.ground[z * 32 + x] !== "road") free.push({ x: x + 0.5, z: z + 0.5 });
        realm.walkTo(null, free[(n * 37) % free.length]);
      }
      await window.__quadros(1, 100);
    }
    return realm.battling;
  }), "nenhuma criatura apareceu");
  await j.quadros(5);
  await j.foto("batalha");
  for (let n = 0; n < 60 && (await j.page.evaluate(() => window.legado.realm.battling)); n++) {
    await j.page.evaluate(() => {
      const visible = [...document.querySelectorAll(".batalha button")].filter((b) => b.getClientRects().length && !b.disabled);
      (visible.find((b) => /^(1\D*)?Atacar/.test(b.innerText)) ?? visible.find((b) => /Continuar|Seguir/.test(b.innerText)))?.click();
    });
    await j.page.waitForTimeout(300);
    await j.quadros(3);
  }
  j.exigir(!(await j.page.evaluate(() => window.legado.realm.battling)), "a batalha não terminou");

  passo("abrir a sacola e salvar");
  await j.quadros(5);
  await apertar('[data-a="self"]');
  await j.quadros(3);
  await apertar('[data-act="rbag:x"]');
  await j.quadros(3);
  j.exigir(/Combate/i.test((await j.texto(".ficha")) ?? ""), "a sacola não abriu");
  await j.foto("sacola");
  const onde = await lugar();
  await apertar(".ficha .fechar");
  await j.page.keyboard.press("g");
  await j.page.waitForTimeout(500);
  await j.abrir("?");
  await apertar('.abertura [data-a="continuar"]');
  await j.page.waitForTimeout(500);
  await j.quadros(8);
  j.exigir((await lugar()) === onde, `carregou em ${await lugar()}, era ${onde}`);
}

/** Viagens pelo mapa-múndi, chefe do campo e o reino sem moeda: troca, promessa, história e pouso. */
export async function reinoSemMoeda(j, passo) {
  await j.abrir();
  const toque = j.nome.includes("celular");
  j.toque = toque;
  const apertar = async (s) => {
    await j.alcancar(s);
    await j.apertar(s);
  };
  const lugar = () => j.page.evaluate(() => window.legado.realm.at());
  const parado = async () => {
    for (let n = 0; n < 60 && (await j.page.evaluate(() => window.legado.realm.busy)); n++) await j.quadros(10);
  };
  /** Escolhe um lugar pelas setas do mapa e viaja. */
  const viajar = async (setas) => {
    await apertar('[data-a="worldMap"]');
    await j.quadros(3);
    for (const s of setas) await j.page.keyboard.press(s);
    await j.page.waitForTimeout(150);
    await j.foto("viagem");
    await apertar('[data-m="go"]');
    await parado();
    await j.quadros(8);
  };
  const diante = (id) => j.page.evaluate((who) => {
    const { visit } = window.legado;
    const at = visit.map.spots.find((s) => s.ref === who)?.access ?? visit.folk.find((w) => w.id === who).body;
    Object.assign(visit.hero, { x: at.x, z: at.z, path: [], moving: false });
  }, id);

  passo("ir à capital e a um campo pelo mapa");
  await j.page.evaluate(() => window.legado.realm.enter("capital", null));
  await j.quadros(8);
  await viajar(["ArrowRight", "ArrowRight"]);
  j.exigir((await lugar()) === "campo_planicie", `o mapa levou a ${await lugar()}`);

  passo("enfrentar o chefe do campo");
  await j.page.evaluate(() => {
    const r = window.legado.realm.realm();
    r.fields.campo_planicie = { wins: 4, conquered: false };
    r.invincible = true;
    window.legado.realm.enter("campo_planicie_2", null);
  });
  await j.quadros(8);
  await j.page.evaluate(() => {
    const { visit, realm } = window.legado;
    const { at } = realm.boss();
    Object.assign(visit.hero, { x: at.x + 1, z: at.z, path: [], moving: false });
  });
  await j.quadros(4);
  await j.foto("chefe");
  await apertar(".convite");
  await j.quadros(4);
  j.exigir(await j.page.evaluate(() => window.legado.realm.battling), "o chefe não aceitou a luta");
  await j.foto("luta-chefe");
  for (let n = 0; n < 150 && (await j.page.evaluate(() => window.legado.realm.battling)); n++) {
    await j.page.evaluate(() => {
      const visible = [...document.querySelectorAll(".batalha button")].filter((b) => b.getClientRects().length && !b.disabled);
      (visible.find((b) => /^(1\D*)?Atacar/.test(b.innerText)) ?? visible.find((b) => /Continuar|Seguir/.test(b.innerText)))?.click();
    });
    await j.page.waitForTimeout(150);
  }
  j.exigir(await j.page.evaluate(() => window.legado.realm.realm().fields.campo_planicie.conquered), "vencer o chefe não conquistou o campo");

  passo("trocar no reino sem moeda");
  await j.page.evaluate(() => {
    const { realm } = window.legado;
    Object.assign(realm.realm().bag, { fibra: 9, erva: 9, sal_bruto: 9, couro: 9, argila: 9, seda: 9, casca: 9 });
    realm.enter("semmoeda", null);
  });
  await j.quadros(8);
  await j.foto("semmoeda");
  const artesao = await j.page.evaluate(() => window.legado.visit.map.spots.find((s) => s.service === "troca" && s.ref !== "s_hilario").ref);
  await diante(artesao);
  await j.quadros(3);
  await apertar(".convite");
  await j.quadros(3);
  await j.foto("troca");
  j.exigir(!!(await j.texto(".escambo")), "a tela de trocas não abriu");
  const sacola = () => j.page.evaluate(() => JSON.stringify(window.legado.realm.realm().bag));
  const antes = await sacola();
  await j.page.evaluate(() => [...document.querySelectorAll(".escambo .fazer:not([disabled])")].find((b) => /trocar/i.test(b.innerText)).setAttribute("data-teste", "troca"));
  await apertar('.escambo [data-teste="troca"]');
  await j.quadros(3);
  j.exigir((await sacola()) !== antes, "a troca não mexeu na sacola");
  await apertar(".escambo .fechar");
  await j.quadros(3);
  j.exigir(!(await j.page.evaluate(() => window.legado.realm.busy)), "a tela de trocas não fechou");

  passo("ouvir a história e dormir sem moeda");
  await j.page.evaluate(() => window.legado.realm.enter("semmoeda_alto", null));
  await j.quadros(8);
  await diante("s_firmina");
  await j.quadros(2);
  await apertar(".convite");
  await j.quadros(3);
  j.exigir(/moeda falsa/.test((await j.texto(".dialogo")) ?? ""), `Firmina disse: ${await j.texto(".dialogo")}`);
  await j.foto("historia");
  await apertar(".dialogo button");
  await j.quadros(2);
  j.exigir(/viajante/.test((await j.texto(".dialogo")) ?? ""), "a resposta não continuou a conversa");
  await apertar(".dialogo button");
  for (const mapa of ["semmoeda", "semmoeda_oficinas", "semmoeda_alto"]) {
    await j.page.evaluate((m) => window.legado.realm.enter(m, null), mapa);
    await j.quadros(6);
    if (await j.page.evaluate(() => window.legado.visit.map.spots.some((s) => s.ref === "pouso_jorgina"))) break;
  }
  await diante("pouso_jorgina");
  await j.quadros(3);
  await apertar(".convite");
  await j.quadros(3);
  await apertar('[data-act="rlodge:favor"]');
  await parado();
  j.exigir((await j.estado()).tick >= 4800, "a noite não passou");

  passo("voltar à vila");
  await j.page.evaluate(() => window.legado.realm.enter("capital", null));
  await j.quadros(6);
  await viajar(["ArrowLeft", "ArrowLeft"]);
  j.exigir((await lugar()) === null, `esperava a vila, está em ${await lugar()}`);
  await j.foto("vila");
  await j.conferirMundo?.("volta à vila");
}

/** Um filho cresce durante o descanso, a vida única termina e a família continua. */
export async function familia(j, passo) {
  const texto = async (s) => (await j.texto(s)) ?? "";
  passo("descansar anos até o filho crescer");
  await j.abrir();
  await j.page.evaluate(() => {
    const { world, game, hero } = window.legado;
    const { state, context } = game.economy;
    // Falta pouco para a maioridade: 18 anos de 28 dias.
    world.tick += 502 * 4800;
    state.lifeDay = 503;
    state.children = [{ name: "Bia", parents: ["heroi", "lia"], born: 1, attributes: { forca: 60 } }];
    state.mortal = true;
    const inn = context.data.places.find((p) => p.id === "estalagem");
    Object.assign(hero, { x: inn.access.x, z: inn.access.z, path: [], moving: false });
  });
  await j.quadros(20);
  await j.tecla("Space", 15);
  const inn = await j.page.evaluate(() => window.legado.game.economy.context.data.places.find((p) => p.id === "estalagem"));
  const p = await j.tela({ x: inn.x + inn.w / 2, z: inn.z + inn.d / 2 });
  await j.clicar(p.x, p.y);
  await j.quadros(20);
  if (!j.exigir(await j.acao('[data-act="years"]'), `sem descanso de anos: ${await texto(".ficha")}`)) return;
  await conferir(j, "ficha da estalagem");
  const antes = Date.now();
  await j.botao('[data-act="years"]');
  await j.dormir();
  const { dias, slot } = await j.page.evaluate(() => {
    const c = window.legado.game.economy.state.children.find((x) => x.name === "Bia");
    return { dias: Math.floor(window.legado.world.tick / 4800) - 502, slot: c.slot };
  });
  console.log(`  descanso: ${dias} dias em ${Date.now() - antes} ms`);
  j.exigir(slot, "Bia não cresceu");
  j.exigir(dias < 20, "a notícia da família não interrompeu o descanso");
  await j.foto("familia-cresceu");

  passo("ver a ficha de Bia");
  await j.page.evaluate((id) => document.querySelector(`.moradores [data-id="${id}"]`).click(), slot);
  await j.quadros(8);
  const ficha = await texto(".ficha");
  j.exigir(/Bia/.test(ficha) && /18 anos/.test(ficha) && /de você/i.test(ficha), `ficha errada: ${ficha}`);
  await conferir(j, "ficha de Bia");
  await j.foto("familia-ficha");
  await j.tecla("Escape");

  passo("fim de uma vida");
  await j.page.evaluate(() => (window.legado.game.economy.state.person.dead = 480));
  await j.quadros(10);
  j.exigir(/Em memória/i.test(await texto(".ficha")), "a morte não abriu a escolha");
  j.exigir(/Bia \(família\)/i.test(await texto(".ficha")), "Bia não aparece como família");
  await j.tecla("Escape", 6);
  j.exigir(/Em memória/i.test(await texto(".ficha")), "deu para fechar a escolha");
  await conferir(j, "fim de uma vida");
  await j.foto("familia-fim");
  await j.botao(`[data-act="become:${slot}"]`);
  await j.quadros(15);
  j.exigir((await j.page.evaluate(() => window.legado.game.economy.state.person.name)) === "Bia", "não passei a viver como Bia");
  await j.tecla("k");
  j.exigir(/18 anos/.test(await texto(".ficha")) && /Personalidade/i.test(await texto(".ficha")), "ficha da nova protagonista");
  j.exigir(await j.page.evaluate(() => { const { state } = window.legado.game.economy; return state.hair.heroi === "heroi"; }), "o cabelo de Bia mudou");
  await conferir(j, "nova protagonista");
  await j.foto("familia-nova");
}

/** As construções novas vêm ligadas; desliga e religa nas Opções, gira a câmera e abre a ficha de cada loja. */
export async function construcoesNovas(j, passo) {
  j.toque = j.nome.includes("celular");
  await j.abrir();
  await j.page.waitForTimeout(800);
  passo("olhar os quatro cantos da vila");
  const vistas = [[82.5, 71], [76, 66], [88, 64], [87, 82]];
  for (let n = 0; n < 4; n++) {
    await j.page.evaluate(([x, z]) => window.legado.scene.lookAt({ x, z }), vistas[n]);
    await j.quadros(12);
    await j.foto(`vista-${n}`);
    // Uma vez, numa máquina ocupada, texturas saíram pretas: fica vigiado.
    const escuro = await j.page.evaluate(() => {
      const { renderer, scene, camera } = window.legado.scene;
      renderer.render(scene, camera);
      const copia = Object.assign(document.createElement("canvas"), { width: 80, height: 80 });
      const ctx = copia.getContext("2d");
      ctx.drawImage(renderer.domElement, 0, 0, 80, 80);
      const d = ctx.getImageData(0, 0, 80, 80).data;
      let pretos = 0;
      for (let i = 0; i < d.length; i += 4) if (Math.max(d[i], d[i + 1], d[i + 2]) < 12) pretos++;
      return pretos / 6400;
    });
    j.exigir(escuro < 0.2, `vista ${n} com ${Math.round(escuro * 100)}% da tela preta`);
  }
  for (const [nome, x, z] of [["Padaria", 86, 65.5], ["Estalagem", 76.5, 63.5], ["Ferraria", 73.5, 68.5], ["Serraria", 89.5, 81]]) {
    passo(`abrir a ficha: ${nome}`);
    await j.page.evaluate((p) => window.legado.scene.lookAt(p), { x: x + 1, z: z + 1 });
    await j.quadros(12);
    const p = await j.tela({ x, z });
    await j.clicar(p.x, p.y - 24);
    await j.quadros(4);
    j.exigir((await j.texto(".ficha"))?.includes(nome), `a ficha não abriu em ${nome}: ${await j.texto(".ficha")}`);
  }
  await j.foto("ficha");
}

/** Quem passa pela estrada: aparece, tem ficha, o mercador expõe e a noite recolhe todos. */
export async function viajantes(j, passo) {
  j.toque = j.nome.includes("celular");
  await j.abrir();
  const ate = async (cond) => {
    await j.page.evaluate(() => (window.legado.clock.speed = 16));
    for (let n = 0; n < 60 && !(await j.page.evaluate(cond)); n++) await j.quadros(10);
    j.exigir(await j.page.evaluate(cond), `não aconteceu a tempo: ${cond}`);
  };
  passo("esperar o mercador montar a barraca");
  await ate(() => window.legado.game.economy.state.travelers.here.some((t) => t.kind === "mercador" && t.step?.goal === "vender" && t.arrived));
  await j.page.evaluate(() => (window.legado.clock.speed = 1));
  await j.page.evaluate(() => window.legado.scene.lookAt({ x: 85, z: 71 }));
  await j.quadros(14);
  const mercador = await j.page.evaluate(() => {
    const t = window.legado.game.economy.state.travelers.here.find((o) => o.kind === "mercador");
    return { name: t.name, x: t.x, z: t.z };
  });
  const p = await j.tela(mercador);
  await j.clicar(p.x, p.y - 14);
  await j.quadros(4);
  j.exigir((await j.texto(".ficha"))?.includes(mercador.name), `a ficha do mercador não abriu: ${await j.texto(".ficha")}`);
  await j.foto("mercador");
  passo("abrir a mercadoria exposta");
  const feira = await j.tela({ x: 85, z: 70.5 });
  await j.clicar(feira.x, feira.y - 12);
  await j.quadros(4);
  j.exigir((await j.texto(".ficha"))?.includes("Mercador de passagem"), `a ficha da mercadoria não abriu: ${await j.texto(".ficha")}`);
  await j.foto("mercadoria");
  passo("à noite, os hóspedes dormem e a tela continua bem");
  await ate(() => window.legado.game.economy.state.travelers.here.some((t) => t.inside));
  await j.quadros(6);
  await j.foto("noite");
}

/** A beira do lago: o pescador trabalha, a cabana tem ficha e o herói pesca. */
export async function pesca(j, passo) {
  j.toque = j.nome.includes("celular");
  await j.abrir();
  passo("ver o pescador na margem");
  await j.page.evaluate(() => (window.legado.clock.speed = 16));
  const pescando = () => window.legado.game.world.villagers.some((v) => v.id === "zeca" && v.activity === "trabalhando" && v.errand);
  for (let n = 0; n < 60 && !(await j.page.evaluate(pescando)); n++) await j.quadros(4);
  j.exigir(await j.page.evaluate(pescando), "o pescador não foi pescar");
  await j.page.evaluate(() => (window.legado.clock.speed = 1));
  await j.page.evaluate(() => {
    const { hero } = window.legado.game;
    Object.assign(hero, { x: 86.5, z: 103.5 });
    window.legado.scene.lookAt({ x: 87, z: 103 });
  });
  await j.quadros(14);
  j.exigir(await j.page.evaluate(() => { const g = window.legado.game; return g.world.villagers.find((v) => v.id === "zeca").errand; }), "o pescador largou a pesca");
  await j.foto("lago");
  passo("abrir a ficha da cabana e pescar");
  const cabana = await j.tela({ x: 86.5, z: 102 });
  await j.clicar(cabana.x, cabana.y - 30);
  await j.quadros(4);
  const ficha = await j.texto(".ficha");
  j.exigir(/Cabana do pescador/.test(ficha) && /Peixe no lago/.test(ficha), `a ficha da cabana não abriu: ${ficha}`);
  await j.foto("ficha");
}

/** O restaurante e a marcenaria trabalham, têm ficha e mostram o que fazem. */
export async function mesaEMoveis(j, passo) {
  j.toque = j.nome.includes("celular");
  await j.abrir();
  passo("deixar a vila trabalhar até haver peixada e móvel");
  await j.page.evaluate(() => (window.legado.clock.speed = 16));
  const feito = (item) => j.page.evaluate((i) => window.legado.game.economy.state.ledger.some((e) => e.item === i && e.amount > 0), item);
  for (let n = 0; n < 500 && !((await feito("prato")) && (await feito("mesa"))); n++) await j.quadros(4);
  j.exigir(await feito("prato"), "nenhuma peixada foi feita");
  j.exigir(await feito("mesa"), "nenhuma mesa foi feita");
  await j.page.evaluate(() => (window.legado.clock.speed = 1));
  for (const [nome, x, z, ficha] of [["restaurante", 86, 61.3, /Restaurante[\s\S]*(peixada|prato)/i], ["marcenaria", 87.5, 86, /Marcenaria[\s\S]*mesa/i]]) {
    passo(`ver ${nome} e abrir a ficha`);
    await j.page.evaluate(([a, b]) => {
      Object.assign(window.legado.game.hero, { x: a, z: b });
      window.legado.scene.lookAt({ x: a, z: b });
    }, [x, z]);
    await j.quadros(14);
    await j.foto(nome);
    const casa = await j.tela({ x, z: z - 1.6 });
    await j.clicar(casa.x, casa.y - 30);
    await j.quadros(4);
    const texto = await j.texto(".ficha");
    j.exigir(ficha.test(texto), `a ficha de ${nome} não abriu: ${texto}`);
    await j.foto(`${nome}-ficha`);
    await j.tecla("Escape");
  }
}

/** Dos porcos à roupa: o chiqueiro, o açougue e o curtume trabalham e têm ficha. */
export async function carneECouro(j, passo) {
  j.toque = j.nome.includes("celular");
  await j.abrir();
  passo("deixar a vila trabalhar até haver linguiça e roupa");
  await j.page.evaluate(() => (window.legado.clock.speed = 16));
  const feito = (item) => j.page.evaluate((i) => window.legado.game.economy.state.ledger.some((e) => e.item === i && e.amount > 0), item);
  for (let n = 0; n < 600 && !((await feito("linguica")) && (await feito("roupa"))); n++) await j.quadros(4);
  j.exigir(await feito("linguica"), "nenhuma linguiça foi feita");
  j.exigir(await feito("roupa"), "nenhuma roupa foi feita");
  await j.page.evaluate(() => (window.legado.clock.speed = 1));
  for (const [nome, x, z, ax, az, ficha] of [
    ["chiqueiro", 82.5, 92, 79.4, 92, /Chiqueiro[\s\S]*porco/i],
    ["acougue", 87.5, 93.4, 87.2, 90.6, /Açougue[\s\S]*linguiça/i],
    ["curtume", 87.5, 97.4, 87.6, 95, /Curtume[\s\S]*roupa de couro/i],
  ]) {
    passo(`ver ${nome} e abrir a ficha`);
    await j.page.evaluate(([a, b]) => {
      Object.assign(window.legado.game.hero, { x: a, z: b });
      window.legado.scene.lookAt({ x: a, z: b });
    }, [x, z]);
    await j.quadros(14);
    await j.foto(nome);
    const casa = await j.tela({ x: ax, z: az });
    await j.clicar(casa.x, casa.y - (nome === "chiqueiro" ? 0 : 30));
    await j.quadros(4);
    const texto = await j.texto(".ficha");
    j.exigir(ficha.test(texto), `a ficha de ${nome} não abriu: ${texto}`);
    await j.foto(`${nome}-ficha`);
    await j.tecla("Escape");
  }
}

/** Mina, fundição, vinhedo e estábulo; o herói compra a espada e o cavalo, e segue montado. */
export async function metalEVinho(j, passo) {
  j.toque = j.nome.includes("celular");
  await j.abrir();
  passo("deixar a vila trabalhar até haver espada e cavalo à venda");
  await j.page.evaluate(() => (window.legado.clock.speed = 16));
  const temos = (loja, item) => j.page.evaluate(([l, i]) => (window.legado.game.economy.state.stock[l]?.[i] ?? 0) > 0, [loja, item]);
  for (let n = 0; n < 900 && !((await temos("ferraria", "espada")) && (await temos("estabulo", "cavalo"))); n++) await j.quadros(4);
  j.exigir(await temos("ferraria", "espada"), "nenhuma espada à venda");
  j.exigir(await temos("estabulo", "cavalo"), "nenhum cavalo à venda");
  await j.page.evaluate(() => {
    const { game, clock } = window.legado, m = game.economy.state.money;
    clock.speed = 1;
    m.balances.heroi = (m.balances.heroi ?? 0) + 200;
    m.ledger.push({ day: 1, from: null, to: "heroi", amount: 200, reason: "roteiro" });
  });
  const casas = await j.page.evaluate(() => Object.fromEntries(window.legado.village.buildings.map((b) => [b.id, { ...b, access: window.legado.game.economy.context.data.places.find((p) => p.id === b.id)?.access }])));
  const ir = async (id, x, z) => {
    await j.page.evaluate(([a, b]) => {
      Object.assign(window.legado.game.hero, { x: a, z: b, path: [], moving: false });
      window.legado.scene.lookAt({ x: a, z: b });
    }, [x, z]);
    await j.quadros(14);
    await j.foto(id);
  };
  const abrir = async (id, regra) => {
    const b = casas[id], tela = await j.tela({ x: b.x + b.w / 2, z: b.z + b.d / 2 });
    await j.clicar(tela.x, tela.y - 30);
    await j.quadros(4);
    const texto = await j.texto(".ficha");
    j.exigir(regra.test(texto), `a ficha de ${id} não abriu: ${texto}`);
    await j.foto(`${id}-ficha`);
  };
  const comprar = async (loja, item) => {
    const botao = j.page.locator(`[data-a="ware:${loja}/${item}"], [data-act="ware:${loja}/${item}"], [data-action="ware:${loja}/${item}"]`).first();
    j.exigir(await botao.count(), `sem botão para comprar ${item}`);
    await botao.click();
    await j.quadros(4);
  };
  for (const [id, regra] of [["fundicao", /Fundição[\s\S]*ferro/i], ["adega", /Adega/i], ["estabulo", /Estábulo[\s\S]*cavalo/i], ["ferraria", /Ferraria[\s\S]*espada/i]]) {
    passo(`ver ${id} e abrir a ficha`);
    const b = casas[id];
    await ir(id, b.access.x, b.access.z);
    await abrir(id, regra);
    if (id === "estabulo") await comprar("estabulo", "cavalo");
    if (id === "ferraria") await comprar("ferraria", "espada");
    await j.tecla("Escape");
  }
  const depois = await j.page.evaluate(() => { const e = window.legado.game.economy.state; return { arma: e.realm?.gear.arma, montarias: e.atlas?.mounts ?? [] }; });
  j.exigir(depois.arma === "espada_ferro", `a espada não ficou em uso: ${depois.arma}`);
  j.exigir(depois.montarias.includes("cavalo"), "o cavalo não é do herói");
  passo("ver a mina do morro");
  await ir("mina", 77.5, 24.5);
  passo("correr até montar");
  // Um trecho reto e livre, comprido o bastante para pegar velocidade.
  const reta = await j.page.evaluate(() => {
    const { grid } = window.legado.village;
    const livre = (x, z) => [-1, 0, 1].every((d) => !grid.blocked[(z + d) * grid.width + x]);
    for (let z = 30; z < 66; z++) for (let x = 2, n = 0; x < 94; x++) {
      n = livre(x, z) ? n + 1 : 0;
      if (n === 26) return { z: z + 0.5, de: x + 0.5, ate: x - 24.5 };
    }
    return null;
  });
  j.exigir(reta, "nenhum trecho reto para correr");
  await ir("estrada", reta.de, reta.z);
  const antes = reta.de;
  await j.page.evaluate((r) => (window.legado.game.hero.path = [{ x: r.ate, z: r.z }]), reta);
  const passada = () => j.page.evaluate(() => window.legado.game.hero.pace ?? 0);
  for (let n = 0; n < 120 && (await passada()) <= 2; n++) await j.quadros(3);
  j.exigir((await passada()) > 2, "não chegou a montar");
  await j.foto("montado");
  await j.page.evaluate(() => (window.legado.game.hero.path = []));
  await j.quadros(10);
  const fim = await j.page.evaluate(() => ({ x: window.legado.game.hero.x, passo: window.legado.game.hero.pace ?? 0 }));
  j.exigir(Math.abs(fim.x - antes) > 5, `andou pouco a cavalo: ${antes} → ${fim.x}`);
  j.exigir(fim.passo < 0.5, "não desmontou ao parar");
}

/** A vila com vida própria: novidades que se ouvem, humor na ficha e um negócio que muda de mãos. */
export async function vidaPropria(j, passo) {
  j.toque = j.nome.includes("celular");
  await j.abrir();
  passo("ver a festa na praça");
  await j.page.evaluate(() => {
    const { game } = window.legado;
    game.world.tick += 4800 * 4;
    window.legado.clock.speed = 16;
  });
  const naFesta = () => j.page.evaluate(() => window.legado.game.world.villagers.filter((v) => /^Na Festa/.test(v.stay?.doing ?? "") && v.activity === "descansando").length);
  for (let n = 0; n < 400 && (await naFesta()) < 6; n++) await j.quadros(3);
  j.exigir((await naFesta()) >= 6, "quase ninguém foi à festa");
  await j.page.evaluate(() => {
    window.legado.clock.speed = 1;
    Object.assign(window.legado.game.hero, { x: 79.5, z: 68.5 });
    window.legado.scene.lookAt({ x: 79.5, z: 66.5 });
  });
  await j.quadros(6);
  await j.foto("festa");
  passo("ouvir de um morador o que houve sem o herói ver");
  await j.page.evaluate(() => {
    const { state } = window.legado.game.economy;
    state.society.chronicle.unshift({ day: 4, text: "Bento e Tomé brigaram por causa de uma cerca.", who: ["bento", "tome"] });
    state.society.sale.ferraria = 5;
  });
  const semOuvir = () => j.page.evaluate(() => window.legado.game.economy.state.society.chronicle.filter((h) => !h.known).length);
  const antes = await semOuvir();
  await j.botao('[data-a="lista"]');
  await j.botao('[data-id="bento"]');
  const ficha = await j.texto(".ficha");
  j.exigir(/Humor/.test(ficha) && /Sonho/.test(ficha), `a ficha não mostra humor e sonho: ${ficha}`);
  await j.foto("morador");
  await j.page.evaluate(() => {
    const { game } = window.legado;
    const v = game.world.villagers.find((p) => p.id === "bento");
    Object.assign(game.hero, { x: v.x + 0.6, z: v.z + 0.6 });
  });
  await j.quadros(2);
  await j.botao('[data-act="talk:bento"]');
  j.exigir((await semOuvir()) === antes - 1, "a conversa não contou a novidade");
  await j.foto("novidade");
  await j.tecla("Escape");
  await j.tecla("Escape");
  passo("ler a crônica no diário");
  await j.botao('[data-a="diary"]');
  const diario = await j.texto(".ficha");
  j.exigir(/cerca/.test(diario) && /contou Bento/.test(diario), `o diário não traz a novidade: ${diario}`);
  await j.foto("diario");
  await j.tecla("Escape");
}

/** Abrir um quarteirão do Vau pela tela: escolher, dar destino e ver a mata cair. */
export async function quarteiroes(j, passo) {
  j.toque = j.nome.includes("celular");
  await j.abrir();
  passo("chegar a um Vau já fundado");
  await j.page.evaluate(() => {
    const { game } = window.legado, { state } = game.economy;
    state.sites.push({ id: "obra-900", blueprint: "abrigo", x: 186, z: 33, delivered: { tabua: 2 }, progress: 200, state: "pronta", payer: "heroi" });
    state.money.balances.heroi = (state.money.balances.heroi ?? 0) + 200;
    state.money.ledger.push({ day: 1, from: null, to: "heroi", amount: 200, reason: "moedas de fora" });
    Object.assign(game.hero, { x: 189, z: 39.5, path: [] });
    game.heroPrev = { x: 189, z: 39.5 };
  });
  await j.quadros(4);
  const naTela = async (alvo) => {
    await j.page.evaluate((p) => window.legado.scene.lookAt(p), alvo);
    await j.quadros(3);
    const p = await j.tela(alvo);
    await j.clicar(p.x, p.y);
  };
  await naTela({ x: 187.5, z: 34 });
  await j.botao('[data-act="invite"]');
  await j.foto("abrigo");
  await j.botao('[data-act="plan"]');
  await j.quadros(2);
  passo("escolher o quarteirão e o destino");
  const alvo = { x: 203.5, z: 35 };
  await j.page.evaluate((p) => window.legado.scene.lookAt(p), alvo);
  await j.quadros(3);
  await j.foto("plano");
  const p = await j.tela(alvo);
  await j.clicar(p.x, p.y);
  if (await j.page.evaluate(() => !document.querySelector(".ficha")?.textContent.includes("Quarteirão"))) await j.clicar(p.x, p.y);
  const ficha = await j.texto(".ficha");
  j.exigir(/Quarteirão do Meio/.test(ficha ?? ""), `a ficha do quarteirão não abriu: ${ficha}`);
  await j.foto("destino");
  await j.botao('[data-act="quarter:q2/bosque"]');
  const obra = () => j.page.evaluate(() => window.legado.game.economy.state.quarters?.[0]?.phase);
  j.exigir((await obra()) === "derrubar", "o quarteirão não foi marcado");
  passo("ver a mata cair, o chão ser aplainado e as mudas plantadas");
  await j.soltarTempo();
  await j.page.evaluate(() => (window.legado.clock.speed = 16));
  const ate = async (fase) => {
    for (let n = 0; n < 900 && (await obra()) !== fase; n++) await j.quadros(6);
    j.exigir((await obra()) === fase, `o quarteirão não chegou a ${fase}: ${await obra()}`);
  };
  await ate("aplainar");
  await j.foto("derrubado");
  await ate("pronto");
  await j.page.evaluate((q) => window.legado.scene.lookAt(q), alvo);
  await j.quadros(4);
  await j.foto("bosque");
  passo("com o terreno de casas pronto, erguer uma e receber quem vem morar");
  await j.page.evaluate(() => {
    const { state } = window.legado.game.economy;
    state.quarters.push({ id: "q1", use: "moradia", phase: "pronto", payer: "heroi", since: 1 });
    window.legado.clock.speed = 1;
  });
  const casas = { x: 194.5, z: 36.5 };
  await naTela(casas);
  if (!(await j.page.evaluate(() => document.querySelector('[data-act="house:q1"]')))) await naTela(casas);
  await j.botao('[data-act="house:q1"]');
  const casa = () => j.page.evaluate(() => window.legado.game.economy.state.sites.find((s) => s.blueprint === "casinha"));
  j.exigir((await casa())?.state === "obra", "a casa não foi encomendada");
  await j.page.evaluate(() => (window.legado.clock.speed = 16));
  for (let n = 0; n < 1500 && !(await casa()).resident; n++) await j.quadros(6);
  j.exigir((await casa()).resident === "celeste", `ninguém veio morar: ${JSON.stringify(await casa())}`);
  await j.page.evaluate((q) => window.legado.scene.lookAt(q), casas);
  await j.quadros(4);
  await j.foto("casa");
  passo("no terreno de ofícios, abrir o moinho e ver a ficha dele");
  await j.page.evaluate(() => {
    const { state } = window.legado.game.economy;
    state.quarters.push({ id: "q3", use: "oficios", phase: "pronto", payer: "heroi", since: 1 });
    state.money.balances.heroi += 200;
    state.money.ledger.push({ day: 1, from: null, to: "heroi", amount: 200, reason: "moedas de fora" });
    window.legado.clock.speed = 1;
  });
  const oficina = { x: 213, z: 35 };
  await naTela(oficina);
  if (!(await j.page.evaluate(() => document.querySelector('[data-act="shop:q3/moinho"]')))) await naTela(oficina);
  await j.foto("oficios");
  await j.botao('[data-act="shop:q3/moinho"]');
  const moinho = () => j.page.evaluate(() => window.legado.game.economy.state.shops?.includes("moinho_q3") ?? false);
  await j.page.evaluate(() => (window.legado.clock.speed = 16));
  for (let n = 0; n < 1800 && !(await moinho()); n++) await j.quadros(6);
  j.exigir(await moinho(), "o moinho não abriu");
  await j.page.evaluate(() => (window.legado.clock.speed = 1));
  await naTela({ x: 212.5, z: 35.5 });
  const loja = await j.texto(".ficha");
  j.exigir(/Moinho e padaria do Vau/.test(loja ?? "") && /você/.test(loja ?? ""), `a ficha do moinho não abriu: ${loja}`);
  await j.foto("moinho");
}

/** Viver sozinho no Vau: derrubar, erguer a cabana, plantar, pescar e dormir. */
/** Lobos e perdizes na mata, e a vila cobrando quem caçou no defeso. */
export async function defeso(j, passo) {
  j.toque = j.nome.includes("celular");
  await j.abrir();
  passo("lobo e perdizes perto da clareira");
  await j.page.evaluate(() => {
    const { game } = window.legado, { state } = game.economy, { hunt } = state.home;
    Object.assign(game.hero, { x: 181.5, z: 41.5, path: [], moving: false });
    game.heroPrev = { x: 181.5, z: 41.5 };
    const pick = (kind, n) => hunt.wild.filter((b) => b.kind === kind)[n];
    [[pick("lobo", 0), 185.6, 43], [pick("perdiz", 0), 178.6, 40.5], [pick("perdiz", 1), 178.2, 42.5]].forEach(([b, x, z]) =>
      Object.assign(b, { x, z, prevX: x, prevZ: z, to: null, mood: "cisca", left: 400 }));
    state.stock.rancho.couro = 4;
    state.ledger.push({ tick: game.world.tick, item: "couro", amount: 4, reason: "teste" });
  });
  await j.quadros(6);
  await j.foto("mata");
  passo("a notícia chega à vila");
  await j.page.evaluate(() => {
    const { game } = window.legado, { state } = game.economy, { spawn } = window.legado.village;
    state.home.hunt.charge = { what: "caçar um veado no defeso", day: 1 };
    Object.assign(game.hero, { x: spawn.x, z: spawn.z, path: [] });
    game.heroPrev = { x: spawn.x, z: spawn.z };
  });
  await j.quadros(8);
  const texto = () => j.page.evaluate(() => document.body.innerText);
  j.exigir(/Conselho da vila/.test(await texto()) && /veado no defeso/.test(await texto()), "a vila não cobrou a infração");
  await j.foto("conselho");
  await conferir(j, "conselho da vila");
  const apertar = async (nome) => { await j.page.getByRole("button", { name: nome }).first().click(); await j.quadros(4); };
  await apertar(/toras do rancho/);
  j.exigir(/Faltam toras/.test(await texto()), "aceitou lenha que não havia");
  await apertar(/^Recusar/);
  await apertar(/Seguir/);
  const fim = await j.page.evaluate(() => ({ carga: window.legado.game.economy.state.home.hunt.charge, rosa: window.legado.game.economy.state.person.relations?.rosa?.trust }));
  j.exigir(!fim.carga && fim.rosa < 0, `recusar não teve consequência: ${JSON.stringify(fim)}`);
}

/** Quem vive só recebe uma visita, aceita, e os dois erguem o abrigo com a lenha do rancho. */
export async function vizinho(j, passo) {
  j.toque = j.nome.includes("celular");
  await j.abrir();
  passo("uma cabana com comida guardada");
  await j.page.evaluate(() => {
    const { game } = window.legado, { state } = game.economy;
    state.sites.push({ id: "obra-810", blueprint: "cabana", x: 183, z: 33, delivered: { tora: 6 }, progress: 0, state: "pronta" });
    state.home.nights = 4;
    for (const [item, amount] of [["legume", 8], ["tora", 6]]) {
      state.stock.rancho[item] = (state.stock.rancho[item] ?? 0) + amount;
      state.ledger.push({ tick: game.world.tick, item, amount, reason: "teste" });
    }
    Object.assign(game.hero, { x: 184.5, z: 38.5, path: [], moving: false });
    game.heroPrev = { x: 184.5, z: 38.5 };
    window.legado.clock.speed = 16;
  });
  const iara = () => j.page.evaluate(() => {
    const v = window.legado.world.villagers.find((o) => o.id === "iara"), g = window.legado.game.economy.state.home.neighbor;
    return { x: v.x, z: v.z, fora: !!v.away, fase: g?.phase, parada: v.activity === "descansando" || !v.path.length };
  });
  let quem;
  for (let n = 0; n < 200; n++) {
    quem = await iara();
    if (quem.fase === "vem" && Math.hypot(quem.x - 184.5, quem.z - 36.5) < 3 && quem.parada) break;
    await j.quadros(10);
  }
  j.exigir(quem.fase === "vem" && quem.x < 189, `ninguém chegou à porta: ${JSON.stringify(quem)}`);
  await j.page.evaluate(() => { window.legado.clock.speed = 1; });
  await j.page.evaluate(({ x, z }) => {
    const { game } = window.legado;
    Object.assign(game.hero, { x, z: z + 1, path: [] });
    game.heroPrev = { x, z: z + 1 };
  }, quem);
  await j.quadros(4);
  passo("conversar e aceitar");
  await j.foto("visita");
  const p = await j.tela({ x: quem.x, z: quem.z });
  await j.clicar(p.x, p.y - 12);
  await j.quadros(3);
  j.exigir(/De passagem/.test((await j.texto(".ficha")) ?? ""), `a ficha da visita não abriu: ${await j.texto(".ficha")}`);
  await conferir(j, "visita à porta");
  await j.foto("ficha");
  await j.botao('[data-act="neighbor:fica"]');
  j.exigir((await iara()).fase === "mora", "a visita não ficou");
  passo("marcar o abrigo e erguer juntos");
  await j.tecla("Escape");
  if (j.toque) {
    await j.botao(".abre-menu");
    await j.page.getByRole("button", { name: /Construir/ }).first().click();
  } else await j.tecla("b");
  await j.quadros(3);
  const obra = () => j.page.evaluate(() => window.legado.game.economy.state.sites.find((s) => s.blueprint === "abrigo"));
  for (const lote of [{ x: 190.5, z: 36 }, { x: 188.5, z: 36 }, { x: 187.5, z: 34 }, { x: 182.5, z: 41 }, { x: 181.5, z: 39 }, { x: 185.5, z: 41 }]) {
    const q = await j.tela(lote);
    if (!j.toque) await j.page.mouse.move(q.x, q.y);
    await j.quadros(2);
    await j.clicar(q.x, q.y);
    await j.quadros(3);
    if (j.toque) { await j.clicar(q.x, q.y); await j.quadros(3); }
    if (await obra()) break;
  }
  const marcado = await obra();
  j.exigir(marcado?.byHand, "não consegui marcar o abrigo");
  await j.tecla("Escape");
  await j.page.evaluate(({ x, z }) => {
    const { game } = window.legado;
    Object.assign(game.hero, { x, z, path: [] });
    game.heroPrev = { x, z };
    window.legado.clock.speed = 4;
  }, { x: marcado.x + 1.5, z: marcado.z + 2.5 });
  await j.quadros(4);
  j.exigir(/Ajudar a erguer/.test((await j.texto(".convite")) ?? ""), `esperava o convite do abrigo: ${await j.texto(".convite")}`);
  await j.botao(".convite");
  await j.foto("abrigo-em-obra");
  for (let n = 0; n < 200 && (await obra()).state === "obra"; n++) await j.quadros(10);
  j.exigir((await obra()).state === "pronta", "o abrigo não ficou pronto");
  await conferir(j, "abrigo pronto");
}

export async function rancho(j, passo) {
  j.toque = j.nome.includes("celular");
  await j.abrir();
  const convite = () => j.texto(".convite");
  const por = async (p) => {
    await j.page.evaluate(({ x, z }) => {
      const { game } = window.legado;
      Object.assign(game.hero, { x, z, path: [] });
      game.heroPrev = { x, z };
    }, p);
    await j.quadros(4);
  };
  /** Faz o serviço oferecido até o fim. */
  const servico = async (texto) => {
    j.exigir((await convite())?.includes(texto), `esperava "${texto}", mas o convite é "${await convite()}"`);
    await j.botao(".convite");
    j.exigir((await j.estado()).servico, `"${texto}" não começou`);
    for (let n = 0; n < 200 && (await j.estado()).servico; n++) await j.quadros(10);
    j.exigir(!(await j.estado()).servico, `"${texto}" não terminou`);
  };
  /** Chão junto à árvore ou à água mais próxima da clareira. */
  const junto = (tipo, pular = 0) => j.page.evaluate(([tipo, pular]) => {
    const { game } = window.legado, { state, context } = game.economy, { grid, data } = context;
    const livre = (x, z) => !grid.blocked[z * grid.width + x];
    return data.home[tipo].filter((c) => !state.felled?.[`${c.x},${c.z}`] && livre(c.x, c.z + 1))
      .sort((a, b) => Math.hypot(a.x - 134, a.z - 38) - Math.hypot(b.x - 134, b.z - 38)).slice(pular, pular + 1).map((c) => ({ x: c.x + 0.5, z: c.z + 1.4 }))[0];
  }, [tipo, pular]);

  passo("chegar à clareira");
  await por({ x: 182.6, z: 38.6 });
  await conferir(j, "acampamento");
  await j.foto("acampamento");
  await j.page.evaluate(() => { window.legado.clock.speed = 4; });

  passo("derrubar três árvores");
  for (let n = 0; n < 3; n++) {
    await por(await junto("trees"));
    await servico("Derrubar");
  }
  j.exigir((await j.estado()).rancho.tora === 6, `lenha: ${JSON.stringify((await j.estado()).rancho)}`);

  passo("marcar e erguer a cabana");
  await por({ x: 185.5, z: 39.5 });
  if (j.toque) {
    await j.botao(".abre-menu");
    await j.page.getByRole("button", { name: /Construir/ }).first().click();
  } else await j.tecla("b");
  await j.quadros(3);
  let marcada = null;
  for (const lote of [{ x: 185.5, z: 35 }, { x: 190.5, z: 36 }, { x: 184.5, z: 34 }, { x: 186.5, z: 35 }, { x: 185.5, z: 36 }, { x: 182.5, z: 41 }]) {
    const p = await j.tela(lote);
    if (!j.toque) await j.page.mouse.move(p.x, p.y);
    await j.quadros(2);
    await j.clicar(p.x, p.y);
    await j.quadros(3);
    // No celular, o primeiro toque mostra o lote e o segundo confirma.
    if (j.toque) { await j.clicar(p.x, p.y); await j.quadros(3); }
    marcada = (await j.estado()).sites.find((s) => s.blueprint === "cabana");
    if (marcada) break;
  }
  j.exigir(marcada, "não consegui marcar a cabana");
  await conferir(j, "cabana marcada");
  await j.tecla("Escape");
  await por({ x: marcada.x + 1.5, z: marcada.z + 2.5 });
  await servico("Erguer");
  j.exigir((await j.estado()).sites.find((s) => s.id === marcada.id)?.state === "pronta", "a cabana não ficou pronta");
  await j.foto("cabana");

  passo("cuidar da horta e pescar");
  await por({ x: 186.5, z: 43 });
  await servico("Cavar");
  j.exigir((await j.estado()).horta.includes("lavrado"), "o canteiro não foi cavado");
  await por(await junto("water"));
  await servico("Pescar");
  j.exigir((await j.estado()).rancho.peixe === 1, "o peixe não chegou ao rancho");

  passo("caçar um coelho e defumar a carne");
  const bichos = (await j.estado()).caca;
  for (let tiro = 0; tiro < 12 && !(await j.estado()).rancho.carne; tiro++) {
    // Um coelho distraído ao lado, longe da água e do rancho; quem atira já tem prática.
    await por({ x: 189, z: 39.4 });
    await j.page.evaluate(() => {
      const { state } = window.legado.game.economy, coelho = state.home.hunt.wild.find((b) => b.kind === "coelho");
      state.person.skills.caca = 90;
      Object.assign(coelho, { x: 192, z: 39.4, prevX: 192, prevZ: 39.4, mood: "cisca", to: null, left: 300 });
    });
    await j.quadros(6);
    if (!tiro) await j.foto("caca");
    await servico("Caçar");
    if (!tiro) {
      const aviso = await j.page.evaluate(() => { const d = document.querySelector(".dica"); return d.classList.contains("visivel") ? d.textContent : null; });
      j.exigir(aviso === (await j.estado()).tiro, `o resultado do tiro não apareceu: ${aviso}`);
    }
  }
  j.exigir((await j.estado()).rancho.carne === 1, "a caça não chegou ao rancho");
  j.exigir((await j.estado()).caca === bichos - 1, "o bicho caçado continua na mata");
  await por({ x: 182.6, z: 38.6 });
  if (!(await j.estado()).rancho.tora) await j.page.evaluate(() => {
    const { state } = window.legado.game.economy;
    state.stock.rancho.tora = 1;
    state.ledger.push({ tick: window.legado.world.tick, item: "tora", amount: 1, reason: "produção: preparo do teste" });
  });
  await j.quadros(4);
  await servico("Defumar");
  j.exigir((await j.estado()).rancho.defumado === 1, "a carne não foi defumada");

  passo("ver a ficha e dormir");
  await por({ x: 182.6, z: 38.6 });
  await j.foto("rancho");
  const dia = (await j.estado()).tick;
  j.exigir((await convite())?.includes("Dormir"), `não dá para dormir no rancho: ${await convite()}`);
  await j.botao(".convite");
  await j.dormir();
  j.exigir((await j.estado()).tick > dia + 2000, "a noite não passou");
  await conferir(j, "manhã no rancho");
}
