import { test } from "node:test";
import assert from "node:assert/strict";
import {
  isProgramaInfantilTemporada,
  campoDaTemporada,
  filtrarCamposTemporada,
} from "../lib/temporadas.ts";

// Fixtures espelham linhas reais da BD (2026-12-19), simplificadas.

// O caso do bug: /pt/natal mostrava este curso de adultos 16–99 porque a
// descrição/pacotes mencionam meses do ano e isCampoSoAdultos só corta >= 18.
const gseAdultos = {
  nome: "GSE Malta: Cursos de Inglês para Adultos (16+), Exames, Business & Programas 50+",
  descricao: "Cursos todo o ano, com inícios em dezembro, fevereiro e abril.",
  idade_min: 16,
  idade_max: 99,
  idade: "16 aos 99 anos",
  calendario_funcionamento: { data_inicio: "2026-10-23", data_fim: "2027-12-31" },
  pacotes: [{ titulo: "Long-Stay 8+ Semanas", variantes: [{ nome: "Início em dezembro", preco: 100 }] }],
};

const ousarNatal = {
  nome: "Ousar Crescer - Férias Positivas Natal 2026 (Invisível aos Olhos)",
  descricao: "Férias Positivas de Natal 2026, de 16 a 30 de dezembro, para crianças dos 4 aos 13 anos.",
  idade_min: 4,
  idade_max: 13,
  calendario_funcionamento: { data_inicio: "2026-12-16", data_fim: "2026-12-30" },
  pacotes: [{ titulo: "Pack 1 Semana de Natal (3 Dias)", variantes: [{ preco: 132 }] }],
};

test("adultos 16-99 fora de todas as temporadas", () => {
  assert.equal(isProgramaInfantilTemporada(gseAdultos), false);
  for (const t of ["natal", "pascoa", "carnaval", "verao"] as const) {
    assert.equal(campoDaTemporada(gseAdultos, t), false, t);
  }
});

test("idade_min >= 16 fora mesmo sem teto 99; 15-17 entra", () => {
  assert.equal(isProgramaInfantilTemporada({ nome: "Teens", idade_min: 16, idade_max: 17 }), false);
  assert.equal(isProgramaInfantilTemporada({ nome: "Teens", idade_min: 15, idade_max: 17 }), true);
  assert.equal(isProgramaInfantilTemporada({ nome: "Adultos", idade: "18+ Anos" }), false);
  assert.equal(isProgramaInfantilTemporada({ nome: "X", idade: "16 aos 99 anos" }), false);
});

test("idade_max 99 com crianças (6-99) não é excluído só pelo teto", () => {
  const surf = {
    nome: "Aulas de Surf em Lisboa",
    idade_min: 6,
    idade_max: 99,
    calendario_funcionamento: { data_inicio: "2026-01-01", data_fim: "2027-12-31" },
  };
  assert.equal(isProgramaInfantilTemporada(surf), true);
  // Mas aulas todo o ano, sem texto/datas de época, não são campo de Natal
  // nem de Verão: os extremos do calendário não provam época.
  assert.equal(campoDaTemporada(surf, "natal"), false);
  assert.equal(campoDaTemporada(surf, "verao"), false);
});

test("idade_max 99 sem crianças comprovadas fica de fora", () => {
  assert.equal(isProgramaInfantilTemporada({ nome: "Curso", idade_max: 99 }), false);
  assert.equal(isProgramaInfantilTemporada({ nome: "Curso de línguas" }), false);
  assert.equal(isProgramaInfantilTemporada({ nome: "Junior Camp" }), true);
});

test("Natal real infantil entra; só em Natal", () => {
  assert.equal(campoDaTemporada(ousarNatal, "natal"), true);
  assert.equal(campoDaTemporada(ousarNatal, "verao"), false);
  assert.equal(campoDaTemporada(ousarNatal, "pascoa"), false);
  assert.equal(campoDaTemporada(ousarNatal, "carnaval"), false);
});

