/** Os cinco mapas da capital, desenhados à mão. O norte (z = 0) é o fundo da tela. */
import type { PlaceMap } from "../lugares";
import { COIN } from "../mundi";
import { cell, plan } from "./planta";

/** Praça central: feira, poço, estalagem e o portão da estrada. */
function square(): PlaceMap {
  const d = plan(cell(15, 27));
  d.paint("road", 14, 0, 4, 32);
  d.paint("road", 0, 14, 32, 4);
  d.paint("road", 1, 8, 30, 2);
  d.paint("road", 0, 23, 30, 2);
  d.paint("road", 2, 28, 28, 2);
  d.paint("plaza", 9, 10, 14, 12);

  // Rua de cima.
  d.house("casa", 2, 5, 4, 3);
  const mint = d.house("guilda", 7, 4, 5, 4, 2);
  const inn = d.house("taberna", 20, 4, 5, 4, 2);
  d.house("casa", 26, 5, 4, 3, 2);
  // Avenida da feira.
  const bakery = d.house("loja", 2, 11, 5, 3);
  const maps = d.house("loja", 25, 11, 4, 3);
  // Rua de baixo.
  const herbs = d.house("cabana", 2, 20, 4, 3);
  d.house("casa", 25, 20, 4, 3);
  // Beco do portão.
  d.house("casa", 3, 25, 3, 3);
  d.house("casa", 8, 25, 3, 3, 2);
  d.house("casa", 21, 25, 3, 3);
  d.house("casa", 26, 25, 3, 3);

  // Muralha e portão.
  d.house("sede", 12, 30, 2, 2, 2);
  d.house("sede", 18, 30, 2, 2, 2);
  d.wall(0, 30, 32, 1, (i) => i >= 14 && i <= 17);
  d.things("portico", [[14, 31], [17, 31]]);
  d.spot("mundi", "portao", "Portão da Estrada", cell(15, 29), { x: 14, z: 30, w: 4, d: 2 }, { height: 2.6 });

  // Feira.
  d.thing("poco", 15, 15, 2, 2);
  d.things("banca", [[9, 11], [11, 11], [19, 11], [21, 11], [9, 19], [11, 19], [19, 19], [21, 19]], 2, 1);
  d.things("lampiao", [[8, 10], [23, 10], [8, 21], [23, 21], [13, 3], [18, 3], [13, 26], [18, 26]]);
  d.things("caixote", [[8, 12], [23, 19], [1, 13], [13, 5]]);
  d.things("barril", [[8, 19], [25, 7], [19, 6], [7, 12]]);
  d.things("estandarte", [[13, 1], [18, 1]]);
  d.thing("marco", 23, 13);

  d.spot("descanso", "estalagem", "Estalagem Galo de Cobre", inn, { x: 20, z: 4, w: 5, d: 4 }, { ref: "galo_de_cobre", height: 3.4 });
  d.spot("loja", "botica", "Botica do Ciro", herbs, { x: 2, z: 20, w: 4, d: 3 }, { ref: "botica" });
  d.spot("marco", "casa_moeda", "Casa da Moeda", mint, { x: 7, z: 4, w: 5, d: 4 }, { height: 3.4, text: "Uma placa polida: \"Moeda raspada não entra. Desculpa também não.\"" });
  d.spot("marco", "padaria", "Padaria do Fausto", bakery, { x: 2, z: 11, w: 5, d: 3 }, { text: "O preço do pão foi riscado e reescrito quatro vezes na mesma tábua." });
  d.spot("marco", "mapas", "Casa dos Mapas", maps, { x: 25, z: 11, w: 4, d: 3 }, { text: "Na vitrine, um mapa com muita estrada a oeste e muito papel em branco a leste." });
  d.spot("marco", "avisos", "Pedra dos avisos", cell(23, 14), { x: 23, z: 13, w: 1, d: 1 }, { height: 1.4, text: `Avisos de ${COIN.capital}: "Procura-se gato cinza. Atende por Imposto." "Estrada do leste: vá em grupo." "Aluga-se quarto, sem trombeta."` });

  d.passage("ao_castelo", "Ladeira do castelo", cell(15, 1), { x: 14, z: 0, w: 4, d: 1 }, { map: "capital_castelo", at: cell(15, 27) });
  d.passage("aos_oficios", "Rua dos Ofícios", cell(1, 15), { x: 0, z: 14, w: 1, d: 4 }, { map: "capital_oficios", at: cell(27, 16) });
  d.passage("a_baixa", "Descida da Baixa", cell(30, 15), { x: 31, z: 14, w: 1, d: 4 }, { map: "capital_baixa", at: cell(4, 15) });
  d.passage("a_porta", "Travessa do quartel", cell(1, 23), { x: 0, z: 22, w: 1, d: 4 }, { map: "capital_porta", at: cell(27, 15) });
  d.woods(11, 0.16);
  return d.map;
}

