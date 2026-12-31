/** Quem troca o quê no reino sem moeda. Quantidades e confiança provisórias. */
import { GEAR_LINES } from "../itens-escambo";

/** Como ficou a questão da moeda. */
export type Ending = "povo" | "feira" | "moeda";
export const ENDINGS: Ending[] = ["povo", "feira", "moeda"];

export interface Artisan {
  id: string;
  name: string;
  role: string;
  /** Do que gosta, para a tela e para os rumores. */
  taste: string;
  hello: string;
  thanks: string;
}

export interface Trade {
  id: string;
  artisan: string;
  give: Record<string, number>;
  get: Record<string, number>;
  /** Confiança mínima. */
  trust: number;
  /** Só existe em certos desfechos; sem isto, vale sempre. */
  only?: Ending[];
}

/** Confiança pedida por degrau de equipamento. */
export const STEP_TRUST = [0, 3, 8, 18];
/** Nomes da confiança, do maior para o menor. */
export const TRUST_NAMES: [from: number, name: string][] = [[18, "Gente de casa"], [8, "Palavra firme"], [3, "Rosto conhecido"], [0, "Recém-chegado"]];
export const TRUST = { max: 60, firstTrade: 1, broken: 4, firstFavor: 1 };
/** Promessas em aberto ao mesmo tempo, e dias até a pessoa pedir de novo. */
export const PROMISES = { open: 2, again: 5, hurt: 8 };

const a = (id: string, name: string, role: string, taste: string, hello: string, thanks: string): Artisan => ({ id: `s_${id}`, name, role, taste, hello, thanks });

export const ARTISANS: Artisan[] = [
  a("moema", "Moema", "tecelã", "Seda, fibra e tudo que tenha cor.", "Mostre o fio, não a pressa.", "Vai virar pano ainda hoje."),
  a("ugo", "Ugo", "oleiro", "Argila azul e casca moída.", "Se quebrar, a gente chama de mosaico.", "Boa troca. Cuidado, ainda está morna."),
  a("nuna", "Nuna", "queijeira", "Erva fresca, sal e louça para servir.", "Prove primeiro. Troca se faz de boca cheia.", "Leve e coma devagar."),
  a("zilda", "Zilda", "tintureira", "Cogumelo, veneno e queijo no lanche.", "Não encoste em nada. Nem em mim.", "Lave as mãos. Umas três vezes."),
  a("ravi", "Ravi", "cordoeiro", "Fibra, couro, pena e fita velha.", "Puxe. Se arrebentar, eu dou outra.", "Nó dado, troca feita."),
  a("bartira", "Bartira", "curtidora", "Couro, escama e sal lavado.", "O cheiro passa. Dizem.", "Isso dura mais do que nós dois."),
  a("lindalva", "Lindalva", "saboeira", "Mel, gosma, sal e erva.", "Você chegou na hora. E chegou suado.", "Agora sim, um freguês perfumado."),
  a("orfeu", "Orfeu", "ferreiro", "Ferro velho, chifre e queijo. Muito queijo.", "Trouxe ferro ou trouxe comida?", "Bom peso. Boa mordida também."),
  a("taina", "Tainá", "vidreira", "Cristal, brasa e sal limpo.", "Fale baixo, o vidro escuta.", "Contra o sol fica ainda mais bonito."),
  a("ildo", "Ildo", "boticário", "Erva, mel, sabão e plumas.", "Onde dói? Onde ainda vai doer?", "Tome antes de precisar muito."),
  a("idalina", "Idalina", "lanceira", "Corda firme, vidro e âmbar.", "Arma boa é a que volta para melhorar.", "A velha já não era digna de você. Esta é."),
  a("quirino", "Quirino", "armeiro", "Pano, couro curtido, louça e casca.", "Levante os braços. Hum. Dá para salvar.", "Apanhe à vontade. Quer dizer, com cuidado."),
  a("zefa", "Zefa", "joalheira", "Âmbar, pérola e plumas.", "Coisa pequena também se troca com calma.", "Combina com você. Eu diria isso de todo jeito."),
  a("hilario", "Hilário", "guardião da roda", "Equipamento por equipamento, no mesmo degrau.", "Aqui a roda gira. O que não serve a um serve a outro.", "Girou! Se arrepender, gire de novo."),
];

