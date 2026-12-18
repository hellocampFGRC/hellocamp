import { test } from "node:test";
import assert from "node:assert/strict";
import {
  turnosDoCampo, validarTurnos, checkinDoTurno, opcoesTransporte,
  custoTransporte, sinalPercentagem, dividirPagamento, tipoPagamentoDeSinal,
  calendarioComFlexibilidade, destaqueAtivo, ordenarComDestaque,
  precoDestaqueMensal, PLANO_DESTAQUE,
} from "../lib/campoFlexivel.ts";

const flex = (extra = {}) => ({
  calendario_funcionamento: { flexibilidade: extra },
});

test("turnos: múltiplos intervalos ordenados; legado vira turno implícito", () => {
  const c = flex({ turnos: [
    { id: "2", nome: "Agosto", data_inicio: "2027-08-02", data_fim: "2027-08-06" },
    { id: "1", nome: "Julho", data_inicio: "2027-07-05", data_fim: "2027-07-09" },
    { id: "x", nome: "Mau", data_inicio: "2027-09-10", data_fim: "2027-09-01" },
  ]});
  assert.deepEqual(turnosDoCampo(c).map((t) => t.id), ["1", "2"]);
  const legado = { calendario_funcionamento: { data_inicio: "2027-07-01", data_fim: "2027-07-31" } };
  assert.equal(turnosDoCampo(legado)[0].id, "legado");
  assert.deepEqual(turnosDoCampo({}), []);
});

test("validarTurnos deteta sobreposição e datas inválidas", () => {
  assert.deepEqual(validarTurnos([
    { id: "1", nome: "", data_inicio: "2027-07-01", data_fim: "2027-07-10" },
    { id: "2", nome: "", data_inicio: "2027-07-05", data_fim: "2027-07-12" },
  ]), ["turnos_sobrepostos"]);
  assert.deepEqual(validarTurnos([
    { id: "1", nome: "", data_inicio: "2027-07-01", data_fim: "2027-07-10" },
    { id: "2", nome: "", data_inicio: "2027-07-12", data_fim: "2027-07-16" },
  ]), []);
});

test("check-in diferente internato vs externato, com fallback", () => {
  const t = { id: "1", nome: "", data_inicio: "2027-07-04", data_fim: "2027-07-09",
    checkin_residencial: "Domingo 16h", checkin_externato: "Segunda 9h" };
  assert.equal(checkinDoTurno(t, "residencial"), "Domingo 16h");
  assert.equal(checkinDoTurno(t, "externato"), "Segunda 9h");
  assert.equal(checkinDoTurno({ ...t, checkin_externato: "" }, "externato"), "Domingo 16h");
});

test("transporte por ponto de recolha; legado extra_transporte", () => {
  const c = flex({ opcoes_transporte: [
    { id: "a", ponto: "Aeroporto Lisboa", preco: 60, tipo: "fixo" },
    { id: "b", ponto: "Porto centro", preco: 10, tipo: "diario" },
    { id: "c", ponto: "  ", preco: 5, tipo: "fixo" },
  ]});
  const ops = opcoesTransporte(c);
  assert.equal(ops.length, 2);
  assert.equal(custoTransporte(ops[0], 5), 60);
  assert.equal(custoTransporte(ops[1], 5), 50);
  assert.equal(custoTransporte({ id: "s", ponto: "X", preco: 40, tipo: "semana" }, 10), 80);
  assert.equal(opcoesTransporte({ extra_transporte: 25, tipo_extra_transporte: "diario" })[0].preco, 25);
  assert.deepEqual(opcoesTransporte({}), []);
});

test("sinal configurável 30/50/100: campo > parceiro > legado", () => {
  assert.equal(sinalPercentagem(flex({ sinal_percentagem: 30 })), 30);
  assert.equal(sinalPercentagem({ sinal_percentagem: 50, ...flex({ sinal_percentagem: 30 }) }), 50);
  assert.equal(sinalPercentagem({}, { contrato_dados: { sinal_percentagem: 30 } }), 30);
  assert.equal(sinalPercentagem({ tipo_pagamento: "50_sinal" }), 50);
  assert.equal(sinalPercentagem({ tipo_pagamento: "100_total" }), 100);
  assert.equal(sinalPercentagem(flex({ sinal_percentagem: 37 })), 100); // inválido não passa
  assert.deepEqual(dividirPagamento(300, 30), { agora: 90, emFalta: 210, percentagem: 30 });
  assert.deepEqual(dividirPagamento(199.99, 50), { agora: 100, emFalta: 99.99, percentagem: 50 });
  assert.equal(tipoPagamentoDeSinal(50), "50_sinal");
  assert.equal(tipoPagamentoDeSinal(30), "sinal_30");
});

test("calendarioComFlexibilidade mantém min/max legados", () => {
  const cal = calendarioComFlexibilidade({ dias_semana: [1, 2, 3] }, {
    turnos: [
      { id: "2", nome: "", data_inicio: "2027-08-02", data_fim: "2027-08-20" },
      { id: "1", nome: "", data_inicio: "2027-07-05", data_fim: "2027-07-09" },
    ],
    opcoes_transporte: [], logistica: { residencial: {}, externato: {} },
    sinal_percentagem: 30,
  });
  assert.equal(cal.data_inicio, "2027-07-05");
  assert.equal(cal.data_fim, "2027-08-20");
  assert.deepEqual(cal.dias_semana, [1, 2, 3]);
});

test("destaque: só com período válido; ordena sem esconder orgânicos", () => {
  const agora = new Date("2026-12-18T12:00:00Z");
  const ativo = { id: "d", destaque_ativo: true, destaque_ate: "2027-01-18" };
  const expirado = { id: "e", destaque_ativo: true, destaque_ate: "2026-12-01" };
  assert.equal(destaqueAtivo(ativo, agora), true);
  assert.equal(destaqueAtivo(expirado, agora), false);
  assert.equal(destaqueAtivo({ id: "x" }, agora), false);
  const ordenados = ordenarComDestaque(
    [{ id: "a" }, expirado, ativo, { id: "b" }], () => false, agora);
  assert.deepEqual(ordenados.map((c) => c.id), ["d", "a", "e", "b"]);
  // terminado não sobe mesmo com destaque
  const term = ordenarComDestaque([{ id: "a" }, ativo], (c) => c.id === "d", agora);
  assert.deepEqual(term.map((c) => c.id), ["a", "d"]);
});

test("preço destaque: incluídos + extras", () => {
  assert.equal(precoDestaqueMensal(1), PLANO_DESTAQUE.precoMensal);
  assert.equal(precoDestaqueMensal(PLANO_DESTAQUE.camposIncluidos), PLANO_DESTAQUE.precoMensal);
  assert.equal(
    precoDestaqueMensal(PLANO_DESTAQUE.camposIncluidos + 2),
    PLANO_DESTAQUE.precoMensal + 2 * PLANO_DESTAQUE.precoCampoExtra);
});
