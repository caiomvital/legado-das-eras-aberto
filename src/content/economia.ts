/** Tudo que define a economia. Novas cadeias entram aqui, sem mudar o motor. */
import type { Point } from "../sim/grid";
import { SOCIETY } from "./sociedade";
import type { Blueprint, EconomyData, ItemDef, PlaceDef, Recipe, Stocks, Worksite } from "../sim/economy";
import { isWalkable } from "../sim/grid";
import { reachableCells } from "../sim/path";
import type { Routine } from "../sim/world";
import { ADVENTURE } from "./aventura";
import { createLand, QUARTERS } from "./quarteiroes";
import { createSettlerRoutines, FAMILIES, SETTLERS, VETERANS, YOUTHS } from "./colonos";
import { createMayorRoutines, GOVERNMENT, MAYORS } from "./prefeitos";
import { PEOPLE } from "./moradores";
import { PERSON } from "./pessoa";
import { MARKET, TRAVEL } from "./viajantes";
import { SOCIAL } from "./relacoes";
import { LIFE } from "./vida";
import * as vau from "./regioes";
import { createValley, REGIONS, VAU_AT } from "./regioes";
import { createHome, RANCH } from "./rancho";
import { town, doorCell, HERO_LOT, FIELD, FISHING, QUARRY, VINEYARD, WOODLOT, type Village } from "./vila";

export const ITEMS: Record<string, ItemDef> = {
  tora: { name: "tora", plural: "toras", price: 2 },
  tabua: { name: "tábua", plural: "tábuas", price: 7 },
  porta: { name: "porta", plural: "portas", price: 14 },
  mesa: { name: "mesa", plural: "mesas", price: 28 },
  cama: { name: "cama", plural: "camas", price: 40 },
  trigo: { name: "trigo", plural: "trigos", price: 2 },
  pao: { name: "pão", plural: "pães", price: 4 },
  ferramenta: { name: "ferramenta", plural: "ferramentas", price: 9 },
  ceia: { name: "ceia", plural: "ceias", price: 7 },
  prato: { name: "prato quente", plural: "pratos quentes", price: 10 },
  minerio: { name: "minério", plural: "minérios", price: 3 },
  carvao: { name: "carvão", plural: "carvões", price: 3 },
  ferro: { name: "barra de ferro", plural: "barras de ferro", price: 15 },
  espada: { name: "espada", plural: "espadas", price: 52 },
  cota: { name: "cota de ferro", plural: "cotas de ferro", price: 58 },
  uva: { name: "cesto de uvas", plural: "cestos de uvas", price: 3 },
  cavalo: { name: "cavalo", plural: "cavalos", price: 40 },
  pedra: { name: "pedra", plural: "pedras", price: 2 },
  ovo: { name: "ovo", plural: "ovos", price: 2 },
  peixe: { name: "peixe", plural: "peixes", price: 3 },
  legume: { name: "legume", plural: "legumes", price: 2 },
  porco: { name: "porco", plural: "porcos", price: 20 },
  carne: { name: "carne", plural: "carnes", price: 5 },
  linguica: { name: "linguiça", plural: "linguiças", price: 7 },
  defumado: { name: "carne defumada", plural: "carnes defumadas", price: 6 },
  couro: { name: "pele", plural: "peles", price: 5 },
  roupa: { name: "roupa de couro", plural: "roupas de couro", price: 26 },
  // Só chega com o mercador de passagem.
  tecido: { name: "tecido", plural: "tecidos", price: 12 },
  vinho: { name: "vinho fino", plural: "vinhos finos", price: 22 },
};