/** Quem gira a roda: troca equipamentos do mesmo tipo e degrau, por uma fita. */
export const WHEEL = { artisan: "s_hilario", fee: { fita: 1 } as Record<string, number> };

/** "3 fibra + 1 couro" vira { fibra: 3, couro: 1 }. */
const pile = (text: string): Record<string, number> =>
  Object.fromEntries(text.split(" + ").map((part) => { const [n, item] = part.split(" "); return [item!, Number(n)]; }));

const from = (artisan: string, rows: [id: string, give: string, get: string, trust?: number, only?: Ending[]][]): Trade[] =>
  rows.map(([id, give, get, trust = 0, only]) => ({ id, artisan: `s_${artisan}`, give: pile(give), get: pile(get), trust, ...(only && { only }) }));

/** Linha de equipamento: cada degrau pede o anterior e mais alguma coisa. */
function evolve(artisan: string, lineId: string, costs: string[]): Trade[] {
  const { steps } = GEAR_LINES.find((l) => l.id === lineId)!;
  return steps.map((item, i) => ({
    id: item, artisan: `s_${artisan}`, trust: STEP_TRUST[i]!, get: { [item]: 1 },
    give: { ...(i > 0 && { [steps[i - 1]!]: 1 }), ...pile(costs[i]!) },
  }));
}

