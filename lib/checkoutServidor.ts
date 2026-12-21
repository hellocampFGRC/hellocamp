// Recálculo de preços do checkout NO SERVIDOR (segurança, 2026-12-19).
//
// Antes, /api/stripe-checkout confiava no `totalAmount` e no
// `stripeAccountId` enviados pelo browser: qualquer pessoa podia pagar
// 1€ por uma reserva cara ou desviar o dinheiro para outra conta Connect.
//
// Agora o cliente só envia a SELEÇÃO (ids/nomes de pacote, variante,
// alojamento, extras e dias). Todos os preços vêm da linha do campo na BD
// e a conta Connect vem do perfil do organizador. Se o total que o cliente
// anuncia divergir do recalculado, o pedido é rejeitado.
//
// A aritmética replica CaixaReserva.tsx + checkout/[id]/page.tsx (o preço
// que o utilizador vê), para o fluxo legítimo não mudar de valor.

import { precoEfetivoCampo, precoEfetivoVariante } from "./promocoes.ts";
import {
  sinalPercentagem,
  opcoesTransporte,
  custoTransporte,
} from "./campoFlexivel.ts";

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type CampoLike = any;

export class CheckoutInvalidoError extends Error {
  status = 400;
}

function invalido(msg: string): never {
  throw new CheckoutInvalidoError(msg);
}

export interface SelecaoCheckout {
  pacoteId?: string | null;
  varianteNome?: string | null;
  /** Dias escolhidos (YYYY-MM-DD), como em CaixaReserva. */
  diasSoltos?: string[];
  quantidadeCriancas: number;
  alojamentoId?: string | null;
  extSeguro?: boolean;
  extTransporte?: boolean;
  transporteId?: string | null;
  transportePonto?: string | null;
}

export interface PrecoRecalculado {
  totalCentimos: number;
  total: number;
  valorPorReserva: number;
  sinalPercentagem: number;
  agoraCentimos: number;
  agora: number;
  emFalta: number;
  taxaComissaoPercentagem: number;
  comissaoCentimos: number;
  /** Breakdown por criança (euros), para a UI mostrar o mesmo que cobra. */
  detalhe: {
    precoBaseUnitario: number;
    custoAlojamentoUnit: number;
    custoSeguroUnit: number;
    custoTransporteUnit: number;
    taxaMatriculaUnit: number;
    taxaMaterialUnit: number;
    descontoTotal: number;
    descontoNome: string;
    totalUnidadesTempo: number;
    totalDiasReais: number;
  };
  turnoNome: string;
  extrasEscolhidos: Record<string, unknown>;
}

const arred2 = (n: number) => Math.round(n * 100) / 100;
const paraCentimos = (euros: number) => Math.round(euros * 100);

function numeroNaoNegativo(v: unknown, campo: string): number {
  const n = Number(v ?? 0);
  if (!Number.isFinite(n) || n < 0) {
    invalido(`Configuração de preço inválida no campo (${campo}).`);
  }
  return n;
}

// --- Tarifas sazonais: mesma inferência de meses de CaixaReserva.tsx ------
function inferirMesesDaVariante(v: CampoLike): number[] | null {
  if (Array.isArray(v?.meses) && v.meses.length > 0) {
    return v.meses.map(Number);
  }
  const txt = `${v?.nome || ""} ${v?.nome_en || ""}`
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();
  if (
    /setembro\s*(a|ate|-|–)\s*junho/.test(txt) ||
    /september\s*(to|-|–)\s*june/.test(txt) ||
    /epoca\s*normal|regular\s*season|low\s*season|epoca\s*baixa/.test(txt)
  ) {
    return [9, 10, 11, 12, 1, 2, 3, 4, 5, 6];
  }
  if (
    /julho\s*(e|a|-|–)\s*agosto/.test(txt) ||
    /july\s*(and|&|to|-|–)\s*august/.test(txt) ||
    /epoca\s*alta|high\s*season|peak\s*season/.test(txt)
  ) {
    return [7, 8];
  }
  if (/junho\s*(a|-|–)\s*setembro|jun\s*-?\s*set|jun\s*-?\s*sep/.test(txt)) {
    return [6, 7, 8, 9];
  }
  return null;
}

