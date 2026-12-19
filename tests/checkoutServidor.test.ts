import { test } from "node:test";
import assert from "node:assert/strict";
import {
  recalcularPrecoCheckout,
  validarTotalCliente,
  validarContaConnect,
  valorEmFaltaReserva,
  taxaComissaoPercentagem,
} from "../lib/checkoutServidor.ts";

const campoSemana = {
  preco: 999,
  taxa_comissao: 12,
  tipo_pagamento: "50_sinal",
  pacotes: [
    {
      id: "pac1",
      titulo: "Semana de Surf",
      tipo: "semana",
      quantidade: 2,
      variantes: [
        { nome: "Externato", preco: 200 },
        { nome: "Residencial", preco: 350 },
      ],
    },
  ],
  opcoes_alojamento: [
    { id: "aloj1", nome: "Quarto partilhado", preco: 40, tipo: "semana" },
  ],
  extra_seguro: 5,
  tipo_extra_seguro: "diario",
  extra_transporte: 10,
  tipo_extra_transporte: "fixo",
  taxa_matricula: 15,
  taxa_material: 0,
  descontos: [
    { id: "d1", nome: "Irmãos", percentagem: 10, min_criancas: 2 },
  ],
};

test("recalcula pacote+variante+extras+desconto a partir da BD", () => {
  const r = recalcularPrecoCheckout(
    campoSemana,
    {
      pacoteId: "pac1",
      varianteNome: "Externato",
      diasSoltos: ["2027-07-05", "2027-07-12"],
      quantidadeCriancas: 2,
      alojamentoId: "aloj1",
      extSeguro: true,
      extTransporte: true,
    },
    { hojeIso: "2026-12-19" }
  );
  // Programa 200x2=400, desconto irmãos 10% = -40.
  // Por criança: alojamento 40x2sem=80, seguro 5x2=10, transporte 10, matrícula 15 = 115 x2 = 230.
  assert.equal(r.total, 590);
  assert.equal(r.valorPorReserva, 295);
  assert.equal(r.sinalPercentagem, 50);
  assert.equal(r.agora, 295);
  assert.equal(r.emFalta, 295);
  assert.equal(r.comissaoCentimos, 3540); // 12% de 295€
  assert.equal(r.detalhe.descontoNome, "Irmãos");
  assert.equal(r.turnoNome, "Semana de Surf (Externato)");
});

test("total adulterado pelo cliente é rejeitado; 1 cêntimo de tolerância", () => {
  assert.throws(() => validarTotalCliente(1, 59000), /preço foi atualizado/);
  assert.throws(() => validarTotalCliente("abc", 59000), /preço foi atualizado/);
  validarTotalCliente(590.01, 59000);
  validarTotalCliente(undefined, 59000);
});

test("conta Connect: só a do organizador na BD", () => {
  assert.equal(validarContaConnect("acct_org", "acct_org"), "acct_org");
  assert.equal(validarContaConnect(undefined, "acct_org"), "acct_org");
  assert.equal(validarContaConnect(undefined, null), null);
  assert.throws(
    () => validarContaConnect("acct_atacante", "acct_org"),
    /não corresponde/
  );
  assert.throws(
    () => validarContaConnect("acct_atacante", null),
    /não corresponde/
  );
});

test("pacote/variante/alojamento inexistentes são rejeitados", () => {
  const base = { quantidadeCriancas: 1, diasSoltos: ["2027-07-05"] };
  assert.throws(
    () => recalcularPrecoCheckout(campoSemana, { ...base, pacoteId: "x", varianteNome: "Externato" }),
    /já não existe/
  );
  assert.throws(
    () => recalcularPrecoCheckout(campoSemana, { ...base, pacoteId: "pac1", varianteNome: "Grátis" }),
    /já não existe/
  );
  assert.throws(
    () =>
      recalcularPrecoCheckout(campoSemana, {
        ...base,
        pacoteId: "pac1",
        varianteNome: "Externato",
        alojamentoId: "x",
      }),
    /já não existe/
  );
  assert.throws(
    () => recalcularPrecoCheckout(campoSemana, { ...base, pacoteId: "pac1" }),
    /Selecione novamente/
  );
});

