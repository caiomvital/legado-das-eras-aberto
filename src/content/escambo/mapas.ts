/** Os três mapas da capital sem moeda: areia, canais, panos e palmeiras. O norte (z = 0) é o fundo da tela. */
import type { PlaceMap } from "../lugares";
import { COINLESS } from "../mundi";
import { cell, plan } from "../reino/planta";
import { COIN_STALLS, LODGING, type Ending } from "./trocas";

type Plan = ReturnType<typeof plan>;

/** Terreno de areia no lugar da grama. */
function sands(x: number, z: number): Plan {
  const d = plan(cell(x, z));
  d.map.around = "sand";
  d.paint("dune", 0, 0, 32, 32);
  return d;
}

/** Panos estendidos no chão: enfeite por onde se pisa. */
const rugs = (d: Plan, at: [x: number, z: number, w: number, d: number][]) => at.forEach((r) => d.paint("carpet", ...r));

/** Ponto de troca: a banca ou oficina de um artesão. */
const trader = (d: Plan, who: string, name: string, access: { x: number; z: number }, x: number, z: number, w: number, depth: number, height = 2.3) =>
  d.spot("troca", `troca_${who}`, name, access, { x, z, w, d: depth }, { ref: `s_${who}`, height });

/** O canto dos mercadores muda com a decisão da assembleia. */
function corner(d: Plan, ending: Ending | null) {
  d.paint("stone", 1, 22, 8, 3);
  if (ending === "povo") {
    d.things("banca", [[1, 21], [3, 21], [5, 21]], 2, 1);
    rugs(d, [[1, 23, 5, 1]]);
    d.things("lampiao", [[7, 21], [0, 24]]);
    d.spot("marco", "mesa_comum", "Mesa comum", cell(3, 22), { x: 1, z: 21, w: 6, d: 1 }, { height: 1.8, text: "Uma mesa comprida, sem cadeira marcada. Quem chega senta, quem senta divide." });
  } else if (ending === "feira") {
    d.wall(0, 19, 8, 7, (i, j) => (i > 0 && i < 7 && j > 19 && j < 25) || (i === 7 && (j === 22 || j === 23)));
    d.paint("plaza", 1, 20, 6, 5);
    d.things("banca", [[1, 20], [4, 20]], 2, 1);
    d.thing("estandarte", 8, 21);
    d.spot("loja", "feira", COIN_STALLS["feira_moeda"]!.name, cell(3, 22), { x: 1, z: 20, w: 5, d: 1 }, { ref: "feira_moeda", height: 1.8, text: "\"Daqui para dentro, a moeda vale. Daqui para fora, a palavra.\"" });
  } else if (ending === "moeda") {
    const bank = d.house("guilda", 2, 19, 4, 3, 2);
    d.things("estandarte", [[1, 21], [6, 21]]);
    d.thing("caixote", 0, 23);
    d.spot("loja", "cambio", COIN_STALLS["casa_cambio"]!.name, bank, { x: 2, z: 19, w: 4, d: 3 }, { ref: "casa_cambio", height: 3.4, text: "Na porta, uma balança à vista de todos. \"Aqui se pesa.\"" });
  } else {
    d.thing("banca", 3, 21, 2, 1);
    d.things("caixote", [[2, 21], [5, 21]]);
    d.thing("barril", 1, 22);
    d.spot("marco", "banca_visitante", "Banca dos visitantes", cell(3, 22), { x: 3, z: 21, w: 2, d: 1 }, { height: 1.8, text: "Uma caixa de moedas brilhando ao sol. Muita gente olha. Ninguém estende a mão." });
  }
}