export const RECIPES: Recipe[] = [
  { id: "cortar", name: "Cortar lenha", placeType: "patio", profession: "lenhador", inputs: {}, outputs: { tora: 4 }, seconds: 13, at: "arvore", wage: 2 },
  { id: "replantar", name: "Plantar muda", placeType: "patio", profession: "lenhador", inputs: {}, outputs: {}, seconds: 5, at: "muda", wage: 1 },
  { id: "serrar", name: "Serrar tábuas", placeType: "serraria", profession: "serrador", inputs: { tora: 1 }, outputs: { tabua: 1 }, seconds: 18, at: "local", wage: 1 },
  // Do mais simples ao mais trabalhoso: a bancada segue para o próximo quando o anterior está em estoque.
  { id: "fazer_porta", name: "Fazer porta", placeType: "marcenaria", profession: "marceneiro", inputs: { tabua: 1 }, outputs: { porta: 1 }, seconds: 24, at: "local", wage: 2 },
  { id: "fazer_mesa", name: "Fazer mesa", placeType: "marcenaria", profession: "marceneiro", inputs: { tabua: 2 }, outputs: { mesa: 1 }, seconds: 34, at: "local", wage: 3 },
  { id: "fazer_cama", name: "Fazer cama", placeType: "marcenaria", profession: "marceneiro", inputs: { tabua: 3 }, outputs: { cama: 1 }, seconds: 44, at: "local", wage: 4 },
  // Um canteiro por vez: o que está maduro vem primeiro, depois semear e arar.
  { id: "colher", name: "Colher trigo", placeType: "roca", profession: "lavrador", inputs: {}, outputs: { trigo: 4 }, seconds: 16, at: "canteiro", wage: 2, plot: { from: "maduro", to: "restolho" } },
  { id: "semear", name: "Semear trigo", placeType: "roca", profession: "lavrador", inputs: {}, outputs: {}, seconds: 8, at: "canteiro", wage: 1, plot: { from: "lavrado", to: "semeado" } },
  { id: "arar", name: "Arar a terra", placeType: "roca", profession: "lavrador", inputs: {}, outputs: {}, seconds: 10, at: "canteiro", wage: 1, plot: { from: "restolho", to: "lavrado" } },
  // Com um minerador no mundo, a ferraria passa a trabalhar com ferro e rende o dobro.
  { id: "forjar_ferro", name: "Forjar com ferro", placeType: "ferraria", profession: "ferreiro", inputs: { tora: 1, minerio: 1 }, outputs: { ferramenta: 2 }, seconds: 30, at: "local", wage: 3, withProfession: "minerador" },
  // O ferro do morro poupa lenha e dura mais; com as ferramentas em dia, o ferreiro faz armas.
  { id: "forjar_barra", name: "Forjar ferramentas de ferro", placeType: "ferraria", profession: "ferreiro", inputs: { ferro: 1 }, outputs: { ferramenta: 3 }, seconds: 36, at: "local", wage: 3 },
  { id: "forjar", name: "Forjar ferramentas", placeType: "ferraria", profession: "ferreiro", inputs: { tora: 1 }, outputs: { ferramenta: 1 }, seconds: 30, at: "local", wage: 3, withoutProfession: "minerador" },
  { id: "forjar_espada", name: "Forjar espada", placeType: "ferraria", profession: "ferreiro", inputs: { ferro: 2, tora: 1 }, outputs: { espada: 1 }, seconds: 50, at: "local", wage: 5 },
  { id: "forjar_cota", name: "Forjar cota", placeType: "ferraria", profession: "ferreiro", inputs: { ferro: 2, couro: 1 }, outputs: { cota: 1 }, seconds: 60, at: "local", wage: 6 },
  { id: "minerar_morro", name: "Tirar minério do morro", placeType: "jazida", profession: "mineiro", inputs: {}, outputs: { minerio: 2 }, seconds: 24, at: "local", wage: 2 },
  { id: "cavar_carvao", name: "Cavar carvão", placeType: "jazida", profession: "mineiro", inputs: {}, outputs: { carvao: 2 }, seconds: 24, at: "local", wage: 2 },
  { id: "fundir", name: "Fundir ferro", placeType: "fundicao", profession: "fundidor", inputs: { minerio: 1, carvao: 1 }, outputs: { ferro: 1 }, seconds: 34, at: "local", wage: 2 },
  { id: "vindimar", name: "Colher uvas", placeType: "vinha", profession: "vinhateiro", inputs: {}, outputs: { uva: 3 }, seconds: 30, at: "local", wage: 2, seasons: ["Verão", "Outono"] },
  { id: "pisar", name: "Pisar uvas e fazer vinho", placeType: "adega", profession: "vinhateiro", inputs: { uva: 3 }, outputs: { vinho: 1 }, seconds: 40, at: "local", wage: 3 },
  { id: "criar_cavalo", name: "Criar cavalo", placeType: "estabulo", profession: "cavalarico", inputs: { trigo: 4 }, outputs: { cavalo: 1 }, seconds: 150, at: "local", wage: 6 },
  { id: "minerar", name: "Tirar minério", placeType: "mina", profession: "minerador", inputs: {}, outputs: { minerio: 1 }, seconds: 14, at: "local", wage: 1 },
  { id: "quebrar", name: "Quebrar pedra", placeType: "mina", profession: "minerador", inputs: {}, outputs: { pedra: 1 }, seconds: 14, at: "local", wage: 1 },
  { id: "pescar", name: "Pescar no lago", placeType: "pesqueiro", profession: "pescador", inputs: {}, outputs: { peixe: 2 }, seconds: 24, at: "agua", wage: 2 },
  { id: "peixada", name: "Preparar peixada", placeType: "restaurante", profession: "cozinheiro", inputs: { peixe: 2, pao: 1, tora: 1 }, outputs: { prato: 3 }, seconds: 30, at: "local", wage: 3 },
  // Sem peixe, a panela não para.
  { id: "ensopado", name: "Cozinhar ensopado", placeType: "restaurante", profession: "cozinheiro", inputs: { carne: 2, tora: 1 }, outputs: { prato: 3 }, seconds: 30, at: "local", wage: 3 },
  // Do porco sai tudo de uma vez: a carne fica no açougue e as peles seguem para o curtume.
  { id: "engordar", name: "Engordar porcos", placeType: "chiqueiro", profession: "criador", inputs: { trigo: 3 }, outputs: { porco: 1 }, seconds: 50, at: "local", wage: 2 },
  { id: "embutir", name: "Fazer linguiça", placeType: "acougue", profession: "acougueiro", inputs: { carne: 2 }, outputs: { linguica: 3 }, seconds: 30, at: "local", wage: 2 },
  { id: "abater", name: "Abater e cortar", placeType: "acougue", profession: "acougueiro", inputs: { porco: 1 }, outputs: { carne: 4, couro: 2 }, seconds: 30, at: "local", wage: 3 },
  { id: "curtir", name: "Curtir e costurar", placeType: "curtume", profession: "curtidor", inputs: { couro: 2 }, outputs: { roupa: 1 }, seconds: 45, at: "local", wage: 4 },
  { id: "omelete", name: "Preparar omeletes", placeType: "estalagem", profession: "estalajadeiro", inputs: { ovo: 3, tora: 1 }, outputs: { ceia: 3 }, seconds: 30, at: "local", wage: 2 },
  { id: "caldeirada", name: "Preparar caldeirada", placeType: "estalagem", profession: "estalajadeiro", inputs: { peixe: 2, tora: 1 }, outputs: { ceia: 3 }, seconds: 30, at: "local", wage: 2 },
  { id: "cozinhar", name: "Preparar ceias", placeType: "estalagem", profession: "estalajadeiro", inputs: { pao: 2, tora: 1 }, outputs: { ceia: 3 }, seconds: 30, at: "local", wage: 2 },
  // O forno do Vau só acende quando alguém dali sabe assar.
  { id: "assar_vau", name: "Assar pão no forno do Vau", placeType: "despensa", profession: "padeiro", inputs: { trigo: 2, tora: 1 }, outputs: { pao: 4 }, seconds: 30, at: "local", wage: 2, living: 1, until: "moinho" },
  // Oficinas dos quarteirões: fornadas e lotes maiores que os da vila, para sobrar o que vender.
  { id: "moer", name: "Moer e assar", placeType: "moinho", profession: "padeiro", inputs: { trigo: 4, tora: 1 }, outputs: { pao: 7 }, seconds: 40, at: "local", wage: 4, living: 1 },
  { id: "serrar_vau", name: "Serrar tábuas no Vau", placeType: "serra", profession: "serrador", inputs: { tora: 2 }, outputs: { tabua: 2 }, seconds: 32, at: "local", wage: 2, living: 1 },
  // Só tira da mata o que ela pode repor, e nunca no defeso.
  { id: "cacar_vau", name: "Caçar na mata", placeType: "caca", profession: "cacador", inputs: {}, outputs: { carne: 2, couro: 1 }, seconds: 40, at: "mata", wage: 4, living: 1 },
  { id: "assar", name: "Assar pão", placeType: "padaria", profession: "padeiro", inputs: { trigo: 2, tora: 1 }, outputs: { pao: 4 }, seconds: 30, at: "local", wage: 2 },
];