export const TRADES: Trade[] = [
  ...from("moema", [
    ["fita", "3 fibra", "1 fita"],
    ["pano_seda", "2 seda + 1 fibra", "1 pano"],
    ["pano_sabao", "1 sabao + 4 fibra", "1 pano"],
    ["pano_fardo", "6 seda", "3 pano", 8],
    ["tapete", "2 pano + 2 tinta + 1 fita", "1 tapete", 3],
    ["pano_comum", "2 sabao", "1 pano", 0, ["povo"]],
  ]),
  ...from("ugo", [
    ["louca_argila", "3 argila + 1 osso", "1 louca"],
    ["louca_casca", "1 argila + 4 casca", "1 louca"],
    ["louca_fornada", "6 argila", "2 louca", 8, ["povo", "feira"]],
    ["louca_forno", "1 brasa + 3 argila", "2 louca", 3],
  ]),
  ...from("nuna", [
    ["queijo_erva", "4 erva + 1 sal_bruto", "1 queijo"],
    ["queijo_louca", "1 louca + 1 sal_lavado", "2 queijo", 0, ["povo", "feira"]],
    ["queijo_sal", "1 sal_lavado + 6 erva", "2 queijo", 3],
    ["cogumelos", "1 queijo", "3 cogumelo + 1 erva"],
    ["queijo_mesa", "1 louca", "1 queijo + 2 erva", 0, ["povo"]],
  ]),
  ...from("zilda", [
    ["tinta_cogumelo", "4 cogumelo + 1 casca + 1 erva", "1 tinta"],
    ["tinta_veneno", "2 veneno", "1 tinta"],
    ["tinta_queijo", "1 queijo + 6 cogumelo", "2 tinta", 3],
    ["brasa_ambar", "3 tinta", "1 brasa + 1 ambar", 8],
  ]),
  ...from("ravi", [
    ["corda_fibra", "2 fibra + 1 couro + 1 pena", "1 corda"],
    ["corda_fita", "2 fita", "1 corda"],
    ["corda_queijo", "1 queijo + 3 fibra", "2 corda", 3],
    ["chifres", "2 corda", "2 chifre"],
  ]),
  ...from("bartira", [
    ["curtido_couro", "5 couro + 1 sal_bruto", "1 curtido"],
    ["curtido_escama", "2 escama", "1 curtido"],
    ["curtido_sal", "1 sal_lavado + 8 couro", "2 curtido", 3],
    ["restos", "1 curtido", "1 chifre + 2 presa"],
  ]),
  ...from("lindalva", [
    ["sabao", "2 gosma + 3 erva", "1 sabao"],
    ["sal_lavado", "3 sal_bruto + 1 gosma", "1 sal_lavado"],
    ["agua_mel", "3 mel + 1 sabao + 2 erva", "1 agua_flor", 3],
    ["agua_louca", "1 louca + 2 mel + 1 erva", "1 agua_flor", 8],
    ["perola", "1 agua_flor", "1 perola + 1 veneno", 3],
  ]),
  ...from("orfeu", [
    ["ferro_queijo", "2 ferro_velho + 1 queijo", "1 ferro_batido"],
    ["ferro_osso", "3 ferro_velho + 2 osso", "1 ferro_batido"],
    ["ferro_brasa", "1 brasa + 4 ferro_velho + 1 osso", "2 ferro_batido", 8],
    ["ferro_vidro", "2 vidro", "2 ferro_batido", 0, ["feira"]],
  ]),
  ...evolve("orfeu", "lamina", ["4 casca + 1 curtido", "1 ferro_batido + 1 corda + 1 queijo", "2 vidro + 1 sabao + 2 presa", "2 ferro_batido + 2 vidro + 1 queijo"]),
  ...evolve("orfeu", "malho", ["8 osso + 1 corda", "2 louca + 3 osso", "4 chifre + 1 ferro_batido + 1 queijo", "2 brasa + 3 ferro_batido"]),
  ...from("taina", [
    ["vidro_cristal", "1 cristal + 2 sal_bruto", "1 vidro"],
    ["vidro_brasa", "1 brasa + 1 sal_lavado", "1 vidro"],
    ["vidro_louca", "1 louca + 1 sal_lavado", "1 vidro", 3],
    ["cristal", "1 vidro", "1 cristal + 1 argila"],
  ]),
  ...from("ildo", [
    ["infusao_erva", "3 erva", "1 infusao"],
    ["infusao_sabao", "1 sabao", "1 infusao"],
    ["unguento_mel", "1 mel + 5 erva", "1 unguento"],
    ["unguento_veneno", "1 sabao + 1 veneno", "1 unguento"],
    ["elixir_flor", "1 agua_flor + 1 queijo", "1 elixir", 3],
    ["elixir_pluma", "1 pluma_rara + 3 mel", "1 elixir", 8],
  ]),
  ...evolve("idalina", "lanca", ["2 corda + 4 presa", "1 ferro_batido + 1 pano", "2 vidro + 1 curtido", "1 tapete + 1 agua_flor + 1 vidro"]),
  ...evolve("idalina", "bastao", ["3 fita + 3 pena + 2 osso", "1 ferro_batido + 1 louca", "2 ambar + 2 louca", "1 tapete + 1 pluma_rara + 2 ambar"]),
  ...evolve("quirino", "manto", ["2 pano", "2 tinta + 1 pano", "3 pano + 1 perola", "1 tapete + 1 agua_flor + 2 tinta"]),
  ...evolve("quirino", "gibao", ["2 curtido", "4 escama + 1 curtido", "2 ferro_batido + 1 corda + 1 sabao", "3 curtido + 2 ferro_batido + 1 pluma_rara"]),
  ...evolve("quirino", "couraca", ["6 casca + 1 corda", "2 louca + 2 casca", "2 cristal + 2 sal_lavado + 2 casca", "3 vidro + 2 brasa"]),
  ...evolve("zefa", "sorte", ["4 fita + 2 pena", "2 ambar + 1 chifre", "2 pluma_rara + 1 perola + 1 fita"]),
  ...evolve("zefa", "passo", ["1 louca + 1 sal_lavado", "1 corda + 2 pano", "2 vidro + 1 curtido"]),
  ...evolve("zefa", "cheiro", ["1 agua_flor", "1 vidro + 1 curtido", "2 brasa + 1 pano + 1 queijo"]),
  ...from("zefa", [
    ["perolas_tapete", "1 tapete", "2 perola + 1 ambar", 3, ["feira"]],
    ["plumas", "1 perola + 2 ambar", "2 pluma_rara", 3, ["moeda"]],
  ]),
];