/** Rua dos Ofícios: uma volta de oficinas com pátios de trabalho e um largo de pedra. */
function crafts(): PlaceMap {
  const d = plan(cell(27, 16));
  d.paint("road", 4, 15, 28, 3);
  d.paint("road", 4, 6, 24, 3);
  d.paint("road", 4, 6, 3, 11);
  d.paint("road", 25, 6, 3, 11);
  d.paint("road", 9, 17, 3, 15);
  d.paint("clearing", 7, 13, 18, 2);
  d.paint("stone", 13, 18, 11, 8);
  d.paint("stone", 24, 23, 6, 2);
  d.paint("road", 2, 23, 7, 2);
  d.paint("road", 2, 29, 24, 2);

  // Oficinas no miolo, com o pátio na frente.
  const forge = d.house("guilda", 8, 10, 5, 3);
  const wood = d.house("cabana", 14, 10, 4, 3);
  const loom = d.house("loja", 19, 10, 5, 3);
  // Rua de cima.
  d.house("casa", 3, 3, 4, 3);
  const shoes = d.house("loja", 9, 3, 4, 3);
  const guild = d.house("sede", 15, 2, 6, 4, 2);
  const jewel = d.house("casa", 23, 3, 4, 3, 2);
  // Em volta do largo.
  const pots = d.house("cabana", 3, 20, 5, 3);
  const glass = d.house("taberna", 25, 20, 5, 3);
  d.house("casa", 3, 26, 4, 3);
  const clocks = d.house("templo", 14, 26, 4, 3, 2);
  d.house("casa", 20, 26, 4, 3);

  d.thing("marco", 18, 21);
  d.things("banca", [[14, 19], [21, 19]], 2, 1);
  d.things("caixote", [[13, 10], [13, 11], [18, 13], [7, 20], [29, 23], [12, 19]]);
  d.things("barril", [[7, 13], [18, 10], [24, 13], [8, 20], [24, 20], [2, 25]]);
  d.things("lampiao", [[13, 25], [23, 25], [8, 18], [24, 18], [3, 9], [28, 9], [28, 14]]);
  d.things("estandarte", [[14, 5], [21, 5]]);
  d.things("portico", [[30, 14], [30, 18], [8, 31], [12, 31]]);

  d.spot("loja", "ferraria", "Ferraria da Úrsula", forge, { x: 8, z: 10, w: 5, d: 3 }, { ref: "ferraria" });
  d.spot("marco", "carpintaria", "Carpintaria", wood, { x: 14, z: 10, w: 4, d: 3 }, { text: "Cheira a serragem. Na porta: \"Cadeira torta se conserta. Dono torto, não.\"" });
  d.spot("marco", "tecelagem", "Tecelagem", loom, { x: 19, z: 10, w: 5, d: 3 }, { text: "Fios de todas as cores secam na janela." });
  d.spot("marco", "sapataria", "Sapataria", shoes, { x: 9, z: 3, w: 4, d: 3 }, { text: "Uma fila de botas esquerdas espera o par." });
  d.spot("marco", "mestres", "Casa dos Mestres", guild, { x: 15, z: 2, w: 6, d: 4 }, { height: 3.4, text: "Aqui se decide quem é mestre. A lista de aprendizes é bem mais longa." });
  d.spot("marco", "joalheria", "Joalheria", jewel, { x: 23, z: 3, w: 4, d: 3 }, { height: 3.4, text: "Um espelho na entrada, para o cliente se convencer sozinho." });
  d.spot("marco", "olaria", "Olaria", pots, { x: 3, z: 20, w: 5, d: 3 }, { text: "Potes empilhados até a janela. Um deles tem flor." });
  d.spot("marco", "vidraria", "Vidraria", glass, { x: 25, z: 20, w: 5, d: 3 }, { text: "O calor do forno chega até a rua." });
  d.spot("marco", "relojoaria", "Oficina do Vasco", clocks, { x: 14, z: 26, w: 4, d: 3 }, { height: 3.4, text: "Lá dentro, algo faz tique. Pouco depois, algo faz pof." });
  d.spot("marco", "pedra_mestres", "Pedra dos mestres", cell(18, 22), { x: 18, z: 21, w: 1, d: 1 }, { height: 1.4, text: "Nomes de mestres e o ofício de cada um. O último ainda está claro, recém-cortado." });

  d.passage("a_praca", "Praça da Feira", cell(30, 16), { x: 31, z: 14, w: 1, d: 5 }, { map: "capital", at: cell(4, 15) });
  d.passage("a_porta", "Caminho do quartel", cell(10, 30), { x: 9, z: 31, w: 3, d: 1 }, { map: "capital_porta", at: cell(15, 4) });
  d.woods(23, 0.14);
  return d.map;
}

