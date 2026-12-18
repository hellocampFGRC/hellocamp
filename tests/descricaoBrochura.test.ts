import { test } from "node:test";
import assert from "node:assert/strict";
import { parseDescricao, campanhaExpirada } from "../lib/descricao.ts";
import {
  validarBrochura,
  temAssinaturaPdf,
  normalizarBrochuras,
} from "../lib/brochura.ts";

test("descrição Onda Pura: parágrafos normais, sem blocos de campanha", () => {
  const texto = [
    "Campo de férias de Páscoa 2027 da Onda Pura, na Praia de Matosinhos, para crianças e jovens dos 8 aos 16 anos.",
    "",
    "A equipa avalia diariamente as condições do mar e adapta o programa.",
    "",
    "Modalidades de meio dia e dia completo, com opção de almoço.",
  ].join("\n");
  const blocos = parseDescricao(texto);
  assert.equal(blocos.length, 3);
  assert.ok(blocos.every((b) => b.tipo === "paragrafo"));
});

test("descrição com títulos e bullets vira título + lista", () => {
  const blocos = parseDescricao(
    "Intro do programa.\n\nPROGRAMAS DISPONÍVEIS:\n• Half Day Surf: 1 aula.\n• Full Day Surf: 2 aulas.\n\nO QUE ESTÁ INCLUÍDO:\n• Prancha.\n• Fato."
  );
  assert.deepEqual(
    blocos.map((b) => b.tipo),
    ["paragrafo", "titulo", "lista", "titulo", "lista"]
  );
  const lista = blocos[2];
  assert.equal(lista.tipo, "lista");
  if (lista.tipo === "lista") assert.equal(lista.itens.length, 2);
});

test("campanha expirada não é destacada; emoji inicial é removido", () => {
  const linha =
    "🔥 CAMPANHA EARLY BIRD ATIVA ATÉ 25 DE NOVEMBRO DE 2026: 36 €/dia!";
  assert.equal(campanhaExpirada(linha, new Date(2026, 11, 18)), true);
  const blocos = parseDescricao(linha, new Date(2026, 11, 18));
  assert.equal(blocos[0].tipo, "paragrafo");
  if (blocos[0].tipo === "paragrafo") {
    assert.ok(!blocos[0].texto.includes("🔥"));
  }
  const ativa = parseDescricao(
    "CAMPANHA EARLY BIRD ATÉ 25 DE NOVEMBRO DE 2027: 36 €/dia!",
    new Date(2026, 11, 18)
  );
  assert.equal(ativa[0].tipo, "campanha");
});

test("brochura: só PDF até 10 MB", () => {
  assert.equal(
    validarBrochura({ name: "brochura.pdf", size: 1024, type: "application/pdf" }),
    null
  );
  assert.ok(validarBrochura({ name: "brochura.docx", size: 1024 }));
  assert.ok(
    validarBrochura({ name: "grande.pdf", size: 11 * 1024 * 1024, type: "application/pdf" })
  );
});

test("brochura: assinatura %PDF", async () => {
  assert.equal(await temAssinaturaPdf(new Blob(["%PDF-1.7 resto"])), true);
  assert.equal(await temAssinaturaPdf(new Blob(["não é pdf"])), false);
});

test("brochuras guardadas: normaliza formatos e só https", () => {
  const resultado = normalizarBrochuras([
    { nome: "Programa.pdf", url: "https://exemplo.pt/a.pdf" },
    "https://exemplo.pt/b.pdf",
    { nome: "Mau", url: "javascript:alert(1)" },
    { nome: "Http", url: "http://exemplo.pt/c.pdf" },
    null,
  ]);
  assert.equal(resultado.length, 2);
  assert.equal(resultado[0].nome, "Programa.pdf");
});