/** Praça das trocas: espelho d'água no meio, panos no chão e bancas em volta. */
function square(ending: Ending | null): PlaceMap {
  const d = sands(4, 15);
  d.paint("stone", 0, 14, 32, 4);
  d.paint("stone", 14, 0, 4, 29);
  d.paint("plaza", 8, 9, 16, 14);
  d.paint("stone", 2, 6, 6, 2);
  d.paint("stone", 8, 7, 6, 2);
  d.paint("stone", 18, 7, 6, 2);
  d.paint("stone", 3, 12, 5, 2);
  d.paint("stone", 2, 27, 23, 2);
  // Canal a leste, com a ponte para as oficinas.
  d.water(26, 0, 3, 32);
  d.paint("sand", 25, 0, 1, 14);
  d.paint("sand", 25, 18, 1, 14);
  d.bridge(26, 14, 3, 4);
  // Espelho d'água.
  d.water(13, 14, 6, 4);
  d.things("palmeira", [[12, 13], [19, 13], [12, 18], [19, 18]]);

  d.house("casa", 2, 3, 4, 3);
  const wheel = d.house("loja", 9, 4, 5, 3);
  const cheese = d.house("cabana", 19, 4, 4, 3);
  const inn = d.house("taberna", 2, 8, 5, 4, 2);
  d.house("casa", 10, 24, 3, 3);
  d.house("cabana", 19, 24, 4, 3);

  d.things("banca", [[9, 19], [21, 19], [9, 11], [20, 10]], 2, 1);
  rugs(d, [[10, 14, 2, 2], [20, 15, 2, 2], [15, 19, 2, 2], [15, 10, 2, 2]]);
  d.things("estandarte", [[13, 3], [18, 3], [8, 13], [8, 18], [23, 13], [23, 18]]);
  d.things("lampiao", [[8, 9], [23, 9], [13, 23], [18, 23]]);
  d.things("caixote", [[8, 19], [23, 4], [24, 25]]);
  d.things("barril", [[13, 25], [23, 20], [1, 9], [8, 5]]);
  d.things("palmeira", [[1, 1], [7, 1], [11, 1], [20, 1], [24, 2], [24, 7], [24, 11], [24, 21], [1, 30], [8, 30], [13, 30], [21, 30], [24, 29], [30, 3], [30, 9], [30, 21], [30, 27], [1, 5]]);
  d.things("portico", [[1, 13], [1, 18], [13, 1], [18, 1]]);

  trader(d, "hilario", "Roda de trocas", wheel, 9, 4, 5, 3);
  trader(d, "nuna", "Queijaria da Nuna", cheese, 19, 4, 4, 3);
  trader(d, "ravi", "Cordas do Ravi", cell(10, 20), 9, 19, 2, 1, 1.8);
  trader(d, "ildo", "Botica do Ildo", cell(22, 20), 21, 19, 2, 1, 1.8);
  d.spot("descanso", "pouso", LODGING.name, inn, { x: 2, z: 8, w: 5, d: 4 }, { ref: LODGING.id, height: 3.4, text: "\"Paga-se com o que se tem. Quem não tem ajuda.\"" });
  d.thing("marco", 17, 9);
  d.spot("marco", "pedidos", "Pedra dos pedidos", cell(17, 10), { x: 17, z: 9, w: 1, d: 1 }, { height: 1.4, text: "Nomes, dias e promessas escritos a giz. As cumpridas ganham uma flor. As quebradas ficam." });
  corner(d, ending);

  d.spot("mundi", "portao", "Portão da Areia", cell(2, 15), { x: 0, z: 14, w: 1, d: 4 }, { height: 2.6 });
  d.passage("as_oficinas", "Ponte das oficinas", cell(30, 15), { x: 31, z: 14, w: 1, d: 4 }, { map: "semmoeda_oficinas", at: cell(4, 12) });
  d.passage("ao_alto", "Subida do conselho", cell(15, 1), { x: 14, z: 0, w: 4, d: 1 }, { map: "semmoeda_alto", at: cell(15, 27) });
  return d.map;
}