/** A Baixa: ruas de terra, casas apertadas, o canal e as hortas do outro lado. */
function lower(): PlaceMap {
  const d = plan(cell(4, 15));
  d.paint("road", 0, 14, 6, 3);
  d.paint("clearing", 6, 14, 24, 3);
  d.paint("clearing", 1, 7, 30, 2);
  d.paint("clearing", 10, 9, 3, 5);
  d.paint("clearing", 23, 9, 3, 5);
  d.paint("sand", 0, 17, 32, 6);
  d.water(0, 18, 32, 4);
  d.paint("clearing", 1, 23, 30, 2);
  d.bridge(8, 18, 3, 4);
  d.bridge(22, 18, 3, 4);

  // Casas apertadas em duas fileiras.
  d.house("casa", 1, 4, 3, 3);
  d.house("cabana", 6, 4, 3, 3);
  const healer = d.house("casa", 11, 4, 3, 3);
  d.house("casa", 16, 4, 3, 3, 2);
  d.house("cabana", 21, 4, 3, 3);
  d.house("casa", 26, 4, 3, 3);
  const store = d.house("loja", 4, 11, 6, 3);
  const tavern = d.house("taberna", 14, 11, 5, 3, 2);
  d.house("cabana", 20, 11, 3, 3);
  d.house("casa", 27, 11, 3, 3);

  // Hortas e barracos na outra margem.
  d.paint("field", 3, 26, 5, 5);
  d.paint("field", 14, 26, 6, 5);
  d.paint("field", 24, 28, 6, 2);
  const farm = d.house("cabana", 9, 26, 4, 3);
  d.paint("clearing", 8, 29, 6, 2);
  d.house("cabana", 21, 25, 3, 3);
  d.paint("clearing", 20, 28, 4, 2);

  d.thing("navio", 12, 19, 5, 2, false);
  d.thing("navio", 26, 19, 5, 2, false);
  d.thing("poco", 19, 9, 2, 2);
  d.things("banca", [[26, 9], [28, 9]], 2, 1);
  d.things("caixote", [[3, 12], [3, 13], [10, 11], [5, 17], [18, 17], [2, 26]]);
  d.things("barril", [[13, 12], [19, 12], [14, 17], [15, 17], [20, 26], [9, 5]]);
  d.things("lampiao", [[7, 17], [11, 17], [21, 17], [25, 17], [9, 9]]);
  d.things("portico", [[1, 13], [1, 17]]);

  d.spot("loja", "armazem", "Armazém da Quitéria", store, { x: 4, z: 11, w: 6, d: 3 }, { ref: "armazem" });
  d.spot("marco", "taberna", "Taberna Remo Partido", tavern, { x: 14, z: 11, w: 5, d: 3 }, { height: 3.4, text: "\"Fiado só amanhã.\" A placa é a mesma todos os dias." });
  d.spot("marco", "parteira", "Casa da Dalva", healer, { x: 11, z: 4, w: 3, d: 3 }, { text: "Um ramo de ervas na porta. Quem precisa sabe o que quer dizer." });
  d.spot("marco", "hortas", "Hortas da Jurema", farm, { x: 9, z: 26, w: 4, d: 3 }, { text: "Uma tábua torta: \"Pode olhar a abóbora. Só olhar.\"" });

  d.passage("a_praca", "Subida da praça", cell(1, 15), { x: 0, z: 13, w: 1, d: 5 }, { map: "capital", at: cell(27, 15) });
  d.woods(37, 0.12);
  return d.map;
}