export const BLUEPRINTS: Blueprint[] = [
  { id: "banca", name: "Banca", w: 2, d: 1, height: 1.6, cost: { tabua: 3 }, seconds: 20, profession: "construtor", wage: 5 },
  // Erguida pelo herói, com a lenha que ele mesmo derruba.
  { id: "cabana", name: "Cabana", w: 3, d: 2, height: 2.2, cost: { tora: 6 }, seconds: 60, profession: "construtor", own: true },
  // Funda o povoado; quem paga é o herói.
  { id: "abrigo", name: "Abrigo", w: 3, d: 2, height: 2, cost: { tabua: 2 }, seconds: 20, profession: "construtor", wage: 4 },
  { id: "trecho", name: "Trecho de estrada", w: 2, d: 2, height: 0.3, cost: { tabua: 1, pedra: 1 }, seconds: 20, profession: "construtor", wage: 2, flat: true, official: true },
  // Casa de quarteirão, paga pelo herói.
  { id: "casinha", name: "Casa", w: 3, d: 2, height: 2.4, cost: { tabua: 4 }, seconds: 40, profession: "construtor", wage: 6, official: true },
  // A casa do herói no bairro, paga por ele.
  { id: "morada", name: "Sua casa", w: 3, d: 3, height: 2.4, cost: { tabua: 4 }, seconds: 50, profession: "construtor", wage: 8, official: true },
  { id: "moinho", name: "Moinho e padaria", w: 4, d: 3, height: 2.6, cost: { tabua: 6 }, seconds: 60, profession: "construtor", wage: 8, official: true },
  { id: "serra", name: "Serraria", w: 3, d: 2, height: 2, cost: { tabua: 4 }, seconds: 45, profession: "construtor", wage: 6, official: true },
  { id: "caca", name: "Casa de caça", w: 3, d: 2, height: 2, cost: { tabua: 4 }, seconds: 45, profession: "construtor", wage: 6, official: true },
  { id: "sobrado", name: "Sobrado", w: 3, d: 2, height: 3, cost: { tabua: 4 }, seconds: 40, profession: "construtor", wage: 6, official: true },
  // Serviços de terreno dos quarteirões: sem material, feitos por quem mora ali.
  { id: "derrubada", name: "Derrubada", w: 1, d: 1, height: 0.4, cost: {}, seconds: 12, profession: "lenhador", wage: 1, flat: true, official: true, local: true },
  { id: "aplainar", name: "Terraplenagem", w: 7, d: 6, height: 0.1, cost: {}, seconds: 60, profession: "lavrador", wage: 6, flat: true, official: true, local: true },
  { id: "plantio", name: "Plantio de mudas", w: 7, d: 6, height: 0.1, cost: {}, seconds: 40, profession: "lenhador", wage: 4, flat: true, official: true, local: true },
  { id: "reparo", name: "Reparo", w: 0, d: 0, height: 0, cost: { tabua: 2 }, seconds: 15, profession: "construtor", wage: 4 },
];

/** Cenário de desenvolvimento do M3: abrir com ?cenario=m3. */
export const SCENARIOS: Record<string, Stocks> = {
  demo: { serraria: { tabua: 2 }, patio: { tora: 1 } },
  m3: { serraria: { tabua: 2 }, patio: { tora: 1 } },
};

/** Lojas da vila cujo estado se vê por fora. */
export const SHOPS = ["padaria", "estalagem", "ferraria", "serraria", "pesqueiro", "restaurante", "marcenaria", "acougue", "curtume", "fundicao", "estabulo", "adega"];

/** Moedas do começo de uma partida. A recompensa sai do caixa da padaria. */
const COINS = { treasury: 100, padaria: 60, serraria: 30, patio: 20, roca: 20, ferraria: 20, estalagem: 20, pesqueiro: 20, restaurante: 30, marcenaria: 40, chiqueiro: 30, acougue: 45, curtume: 35, jazida: 30, fundicao: 45, estabulo: 50, vinha: 20, adega: 45, resident: 10 };

