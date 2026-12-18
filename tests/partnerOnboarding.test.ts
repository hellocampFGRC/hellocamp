import { test } from "node:test";
import assert from "node:assert/strict";
import { buildPartnerChecklist, isValidIban, formatIban } from "../lib/partnerOnboarding.ts";

test("checklist: parceiro novo tem tudo em falta e next=profile", () => {
  const r = buildPartnerChecklist({}, []);
  assert.equal(r.percent, 0);
  assert.equal(r.next?.id, "profile");
  assert.deepEqual(r.items.map((i) => i.id), ["profile", "contract", "payments", "camp"]);
});

test("checklist: contrato submetido fica pending, não done", () => {
  const r = buildPartnerChecklist(
    { status_contrato: "Pendente de Revisão", contrato_dados: { assinaturaNome: "Ana" } },
    []
  );
  assert.equal(r.items.find((i) => i.id === "contract")?.state, "pending");
});

test("checklist: completo = 100%", () => {
  const r = buildPartnerChecklist(
    {
      logotipo_url: "x", descricao: "d", email_publico: "a@b.pt",
      status_contrato: "Aprovado", stripe_account_id: "acct_1",
    },
    [{
      id: "1", nome: "Campo", imagem: "i", preco: 100,
      calendario_funcionamento: { semanas: [1] },
      ativo: true, status_aprovacao: "Aprovado",
    }]
  );
  assert.equal(r.percent, 100);
  assert.equal(r.next, null);
});

test("checklist: campo sem fotos/preço aponta para editar esse campo", () => {
  const r = buildPartnerChecklist({ status_contrato: "Aprovado" }, [{ id: "9", nome: "Sem Fotos" }]);
  assert.equal(r.items.find((i) => i.id === "photos")?.href, "/campos/editar/9");
  assert.equal(r.items.find((i) => i.id === "priceDates")?.state, "missing");
  assert.equal(r.items.find((i) => i.id === "published")?.state, "pending");
});

test("checklist: autarquia não tem contrato nem pagamentos", () => {
  const r = buildPartnerChecklist({ role: "autarquia" }, []);
  assert.deepEqual(r.items.map((i) => i.id), ["profile", "camp"]);
});

test("IBAN válido/inválido e formatação", () => {
  assert.equal(isValidIban("PT50 0002 0123 1234 5678 9015 4"), true);
  assert.equal(isValidIban("PT50 0000 0000 0000 0000 0000 0"), false);
  assert.equal(isValidIban("lixo"), false);
  assert.equal(formatIban("pt5000020123"), "PT50 0002 0123");
});
