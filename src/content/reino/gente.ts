/** Quem vive em Torredouro: ofício, falas e onde fica a cada hora. Ninguém troca de mapa. */
import type { Person } from "../lugares";
import { COIN, COINLESS } from "../mundi";
import { cell } from "./planta";

/** Hora em que chega e a célula onde para. */
type Stop = readonly [from: number, x: number, z: number];

function person(id: string, name: string, role: string, says: [string, string, string, ...string[]], stops: Stop[]): Person {
  const routine = stops.map(([from, x, z]) => ({ from, at: cell(x, z) }));
  // De manhã já estão no trabalho: é a posição de quem abre o mapa sem hora.
  const [line, ...lines] = says;
  return { id: `r_${id}`, name, role, line, lines, at: (routine.filter((r) => r.from <= 10).pop() ?? routine[routine.length - 1]!).at, routine };
}

export const TOWNSFOLK: Record<string, Person[]> = {
  capital: [
    person("odete", "Odete", "estalajadeira", [
      "Galo de Cobre, boa cama e sopa quente. O galo do telhado não canta, pode dormir sossegado.",
      "O Zeca toca aqui toda noite. Paga o jantar em música. Eu ainda estou decidindo quem sai perdendo.",
      "Hóspede que vai para o leste paga adiantado. Não é maldade, é experiência.",
      "O Fausto subiu o pão outra vez. Vou cortar as fatias mais finas e culpar a faca.",
    ], [[6, 23, 8], [21, 21, 8]]),
    person("fausto", "Fausto", "padeiro", [
      "Pão fresco! Antes que pergunte: sim, subiu. Não, não fui eu, foi a farinha.",
      "A Benta diz que meu pão é caro. As maçãs dela são de ouro, pelo visto.",
      "Acordo às quatro para o povo reclamar às seis.",
      "Se a estrada fosse segura, o trigo chegava barato. Reclame com os lobos.",
    ], [[4, 5, 14], [13, 9, 13], [18, 20, 9], [21, 3, 14]]),
    person("benta", "Benta", "feirante de frutas", [
      "Maçã, pera, ameixa! Pode apertar, mas apertou, levou.",
      "O Fausto cobra três moedas num pão com mais ar do que miolo.",
      "Meu irmão Rufino pesca na Baixa. Somos da mesma família e só eu cheiro bem.",
      "Dizem que na Vila do Cedro as frutas caem no colo da gente. Queria ver.",
    ], [[7, 10, 12], [17, 13, 12], [20, 28, 9]]),
    person("ciro", "Ciro", "boticário", [
      "Infusão para o cansaço, unguento para o corte, elixir para a teimosia.",
      "A Dalva, lá da Baixa, cura tosse com chá e simpatia. O chá funciona. A simpatia também, infelizmente.",
      "Não pergunte o que tem no unguento. Pergunte se arde. Arde.",
      "Quem volta do campo sem erva volta para comprar a minha.",
    ], [[7, 5, 23], [18, 12, 20], [21, 3, 23]]),
    person("lenora", "Lenora", "cartógrafa", [
      "Um mapa é uma promessa. Os meus eu cumpro.",
      `Para os lados de ${COINLESS.capital} só tenho papel em branco. É longe, e de lá ninguém manda carta.`,
      "A Vila do Cedro cabe na unha do meu dedinho. E ainda assim todo mundo me pergunta por ela.",
      "Quem anda sempre pelo caminho conhecido não precisa de mapa. Nem de botas novas.",
    ], [[8, 28, 14], [17, 22, 16], [21, 26, 14]]),
    person("zeca", "Zeca", "músico", [
      "Esta canção fala de um ferreiro apaixonado. A Úrsula me proibiu de dizer o nome.",
      "Moeda no chapéu compra uma canção. Duas moedas compram silêncio.",
      "Fiz uma marcha para a guarda. A capitã Brites pediu para eu não fazer outra.",
      "Toco melhor à noite. Ou o povo escuta pior, nunca descobri.",
    ], [[10, 18, 13], [17, 24, 9], [23, 20, 9]]),
    person("pipa", "Pipa", "menina da praça", [
      "Você viu um gato cinza? O nome dele é Imposto, porque aparece todo mês e leva alguma coisa.",
      "O Teco diz que já atravessou o canal nadando. Mentira. Foi pela ponte e molhou o cabelo.",
      "Quando eu crescer vou ser cartógrafa. Ou ladra de ameixa. A Benta diz que já sou.",
      "O príncipe nunca brinca na praça. Deve ser chato ter tapete.",
    ], [[8, 13, 18], [13, 16, 20], [17, 12, 16], [20, 9, 28]]),
    person("tadeu", "Tadeu", "guarda do portão", [
      "Portão aberto, olhos abertos. Vai sair? Volte antes de escurecer, se puder.",
      "Todo dia alguém diz que vai só até ali. Ali tem lobo.",
      "A outra porta está fechada para obras desde que eu era recruta. Por isso passam todos por mim.",
      "Se vir o Lauro no quartel, diga que ele me deve um turno. Ele sabe qual.",
    ], [[6, 14, 28], [19, 17, 28]]),
    person("olimpia", "Olímpia", "mestra da Casa da Moeda", [
      "Cada moeda sai daqui com o mesmo peso. O que fazem com ela depois não é problema meu.",
      `Há gente no ${COINLESS.kingdom} que devolve moeda como se fosse pedra no sapato. Povo teimoso.`,
      "A Estela confere minhas contas. Eu confiro as da Estela. Assim dormimos as duas.",
      "Não, não dou amostra.",
    ], [[8, 10, 8], [17, 11, 16], [20, 8, 8]]),
    person("duda", "Duda", "entregadora", [
      "Pacote para o castelo, pacote para a Baixa, pacote para... quem escreveu isto?",
      "Conheço todas as ruas daqui. As ladeiras me conhecem pelo joelho.",
      "Já levei uma carta de amor para a pessoa errada. Casaram.",
      "Pagam bem para entregar no Vau das Pedras. Eu é que não vou sozinha por aquela estrada.",
    ], [[7, 16, 10], [11, 6, 16], [15, 24, 15], [19, 21, 9], [22, 4, 28]]),
    person("simao", "Simão", "caixeiro-viajante", [
      "Passei pela Vila do Cedro no mês passado. Pequena, simpática e com um pão honesto.",
      `Uma vez cheguei perto de ${COINLESS.capital}. Ofereci dez moedas por uma cama. Riram e me deram uma vassoura.`,
      "A estrada ensina duas coisas: andar leve e correr cedo.",
      "O velho Ernesto, da Baixa, foi caravaneiro. Pergunte por que parou. Leve um banquinho, a história é comprida.",
    ], [[8, 13, 14], [15, 22, 13], [19, 22, 10], [23, 24, 8]]),
  ],
  capital_oficios: [
    person("ursula", "Úrsula", "ferreira", [
      "Lâmina boa não brilha. Lâmina boa volta para casa.",
      "O Gil queimou três cabos esta semana. Está melhorando: na passada foram cinco.",
      "Se o Zeca cantar aquela música do ferreiro perto de mim, eu forjo um chapéu para ele. Com ele dentro.",
      "Cedro bom para cabo vem lá da vila. Aqui só chega madeira molhada.",
    ], [[7, 11, 13], [18, 16, 20], [21, 9, 14]]),
    person("gil", "Gil", "aprendiz de ferreiro", [
      "Só encosto no fole. No martelo, a mestra disse que talvez no ano que vem.",
      "Fiz um prego sozinho! Ficou torto, mas é meu.",
      "O Nico entrou para a guarda e agora anda de queixo erguido. Tropeçou duas vezes hoje.",
    ], [[7, 8, 14], [12, 20, 17], [14, 12, 14], [18, 17, 23], [21, 5, 29]]),
    person("matias", "Matias", "carpinteiro", [
      "Mede duas vezes, corta uma. Cobra uma vez e meia.",
      "Faço mesas, portas e, desde ontem, rodas para o invento do Vasco. Não perguntei.",
      "A Jandira e eu dividimos o pátio. Serragem no tecido dela, fio na minha cola. Uma beleza.",
    ], [[7, 17, 13], [17, 15, 22], [21, 15, 14]]),
    person("jandira", "Jandira", "tecelã", [
      "Vermelho da rainha não se vende. Vermelho parecido, eu tenho.",
      "O Matias varre a serragem para o meu lado e assobia. Conheço aquele assobio.",
      "O tapete do salão saiu deste tear. Levei um ano. Limpam os pés nele.",
      "Trouxe fibra do campo? Leve à Quitéria, na Baixa. Ela me vende depois pelo dobro.",
    ], [[7, 22, 13], [17, 20, 22], [21, 20, 14]]),
    person("anselmo", "Anselmo", "sapateiro", [
      "Mostre a sola. Hum. Você anda muito e escolhe mal onde pisa.",
      "Botas para a estrada eu faço reforçadas. Botas para a corte, bonitas. As duas voltam com lama.",
      "Um freguês pagou por um pé só. Disse que o outro resolvia depois. Isso faz dois anos.",
    ], [[8, 12, 6], [17, 22, 22], [20, 10, 7]]),
    person("cora", "Cora", "vidreira", [
      "Vidro é areia que levou um susto.",
      "Janela da Baixa quebra toda semana. O Teco jura que foi o vento. O vento tem boa pontaria.",
      "O Túlio compra minhas contas coloridas e vende como pedra rara. Eu cobro como se fossem.",
    ], [[6, 28, 23], [16, 22, 24], [20, 26, 23]]),
    person("tulio", "Túlio", "joalheiro", [
      "Não toque. Pode olhar. Olhe menos.",
      "Uma pérola de verdade tem cheiro de mar. As da minha vizinha têm cheiro de forno.",
      "Fiz a coroa da rainha. Ela diz que aperta. Falta de costume.",
      `Imagine vender joia no ${COINLESS.kingdom}. Pagam com queijo, dizem. Queijo!`,
    ], [[9, 26, 6], [13, 19, 7], [18, 15, 24], [21, 24, 6]]),
    person("nadir", "Nadir", "oleira", [
      "Barro não tem pressa. Aprendi com ele.",
      "Vendo pote para a Baixa e vaso para o castelo. É o mesmo pote. Muda o laço.",
      "A cozinheira do castelo quebra uma travessa por semana. Abençoada seja.",
    ], [[7, 6, 23], [12, 10, 19], [14, 4, 23], [18, 19, 23], [21, 3, 23]]),
    person("vasco", "Vasco", "inventor", [
      "Este relógio marca a hora certa duas vezes por dia. O próximo vai marcar três.",
      "Inventei uma máquina de descascar nabo. O Rancho da guarda ainda não me perdoou.",
      "O Matias perguntou para que servem as rodas. Eu também gostaria de saber.",
      "Barulho? Que barulho? Ah, esse barulho. Afaste-se um pouco.",
    ], [[10, 17, 29], [15, 20, 19], [19, 22, 29], [23, 15, 29]]),
  ],
  capital_baixa: [
    person("jurema", "Jurema", "hortelã", [
      "Terra boa, água perto e abóbora que não discute. Não troco pela praça.",
      "O Fausto diz que a farinha subiu. Meu milho não subiu. Milho não sobe sozinho.",
      "Uma prima minha mora na Vila do Cedro. Escreve que lá se escuta a própria panela ferver.",
      "Não pise na fileira. Pisou. Tudo bem, essa era a feia.",
    ], [[5, 10, 29], [11, 11, 24], [14, 16, 27], [18, 17, 15], [21, 12, 29]]),
    person("caetano", "Caetano", "barqueiro do canal", [
      "O canal só vai até o moinho e volta. Eu também.",
      "O Rufino diz que pescou um peixe do tamanho do meu barco. No meu barco, ele não entra.",
      "Já me ofereceram dinheiro para descer até o mar. Gosto de ver as duas margens, obrigado.",
    ], [[6, 9, 22], [12, 15, 22], [18, 18, 14], [21, 22, 8]]),
    person("zulmira", "Zulmira", "lavadeira", [
      "Pela roupa eu sei de tudo. Camisa com vinho, casamento com problema.",
      "O camareiro Frederico manda lavar luvas todos os dias. Mãos limpas, dizem. Eu só digo o que dizem.",
      "Viram a conselheira Beatriz comprando mapa. Mapa! Aí tem viagem.",
      "O Teco é meu neto. Se quebrou alguma coisa, eu não o conheço.",
    ], [[7, 18, 22], [13, 20, 15], [17, 23, 10], [20, 28, 14]]),
    person("teco", "Teco", "menino da Baixa", [
      "Eu atravessei o canal nadando. A Pipa não acredita porque não viu.",
      "Minha avó Zulmira sabe quando eu minto. Ela diz que a orelha entrega.",
      "Já fui até o portão. Do lado de fora tem mais lado de fora!",
      "O Imposto? O gato? Prometi não contar que ele dorme com os cavalos.",
    ], [[8, 24, 22], [12, 9, 20], [16, 14, 15], [19, 2, 7]]),
    person("ernesto", "Ernesto", "antigo caravaneiro", [
      "Trinta anos de estrada. Parei no dia em que a carroça voltou e o burro não.",
      "De noite, na mata, uma luz pisca e chama. Não siga. Eu segui. Achei um brejo.",
      `Do povo de ${COINLESS.capital} eu digo só isto: é longe, é teimoso e não quis nenhuma das minhas moedas.`,
      "O Simão ainda viaja sozinho. Coragem de jovem é falta de memória.",
    ], [[9, 13, 15], [14, 9, 16], [18, 15, 14], [22, 7, 7]]),
    person("quiteria", "Quitéria", "dona do armazém", [
      "Compro couro, pena, casca, osso. Não compro história de como conseguiu.",
      "Vendo pelo que vale. O que vale sou eu que digo.",
      "A Jandira reclama do preço da fibra e volta toda semana. Isso é amizade.",
      "Se a estrada do leste ficar pior, tudo aqui dobra. Compre hoje.",
    ], [[7, 8, 14], [19, 16, 15], [22, 6, 14]]),
    person("rufino", "Rufino", "pescador", [
      "Peixe fresco! Fresco de hoje. Este aqui, de ontem. Aquele, não pergunte.",
      "A Benta é minha irmã. Ficou com a barraca na praça, e eu com o talento.",
      "O maior que já peguei escapou. Sempre é o maior.",
    ], [[4, 5, 22], [11, 27, 8], [17, 19, 14], [21, 17, 7]]),
    person("dalva", "Dalva", "parteira e curandeira", [
      "Metade desta cidade chegou ao mundo gritando nas minhas mãos. A outra metade só grita.",
      "O Ciro vende em frasco o que cresce atrás da minha casa. Mas o frasco é bonito.",
      "Dor de estrada se cura com caldo, sono e juízo. O terceiro anda em falta.",
    ], [[8, 13, 7], [14, 25, 24], [18, 20, 16], [21, 11, 8]]),
    person("mirela", "Mirela", "taberneira", [
      "Remo Partido, às ordens. O remo quebrou numa cabeça. Não digo de quem, ele está sentado ali.",
      "A Odete tem cama. Eu tenho conversa. Cada uma vende o que tem.",
      "Pão da praça pelo preço que está? Aqui se come bolo de milho da Jurema.",
      "Todo mundo jura que vai conhecer a Vila do Cedro. Depois do segundo copo, já foram.",
    ], [[9, 17, 14], [15, 14, 14], [17, 16, 16], [23, 21, 14]]),
  ],
  capital_porta: [
    person("brites", "Brites", "capitã da guarda", [
      "Fale rápido e em pé. É assim que a gente conversa aqui.",
      "Tenho doze guardas para uma estrada que pede cem.",
      "A rainha quer a estrada do leste aberta. Eu também. Os bichos não foram consultados.",
      "O Nico vai ser um bom guarda. Não conte a ele que eu disse.",
    ], [[6, 9, 12], [10, 14, 22], [15, 9, 12], [19, 22, 12], [22, 10, 11]]),
    person("galvao", "Galvão", "instrutor de treino", [
      "Pé firme, ombro solto. Não, o outro pé. Você tem quantos?",
      "O barril nunca atacou ninguém e mesmo assim já venceu o Nico duas vezes.",
      "Quem só ataca cansa. Defender também é lutar.",
    ], [[7, 16, 22], [12, 19, 12], [14, 16, 22], [19, 18, 12], [22, 11, 5]]),
    person("nico", "Nico", "recruta", [
      "Recruta Nico, senhor! Senhora! Desculpe, é a força do hábito.",
      "O Gil acha que só ando de queixo erguido. É o elmo, ele escorrega.",
      "Nunca saí da muralha. Na primeira patrulha, vou até a Vila do Cedro. Se deixarem. Se eu achar.",
      "Sopa de nabo de novo. A guerra deve ser mais variada.",
    ], [[7, 18, 22], [12, 21, 13], [14, 22, 22], [19, 24, 13], [22, 6, 5]]),
    person("sancha", "Sancha", "arqueira e vigia", [
      "Daqui da muralha se vê a poeira antes da carroça. E o lobo antes da poeira.",
      "À noite é tudo quieto. Quieto demais é que me preocupa.",
      "O Galvão ensina a segurar escudo. Eu ensino a não precisar dele.",
    ], [[9, 24, 23], [12, 26, 13], [14, 26, 22], [18, 4, 14]]),
    person("baltazar", "Baltazar", "cavalariço", [
      "Cavalo não mente. Por isso converso mais com eles.",
      "Tem um gato cinza morando na oitava baia. Se for o tal Imposto, ele já se mudou de vez.",
      "Esta égua foi até o planalto e voltou sozinha. O cavaleiro chegou três dias depois, a pé.",
    ], [[6, 26, 11], [13, 20, 13], [14, 29, 12], [19, 25, 13], [21, 26, 12]]),
    person("ivone", "Ivone", "cozinheira do quartel", [
      "Sopa de nabo. Se quiser variar, tem nabo na sopa.",
      "A Eulália cozinha para uma rainha com vinte panelas. Eu alimento doze soldados com duas. Pergunte quem é melhor.",
      "Com o pão a esse preço, agora corto em cubos e chamo de receita.",
    ], [[5, 21, 12], [15, 17, 12], [17, 21, 12], [21, 20, 5]]),
    person("lauro", "Lauro", "guarda veterano", [
      "Guardo uma porta que ninguém abre. É o melhor posto da cidade.",
      "As obras param porque falta pedra. Falta pedra porque a estrada é ruim. A estrada é ruim porque a porta está fechada.",
      "Devo um turno ao Tadeu, sim. Desde o inverno. Ele esquece de cobrar em dia de sol.",
    ], [[6, 4, 15], [12, 18, 13], [14, 4, 15], [20, 7, 12], [22, 27, 5]]),
  ],
  capital_castelo: [
    person("leonor", "Leonor", `rainha de ${COIN.kingdom.replace("Reino de ", "")}`, [
      "Aproxime-se. O tapete não morde, embora a Jandira talvez morda quem o suja.",
      "Uma rainha vive de estradas. Sem elas, governo uma praça bonita e só.",
      `Mandei três cartas ao ${COINLESS.kingdom}. Voltou um pote de mel, sem bilhete. O mel era ótimo.`,
      "Sei do preço do pão. Eu também como pão.",
    ], [[8, 16, 4], [13, 11, 18], [15, 16, 4], [18, 17, 22], [21, 17, 3]]),
    person("augusto", "Augusto", "príncipe, nove anos", [
      "Você já dormiu na estrada? De verdade? No chão?",
      "Quero conhecer a Vila do Cedro. Dizem que lá a árvore é maior que esta torre.",
      "O Frederico diz que príncipe não corre. Então eu ando muito, muito rápido.",
      "Da janela vejo uma menina na praça procurando um gato. Queria ajudar.",
    ], [[8, 28, 17], [11, 18, 21], [15, 23, 25], [18, 10, 17], [20, 13, 4]]),
    person("beatriz", "Beatriz", "conselheira", [
      "A rainha decide. Eu apenas faço as perguntas incômodas antes.",
      "Comprei um mapa, sim. Conselheira precisa saber onde ficam os problemas.",
      "Moeda serve porque todos aceitam. Longe daqui, nem todos aceitam. Isso me tira o sono.",
      "Se a farinha não baixar até a colheita, vamos ter reunião. Ninguém gosta das minhas reuniões.",
    ], [[7, 18, 5], [13, 14, 18], [15, 18, 5], [19, 25, 17], [21, 25, 16]]),
    person("ramiro", "Ramiro", "guarda do salão", [
      "...",
      "Não posso conversar em serviço. Mas a coluna da esquerda é a mais fresca, se quiser se encostar.",
      "Fiquei parado tanto tempo que um passarinho pousou no meu elmo. Chamei de Cabo.",
      "Minha tia é a capitã Brites. Não, isso não ajuda em nada.",
    ], [[6, 13, 9], [18, 18, 9]]),
    person("eulalia", "Eulália", "cozinheira do castelo", [
      "Se entrou pela cozinha, sai com o prato lavado. É a regra.",
      "A rainha gosta de sopa simples. O Frederico manda enfeitar. Eu enfeito a dele.",
      "A Ivone, do quartel, foi minha ajudante. Tudo que ela sabe de nabo aprendeu sozinha.",
      "Quebrei outra travessa. A Nadir já me chama pelo nome.",
    ], [[5, 4, 15], [15, 6, 18], [17, 4, 15], [21, 2, 16]]),
    person("silvino", "Silvino", "jardineiro", [
      "Falo com as plantas. Elas respondem crescendo.",
      "O príncipe subiu na macieira de novo. Eu não vi. A macieira também não.",
      "Plantei uma muda de cedro que veio lá da vila. Tem um palmo. Paciência.",
    ], [[6, 9, 25], [11, 20, 25], [16, 13, 23], [20, 4, 21]]),
    person("estela", "Estela", "tesoureira", [
      "Entraram cem, saíram noventa e nove. Procuro essa uma desde terça.",
      "Imposto é como poda: pouco faz bem, muito mata a árvore. Tento lembrar disso.",
      "A Olímpia e eu nunca erramos na mesma semana. É um acordo.",
      "Já me perguntaram como se cobra imposto de quem paga em repolho. Pedi licença e fui deitar.",
    ], [[8, 29, 15], [13, 22, 18], [14, 29, 15], [19, 24, 18], [22, 27, 16]]),
    person("frederico", "Frederico", "camareiro", [
      "Limpou os pés? Os dois?",
      "Neste castelo há quarenta e duas regras. A primeira é não perguntar as outras.",
      "Troco as luvas todos os dias. Certas lavadeiras falam demais sobre isso.",
      "Um visitante do outro lado das montanhas quis me pagar a gorjeta com uma cebola. Guardei. Era uma boa cebola.",
    ], [[7, 14, 19], [12, 20, 17], [18, 15, 12], [22, 11, 16]]),
  ],
};