/** Os lugares do Vau existem desde o começo, vazios até alguém chegar. */
function valleyPlaces(): PlaceDef[] {
  // Escrito a partir do canto do miolo; tudo é levado ao lugar no fim.
  const local = <T extends Point>(o: T): T => ({ ...o, x: o.x - VAU_AT, z: o.z - VAU_AT });
  const placed = <T extends Point>(o: T): T => ({ ...o, x: o.x + REGIONS.vau.x0 + VAU_AT, z: o.z + VAU_AT });
  const FIELD_VAU = local(vau.FIELD_VAU), MINE_VAU = local(vau.MINE_VAU), CARAVAN = local(vau.CARAVAN), LOTS = QUARTERS.map(local);
  const x = 0;
  const RANCHO = local(vau.RANCH_AT);
  const list: PlaceDef[] = [
    // Só do herói: a economia do lugar não compra, não leva nem conta com ele.
    {
      id: RANCH, type: RANCH, own: true, name: "Seu rancho", ...RANCHO, height: 1,
      access: { x: RANCHO.x + 1.5, z: RANCHO.z + 0.5 }, capacity: { tora: 18, peixe: 8, legume: 16, carne: 8, defumado: 16, couro: 8 },
      piles: { tora: { x: RANCHO.x - 0.6, z: RANCHO.z + 0.6 }, peixe: { x: RANCHO.x + 0.5, z: RANCHO.z + 1.4 }, legume: { x: RANCHO.x + 1.2, z: RANCHO.z + 1.5 }, carne: { x: RANCHO.x + 1.9, z: RANCHO.z + 1.5 }, defumado: { x: RANCHO.x + 2.6, z: RANCHO.z + 1.5 }, couro: { x: RANCHO.x + 3.3, z: RANCHO.z + 1.5 }, lona: { x: RANCHO.x + 3.4, z: RANCHO.z - 0.4 } },
    },
    {
      id: "patio_vau", type: "patio", name: "Pátio do Vau", x: x + 9, z: 11, w: 1, d: 2, height: 1,
      access: { x: x + 10.5, z: 11.5 }, capacity: { tora: 6 }, piles: { tora: { x: x + 9.5, z: 12 } },
    },
    {
      id: "roca_vau", type: "roca", name: "Roça do Vau", x: x + FIELD_VAU.x, z: FIELD_VAU.z, w: FIELD_VAU.w, d: FIELD_VAU.d, height: 0.5,
      access: { x: x + FIELD_VAU.x + FIELD_VAU.w + 0.5, z: FIELD_VAU.z + 0.5 }, capacity: { trigo: 12 }, piles: { trigo: { x: x + 12.6, z: 19.6 } },
    },
    {
      id: "mina_vau", type: "mina", name: "Mina do Vau", x: x + MINE_VAU.x, z: MINE_VAU.z, w: MINE_VAU.w, d: MINE_VAU.d, height: 1.2,
      access: { x: x + MINE_VAU.x + 0.5, z: MINE_VAU.z - 0.5 }, capacity: { minerio: 6, pedra: 6, ferramenta: 1 },
      piles: { minerio: { x: x + MINE_VAU.x - 0.6, z: MINE_VAU.z + 0.5 }, pedra: { x: x + MINE_VAU.x + MINE_VAU.w + 0.6, z: MINE_VAU.z + 0.5 } },
    },
    {
      id: "caravana_vau", type: "caravana", name: "Caravana", x: x + CARAVAN.x, z: CARAVAN.z, w: CARAVAN.w, d: CARAVAN.d, height: 1.4,
      access: { x: x + CARAVAN.x + 0.5, z: CARAVAN.z - 0.5 }, markup: 1,
      capacity: { tora: 4, trigo: 4, minerio: 4, pedra: 4, tabua: 4, pao: 6, carne: 4, couro: 4 },
      piles: {
        carroca: { x: x + CARAVAN.x + 1, z: CARAVAN.z + 0.5 },
        pao: { x: x + CARAVAN.x - 0.7, z: CARAVAN.z + 0.5 },
        tora: { x: x + CARAVAN.x + 2.7, z: CARAVAN.z + 0.5 },
        minerio: { x: x + CARAVAN.x + 3.7, z: CARAVAN.z + 0.5 },
        pedra: { x: x + CARAVAN.x - 1.7, z: CARAVAN.z + 0.5 },
        trigo: { x: x + CARAVAN.x - 2.7, z: CARAVAN.z + 0.5 },
        tabua: { x: x + CARAVAN.x + 4.7, z: CARAVAN.z + 0.5 },
        carne: { x: x + CARAVAN.x + 5.7, z: CARAVAN.z + 0.5 },
        couro: { x: x + CARAVAN.x - 3.7, z: CARAVAN.z + 0.5 },
      },
      trade: { every: 2, from: 8, until: 17, budget: 32, buys: ["tabua", "minerio", "tora", "trigo", "pedra", "carne", "couro"], brings: { pao: 4 } },
    },
    {
      id: "despensa_vau", type: "despensa", name: "Forno e despensa do Vau", x: x + 15, z: 11, w: 1, d: 1, height: 1,
      access: { x: x + 15.5, z: 12.5 }, capacity: { pao: 16, trigo: 6, tora: 2 }, markup: 1, piles: { pao: { x: x + 15.5, z: 11.5 }, trigo: { x: x + 16.5, z: 11.6 }, tora: { x: x + 14.4, z: 11.6 } }, restock: { pao: 4 },
    },
    // Uma roça por quarteirão possível: sem canteiros abertos, não há nada a fazer nela.
    ...LOTS.map((q): PlaceDef => ({
      id: `roca_${q.id}`, type: "roca", quarter: q.id, name: q.name.replace("Quarteirão", "Roça"), x: x + q.x + 1, z: q.z + 1, w: 5, d: 3, height: 0.5,
      access: { x: x + q.x + 6.5, z: q.z + 1.5 }, capacity: { trigo: 12 }, piles: { trigo: { x: x + q.x + 6.5, z: q.z + 3.4 } },
    })),
    // Só uma de cada tipo é aberta, no quarteirão que o jogador escolher.
    ...LOTS.flatMap((q): PlaceDef[] => [
      {
        id: `moinho_${q.id}`, type: "moinho", quarter: q.id, name: "Moinho e padaria do Vau", x: x + q.x + 1, z: q.z + 1, w: 4, d: 3, height: 2.6,
        access: { x: x + q.x + 3.5, z: q.z + 4.5 }, capacity: { trigo: 8, tora: 3, pao: 14, ferramenta: 1 }, markup: 1,
        piles: { trigo: { x: x + q.x + 1.4, z: q.z + 4.45 }, tora: { x: x + q.x + 0.4, z: q.z + 4.45 }, pao: { x: x + q.x + 4.6, z: q.z + 4.45 } },
      },
      {
        id: `serra_${q.id}`, type: "serra", quarter: q.id, name: "Serraria do Vau", x: x + q.x + 1, z: q.z + 1, w: 3, d: 2, height: 2,
        access: { x: x + q.x + 2.5, z: q.z + 3.5 }, capacity: { tora: 4, tabua: 8, ferramenta: 1 },
        piles: { tora: { x: x + q.x + 1.3, z: q.z + 3.45 }, tabua: { x: x + q.x + 3.7, z: q.z + 3.45 } },
      },
      {
        id: `caca_${q.id}`, type: "caca", quarter: q.id, name: "Casa de caça do Vau", x: x + q.x + 1, z: q.z + 1, w: 3, d: 2, height: 2,
        access: { x: x + q.x + 2.5, z: q.z + 3.5 }, capacity: { carne: 9, couro: 6, ferramenta: 1 },
        piles: { carne: { x: x + q.x + 1.3, z: q.z + 3.45 }, couro: { x: x + q.x + 3.7, z: q.z + 3.45 } },
      },
    ]),
  ];
  return list.map((p) => ({ ...placed(p), access: placed(p.access), piles: Object.fromEntries(Object.entries(p.piles).map(([item, at]) => [item, placed(at!)])) }));
}

