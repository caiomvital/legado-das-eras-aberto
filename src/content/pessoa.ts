/** Origens, atributos e ofícios do protagonista. Valores provisórios. */
import type { PersonRules } from "../sim/person";

export const PERSON: PersonRules = {
  attributes: {
    forca: "Força", destreza: "Destreza", agilidade: "Agilidade", vitalidade: "Vitalidade",
    inteligencia: "Inteligência", carisma: "Carisma",
  },
  /** Cada atributo começa em 40; há pontos a distribuir, de 5 em 5. */
  base: 40,
  points: 30,
  step: 5,
  names: ["Alde", "Brisa", "Caetano", "Dalva", "Iberê", "Jandira", "Raul", "Sol"],
  origins: [
    { id: "ferreiro", name: "Aprendiz de ferreiro", bonus: { forca: 10 }, skills: { ferraria: 20 }, coins: 5, friend: "tome", heirloom: "um martelo velho" },
    { id: "mercador", name: "Filho de mercador", bonus: { carisma: 10 }, skills: {}, coins: 30, friend: "nilo", heirloom: "uma bolsa de moedas" },
    { id: "campones", name: "Camponês", bonus: { vitalidade: 10 }, skills: { lavoura: 20 }, coins: 10, friend: "lia", heirloom: "um chapéu de palha" },
  ],
  childhoods: [
    { id: "rio", name: "O rio na cheia", note: "Você atravessou para buscar um cachorro alheio.", bonus: { agilidade: 5 }, trait: "coragem" },
    { id: "vizinha", name: "A vizinha doente", note: "Você levou sopa todo dia, por um inverno.", bonus: { carisma: 5 }, trait: "bondade" },
    { id: "aposta", name: "A maior aposta da feira", note: "Você ganhou, e contou para todo mundo.", bonus: { inteligencia: 5 }, trait: "ambicao" },
  ],
  skills: { lenha: "Lenha", serra: "Serraria", lavoura: "Lavoura", cozinha: "Cozinha", ferraria: "Ferraria", mineracao: "Mineração", pesca: "Pesca", caca: "Caça", marcenaria: "Marcenaria", espada: "Espada" },
  /** Que ofício se pratica em cada tipo de estabelecimento. */
  work: { patio: "lenha", serraria: "serra", roca: "lavoura", padaria: "cozinha", despensa: "cozinha", moinho: "cozinha", serra: "serra", estalagem: "cozinha", ferraria: "ferraria", mina: "mineracao", pesqueiro: "pesca", caca: "caca", chiqueiro: "lavoura", acougue: "cozinha", curtume: "marcenaria", jazida: "mineracao", fundicao: "ferraria", vinha: "lavoura", adega: "cozinha", estabulo: "lavoura", restaurante: "cozinha", marcenaria: "marcenaria" },
  startAge: 18,
  daysPerYear: 28,
};
