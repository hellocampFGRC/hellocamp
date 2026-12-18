import { test } from "node:test";
import assert from "node:assert/strict";
import { SENDERS, wrapEmail, escapeHtml } from "../lib/email.ts";
import {
  avaliarElegibilidade,
  devePedirAvaliacao,
  validarRating,
  validarSubNotas,
  mediaReviews,
} from "../lib/reviews.ts";
import { secretMatches } from "../lib/secret.ts";

test("remetentes: apenas três, consistentes", () => {
  assert.deepEqual(Object.keys(SENDERS).sort(), ["geral", "parceiros", "reservas"]);
  for (const s of Object.values(SENDERS)) assert.match(s, /@hellocamp\.pt>$/);
});

test("wrapEmail: Inter, marca, rodapé legal e unsubscribe só em marketing", () => {
  const html = wrapEmail({ title: "Olá", bodyHtml: "<p>Corpo</p>" });
  assert.match(html, /Inter/);
  assert.match(html, /Hello/);
  assert.match(html, /info@hellocamp\.pt/);
  assert.doesNotMatch(html, /Cancelar subscrição/);
  const mkt = wrapEmail({
    title: "Promo",
    bodyHtml: "<p>x</p>",
    marketing: true,
    unsubscribeUrl: "https://www.hellocamp.pt/pt/unsubscribe?email=a@b.pt",
  });
  assert.match(mkt, /Cancelar subscrição/);
});

test("escapeHtml neutraliza HTML de utilizadores", () => {
  assert.equal(escapeHtml('<script>"x"</script>'), "&lt;script&gt;&quot;x&quot;&lt;/script&gt;");
});

test("secretMatches: fail-closed sem segredo e rejeita diferente", () => {
  assert.equal(secretMatches("abc", undefined), false);
  assert.equal(secretMatches(null, "abc"), false);
  assert.equal(secretMatches("abd", "abc"), false);
  assert.equal(secretMatches("abc", "abc"), true);
});

const agora = new Date("2026-12-18T12:00:00Z");

test("review: reserva paga e terminada é elegível", () => {
  const r = { status: "Pendente", status_pagamento: "Pago", data_selecionada: "2026-12-10" };
  assert.equal(avaliarElegibilidade(r, agora).elegivel, true);
});

test("review: cancelada/reembolsada nunca avalia", () => {
  for (const status of ["Cancelada", "Reembolsado", "Abandonada"]) {
    const r = { status, status_pagamento: "Pago", data_selecionada: "2026-12-10" };
    assert.equal(avaliarElegibilidade(r, agora).motivo, "cancelada");
  }
});

test("review: não confirmada e não terminada são recusadas", () => {
  assert.equal(
    avaliarElegibilidade({ status: "Pendente", status_pagamento: "Pendente", data_selecionada: "2026-12-10" }, agora).motivo,
    "nao_confirmada"
  );
  assert.equal(
    avaliarElegibilidade({ status: "Confirmada", status_pagamento: "Pago", data_selecionada: "2026-12-25" }, agora).motivo,
    "nao_terminada"
  );
});

test("pedido de avaliação: só 48h após o fim, até 14 dias", () => {
  const base = { status: "Confirmada", status_pagamento: "Pago" };
  assert.equal(devePedirAvaliacao({ ...base, data_selecionada: "2026-12-17" }, agora), false);
  assert.equal(devePedirAvaliacao({ ...base, data_selecionada: "2026-12-15" }, agora), true);
  assert.equal(devePedirAvaliacao({ ...base, data_selecionada: "2026-11-01" }, agora), false);
});

test("ratings e sub-notas validados 1-5", () => {
  assert.equal(validarRating(5), 5);
  assert.equal(validarRating(0), null);
  assert.equal(validarRating(6), null);
  assert.equal(validarRating("x"), null);
  assert.deepEqual(validarSubNotas({ seguranca: 5, monitores: 9, atividades: 4, lixo: 5 }), {
    seguranca: 5,
    atividades: 4,
  });
});

test("média de reviews ignora inválidos", () => {
  assert.deepEqual(mediaReviews([5, 4, 0, 9]), { media: 4.5, total: 2 });
  assert.deepEqual(mediaReviews([]), { media: 0, total: 0 });
});

import { validarEmail, validarNome } from "../lib/emailValidation.ts";

test("email forte: rejeita exemplo/descartável/formato, aceita real", () => {
  assert.equal(validarEmail("info@example.com").ok, false);
  assert.equal(validarEmail("a@mailinator.com").ok, false);
  assert.equal(validarEmail("sem-arroba.pt").ok, false);
  assert.equal(validarEmail("maria.silva@gmail.com").ok, true);
  assert.equal(validarNome("Maria Silva").ok, true);
  assert.equal(validarNome("x").ok, false);
});