/** Rua da Água: oficinas nas duas margens do canal e varais de pano ao sul. */
function workshops(): PlaceMap {
  const d = sands(4, 12);
  d.paint("stone", 0, 11, 32, 4);
  d.water(0, 15, 32, 3);
  d.paint("stone", 0, 18, 32, 2);
  for (const x of [6, 15, 24]) {
    d.bridge(x, 15, 2, 3);
    d.paint("stone", x, 20, 2, 5);
  }
  d.paint("stone", 1, 5, 30, 2);
  d.paint("stone", 12, 7, 2, 4);
  d.paint("stone", 1, 25, 30, 2);

  // Margem de cima.
  const loom = d.house("loja", 2, 8, 4, 3);
  const dye = d.house("cabana", 8, 8, 4, 3);
  const tannery = d.house("cabana", 14, 8, 4, 3);
  const pottery = d.house("templo", 20, 8, 4, 3);
  d.house("casa", 26, 8, 4, 3);
  d.house("casa", 3, 2, 3, 3);
  d.house("cabana", 9, 2, 3, 3);
  d.house("casa", 15, 2, 4, 3);
  d.house("cabana", 22, 2, 3, 3);
  d.house("casa", 27, 2, 3, 3);
  // Margem de baixo.
  const armor = d.house("loja", 1, 22, 4, 3);
  const forge = d.house("guilda", 9, 22, 5, 3);
  const spears = d.house("cabana", 18, 22, 5, 3);
  const glass = d.house("templo", 27, 22, 4, 3);

  // Varais e panos secando.
  d.things("estandarte", [[3, 28], [5, 28], [7, 28], [9, 28], [17, 28], [19, 28], [21, 28], [23, 28], [7, 9], [7, 10]]);
  rugs(d, [[3, 29, 7, 1], [17, 29, 7, 1]]);
  d.things("palmeira", [[1, 30], [12, 29], [14, 30], [26, 29], [29, 28], [30, 30], [1, 2], [7, 3], [13, 2], [20, 3], [25, 3], [18, 8], [25, 8], [30, 8], [5, 20], [11, 20], [20, 20], [29, 20]]);
  d.things("caixote", [[6, 8], [19, 10], [14, 22], [23, 22]]);
  d.things("barril", [[7, 8], [24, 10], [8, 24], [17, 24], [26, 24]]);
  d.things("lampiao", [[3, 14], [10, 14], [20, 14], [29, 14], [3, 18], [12, 19], [22, 19], [28, 18]]);
  d.things("portico", [[1, 10], [0, 14]]);
  d.thing("navio", 9, 15, 5, 2, false);
  d.thing("poco", 27, 12, 2, 2);

  trader(d, "moema", "Tear da Moema", loom, 2, 8, 4, 3);
  trader(d, "zilda", "Tinturaria", dye, 8, 8, 4, 3);
  trader(d, "bartira", "Curtume da Bartira", tannery, 14, 8, 4, 3);
  trader(d, "ugo", "Olaria do Ugo", pottery, 20, 8, 4, 3);
  trader(d, "quirino", "Armaduras do Quirino", armor, 1, 22, 4, 3);
  trader(d, "orfeu", "Forja do Orfeu", forge, 9, 22, 5, 3);
  trader(d, "idalina", "Lanças da Idalina", spears, 18, 22, 5, 3);
  trader(d, "taina", "Vidraria da Tainá", glass, 27, 22, 4, 3);

  d.passage("a_praca", "Ponte da praça", cell(1, 12), { x: 0, z: 11, w: 1, d: 3 }, { map: "semmoeda", at: cell(24, 15) });
  return d.map;
}