/** Porta Velha: quartel, muralha e pátio de treino. */
function barracks(): PlaceMap {
  const d = plan(cell(27, 15));
  d.paint("road", 3, 14, 29, 3);
  d.paint("road", 14, 0, 3, 14);
  d.paint("stone", 3, 11, 11, 3);
  d.paint("clearing", 17, 11, 14, 3);
  d.paint("road", 4, 4, 10, 2);
  d.paint("road", 17, 4, 13, 2);
  d.paint("dune", 12, 18, 17, 8);
  d.paint("stone", 3, 21, 7, 6);
  d.paint("road", 10, 17, 2, 10);

  d.house("casa", 4, 1, 4, 3);
  d.house("casa", 9, 1, 4, 3);
  d.house("casa", 18, 1, 4, 3);
  d.house("casa", 25, 1, 4, 3);
  const quarters = d.house("sede", 4, 7, 9, 4, 2);
  const mess = d.house("taberna", 18, 8, 5, 3);
  const stable = d.house("cabana", 24, 8, 6, 3);
  const armory = d.house("guilda", 4, 18, 5, 3);

  // Muralha a oeste e ao sul, com torres e o portão fechado.
  d.house("sede", 1, 12, 2, 2, 2);
  d.house("sede", 1, 17, 2, 2, 2);
  d.house("sede", 1, 27, 2, 2, 2);
  d.house("sede", 15, 28, 2, 2, 2);
  d.house("sede", 29, 28, 2, 2, 2);
  d.wall(2, 0, 1, 28);
  d.wall(3, 28, 29, 1);
  const gate = cell(3, 15);

  // Treino: alvos, bonecos de barril e bandeiras.
  d.things("estandarte", [[12, 18], [28, 18], [12, 25], [28, 25], [3, 11], [13, 11]]);
  d.things("barril", [[15, 20], [18, 20], [21, 20], [4, 24], [4, 25]]);
  d.things("coluna", [[25, 20], [25, 23]]);
  d.things("caixote", [[23, 11], [30, 11], [30, 12], [8, 26], [5, 24], [17, 8]]);
  d.things("lampiao", [[13, 13], [17, 13], [13, 3], [17, 3], [9, 17]]);
  d.thing("poco", 18, 6, 2, 2);
  d.things("portico", [[30, 13], [30, 17], [13, 0], [17, 0]]);

  d.spot("marco", "portao_velho", "Porta Velha", gate, { x: 1, z: 14, w: 2, d: 3 }, { height: 2, text: "Fechada para obras. O aviso já tem teia de aranha. Para sair, use o portão da praça." });
  d.spot("marco", "quartel", "Quartel", quarters, { x: 4, z: 7, w: 9, d: 4 }, { height: 3.4, text: "\"Silêncio depois da ronda.\" Alguém ronca lá dentro." });
  d.spot("marco", "rancho", "Rancho da guarda", mess, { x: 18, z: 8, w: 5, d: 3 }, { text: "Hoje: sopa de nabo. Ontem: sopa de nabo." });
  d.spot("marco", "estabulo", "Estábulo", stable, { x: 24, z: 8, w: 6, d: 3 }, { text: "Oito baias e sete cavalos. A oitava é do gato." });
  d.spot("marco", "arsenal", "Arsenal", armory, { x: 4, z: 18, w: 5, d: 3 }, { text: "Lanças em fila, escudos em pilha. Tudo contado duas vezes." });

  d.passage("a_praca", "Travessa da praça", cell(30, 15), { x: 31, z: 13, w: 1, d: 5 }, { map: "capital", at: cell(4, 23) });
  d.passage("aos_oficios", "Rua dos Ofícios", cell(15, 1), { x: 14, z: 0, w: 3, d: 1 }, { map: "capital_oficios", at: cell(10, 27) });
  d.woods(41, 0.1);
  return d.map;
}