/** Árvores alcançáveis do Vau, da mais próxima do pátio para a mais distante. */
function valleyWorksites(): Worksite[] {
  const valley = createValley();
  const reachable = reachableCells(valley.grid, { x: VAU_AT + 15.5, z: VAU_AT + 16 });
  const x = REGIONS.vau.x0;
  // O que cai nos quarteirões sai de vez; o corte de sempre fica na mata em volta.
  const planned = new Set(Object.values(createLand().trees).flat().map((t) => `${t.x - x},${t.z}`));
  return valley.trees
    .filter((t) => !planned.has(`${t.x},${t.z}`))
    .map((t) => ({ t, i: t.x + 1, j: t.z }))
    .filter(({ i, j }) => isWalkable(valley.grid, i, j) && reachable.has(j * valley.grid.width + i))
    .sort((a, b) => Math.hypot(a.i - VAU_AT - 10, a.j - VAU_AT - 12) - Math.hypot(b.i - VAU_AT - 10, b.j - VAU_AT - 12))
    .slice(0, VAU_TREES)
    .map(({ t, i, j }) => ({ spot: { x: x + i + 0.5, z: j + 0.5 }, tree: { x: x + t.x + 0.5, z: t.z + 0.5 } }));
}

function places(village: Village): PlaceDef[] {
  const shops: PlaceDef[] = village.buildings
    .filter((b) => b.art !== "casa")
    .map((b) => ({
      id: b.id, type: b.id, name: b.name, x: b.x, z: b.z, w: b.w, d: b.d, height: b.height,
      access: doorCell(b), capacity: {}, piles: {},
    }))
    .map((p): PlaceDef =>
      p.id === "estalagem"
        ? { ...p, capacity: { pao: 4, peixe: 4, ovo: 6, tora: 2, ceia: 6 }, piles: { ovo: { x: p.access.x + 2.7, z: p.access.z - 0.05 }, peixe: { x: p.access.x + 2, z: p.access.z - 0.05 }, pao: { x: p.access.x - 1, z: p.access.z - 0.05 }, ceia: { x: p.access.x + 1, z: p.access.z - 0.05 }, tora: { x: p.access.x - 2, z: p.access.z - 0.05 } } }
        : p.id === "ferraria"
        ? { ...p, capacity: { tora: 2, minerio: 4, ferro: 4, couro: 1, ferramenta: 4, espada: 2, cota: 1 }, piles: { ferro: { x: p.access.x + 1, z: p.access.z - 1.1 }, couro: { x: p.access.x + 1, z: p.access.z + 1.9 }, espada: { x: p.access.x + 1.8, z: p.access.z - 0.05 }, cota: { x: p.access.x + 1.8, z: p.access.z - 1 }, tora: { x: p.access.x + 0.15, z: p.access.z - 1.1 }, ferramenta: { x: p.access.x + 1, z: p.access.z - 0.05 }, minerio: { x: p.access.x + 0.15, z: p.access.z + 1.9 } } }
        : p.id === "marcenaria"
        ? { ...p, capacity: { tabua: 4, porta: 2, mesa: 2, cama: 1, ferramenta: 1 }, piles: { tabua: { x: p.access.x + 1.1, z: p.access.z - 0.05 }, porta: { x: p.access.x - 0.8, z: p.access.z - 0.1 }, mesa: { x: p.access.x - 1.3, z: p.access.z + 0.6 }, cama: { x: p.access.x - 2.1, z: p.access.z } } }
        : p.id === "fundicao"
        ? { ...p, capacity: { minerio: 4, carvao: 4, ferro: 4, ferramenta: 1 }, piles: { minerio: { x: p.access.x - 1.2, z: p.access.z - 0.05 }, carvao: { x: p.access.x - 2, z: p.access.z - 0.05 }, ferro: { x: p.access.x + 1.1, z: p.access.z - 0.05 } } }
        : p.id === "estabulo"
        ? { ...p, capacity: { trigo: 6, cavalo: 2 }, leaves: { trigo: 10 }, piles: { trigo: { x: p.access.x + 1.2, z: p.access.z - 0.05 } } }
        : p.id === "adega"
        ? { ...p, capacity: { uva: 9, vinho: 8, ferramenta: 1 }, piles: { uva: { x: p.access.x + 1.2, z: p.access.z - 0.05 }, vinho: { x: p.access.x - 1.2, z: p.access.z - 0.05 } } }
        : p.id === "acougue"
        ? { ...p, capacity: { porco: 1, carne: 8, couro: 6, linguica: 8, ferramenta: 1 }, piles: { porco: { x: p.access.x - 2.3, z: p.access.z }, carne: { x: p.access.x - 0.8, z: p.access.z - 0.1 }, linguica: { x: p.access.x + 0.8, z: p.access.z - 0.1 }, couro: { x: p.access.x + 1.7, z: p.access.z - 0.05 } } }
        : p.id === "curtume"
        ? { ...p, capacity: { couro: 4, roupa: 3, ferramenta: 1 }, piles: { couro: { x: p.access.x + 1.1, z: p.access.z - 0.05 }, roupa: { x: p.access.x - 1.1, z: p.access.z - 0.05 } } }
        : p.id === "restaurante"
        ? { ...p, capacity: { peixe: 4, pao: 2, tora: 2, carne: 2, prato: 6 }, piles: { carne: { x: p.access.x + 1.8, z: p.access.z - 0.05 }, prato: { x: p.access.x + 1, z: p.access.z - 0.05 }, peixe: { x: p.access.x - 1, z: p.access.z - 0.05 }, pao: { x: p.access.x - 1.7, z: p.access.z - 0.05 }, tora: { x: p.access.x - 2.4, z: p.access.z - 0.05 } } }
        : p.id === "pesqueiro"
        ? { ...p, capacity: { peixe: 8, ferramenta: 1 }, piles: { peixe: { x: p.access.x - 1, z: p.access.z - 0.05 } } }
        : p.id === "padaria"
        ? { ...p, capacity: { trigo: 8, tora: 4, pao: 20, ferramenta: 1 }, piles: { trigo: town(16.6, 11.45), tora: town(18.5, 11.45), pao: town(19.5, 11.45) } }
        : p,
    );
  return [
    {
      id: "patio", type: "patio", name: "Pátio de lenha", ...town(1, 22), w: 1, d: 2, height: 1,
      access: town(2.5, 22.5), capacity: { tora: 12, ferramenta: 1 }, piles: { tora: town(1.5, 23) },
    },
    {
      id: "serraria", type: "serraria", name: "Serraria", ...town(20, 24), w: 3, d: 2, height: 2,
      access: town(21.5, 26.5), capacity: { tora: 3, tabua: 4, ferramenta: 1 },
      piles: { tora: town(20.4, 26.45), tabua: town(22.6, 26.45) },
    },
    {
      id: "roca", type: "roca", name: "Roça de trigo", x: FIELD.x, z: FIELD.z, w: FIELD.w, d: FIELD.d, height: 0.5,
      access: { x: FIELD.x + FIELD.w + 0.5, z: FIELD.z + 0.5 }, capacity: { trigo: 24, ferramenta: 1 }, piles: { trigo: town(14.6, 30.8) },
    },
    {
      id: "galinheiro", type: "galinheiro", name: "Galinheiro", ...town(11, 27), w: 1, d: 1, height: 1,
      access: town(11.5, 28.5), capacity: { ovo: 8 }, piles: { ovo: town(12.35, 27.95) },
    },
    {
      id: "chiqueiro", type: "chiqueiro", name: "Chiqueiro", ...town(9, 34), w: 5, d: 4, height: 0.9,
      access: town(14.5, 35.5), capacity: { trigo: 6, porco: 2, ferramenta: 1 }, leaves: { trigo: 8 }, piles: { trigo: town(14.4, 34.4), porco: town(14.3, 37) },
    },
    {
      id: "jazida", type: "jazida", name: "Mina do morro", x: QUARRY.x + 2, z: QUARRY.z + 1, w: 3, d: 2, height: 1.4,
      access: { x: QUARRY.x + 3.5, z: QUARRY.z + 3.5 }, capacity: { minerio: 8, carvao: 8, ferramenta: 1 },
      piles: { minerio: { x: QUARRY.x + 1.5, z: QUARRY.z + 3.4 }, carvao: { x: QUARRY.x + 5.4, z: QUARRY.z + 3.4 } },
    },
    {
      id: "vinha", type: "vinha", name: "Vinhedo", x: VINEYARD.x, z: VINEYARD.z, w: VINEYARD.w, d: VINEYARD.d, height: 0.8,
      access: { x: VINEYARD.x + 0.5, z: VINEYARD.z + 2.5 }, capacity: { uva: 12 }, piles: { uva: { x: VINEYARD.x + 0.5, z: VINEYARD.z + 0.6 } },
    },
    ...shops,
    { ...MARKET, type: "feira", height: 1.4, capacity: { tecido: 6, vinho: 8 }, piles: { carroca: { x: MARKET.x + 1, z: MARKET.z + 0.5 }, tecido: { x: MARKET.x + 2.4, z: MARKET.z + 0.7 }, vinho: { x: MARKET.x - 0.5, z: MARKET.z + 0.7 } } },
  ];
}

