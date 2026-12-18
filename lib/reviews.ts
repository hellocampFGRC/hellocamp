/**
 * Reviews verificadas (Fase 3) — lógica pura, testável sem BD/Stripe.
 *
 * Regra: só avalia quem tem reserva confirmada/paga e já terminada,
 * uma review por reserva. A validação final é server-side
 * (app/api/reviews/route.ts); isto é a regra partilhada.
 */

export interface ReservaParaReview {
  status?: string | null;
  status_pagamento?: string | null;
  data_selecionada?: string | null;
}

const STATUS_BLOQUEADOS = [
  "cancelada",
  "cancelado",
  "reembolsada",
  "reembolsado",
  "abandonada",
  "rejeitada",
  "rejeitado",
];

const PAGAMENTOS_VALIDOS = ["pago", "sinal pago", "externo", "confirmado"];
const STATUS_CONFIRMADOS = ["confirmada", "confirmado", "concluida", "concluída", "concluido", "concluído"];

function norm(v?: string | null): string {
  return (v || "").trim().toLowerCase();
}

/** Extrai todas as datas ISO (AAAA-MM-DD) de um texto livre. */
export function extrairDatas(texto?: string | null): Date[] {
  if (!texto) return [];
  const matches = texto.match(/\d{4}-\d{2}-\d{2}/g) || [];
  return matches
    .map((m) => new Date(`${m}T23:59:59Z`))
    .filter((d) => !Number.isNaN(d.getTime()));
}

/** Fim da reserva: última data indicada em data_selecionada. */
export function fimReserva(reserva: ReservaParaReview): Date | null {
  const datas = extrairDatas(reserva.data_selecionada);
  if (datas.length === 0) return null;
  return new Date(Math.max(...datas.map((d) => d.getTime())));
}

export type MotivoInelegivel =
  | "cancelada"
  | "nao_confirmada"
  | "nao_terminada"
  | "sem_data";

export function avaliarElegibilidade(
  reserva: ReservaParaReview,
  agora: Date = new Date()
): { elegivel: boolean; motivo?: MotivoInelegivel } {
  const status = norm(reserva.status);
  const pagamento = norm(reserva.status_pagamento);
  if (STATUS_BLOQUEADOS.includes(status) || STATUS_BLOQUEADOS.includes(pagamento)) {
    return { elegivel: false, motivo: "cancelada" };
  }
  const confirmada =
    PAGAMENTOS_VALIDOS.includes(pagamento) || STATUS_CONFIRMADOS.includes(status);
  if (!confirmada) return { elegivel: false, motivo: "nao_confirmada" };
  const fim = fimReserva(reserva);
  if (!fim) return { elegivel: false, motivo: "sem_data" };
  if (fim.getTime() > agora.getTime()) {
    return { elegivel: false, motivo: "nao_terminada" };
  }
  return { elegivel: true };
}

/** Janela do pedido automático: 48h após o fim, até 14 dias depois. */
export function devePedirAvaliacao(
  reserva: ReservaParaReview,
  agora: Date = new Date()
): boolean {
  if (!avaliarElegibilidade(reserva, agora).elegivel) return false;
  const fim = fimReserva(reserva);
  if (!fim) return false;
  const horas = (agora.getTime() - fim.getTime()) / 3_600_000;
  return horas >= 48 && horas <= 24 * 14;
}

export const SUB_NOTAS = [
  "seguranca",
  "monitores",
  "atividades",
  "comunicacao",
] as const;
export type SubNota = (typeof SUB_NOTAS)[number];

export function validarRating(valor: unknown): number | null {
  const n = Number(valor);
  if (!Number.isInteger(n) || n < 1 || n > 5) return null;
  return n;
}

/** Sub-notas opcionais 1-5; valores inválidos são descartados. */
export function validarSubNotas(
  input: Record<string, unknown> | null | undefined
): Partial<Record<SubNota, number>> {
  const out: Partial<Record<SubNota, number>> = {};
  if (!input) return out;
  for (const chave of SUB_NOTAS) {
    const v = validarRating(input[chave]);
    if (v !== null) out[chave] = v;
  }
  return out;
}

export function mediaReviews(ratings: number[]): { media: number; total: number } {
  const validos = ratings.filter((r) => Number.isFinite(r) && r >= 1 && r <= 5);
  if (validos.length === 0) return { media: 0, total: 0 };
  const soma = validos.reduce((a, b) => a + b, 0);
  return { media: Number((soma / validos.length).toFixed(2)), total: validos.length };
}