/** O castelo: salão aberto com o tapete, pátio e jardim. */
function castle(): PlaceMap {
  const d = plan(cell(15, 27));
  d.paint("road", 14, 24, 4, 8);
  d.paint("stone", 7, 3, 18, 12);
  d.paint("plaza", 3, 15, 26, 5);
  d.paint("road", 3, 20, 2, 7);
  d.paint("road", 27, 20, 2, 7);
  d.paint("road", 3, 25, 26, 2);
  d.paint("plaza", 13, 20, 6, 5);

  // Palácio ao fundo e as alas.
  d.house("sede", 8, 0, 16, 3, 2);
  const kitchen = d.house("taberna", 1, 11, 5, 4);
  const archive = d.house("guilda", 26, 11, 5, 4, 2);
  d.house("sede", 5, 1, 2, 3, 2);
  d.house("sede", 25, 1, 2, 3, 2);
  d.paint("carpet", 14, 3, 4, 14);
  d.paint("carpet", 12, 3, 8, 3);
  for (const z of [6, 9, 12]) for (const x of [9, 22]) {
    // A sobra na posição faz toda coluna sair com o topo inteiro; a parede quebrada fica para as ruínas.
    d.map.things.push({ kind: "coluna", x: x + 0.01, z, w: 1, d: 1 });
    d.block(x, z, 1, 1);
  }
  d.things("estandarte", [[11, 3], [20, 3], [12, 8], [19, 8], [12, 13], [19, 13]]);
  d.things("lampiao", [[7, 4], [24, 4], [7, 15], [24, 15], [12, 24], [19, 24], [12, 20], [19, 20]]);

  // Jardim: lago a leste, pomar a oeste, flores por toda parte.
  d.water(21, 21, 5, 3);
  for (const x of [6, 8, 10]) for (const z of [21, 23]) d.tree(x, z, x % 3);
  d.things("palmeira", [[20, 22], [26, 22]]);
  d.thing("marco", 12, 21);

  d.house("sede", 12, 29, 2, 2, 2);
  d.house("sede", 18, 29, 2, 2, 2);
  d.house("sede", 1, 29, 2, 2, 2);
  d.house("sede", 29, 29, 2, 2, 2);
  d.wall(0, 29, 32, 1, (i) => i >= 14 && i <= 17);
  d.things("barril", [[6, 11], [1, 15]]);
  d.things("caixote", [[6, 12]]);

  d.spot("marco", "trono", "Salão do trono", cell(15, 6), { x: 13, z: 3, w: 6, d: 2 }, { height: 2, text: "O tapete vermelho termina diante da rainha." });
  d.spot("marco", "cozinha", "Cozinha do castelo", kitchen, { x: 1, z: 11, w: 5, d: 4 }, { text: "Panelas do tamanho de banheiras. O cheiro de cebola manda no corredor." });
  d.spot("marco", "arquivo_real", "Casa das contas", archive, { x: 26, z: 11, w: 5, d: 4 }, { height: 3.4, text: "Livros de impostos, do chão ao teto. Ninguém rouba nada daqui." });
  d.spot("marco", "pedra_castelo", "Pedra do jardim", cell(12, 22), { x: 12, z: 21, w: 1, d: 1 }, { height: 1.4, text: `${COIN.capital}, cidade de quem veio vender e resolveu ficar.` });

  d.passage("a_praca", "Descida da praça", cell(15, 30), { x: 14, z: 31, w: 4, d: 1 }, { map: "capital", at: cell(15, 5) });
  d.woods(53, 0.07, 0.5);
  return d.map;
}

export const PLANS: Record<string, { name: string; create: () => PlaceMap }> = {
  capital: { name: `${COIN.capital}: Praça da Feira`, create: square },
  capital_oficios: { name: `${COIN.capital}: Rua dos Ofícios`, create: crafts },
  capital_baixa: { name: `${COIN.capital}: a Baixa`, create: lower },
  capital_porta: { name: `${COIN.capital}: Porta Velha`, create: barracks },
  capital_castelo: { name: `Castelo de ${COIN.capital}`, create: castle },
};
