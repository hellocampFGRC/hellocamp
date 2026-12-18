import { test } from "node:test";
import assert from "node:assert/strict";
import {
  construirCheckoutDestaque,
  fimPeriodoDestaque,
  MAX_CAMPOS_DESTAQUE,
} from "../lib/stripeDestaque.ts";

test("checkout Destaque: conta plataforma, sem Connect, com fatura/NIF/branding", () => {
  const params = construirCheckoutDestaque({
    parceiroId: "parceiro-1",
    campoIds: ["campo-1", "campo-2"],
    lang: "pt",
    siteUrl: "https://www.hellocamp.pt/",
    precoMensal: 49,
    moeda: "eur",
    email: "parceiro@exemplo.pt",
  }) as Record<string, any>;
  assert.equal(params.mode, "subscription");
  assert.equal(params.locale, "pt");
  assert.equal(params.billing_address_collection, "required");
  assert.equal(params.tax_id_collection.enabled, true);
  assert.equal(params.branding_settings.display_name, "HelloCamp");
  assert.equal(params.branding_settings.logo.url, "https://www.hellocamp.pt/icon.png");
  assert.equal(params.line_items[0].price_data.unit_amount, 4900);
  assert.equal(params.line_items[0].price_data.tax_behavior, "inclusive");
  assert.equal(params.metadata.tipo, "plano_destaque");
  assert.equal(params.subscription_data.metadata.parceiro_id, "parceiro-1");
  // Nada de Connect: mensalidade é receita HelloCamp.
  assert.equal(params.transfer_data, undefined);
  assert.equal(params.subscription_data.transfer_data, undefined);
  assert.equal(params.subscription_data.on_behalf_of, undefined);
  assert.equal(params.subscription_data.application_fee_percent, undefined);
  assert.ok(JSON.stringify(params.metadata.campo_ids).length <= 500);
  assert.ok(MAX_CAMPOS_DESTAQUE * 38 <= 500);
});

test("checkout Destaque reutiliza customer existente", () => {
  const params = construirCheckoutDestaque({
    parceiroId: "p1",
    campoIds: ["c1"],
    lang: "en",
    siteUrl: "https://www.hellocamp.pt",
    precoMensal: 49,
    moeda: "eur",
    customerId: "cus_123",
    email: "a@b.pt",
  }) as Record<string, any>;
  assert.equal(params.customer, "cus_123");
  assert.equal(params.customer_email, undefined);
});

test("fim do período: usa período Stripe quando futuro", () => {
  const agora = new Date("2026-12-18T00:00:00Z");
  const futuro = Math.floor(new Date("2027-01-18T00:00:00Z").getTime() / 1000);
  assert.equal(fimPeriodoDestaque(futuro, agora), "2027-01-18T00:00:00.000Z");
  assert.ok(new Date(fimPeriodoDestaque(null, agora)) > agora);
});