test("meses soltos não fazem época: fevereiro/abril/dezembro/inverno", () => {
  const lalJanFev = {
    nome: "LAL Cidade do Cabo – inglês e safári para jovens estudantes – janeiro a fevereiro",
    descricao: "Programa em janeiro e fevereiro, no inverno europeu.",
    idade_min: 15,
    idade_max: 17,
    calendario_funcionamento: { data_inicio: "2027-01-03", data_fim: "2027-02-07" },
  };
  assert.equal(campoDaTemporada(lalJanFev, "carnaval"), false);
  assert.equal(campoDaTemporada(lalJanFev, "natal"), false);

  const iscBarcelona = {
    nome: "ISC Spain - Barcelona Summer Camp & Cultural Immersion",
    descricao: "Summer Camp com inscrições em março e abril.",
    idade_min: 13,
    idade_max: 18,
    calendario_funcionamento: { data_inicio: "2027-06-27", data_fim: "2027-08-15" },
  };
  assert.equal(campoDaTemporada(iscBarcelona, "pascoa"), false);
  assert.equal(campoDaTemporada(iscBarcelona, "verao"), true);
});

test("calendário longo/todo o ano não cria Natal nem Verão pelas datas", () => {
  const gseJunior = {
    nome: "GSE Malta: Junior & Teens English Camp (11-17 Anos)",
    idade_min: 11,
    idade_max: 17,
    calendario_funcionamento: { data_inicio: "2026-10-23", data_fim: "2027-12-31" },
  };
  assert.equal(campoDaTemporada(gseJunior, "natal"), false);
  assert.equal(campoDaTemporada(gseJunior, "verao"), false);
});

test("datas curtas da época chegam, mesmo sem a palavra da época", () => {
  const natalSoDatas = {
    nome: "Férias Positivas de dezembro",
    idade_min: 6,
    idade_max: 14,
    calendario_funcionamento: { data_inicio: "2026-12-21", data_fim: "2027-01-02" },
  };
  assert.equal(campoDaTemporada(natalSoDatas, "natal"), true);

  const veraoSoDatas = {
    nome: "Férias desportivas de Judo",
    idade_min: 6,
    idade_max: 14,
    calendario_funcionamento: { data_inicio: "2027-07-01", data_fim: "2027-07-01" },
  };
  assert.equal(campoDaTemporada(veraoSoDatas, "verao"), true);
  assert.equal(campoDaTemporada(veraoSoDatas, "natal"), false);
});

test("Páscoa/Carnaval exigem texto explícito (festas móveis)", () => {
  const pascoa = {
    nome: "Onda Pura — Campo de Férias da Páscoa 2027",
    idade_min: 8,
    idade_max: 16,
    calendario_funcionamento: { data_inicio: null, data_fim: null },
  };
  assert.equal(campoDaTemporada(pascoa, "pascoa"), true);

  const abrilSemPascoa = {
    nome: "Campo de abril",
    idade_min: 8,
    idade_max: 16,
    calendario_funcionamento: { data_inicio: "2027-04-01", data_fim: "2027-04-10" },
  };
  assert.equal(campoDaTemporada(abrilSemPascoa, "pascoa"), false);

  const carnaval = {
    nome: "Férias de Carnaval 2027",
    idade_min: 6,
    idade_max: 17,
    calendario_funcionamento: { data_inicio: "2027-02-15", data_fim: "2027-02-17" },
  };
  assert.equal(campoDaTemporada(carnaval, "carnaval"), true);
});

test("'fechado no Natal' não é programa de Natal; 'férias no Natal' é", () => {
  const fechado = {
    nome: "Escola de línguas",
    descricao: "Aberto todo o ano, fechado no Natal e no Ano Novo.",
    idade_min: 8,
    idade_max: 17,
  };
  assert.equal(campoDaTemporada(fechado, "natal"), false);
  const ferias = { ...fechado, descricao: "Férias no Natal para crianças, sem dormida." };
  assert.equal(campoDaTemporada(ferias, "natal"), true);
});

test("'sem suplemento de verão' em pacote não é campo de verão", () => {
  const family = {
    nome: "GSE Malta: Family Programme — Cursos para Crianças (4-10 Anos)",
    idade_min: 4,
    idade_max: 10,
    calendario_funcionamento: { data_inicio: "2026-10-23", data_fim: "2027-12-31" },
    pacotes: [{ titulo: "Cursos Young Learners (Sem Suplemento de Verão!)", titulo_en: "Young Learners Courses (No Summer Supplement!)", variantes: [{ preco: 100 }] }],
  };
  assert.equal(campoDaTemporada(family, "verao"), false);
});

test("filtrarCamposTemporada: Natal fica só com o programa infantil real", () => {
  const lista = [gseAdultos, ousarNatal];
  assert.deepEqual(filtrarCamposTemporada(lista, "natal"), [ousarNatal]);
  assert.deepEqual(filtrarCamposTemporada(lista, "pascoa"), []);
  assert.deepEqual(filtrarCamposTemporada(lista, "carnaval"), []);
});