function isPacoteSazonal(pac: CampoLike): boolean {
  return Boolean(
    pac &&
      Array.isArray(pac.variantes) &&
      pac.variantes.length >= 2 &&
      pac.variantes.every((v: CampoLike) => inferirMesesDaVariante(v) !== null)
  );
}

function varianteParaMes(pac: CampoLike, mes: number): CampoLike {
  for (const v of pac.variantes) {
    const meses = inferirMesesDaVariante(v);
    if (meses && meses.includes(mes)) return v;
  }
  return pac.variantes[0];
}

function segundaFeiraIso(iso: string): string {
  const [y, m, d] = iso.split("-").map(Number);
  const dt = new Date(y, (m || 1) - 1, d || 1, 12, 0, 0);
  const diff = dt.getDay() === 0 ? 6 : dt.getDay() - 1;
  dt.setDate(dt.getDate() - diff);
  return `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, "0")}-${String(
    dt.getDate()
  ).padStart(2, "0")}`;
}

/** Taxa de comissão (%) do campo na BD. Sem valor: padrão HelloCamp 12%. */
export function taxaComissaoPercentagem(campo: CampoLike): number {
  const bruta = campo?.taxa_comissao;
  if (bruta === null || bruta === undefined || bruta === "") return 12;
  const n = Number(bruta);
  if (!Number.isFinite(n) || n < 0 || n > 100) {
    invalido("Taxa de comissão do campo inválida.");
  }
  return n;
}

/**
 * Conta Connect a usar: sempre a do perfil do organizador na BD.
 * Se o cliente anunciar outra, é divergência e rejeita-se.
 */
export function validarContaConnect(
  contaAnunciadaCliente: unknown,
  contaOrganizadorBd: string | null | undefined
): string | null {
  const servidor = contaOrganizadorBd?.trim() || null;
  const cliente =
    typeof contaAnunciadaCliente === "string" && contaAnunciadaCliente.trim()
      ? contaAnunciadaCliente.trim()
      : null;
  if (cliente && cliente !== servidor) {
    invalido(
      "A conta de pagamento indicada não corresponde à do organizador. Atualize a página e tente novamente."
    );
  }
  return servidor;
}

/**
 * O total anunciado pelo cliente tem de bater certo com o recalculado
 * (tolerância de 1 cêntimo para arredondamentos de float). Cobramos
 * sempre o valor do servidor.
 */
export function validarTotalCliente(
  totalAnunciado: unknown,
  totalServidorCentimos: number
): void {
  if (totalAnunciado === null || totalAnunciado === undefined) return;
  const n = Number(totalAnunciado);
  if (!Number.isFinite(n) || Math.abs(paraCentimos(n) - totalServidorCentimos) > 1) {
    invalido(
      "O preço foi atualizado. Atualize a página para ver o valor final e tente novamente."
    );
  }
}

/**
 * Valor em falta de uma reserva existente (liquidação final), só da BD:
 * mesma precedência que o dashboard mostra ao pai.
 */
export function valorEmFaltaReserva(reserva: CampoLike): number {
  const emFalta = Number(reserva?.valor_em_falta) || 0;
  if (emFalta > 0) return arred2(emFalta);
  const extra = Number(reserva?.valor_pendente_extra) || 0;
  if (extra > 0) return arred2(extra);
  if (reserva?.status_pagamento === "Sinal Pago") {
    const resto =
      (Number(reserva?.valor_total) || 0) - (Number(reserva?.valor_pago) || 0);
    if (resto > 0) return arred2(resto);
  }
  return invalido("Esta reserva não tem nenhum valor em falta para pagar.");
}