/** O alto da cidade: conselho, celeiro e o jardim trocado muda por muda. */
function heights(ending: Ending | null): PlaceMap {
  const d = sands(15, 27);
  d.paint("stone", 14, 9, 4, 23);
  d.paint("plaza", 10, 10, 12, 5);
  d.paint("stone", 3, 9, 26, 2);
  d.paint("stone", 2, 27, 28, 2);

  const hall = d.house("sede", 11, 4, 10, 5, 2);
  const barn = d.house("templo", 3, 5, 5, 4);
  d.house("casa", 24, 5, 5, 4, 2);
  const soap = d.house("cabana", 3, 24, 4, 3);
  const jewels = d.house("casa", 25, 24, 4, 3);

  // Jardim com dois lagos.
  d.paint("grass", 2, 12, 8, 11);
  d.paint("grass", 22, 12, 8, 11);
  d.paint("grass", 10, 16, 4, 10);
  d.paint("grass", 18, 16, 4, 10);
  d.water(3, 15, 5, 4);
  d.water(24, 15, 5, 4);
  d.paint("sand", 2, 14, 7, 1);
  d.paint("sand", 2, 19, 7, 1);
  d.paint("sand", 23, 14, 7, 1);
  d.paint("sand", 23, 19, 7, 1);
  d.things("palmeira", [[2, 15], [8, 17], [23, 16], [29, 18], [11, 17], [20, 17], [11, 22], [20, 22], [1, 11], [30, 11], [9, 2], [22, 2], [1, 3], [30, 3], [2, 30], [9, 30], [22, 30], [29, 30]]);
  for (const [x, z] of [[4, 13], [7, 13], [3, 21], [6, 21], [25, 13], [28, 13], [25, 21], [28, 21]] as const) d.tree(x, z, (x + z) % 3);
  d.things("estandarte", [[13, 9], [18, 9], [13, 20], [18, 20], [13, 25], [18, 25]]);
  d.things("lampiao", [[10, 10], [21, 10], [10, 14], [21, 14], [13, 29], [18, 29]]);
  d.things("caixote", [[8, 7], [8, 8]]);
  d.things("barril", [[2, 8], [7, 25], [24, 25]]);
  d.things("coluna", [[13, 30], [18, 30]]);
  rugs(d, [[15, 9, 2, 4]]);

  d.thing("marco", 12, 12);
  const oath = { povo: "O juramento, letra por letra: \"A palavra de hoje vale amanhã.\" Alguém deixou flores.", feira: "Sob o juramento, uma linha nova: \"E a cerca fica onde o povo quiser.\"", moeda: "O juramento continua ali. Ao lado, uma balança talhada na pedra." };
  d.spot("marco", "juramento", "Pedra do juramento", cell(12, 13), { x: 12, z: 12, w: 1, d: 1 }, { height: 1.4, text: ending ? oath[ending] : "Letras gastas de tanto dedo passar: \"A palavra de hoje vale amanhã.\"" });
  d.spot("sede", "conselho", "Casa do conselho", hall, { x: 11, z: 4, w: 10, d: 5 }, { height: 3.4, text: `O conselho do ${COINLESS.kingdom} se senta em roda. Não há cadeira mais alta.` });
  d.spot("marco", "celeiro", "Celeiro comum", barn, { x: 3, z: 5, w: 5, d: 4 }, { text: "\"Tire o que precisa. Traga quando puder.\"" });
  trader(d, "lindalva", "Sabões da Lindalva", soap, 3, 24, 4, 3);
  trader(d, "zefa", "Joias da Zefa", jewels, 25, 24, 4, 3);
  d.passage("a_praca", "Descida da praça", cell(15, 30), { x: 14, z: 31, w: 4, d: 1 }, { map: "semmoeda", at: cell(15, 4) });
  return d.map;
}

export const COINLESS_PLANS: Record<string, { name: string; create(ending: Ending | null): PlaceMap }> = {
  semmoeda: { name: `${COINLESS.capital}: Praça das Trocas`, create: square },
  semmoeda_oficinas: { name: `${COINLESS.capital}: Rua da Água`, create: workshops },
  semmoeda_alto: { name: `${COINLESS.capital}: o Alto`, create: heights },
};
