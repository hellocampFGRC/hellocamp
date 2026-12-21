import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { promocaoDaVariante, precoEfetivoVariante } from "../lib/promocoes.ts";
import { precoDoCampo } from "../lib/preco.ts";

const variante = {
  nome: "Inscrição",
  preco: 70,
  promo_preco: 55,
  promo_fim: "2026-12-25",
  promo_nome: "Promoção de Natal",
};

describe("promoções", () => {
  it("ativa antes do fim: 70 -> 55, -21%", () => {
    const p = promocaoDaVariante(variante, new Date("2026-12-21T12:00:00Z"));
    assert.equal(p?.precoPromo, 55);
    assert.equal(p?.descontoPercent, 21);
    assert.equal(precoEfetivoVariante(variante, new Date("2026-12-21T12:00:00Z")), 55);
  });

  it("ainda ativa no último dia (Lisboa)", () => {
    assert.ok(promocaoDaVariante(variante, new Date("2026-12-25T23:30:00Z")));
  });

  it("expira sozinha no dia seguinte: volta aos 70", () => {
    const depois = new Date("2026-12-26T00:30:00Z");
    assert.equal(promocaoDaVariante(variante, depois), null);
    assert.equal(precoEfetivoVariante(variante, depois), 70);
  });

  it("sem data de fim nunca mostra promoção", () => {
    const semFim = { ...variante, promo_fim: null };
    assert.equal(promocaoDaVariante(semFim, new Date("2026-12-21T12:00:00Z")), null);
  });

  it("promo maior ou igual ao preço normal é ignorada", () => {
    assert.equal(
      promocaoDaVariante({ ...variante, promo_preco: 70 }, new Date("2026-12-21T12:00:00Z")),
      null
    );
  });

  it("precoDoCampo mostra promo do pacote mais barato", () => {
    const campo = {
      preco: 55,
      pacotes: [
        { titulo: "Jan", variantes: [variante] },
        { titulo: "Fev", variantes: [{ nome: "Inscrição", preco: 55 }] },
      ],
    };
    // Nota: usa a data real de hoje; se já passou 2026-12-25 a promo
    // expirou e o preço volta a 55 normal sem promoção.
    const info = precoDoCampo(campo);
    assert.equal(info.preco, 55);
    if (new Date() <= new Date("2026-12-25T23:59:59Z")) {
      assert.equal(info.textoOriginal, "70€");
      assert.equal(info.promocao?.descontoPercent, 21);
    } else {
      assert.equal(info.promocao, null);
    }
  });
});
