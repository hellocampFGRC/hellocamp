import { test } from "node:test";
import assert from "node:assert/strict";
import {
  indiceDoValor,
  indiceTypeahead,
  normalizarTexto,
  primeiroIndiceAtivo,
  proximoIndiceAtivo,
  ultimoIndiceAtivo,
  type OpcaoSelect,
} from "../lib/selectCustom.ts";

const opcoes: OpcaoSelect[] = [
  { value: "", label: "Todos" },
  { value: "lisboa", label: "Lisboa" },
  { value: "evora", label: "Évora", disabled: true },
  { value: "porto", label: "Porto" },
  { value: "leiria", label: "Leiria" },
];

test("normalizarTexto remove acentos e caixa", () => {
  assert.equal(normalizarTexto("  Évora "), "evora");
  assert.equal(normalizarTexto("SÃO Miguel"), "sao miguel");
});

test("primeiro/ultimo índice ativo saltam desativadas", () => {
  assert.equal(primeiroIndiceAtivo(opcoes), 0);
  assert.equal(ultimoIndiceAtivo(opcoes), 4);
  assert.equal(primeiroIndiceAtivo([{ value: "x", label: "X", disabled: true }]), -1);
  assert.equal(ultimoIndiceAtivo([]), -1);
});

test("setas saltam desativadas e fazem wrap", () => {
  assert.equal(proximoIndiceAtivo(opcoes, 1, 1), 3); // salta Évora
  assert.equal(proximoIndiceAtivo(opcoes, 4, 1), 0); // wrap para baixo
  assert.equal(proximoIndiceAtivo(opcoes, 0, -1), 4); // wrap para cima
  assert.equal(proximoIndiceAtivo(opcoes, 3, -1), 1);
  assert.equal(proximoIndiceAtivo([], -1, 1), -1);
  assert.equal(
    proximoIndiceAtivo([{ value: "x", label: "X", disabled: true }], -1, 1),
    -1
  );
});

test("typeahead ignora acentos, salta desativadas e faz wrap", () => {
  assert.equal(indiceTypeahead(opcoes, "l", 0), 1); // Lisboa
  assert.equal(indiceTypeahead(opcoes, "l", 1), 4); // Leiria (seguinte)
  assert.equal(indiceTypeahead(opcoes, "l", 4), 1); // wrap
  assert.equal(indiceTypeahead(opcoes, "e", 0), -1); // Évora está desativada
  assert.equal(indiceTypeahead(opcoes, "por", 0), 3);
  assert.equal(indiceTypeahead(opcoes, "xyz", 0), -1);
  assert.equal(indiceTypeahead(opcoes, "", 0), -1);
});

test("indiceDoValor", () => {
  assert.equal(indiceDoValor(opcoes, "porto"), 3);
  assert.equal(indiceDoValor(opcoes, ""), 0);
  assert.equal(indiceDoValor(opcoes, "faro"), -1);
});