/** Tamanho do bosque de corte do Vau: as árvores mais próximas do pátio, fora dos quarteirões. */
const VAU_TREES = 20;

/**
 * Ordem do corte: perto do pátio, mas pela beira da mata. A árvore com outras em pé à frente
 * (para o lado de x e z maiores, de onde se olha a vila) cairia sem ninguém ver.
 */
function edgeFirst<T extends { x: number; z: number; distance: number }>(found: T[], all: Point[]): T[] {
  const standing = new Set(all.map((t) => `${t.x},${t.z}`));
  const hidden = (t: Point) => {
    let n = 0;
    for (let a = 0; a <= 4; a++) for (let b = 0; b <= 4; b++) if (a + b && Math.abs(a - b) < 3 && standing.has(`${t.x + a},${t.z + b}`)) n++;
    return n;
  };
  const left = [...found], order: T[] = [];
  while (left.length) {
    const cost = left.map((t) => t.distance + hidden(t) * 5);
    const [next] = left.splice(cost.indexOf(Math.min(...cost)), 1);
    order.push(next!);
    standing.delete(`${next!.x},${next!.z}`);
  }
  return order;
}

/** As árvores do bosque de corte, na ordem em que serão cortadas. */
function worksites(village: Village, routines: Routine[]): Worksite[] {
  const patio = town(2, 22);
  // As árvores da rotina do lenhador não entram no corte.
  const kept = routines.flatMap((r) => r.work.map((t) => t.look));
  const reachable = reachableCells(village.grid, village.spawn);
  const found: (Worksite & Point & { distance: number })[] = [];
  for (const t of village.trees) {
    const i = t.x + 1;
    const j = t.z;
    if (t.x < WOODLOT.x || t.x >= WOODLOT.x + WOODLOT.w || t.z < WOODLOT.z || t.z >= WOODLOT.z + WOODLOT.d) continue;
    if (kept.some((k) => k && Math.floor(k.x) === t.x && Math.floor(k.z) === t.z)) continue;
    if (!isWalkable(village.grid, i, j) || !reachable.has(j * village.grid.width + i)) continue;
    found.push({ x: t.x, z: t.z, spot: { x: i + 0.5, z: j + 0.5 }, tree: { x: t.x + 0.5, z: t.z + 0.5 }, distance: Math.hypot(i - patio.x, j - patio.z) });
  }
  return edgeFirst(found, village.trees).map(({ spot, tree }) => ({ spot, tree }));
}