export interface Order {
  id: string;
  who: string;
  text: string;
  want: Record<string, number>;
  /** Prazo prometido. */
  days: number;
  trust: number;
  reward: Record<string, number>;
  thanks: string;
}

const order = (id: string, who: string, want: string, days: number, trust: number, reward: string, text: string, thanks: string): Order =>
  ({ id, who: `s_${who}`, want: pile(want), days, trust, reward: pile(reward), text, thanks });

/** Encomendas: a pessoa conta com a data dita, e a cidade inteira fica sabendo. */
export const ORDERS: Order[] = [
  order("mesa_cheia", "nuna", "2 louca", 5, 3, "2 queijo", "Vem parente de longe e só tenho dois pratos. Me arruma duas louças azuis?", "No dia certo! Sente, tem um pedaço guardado para você."),
  order("lencois", "jorgina", "3 sabao", 4, 2, "2 infusao", "Lençol de hóspede não se lava com reza. Preciso de três sabões.", "Cheire isso. Agora a pousada pode receber até rei. Se pagar."),
  order("ombreiras", "quirino", "2 curtido", 5, 2, "1 unguento", "Prometi um par de ombreiras e fiquei sem couro curtido. Dois bastam.", "Salvou meus ombros. E os do freguês."),
  order("febre", "ildo", "8 erva + 2 mel", 4, 3, "1 unguento", "Tem criança com febre na rua da água. Oito ervas e dois favos, depressa.", "A febre baixou. Eu disse à mãe quem trouxe."),
  order("grade_forno", "ugo", "1 ferro_batido", 6, 2, "1 louca", "A grade do forno entortou. Um ferro batido resolve.", "Forno aceso de novo. Esta louça saiu dele."),
  order("primeiro_frio", "firmina", "1 pano + 1 queijo", 6, 4, "1 louca", "No primeiro frio, levamos pano e queijo a quem mora só. Este ano faltam mãos.", "Você bateu à porta certa, no dia certo. Isso aqui vale muito."),
  order("poda", "anisio", "2 corda", 4, 2, "2 mel", "Vou podar as palmeiras altas. Quero duas cordas novas, tenho amor à vida.", "Desci inteiro. As abelhas mandaram isto. Mais ou menos."),
  order("veu_noiva", "zilda", "3 seda", 6, 3, "1 tinta", "Uma noiva quer véu cor de fim de tarde. Me traga três sedas brutas.", "Ficou da cor do céu. A noiva chorou, a mãe chorou, eu espirrei."),
];

/** A hospedagem: paga-se com uma coisa simples ou com um favor. */
export const LODGING = {
  id: "pouso_jorgina",
  name: "Pouso da Jorgina",
  keeper: "s_jorgina",
  pay: ["2 erva", "1 mel", "1 queijo", "1 sabao", "2 fibra", "1 fita"].map(pile),
  favors: [
    { text: "Buscar água na fonte", hours: 1 },
    { text: "Lavar a louça do jantar", hours: 1 },
    { text: "Dobrar os lençóis", hours: 1 },
    { text: "Contar uma história de estrada na varanda", hours: 1 },
  ],
};

/** O que a banca dos mercadores vende por moeda, quando a moeda entra na cidade. Preços provisórios. */
export const COIN_STALLS: Record<string, { name: string; keeper: string; endings: Ending[]; sells: { item: string; price: number }[] }> = {
  feira_moeda: { name: "Feira cercada", keeper: "s_leandra", endings: ["feira"], sells: [{ item: "pano", price: 28 }, { item: "louca", price: 30 }, { item: "queijo", price: 20 }] },
  casa_cambio: { name: "Casa de câmbio", keeper: "s_leandra", endings: ["moeda"], sells: [{ item: "pano", price: 21 }, { item: "louca", price: 23 }, { item: "queijo", price: 15 }, { item: "ferro_batido", price: 33 }, { item: "vidro", price: 36 }] },
};
