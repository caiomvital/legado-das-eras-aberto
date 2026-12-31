/** Quem vive na capital sem moeda: ofício, falas, rotina e o que dizem depois da assembleia. */
import type { Person } from "../lugares";
import { COIN, COINLESS } from "../mundi";
import { cell } from "../reino/planta";
import type { Ending } from "./trocas";

type Stop = readonly [from: number, x: number, z: number];
interface Local extends Person { after?: Partial<Record<Ending, string>> }

function person(id: string, name: string, role: string, says: [string, string, string, ...string[]], stops: Stop[], after?: Local["after"]): Local {
  const routine = stops.map(([from, x, z]) => ({ from, at: cell(x, z) }));
  const [line, ...lines] = says;
  return { id: `s_${id}`, name, role, line, lines, at: (routine.filter((r) => r.from <= 10).pop() ?? routine[routine.length - 1]!).at, routine, ...(after && { after }) };
}

const FOLK: Record<string, Local[]> = {
  semmoeda: [
    person("hilario", "Hilário", "guardião da roda", [
      "Lança por malho, malho por lança. Aqui a arma muda de dono sem ninguém brigar.",
      "Cobro uma fita por giro. É para amarrar a palavra dos dois.",
      "Já vi a mesma faca passar por mim sete vezes. Dei nome a ela: Saudade.",
    ], [[7, 11, 8], [13, 13, 11], [15, 11, 8], [20, 9, 8]], {
      povo: "Roda cheia hoje. Quando a cidade está tranquila, todo mundo troca de faca.",
      feira: "Um moço quis pagar o giro com moeda. Mandei ele amarrar a fita com ela.",
      moeda: "Moeda não gira a roda. Nem que o conselho mande.",
    }),
    person("nuna", "Nuna", "queijeira", [
      "Queijo de cinza! A cinza é por fora, o carinho é por dentro.",
      "O Orfeu troca ferro por queijo. Se eu fechar um dia, a forja para.",
      "Tenho erva e sal, viro queijo. Tenho queijo, viro qualquer coisa.",
      "Não conto a receita. Troco a receita. Traga algo muito bom.",
    ], [[6, 21, 7], [16, 19, 12], [20, 22, 7]], {
      povo: "A mesa comum pediu dez queijos. Fiz doze. Dois eram para provar.",
      feira: "Vendi um queijo na feira. Fiquei olhando a moeda. Ela não derrete no pão.",
      moeda: "Agora perguntam o preço antes de provar. Que tristeza de freguês.",
    }),
    person("ravi", "Ravi", "cordoeiro", [
      "Corda boa range antes de arrebentar. Gente também.",
      "Troco fita velha por corda nova. Nada se joga fora, só se torce.",
      "O Anísio sobe em palmeira com corda minha. Durmo mal na época da poda.",
    ], [[7, 9, 20], [18, 12, 20], [21, 7, 27]]),
    person("ildo", "Ildo", "boticário", [
      "Infusão para o susto, unguento para o corte, elixir para o heroísmo.",
      "A Zilda me vende o veneno e eu vendo a cura. Não, ela não faz de propósito.",
      "Pluma dourada no elixir não é enfeite. Está bem, é um pouco enfeite.",
    ], [[7, 21, 20], [13, 19, 20], [15, 22, 20], [21, 20, 27]]),
    person("jorgina", "Jorgina", "hospedeira", [
      "Cama limpa por duas ervas, um queijo ou um favor. Ronco alto paga dobrado.",
      "Teve hóspede que pagou com uma canção. A Celeste ainda canta. O hóspede sumiu com a toalha.",
      "Quem dorme aqui come junto. Mesa separada é para quem brigou.",
    ], [[6, 4, 12], [22, 5, 12]], {
      povo: "Casa cheia e ninguém contou nada. Contar o quê?",
      feira: "Os mercadores dormem aqui. Pagam com louça lavada, igual a todo mundo.",
      moeda: "Um hóspede deixou uma moeda na cama. Achei que era um botão.",
    }),
    person("leandra", "Leandra", `mercadora de ${COIN.capital}`, [
      "Uma moeda cabe na mão. Um queijo também, mas experimente guardar um queijo por um ano.",
      "Não quero enganar ninguém. Quero vender. Há diferença, juro que há.",
      "Troquei minhas botas por este chapéu. Ainda não sei quem ganhou.",
    ], [[7, 4, 23], [12, 9, 17], [14, 4, 23], [20, 4, 27]], {
      povo: "Perdi a proposta e ganhei doze receitas de queijo. Volto na primavera, sem a caixa.",
      feira: "Uma cerca! Já montei banca em lugar pior e com gente bem menos educada.",
      moeda: "Balança na porta, todo dia, na frente de todos. Foi a condição. Eu achei justa.",
    }),
    person("gaspar", "Gaspar", "ajudante de mercador", [
      "Eu peso as moedas. É só isso que eu faço. Não me pergunte mais nada.",
      "Um menino me trocou um caracol por um botão. O caracol fugiu. Acho que fui passado para trás.",
      "Aqui ninguém tranca a porta. Passei a primeira noite em claro por causa disso.",
    ], [[8, 6, 23], [11, 18, 10], [17, 10, 12], [21, 6, 27]], {
      povo: "Pedi emprego ao Ugo. Ele perguntou o que eu sei fazer. Sei pesar. Ele riu, mas aceitou.",
      feira: "Peso cada moeda duas vezes. Durmo bem agora.",
      moeda: "Cunhei uma placa: \"Aqui se pesa\". É a melhor frase que já escrevi.",
    }),
    person("dinis", "Dinis", "guarda do portão", [
      `Bem-vindo a ${COINLESS.capital}. Pode entrar com a espada. Com a pressa, não.`,
      "Trouxe moeda? Serve de peso de porta. O que mais você tem?",
      "Aqui se promete com dia marcado. Falte uma vez e até as cabras ficam sabendo.",
      "Uma ponta da estrada dá na neve, a outra no areal. Quem chega vem espirrando ou queimado.",
    ], [[6, 3, 17], [18, 5, 14], [22, 3, 17]], {
      povo: "Portão aberto, bolsa fechada. Assim diz o conselho.",
      feira: "Moeda, só até a cerca. Daí para dentro, bons modos.",
      moeda: "Dizem que agora o portão devia cobrar entrada. Eu finjo que não ouvi.",
    }),
    person("miro", "Miro", "menino das trocas", [
      "Comecei a semana com uma casca. Agora tenho um pião. Amanhã, um cavalo.",
      "Troco um segredo por outro. O seu primeiro.",
      "O Gaspar chorou por causa do caracol. Era só chamar que ele voltava.",
    ], [[8, 16, 21], [12, 10, 13], [17, 21, 12], [20, 18, 27]], {
      povo: "Troquei o pião por uma cabra. Minha mãe quer destrocar.",
      feira: "Entrei na feira com uma moeda e saí com um doce. Depois acabou a moeda. O pião não acaba.",
      moeda: "Quantos caracóis valem uma moeda? Ninguém sabe me dizer.",
    }),
    person("celeste", "Celeste", "tocadora", [
      "Uma canção por um sorriso. Hoje já estou rica.",
      "Esta fala do inverno da moeda falsa. Tem trinta versos e ninguém dança.",
      "Se a música for ruim, eu devolvo o sorriso.",
    ], [[9, 18, 19], [17, 11, 19], [20, 7, 13], [23, 7, 12]]),
  ],
  semmoeda_oficinas: [
    person("moema", "Moema", "tecelã", [
      "O tapete leva três mãos: a que fia, a que tinge e a que desmancha o erro.",
      "A Zilda atrasou a tinta outra vez. Vou tecer em branco e chamar de neve.",
      "Seda bruta arranha. Depois de pronta, não lembra mais disso.",
    ], [[7, 4, 11], [15, 7, 13], [18, 3, 11]], {
      povo: "Teci uma toalha de mesa tão comprida que ela dobra a esquina.",
      feira: "Teço para os dois lados da cerca. O fio não sabe a diferença.",
      moeda: "Pagaram um pano com moeda. Fiquei com frio e com moeda.",
    }),
    person("zilda", "Zilda", "tintureira", [
      "Vermelho vem do cogumelo. Azul vem do veneno. Não troque os potes.",
      "Minhas mãos têm cinco cores. Cada dedo já escolheu a sua.",
      "Queijo no lanche, nunca na tinta. Aprendi do jeito difícil.",
    ], [[7, 10, 11], [14, 13, 13], [16, 10, 11], [21, 9, 11]]),
    person("bartira", "Bartira", "curtidora", [
      "Se o vento virar, peço desculpa à rua inteira.",
      "Couro com sal, sol e paciência. Paciência é o que mais falta no mercado.",
      "A Lindalva me manda sabão sem eu pedir. Acho que é um recado.",
    ], [[7, 16, 11], [17, 18, 13], [20, 15, 11]]),
    person("ugo", "Ugo", "oleiro", [
      "Argila azul só tem na beira do canal. O resto do barro é só barro.",
      "Prato torto tem mais charme. É o que digo quando saem tortos.",
      "A Nuna serve queijo na minha louça. O Quirino faz armadura com ela. Eu só faço pratos!",
    ], [[7, 22, 11], [12, 22, 14], [14, 22, 11], [21, 21, 11]], {
      povo: "Fiz cem pratos para a mesa comum. Noventa e oito chegaram.",
      feira: "O Gaspar pediu um prato fundo para guardar moeda. Fiz um cofre com cara de porco.",
      moeda: "Quanto vale um prato? Antes valia um jantar. Agora tenho que pensar.",
    }),
    person("orfeu", "Orfeu", "ferreiro", [
      "Ferro velho vira ferro bom. Com fome, vira ferro torto. Traga queijo.",
      "Não faço arma do nada. Traga a que você já usa, que eu melhoro.",
      "O melhor malho que fiz ainda guarda uma brasa acesa. Não encoste no cabelo.",
    ], [[6, 11, 26], [13, 14, 25], [15, 11, 26], [21, 9, 26]], {
      povo: "Tudo como era. Marteladas, queijo e boa conversa.",
      feira: "Os de fora trazem vidro e querem ferro. Fiz uma troca só para eles.",
      moeda: "Derreti uma moeda para ver. É mole. Quem confia em metal mole?",
    }),
    person("idalina", "Idalina", "lanceira", [
      "Lança é paciência com ponta.",
      "Traga a vara de junco de volta quando ela já conhecer sua mão. Aí a gente conversa.",
      "O bastão mais bonito que fiz foi para um homem que cumpria promessa. Só para gente assim.",
    ], [[7, 20, 26], [16, 23, 25], [19, 19, 26]]),
    person("taina", "Tainá", "vidreira", [
      "Areia, sal e fogo. O resto é prender a respiração.",
      "Troquei um espelho com o Quirino. Ele devolveu. Disse que estava errado.",
      "Cristal frio quebra se você gritar. Orfeu não entra mais aqui.",
    ], [[8, 28, 26], [14, 25, 25], [17, 28, 26], [22, 29, 26]]),
    person("quirino", "Quirino", "armeiro", [
      "Couraça de louça, sim. Ria agora, agradeça depois.",
      "Meço o freguês no olho. Você, por exemplo, come pouco.",
      "Todo gibão que volta rasgado conta uma história. Eu remendo e escuto.",
    ], [[7, 3, 26], [12, 5, 25], [14, 3, 26], [20, 2, 26]], {
      povo: "Costurei bolsos novos no meu avental. Para queijo, claro.",
      feira: "Um mercador perguntou o preço do gibão. Eu disse: o seu anterior.",
      moeda: "Agora pedem armadura com bolso para moeda. Pesa e faz barulho.",
    }),
  ],
  semmoeda_alto: [
    person("firmina", "Dona Firmina", "anciã do conselho", [
      "Moeda promete por outra pessoa. Eu prefiro quem promete com a própria boca.",
      "No conselho fala primeiro quem mora mais longe. Assim ninguém chega atrasado.",
      "Guardo uma daquelas moedas falsas. Brilha tão bonito. É para isso que eu guardo.",
    ], [[7, 17, 10], [12, 12, 13], [15, 17, 10], [20, 26, 9]], {
      povo: "Minha avó dormiria bem esta noite. Eu também vou.",
      feira: "Da janela vejo a cerca. Cerca se levanta e se tira. Isso me acalma.",
      moeda: "Votei contra e varri a praça para a chegada dela. As duas coisas são ser daqui.",
    }),
    person("abel", "Seu Abel", "guardião do celeiro", [
      "O celeiro é de quem não tem o que trocar. Todo mundo já foi essa pessoa um dia.",
      "Conto os sacos de manhã e de noite. Não é desconfiança, é carinho.",
      "Meu avô foi menino naquele inverno. Nunca deixou comida no prato.",
    ], [[6, 5, 9], [13, 8, 10], [16, 5, 9], [20, 6, 10]], {
      povo: "O celeiro encheu até a porta. Tive que contar por fora.",
      feira: "A feira dá um saco de trigo por semana ao celeiro. Foi ideia minha.",
      moeda: "O celeiro continua sem preço. Disso eu não abri mão.",
    }),
    person("lindalva", "Lindalva", "saboeira", [
      "Água de flor abre portas. A sua, no momento, fecha.",
      "Gosma vira sabão. Muita gente também tem conserto.",
      "As abelhas do Anísio são minhas sócias. Ele acha que são dele.",
    ], [[7, 5, 27], [12, 8, 24], [15, 5, 27], [21, 4, 27]]),
    person("zefa", "Zefa", "joalheira", [
      "Amuleto é um lembrete que se pendura no pescoço.",
      "Âmbar é gota de árvore que resolveu ficar.",
      "Uma sineta no tornozelo e você aprende a pisar leve. Ou enlouquece.",
    ], [[8, 27, 27], [14, 24, 24], [16, 27, 27], [21, 28, 27]], {
      povo: "Fiz um broche para a dona Firmina. Ela trocou pelo riso dela, que é raro.",
      feira: "Os de fora adoram tapete. Eu adoro pérola. Entramos em acordo.",
      moeda: "Joia de moeda furada virou moda. Juro que não fui eu que comecei.",
    }),
    person("anisio", "Anísio", "jardineiro", [
      "Palmeira não tem pressa. Eu tenho escada.",
      "Este jardim foi trocado muda por muda. Cada árvore veio da casa de alguém.",
      "Cuidado com o lago da direita. O pato acha que manda.",
    ], [[6, 9, 20], [11, 21, 20], [16, 11, 25], [19, 21, 27]]),
  ],
};

/** A gente de um mapa; depois da assembleia, a primeira fala muda e as antigas seguem no rodízio. */
export function folkOf(map: string, ending: Ending | null): Person[] {
  return (FOLK[map] ?? []).map(({ after, ...p }) => {
    const news = ending && after?.[ending];
    return news ? { ...p, line: news, lines: [p.line, ...(p.lines ?? [])] } : p;
  });
}