export function recalcularPrecoCheckout(
  campo: CampoLike,
  selecao: SelecaoCheckout,
  opcoes: { lang?: string; hojeIso?: string } = {}
): PrecoRecalculado {
  if (!campo) invalido("Campo não encontrado.");
  const isEn = opcoes.lang === "en";
  const hojeIso =
    opcoes.hojeIso ||
    new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Lisbon" }).format(
      new Date()
    );

  const quantidade = selecao.quantidadeCriancas;
  if (!Number.isInteger(quantidade) || quantidade < 1 || quantidade > 50) {
    invalido("Número de participantes inválido.");
  }

  const diasBrutos = Array.isArray(selecao.diasSoltos) ? selecao.diasSoltos : [];
  if (diasBrutos.length > 366) invalido("Demasiados dias selecionados.");
  const dias = [...new Set(diasBrutos.map(String))].sort();
  for (const d of dias) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(d)) invalido("Data selecionada inválida.");
  }

  // --- Pacote / variante ---------------------------------------------------
  const pacotes: CampoLike[] = Array.isArray(campo.pacotes) ? campo.pacotes : [];
  let pacote: CampoLike = null;
  if (pacotes.length > 0) {
    if (!selecao.pacoteId) {
      invalido("Selecione novamente o programa para concluir a reserva.");
    }
    pacote = pacotes.find((p) => String(p.id) === String(selecao.pacoteId));
    if (!pacote) invalido("O programa selecionado já não existe neste campo.");
  } else if (selecao.pacoteId) {
    invalido("O programa selecionado já não existe neste campo.");
  }

  const variantes: CampoLike[] = Array.isArray(pacote?.variantes)
    ? pacote.variantes
    : [];
  const sazonal = isPacoteSazonal(pacote);
  let variante: CampoLike = null;
  if (variantes.length > 0) {
    if (selecao.varianteNome) {
      variante = variantes.find(
        (v) =>
          v.nome === selecao.varianteNome || v.nome_en === selecao.varianteNome
      );
      if (!variante) invalido("A opção selecionada já não existe neste campo.");
    } else if (variantes.length === 1 || sazonal) {
      variante = variantes[0];
    } else {
      invalido("Selecione novamente a opção do programa para concluir a reserva.");
    }
  }

  const isModoSemana = pacote?.tipo === "semana";
  const matchPack =
    pacote && !isModoSemana && !sazonal
      ? String(variante?.nome || "").match(/\b(?:pack\s+)?([2-9])\s+dias?\b/i)
      : null;
  const quantPacote = matchPack
    ? parseInt(matchPack[1], 10)
    : Number(pacote?.quantidade) || 1;
  if (!Number.isFinite(quantPacote) || quantPacote < 1 || quantPacote > 366) {
    invalido("Configuração do programa inválida.");
  }
  const isDiaAvulsoFlexivel = Boolean(pacote) && !isModoSemana && quantPacote === 1;

  // --- Preço base por criança ---------------------------------------------
  let precoBase: number;
  let multiplicador: number;
  let totalUnidadesTempo: number;
  let variantesUsadas: CampoLike[] = variante ? [variante] : [];

  if (!pacote) {
    // Campo sem pacotes: preço único do campo (como o checkout mostrava).
    precoBase = numeroNaoNegativo(precoEfetivoCampo(campo), "preco");
    multiplicador = 1;
    totalUnidadesTempo = 1;
  } else if (sazonal) {
    if (dias.length === 0) {
      invalido("Selecione as datas para concluir a reserva.");
    }
    const unidades = isModoSemana
      ? [...new Set(dias.map(segundaFeiraIso))].sort()
      : dias;
    precoBase = 0;
    variantesUsadas = [];
    for (const iso of unidades) {
      const v = varianteParaMes(pacote, Number(iso.slice(5, 7)));
      precoBase += numeroNaoNegativo(precoEfetivoVariante(v), "variante.preco");
      if (!variantesUsadas.includes(v)) variantesUsadas.push(v);
    }
    multiplicador = 1;
    totalUnidadesTempo = quantPacote;
  } else {
    precoBase =
      variante && variante.preco !== undefined && variante.preco !== null
        ? numeroNaoNegativo(precoEfetivoVariante(variante), "variante.preco")
        : numeroNaoNegativo(precoEfetivoCampo(campo), "preco");
    multiplicador = isDiaAvulsoFlexivel ? Math.max(1, dias.length) : 1;
    totalUnidadesTempo = isDiaAvulsoFlexivel
      ? Math.max(1, dias.length)
      : quantPacote;
  }
  const precoBaseUnitario = precoBase * multiplicador;
  const subtotalPrograma = precoBaseUnitario * quantidade;

  const totalDiasReais =
    dias.length > 0
      ? dias.length
      : Number(pacote?.dias_equivalentes) || quantPacote;

  // --- Desconto: regras do campo na BD, nunca o valor do cliente ----------
  const descontos: CampoLike[] = Array.isArray(campo.descontos)
    ? campo.descontos
    : [];
  let descontoTotal = 0;
  let descontoNome = "";
  for (const d of descontos) {
    if (!d || d.ativo === false) continue;
    if (d.data_inicio && hojeIso < d.data_inicio) continue;
    if (d.data_fim && hojeIso > d.data_fim) continue;
    const minCriancas =
      d.min_criancas !== undefined
        ? Number(d.min_criancas)
        : !d.min_dias && !d.data_fim
          ? 2
          : 1;
    const minDias = d.min_dias !== undefined ? Number(d.min_dias) : 1;
    if (quantidade < minCriancas || totalDiasReais < minDias) continue;
    let poupanca = 0;
    if (d.preco_por_dia !== undefined && d.preco_por_dia !== null) {
      poupanca = Math.max(
        0,
        subtotalPrograma -
          numeroNaoNegativo(d.preco_por_dia, "desconto.preco_por_dia") *
            totalDiasReais *
            quantidade
      );
    } else if (Number(d.percentagem) > 0) {
      if (Number(d.percentagem) > 100) {
        invalido("Configuração de desconto inválida no campo.");
      }
      poupanca = subtotalPrograma * (Number(d.percentagem) / 100);
    }
    if (poupanca > 0.009 && poupanca > descontoTotal) {
      descontoTotal = poupanca;
      descontoNome = (isEn && d.nome_en ? d.nome_en : d.nome) || "";
    }
  }

  // --- Extras por criança ---------------------------------------------------
  let custoAlojamentoUnit = 0;
  let alojamento: CampoLike = null;
  if (selecao.alojamentoId) {
    const opcoesAloj: CampoLike[] = Array.isArray(campo.opcoes_alojamento)
      ? campo.opcoes_alojamento
      : [];
    alojamento = opcoesAloj.find(
      (a) => String(a.id) === String(selecao.alojamentoId)
    );
    if (!alojamento) invalido("A opção de alojamento já não existe neste campo.");
    const p = numeroNaoNegativo(alojamento.preco, "alojamento.preco");
    custoAlojamentoUnit = alojamento.tipo === "fixo" ? p : p * totalUnidadesTempo;
  }

  const custoSeguroUnit = selecao.extSeguro
    ? campo.tipo_extra_seguro === "diario"
      ? numeroNaoNegativo(campo.extra_seguro, "extra_seguro") * totalUnidadesTempo
      : numeroNaoNegativo(campo.extra_seguro, "extra_seguro")
    : 0;

  let custoTransporteUnit = 0;
  let transporteEscolhido: CampoLike = null;
  if (selecao.extTransporte) {
    const opcoes = opcoesTransporte(campo);
    if (selecao.transporteId) {
      transporteEscolhido = opcoes.find(
        (o) => String(o.id) === String(selecao.transporteId)
      );
      if (!transporteEscolhido) {
        invalido("O ponto de transporte selecionado já não existe neste campo.");
      }
    } else if (selecao.transportePonto) {
      transporteEscolhido = opcoes.find((o) => o.ponto === selecao.transportePonto);
      if (!transporteEscolhido) {
        invalido("O ponto de transporte selecionado já não existe neste campo.");
      }
    } else {
      transporteEscolhido = opcoes[0] || null;
    }
    custoTransporteUnit = custoTransporte(
      transporteEscolhido || undefined,
      totalUnidadesTempo
    );
  }

  const taxaMatriculaUnit = numeroNaoNegativo(campo.taxa_matricula, "taxa_matricula");
  const taxaMaterialUnit = numeroNaoNegativo(campo.taxa_material, "taxa_material");

  const extrasPorCrianca =
    custoAlojamentoUnit +
    custoSeguroUnit +
    custoTransporteUnit +
    taxaMatriculaUnit +
    taxaMaterialUnit;

  const totalBruto = Math.max(
    0,
    subtotalPrograma - descontoTotal + extrasPorCrianca * quantidade
  );
  const totalCentimos = paraCentimos(totalBruto);
  if (totalCentimos < 50) {
    invalido("Este programa não tem um valor pagável por cartão.");
  }

  // --- Sinal e comissão: configuração do campo na BD ------------------------
  const sinalPct = sinalPercentagem(campo);
  const agoraCentimos = Math.round((totalCentimos * sinalPct) / 100);
  if (agoraCentimos < 50) {
    invalido("O valor a pagar agora é inferior ao mínimo do cartão.");
  }
  const taxaComissao = taxaComissaoPercentagem(campo);
  const comissaoCentimos = Math.round((agoraCentimos * taxaComissao) / 100);

  const tituloPacote = pacote
    ? (isEn && pacote.titulo_en ? pacote.titulo_en : pacote.titulo) || ""
    : "";
  const nomesVariantes = variantesUsadas
    .map((v) => (isEn && v.nome_en ? v.nome_en : v.nome))
    .filter(Boolean)
    .join(" + ");
  const turnoNome = pacote
    ? `${tituloPacote}${variantes.length > 1 && nomesVariantes ? ` (${nomesVariantes})` : ""}`.trim()
    : isEn
      ? "Base programme"
      : "Programa Base";

  return {
    totalCentimos,
    total: totalCentimos / 100,
    valorPorReserva: arred2(totalCentimos / 100 / quantidade),
    sinalPercentagem: sinalPct,
    agoraCentimos,
    agora: agoraCentimos / 100,
    emFalta: (totalCentimos - agoraCentimos) / 100,
    taxaComissaoPercentagem: taxaComissao,
    comissaoCentimos,
    detalhe: {
      precoBaseUnitario: arred2(precoBaseUnitario),
      custoAlojamentoUnit: arred2(custoAlojamentoUnit),
      custoSeguroUnit: arred2(custoSeguroUnit),
      custoTransporteUnit: arred2(custoTransporteUnit),
      taxaMatriculaUnit: arred2(taxaMatriculaUnit),
      taxaMaterialUnit: arred2(taxaMaterialUnit),
      descontoTotal: arred2(descontoTotal),
      descontoNome,
      totalUnidadesTempo,
      totalDiasReais,
    },
    turnoNome,
    extrasEscolhidos: {
      ext_seguro: Boolean(selecao.extSeguro),
      ext_transporte: Boolean(selecao.extTransporte),
      transporte_ponto: selecao.extTransporte
        ? transporteEscolhido?.ponto || null
        : null,
      extAlojamento: alojamento
        ? (isEn && alojamento.nome_en ? alojamento.nome_en : alojamento.nome) ||
          null
        : null,
      dias_inscritos: totalUnidadesTempo,
      dias_soltos: dias,
      data_inicio: dias[0] || null,
    },
  };
}