export function createEconomyData(village: Village, routines: Routine[]): EconomyData {
  const defs = [...places(village), ...valleyPlaces()];
  const trees = [...worksites(village, routines), ...valleyWorksites()];
  return {
    person: PERSON,
    social: SOCIAL,
    life: LIFE,
    society: SOCIETY,
    items: ITEMS,
    recipes: RECIPES,
    blueprints: BLUEPRINTS,
    places: defs,
    carrier: "carregador",
    workers: [
      ...PEOPLE.map((p) => ({ id: p.id, name: p.name, professions: p.professions, aux: p.aux })),
      ...SETTLERS.map((p) => ({ id: p.id, name: p.name, professions: p.professions, aux: p.aux, side: 1 as const })),
      ...FAMILIES.map((p) => ({ id: p.id, name: p.name, professions: p.professions, aux: p.aux, side: 1 as const })),
      ...MAYORS.map((p) => ({ id: p.id, name: p.name, professions: p.professions, side: 1 as const })),
      ...[...VETERANS, ...YOUTHS].map((p) => ({ id: p.id, name: p.name, professions: p.professions, aux: p.aux })),
    ],
    roadLoad: 4,
    longHaul: 25,
    government: GOVERNMENT,
    settlers: [...SETTLERS, ...FAMILIES].map((p) => p.id),
    families: FAMILIES.map((p) => p.id),
    land: createLand(),
    homeLot: { blueprint: "morada", lot: HERO_LOT, door: { x: HERO_LOT.x + 3.5, z: HERO_LOT.z + 1.5 }, land: 14, resale: 0.75, asking: 1.2, rent: 4, every: 7, patience: 1, spare: 8 },
    home: createHome(),
    worksites: trees,
    // Quatro toras por golpe de trabalho: cada árvore rende oito.
    wood: { cuts: 2, regrowDays: 8, split: REGIONS.vau.x0 },
    crop: {
      type: "roca", days: 3, dry: 0.4, watered: 1.25,
      seasons: { Primavera: 1, Verão: 1.2, Outono: 0.8, Inverno: 0.2 },
      start: [{ stage: "maduro", grown: 3 }, { stage: "semeado", grown: 1.5 }, { stage: "lavrado", grown: 0 }, { stage: "restolho", grown: 0 }],
    },
    hens: { place: "galinheiro", item: "ovo", lay: { Primavera: 4, Verão: 4, Outono: 3, Inverno: 1 } },
    fish: { full: 50, grow: 0.5, rest: 10, spots: FISHING },
    spawn: village.spawn,
    business: {
      // Coerentes com as profissões. Lia tem dois; Dora começa sem nenhum.
      owners: {
        patio: "bento", serraria: "nilo", roca: "lia", padaria: "rosa", ferraria: "tome", estalagem: "lia", pesqueiro: "zeca", restaurante: "olivia", marcenaria: "marta", galinheiro: "rosa", chiqueiro: "ivo", acougue: "gilda", curtume: "selma", jazida: "lauro", fundicao: "otilia", estabulo: "dirce", vinha: "braulio", adega: "braulio",
        patio_vau: "iara", roca_vau: "davi", mina_vau: "davi", despensa_vau: "davi",
      },
      reserveDays: 2,
      reserveMinimum: 15,
      withdrawShare: 0.5,
      investKeep: 8,
    },
    // Manutenção e reparos: custos e intervalos ajustáveis.
    maintenance: { item: "ferramenta", every: 20, places: ["patio", "serraria", "roca", "padaria", "pesqueiro", "marcenaria", "chiqueiro", "acougue", "curtume", "jazida", "fundicao", "vinha", "adega", "estabulo", "mina_vau", ...QUARTERS.flatMap((q) => [`moinho_${q.id}`, `serra_${q.id}`, `caca_${q.id}`])] },
    repairs: { blueprint: "reparo", chance: 0.015, places: ["patio", "serraria", "roca", "padaria", "ferraria", "pesqueiro", "marcenaria", "acougue", "curtume", "jazida", "fundicao", "adega"] },
    slowEvery: 3,
    travel: TRAVEL,
    // Consumo opcional: ninguém é obrigado a gastar.
    leisure: {
      supper: "ceia",
      dinner: { item: "prato", spare: 4 },
      homes: Object.fromEntries(routines.map((r) => [r.id, r.home.spot])),
      // A reserva cobre ao menos dois almoços; os mais cautelosos guardam mais. Há quem goste de um bom vinho.
      tastes: {
        bento: { keep: 8, supperEvery: 3, homeEvery: 12 },
        dora: { keep: 10, supperEvery: 4, homeEvery: 16 },
        rosa: { keep: 12, supperEvery: 3, homeEvery: 9 },
        tome: { keep: 8, supperEvery: 2, homeEvery: 12, every: { tora: 2, vinho: 1 } },
        lia: { keep: 12, supperEvery: 4, homeEvery: 10, every: { mesa: 12, tecido: 4 } },
        nilo: { keep: 16, supperEvery: 6, homeEvery: 24, every: { ferramenta: 12 } },
        marta: { keep: 10, supperEvery: 4, homeEvery: 15, every: { porta: 90, mesa: 90, cama: 90 } },
        olivia: { keep: 12, supperEvery: 4, homeEvery: 13, every: { peixe: 60, vinho: 2, tecido: 5 } },
        ivo: { keep: 10, supperEvery: 4, homeEvery: 14 },
        gilda: { keep: 12, supperEvery: 3, homeEvery: 13, every: { carne: 90, linguica: 90, vinho: 2 } },
        selma: { keep: 10, supperEvery: 4, homeEvery: 15, every: { roupa: 90, tecido: 4 } },
        zeca: { keep: 8, supperEvery: 3, homeEvery: 14, every: { peixe: 60, vinho: 1 } },
      },
      common: { keep: 10, supperEvery: 4, homeEvery: 16 },
      wants: [
        { item: "tora", why: "lenha para casa", every: 3 },
        { item: "pao", why: "pão para casa", every: 2 },
        { item: "peixe", why: "peixe para casa", every: 3 },
        { item: "linguica", why: "linguiça para casa", every: 3 },
        { item: "carne", why: "carne para casa", every: 4 },
        { item: "ferramenta", why: "ferramenta para casa", every: 8 },
        { item: "roupa", why: "roupa de couro", every: 14, keep: 15 },
        { item: "porta", why: "porta nova para casa", every: 14 },
        { item: "mesa", why: "mesa para casa", every: 16 },
        { item: "cama", why: "cama para casa", every: 24, keep: 20 },
        { item: "tecido", why: "roupa nova", every: 8 },
        { item: "vinho", why: "um luxo de fora", every: 3, keep: 40 },
      ],
      day: { from: 8, until: 17 },
      evening: { from: 18.5, until: 21 },
      stay: 5,
    },
    money: {
      treasury: "vila",
      escrow: "recompensa",
      reserve: { from: "padaria", amount: ADVENTURE.quest.reward },
      initial: {
        vila: COINS.treasury, padaria: COINS.padaria, serraria: COINS.serraria, patio: COINS.patio, roca: COINS.roca, ferraria: COINS.ferraria, estalagem: COINS.estalagem, pesqueiro: COINS.pesqueiro, restaurante: COINS.restaurante, marcenaria: COINS.marcenaria, chiqueiro: COINS.chiqueiro, acougue: COINS.acougue, curtume: COINS.curtume,
        jazida: COINS.jazida, fundicao: COINS.fundicao, estabulo: COINS.estabulo, vinha: COINS.vinha, adega: COINS.adega,
        ...Object.fromEntries(PEOPLE.map((p) => [p.id, COINS.resident])),
      },
      carrierWage: 2,
      meal: "pao",
      mealAlso: ["linguica", "peixe", "carne"],
      // Com o abrigo pronto, a vila cede uma verba ao povoado.
      grant: { blueprint: "abrigo", from: "vila", to: "vau", amount: 80 },
    },
    // Entradas e locais de trabalho que nenhuma obra pode ocupar ou isolar.
    keepFree: [
      ...village.buildings.map(doorCell),
      ADVENTURE.creature.at,
      ADVENTURE.quest.itemAt,
      ...defs.filter((p) => !p.quarter).map((p) => p.access),
      ...[...trees, ...FISHING].map((w) => w.spot),
      ...[...routines, ...createSettlerRoutines(), ...createMayorRoutines()].flatMap((r) => [...r.work, r.lunch, r.home].map((t) => t.spot)),
    ],
  };
}