test("dia avulso flexível multiplica pelos dias; pack fixo não", () => {
  const campo = {
    preco: 0,
    taxa_comissao: null,
    pacotes: [
      { id: "dia", titulo: "Dia solto", tipo: "dia", quantidade: 1, variantes: [{ nome: "Normal", preco: 30 }] },
      { id: "pack", titulo: "Pack", tipo: "dia", quantidade: 1, variantes: [{ nome: "Pack 3 dias", preco: 75 }] },
    ],
  };
  const dia = recalcularPrecoCheckout(campo, {
    pacoteId: "dia",
    varianteNome: "Normal",
    diasSoltos: ["2027-07-05", "2027-07-06", "2027-07-07"],
    quantidadeCriancas: 1,
  });
  assert.equal(dia.total, 90);
  assert.equal(dia.taxaComissaoPercentagem, 12); // padrão sem taxa na BD
  const pack = recalcularPrecoCheckout(campo, {
    pacoteId: "pack",
    varianteNome: "Pack 3 dias",
    diasSoltos: ["2027-07-05", "2027-07-06", "2027-07-07"],
    quantidadeCriancas: 1,
  });
  assert.equal(pack.total, 75);
  assert.equal(pack.detalhe.totalUnidadesTempo, 3);
});

test("tarifa sazonal soma a variante de cada semana/dia", () => {
  const campo = {
    preco: 0,
    pacotes: [
      {
        id: "saz",
        titulo: "Surf",
        tipo: "semana",
        quantidade: 2,
        variantes: [
          { nome: "Época normal (setembro a junho)", preco: 100 },
          { nome: "Época alta (julho e agosto)", preco: 160 },
        ],
      },
    ],
  };
  const r = recalcularPrecoCheckout(campo, {
    pacoteId: "saz",
    diasSoltos: ["2027-06-28", "2027-07-05"],
    quantidadeCriancas: 1,
  });
  assert.equal(r.total, 260);
  assert.throws(
    () => recalcularPrecoCheckout(campo, { pacoteId: "saz", diasSoltos: [], quantidadeCriancas: 1 }),
    /Selecione as datas/
  );
});

test("desconto preco_por_dia e janela de datas", () => {
  const campo = {
    preco: 0,
    pacotes: [
      { id: "p", titulo: "Semana", tipo: "semana", quantidade: 1, variantes: [{ nome: "Base", preco: 250 }] },
    ],
    descontos: [
      { id: "d", nome: "Promo", preco_por_dia: 40, min_dias: 5, data_inicio: "2026-12-01", data_fim: "2026-12-31" },
    ],
  };
  const sel = {
    pacoteId: "p",
    varianteNome: "Base",
    diasSoltos: ["2027-07-05", "2027-07-06", "2027-07-07", "2027-07-08", "2027-07-09"],
    quantidadeCriancas: 1,
  };
  assert.equal(recalcularPrecoCheckout(campo, sel, { hojeIso: "2026-12-19" }).total, 200);
  assert.equal(recalcularPrecoCheckout(campo, sel, { hojeIso: "2027-01-10" }).total, 250);
});

test("transporte por ponto da flexibilidade; ponto falso rejeitado", () => {
  const campo = {
    preco: 100,
    calendario_funcionamento: {
      flexibilidade: {
        opcoes_transporte: [
          { id: "t1", ponto: "Aeroporto de Lisboa", preco: 35, tipo: "fixo" },
        ],
      },
    },
  };
  const r = recalcularPrecoCheckout(campo, {
    quantidadeCriancas: 1,
    extTransporte: true,
    transporteId: "t1",
  });
  assert.equal(r.total, 135);
  assert.throws(
    () =>
      recalcularPrecoCheckout(campo, {
        quantidadeCriancas: 1,
        extTransporte: true,
        transporteId: "falso",
      }),
    /já não existe/
  );
});

test("liquidação final: valor em falta só da reserva na BD", () => {
  assert.equal(valorEmFaltaReserva({ valor_em_falta: 120.5, valor_pendente_extra: 30 }), 120.5);
  assert.equal(valorEmFaltaReserva({ valor_em_falta: 0, valor_pendente_extra: 30 }), 30);
  assert.equal(
    valorEmFaltaReserva({ status_pagamento: "Sinal Pago", valor_total: 400, valor_pago: 200 }),
    200
  );
  assert.throws(
    () => valorEmFaltaReserva({ status_pagamento: "Pago", valor_total: 400, valor_pago: 400 }),
    /não tem nenhum valor/
  );
});

test("comissão inválida na BD é rejeitada, não inventada", () => {
  assert.equal(taxaComissaoPercentagem({ taxa_comissao: 0 }), 0);
  assert.equal(taxaComissaoPercentagem({}), 12);
  assert.throws(() => taxaComissaoPercentagem({ taxa_comissao: 150 }), /inválida/);
});
