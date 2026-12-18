// Modelo de campo flexível (fase campo-flexível + destaque, 2026-12-18).
// Retrocompatível: a configuração nova vive em
// `calendario_funcionamento.flexibilidade` (jsonb já existente) até a
// migration 20261218000004 ser executada; depois lê também as colunas
// dedicadas (turnos, opcoes_transporte, logistica_regimes, sinal_percentagem,
// destaque_*). Sem migration, nada parte.

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type CampoLike = any;

export interface Turno {
  id: string;
  nome: string;
  data_inicio: string; // YYYY-MM-DD
  data_fim: string;
  /** Hora/dia de chegada com dormida, ex. "Domingo 16h–18h". */
  checkin_residencial?: string;
  /** Hora de entrada sem dormida, ex. "Segunda 9h". */
  checkin_externato?: string;
  vagas?: number | null;
}

export interface OpcaoTransporte {
  id: string;
  /** Ponto de recolha / aeroporto, ex. "Aeroporto de Lisboa". */
  ponto: string;
  preco: number;
  tipo: "fixo" | "diario" | "semana";
  ida_e_volta?: boolean;
}

export interface LogisticaRegime {
  alimentacao?: string;
  alojamento?: string;
  supervisao?: string;
  o_que_levar?: string;
}

export interface FlexibilidadeCampo {
  turnos: Turno[];
  opcoes_transporte: OpcaoTransporte[];
  logistica: { residencial: LogisticaRegime; externato: LogisticaRegime };
  /** % paga no ato da reserva: 30, 50 ou 100. */
  sinal_percentagem: number;
}

export const SINAIS_PERMITIDOS = [30, 50, 100] as const;

export function sinalValido(v: unknown): number | null {
  const n = Number(v);
  return (SINAIS_PERMITIDOS as readonly number[]).includes(n) ? n : null;
}

/**
 * % de sinal efetiva: campo > parceiro/contrato > legado tipo_pagamento.
 * Legado: "50_sinal" → 50, "100_total" → 100. Default seguro: 100.
 */
export function sinalPercentagem(campo: CampoLike, perfil?: CampoLike): number {
  const flex = campo?.calendario_funcionamento?.flexibilidade;
  return (
    sinalValido(campo?.sinal_percentagem) ??
    sinalValido(flex?.sinal_percentagem) ??
    sinalValido(perfil?.sinal_percentagem) ??
    sinalValido(perfil?.contrato_dados?.sinal_percentagem) ??
    sinalValido(campo?.contrato_dados?.sinal_percentagem) ??
    (String(campo?.tipo_pagamento || perfil?.contrato_dados?.tipoPagamento || "").includes("30")
      ? 30
      : String(campo?.tipo_pagamento || "").includes("50")
        ? 50
        : 100)
  );
}

/** Valor a cobrar agora / em falta, arredondado ao cêntimo. */
export function dividirPagamento(total: number, percentagem: number) {
  const pct = sinalValido(percentagem) ?? 100;
  const agora = Math.round(total * pct) / 100;
  return { agora, emFalta: Math.round((total - agora) * 100) / 100, percentagem: pct };
}

/** tipo_pagamento legado equivalente (50 mantém o valor histórico). */
export function tipoPagamentoDeSinal(pct: number): string {
  if (pct === 50) return "50_sinal";
  if (pct === 100) return "100_total";
  return `sinal_${pct}`;
}

function turnoValido(t: CampoLike): t is Turno {
  return (
    t &&
    /^\d{4}-\d{2}-\d{2}$/.test(String(t.data_inicio || "")) &&
    /^\d{4}-\d{2}-\d{2}$/.test(String(t.data_fim || "")) &&
    String(t.data_fim) >= String(t.data_inicio)
  );
}

/**
 * Turnos do campo. Retrocompat: sem turnos novos, o intervalo único legado
 * (data_inicio–data_fim) vira um turno implícito.
 */
export function turnosDoCampo(campo: CampoLike): Turno[] {
  const brutos =
    campo?.turnos ?? campo?.calendario_funcionamento?.flexibilidade?.turnos ?? [];
  const turnos = (Array.isArray(brutos) ? brutos : []).filter(turnoValido);
  if (turnos.length) {
    return [...turnos].sort((a, b) => a.data_inicio.localeCompare(b.data_inicio));
  }
  const cal = campo?.calendario_funcionamento || {};
  if (turnoValido(cal)) {
    return [
      {
        id: "legado",
        nome: "",
        data_inicio: cal.data_inicio,
        data_fim: cal.data_fim,
      },
    ];
  }
  return [];
}

/** Erros de turnos em linguagem simples (chaves para i18n na UI). */
export function validarTurnos(turnos: Turno[]): string[] {
  const erros: string[] = [];
  for (const t of turnos) {
    if (!turnoValido(t)) erros.push("datas_invalidas");
  }
  const ordenados = [...turnos].filter(turnoValido).sort((a, b) =>
    a.data_inicio.localeCompare(b.data_inicio)
  );
  for (let i = 1; i < ordenados.length; i++) {
    if (ordenados[i].data_inicio <= ordenados[i - 1].data_fim) {
      erros.push("turnos_sobrepostos");
      break;
    }
  }
  return [...new Set(erros)];
}

/** Check-in certo para o regime escolhido, com fallback entre regimes. */
export function checkinDoTurno(
  turno: Turno | undefined,
  regime: "residencial" | "externato"
): string {
  if (!turno) return "";
  return (
    (regime === "residencial" ? turno.checkin_residencial : turno.checkin_externato) ||
    turno.checkin_residencial ||
    turno.checkin_externato ||
    ""
  );
}

export function opcoesTransporte(campo: CampoLike): OpcaoTransporte[] {
  const brutas =
    campo?.opcoes_transporte ??
    campo?.calendario_funcionamento?.flexibilidade?.opcoes_transporte ??
    [];
  const opcoes = (Array.isArray(brutas) ? brutas : []).filter(
    (o: CampoLike) => o && String(o.ponto || "").trim() && Number(o.preco) >= 0
  );
  if (opcoes.length) return opcoes;
  // Legado: preço único de transporte vira uma opção genérica.
  if (Number(campo?.extra_transporte) > 0) {
    return [
      {
        id: "legado",
        ponto: "",
        preco: Number(campo.extra_transporte),
        tipo: campo.tipo_extra_transporte === "diario" ? "diario" : "fixo",
      },
    ];
  }
  return [];
}

export function custoTransporte(
  opcao: OpcaoTransporte | undefined,
  dias: number
): number {
  if (!opcao) return 0;
  const preco = Math.max(0, Number(opcao.preco) || 0);
  if (opcao.tipo === "diario") return preco * Math.max(1, dias);
  if (opcao.tipo === "semana") return preco * Math.max(1, Math.ceil(dias / 7));
  return preco;
}

export function logisticaDoCampo(campo: CampoLike): FlexibilidadeCampo["logistica"] {
  const flex = campo?.logistica_regimes ?? campo?.calendario_funcionamento?.flexibilidade?.logistica;
  return {
    residencial: flex?.residencial || {},
    externato: flex?.externato || {},
  };
}

/** Monta o jsonb a gravar, mantendo data_inicio/fim legados = min/max. */
export function calendarioComFlexibilidade(
  calendarioAtual: CampoLike,
  flex: FlexibilidadeCampo
) {
  const turnos = [...flex.turnos].filter(turnoValido).sort((a, b) =>
    a.data_inicio.localeCompare(b.data_inicio)
  );
  return {
    ...(calendarioAtual || {}),
    ...(turnos.length
      ? {
          data_inicio: turnos[0].data_inicio,
          data_fim: turnos.reduce((m, t) => (t.data_fim > m ? t.data_fim : m), turnos[0].data_fim),
        }
      : {}),
    flexibilidade: {
      turnos,
      opcoes_transporte: flex.opcoes_transporte.filter((o) => o.ponto.trim()),
      logistica: flex.logistica,
      sinal_percentagem: sinalValido(flex.sinal_percentagem) ?? 100,
    },
  };
}

export function flexibilidadeDoCampo(campo: CampoLike, perfil?: CampoLike): FlexibilidadeCampo {
  return {
    turnos: turnosDoCampo(campo).filter((t) => t.id !== "legado"),
    opcoes_transporte: opcoesTransporte(campo).filter((o) => o.id !== "legado"),
    logistica: logisticaDoCampo(campo),
    sinal_percentagem: sinalPercentagem(campo, perfil),
  };
}

// ---------------------------------------------------------------------------
// Plano Destaque pago (mensalidade opcional, além da comissão de 12%).
// Preço configurável por env, nunca espalhado hardcoded pela UI.
// ---------------------------------------------------------------------------

export const PLANO_DESTAQUE = {
  /** €/mês por parceiro, até `camposIncluidos` campos em destaque. */
  precoMensal: Number(process.env.NEXT_PUBLIC_DESTAQUE_PRECO_MENSAL) || 49,
  camposIncluidos: Number(process.env.NEXT_PUBLIC_DESTAQUE_CAMPOS_INCLUIDOS) || 3,
  /** €/mês por campo extra além dos incluídos. */
  precoCampoExtra: Number(process.env.NEXT_PUBLIC_DESTAQUE_PRECO_CAMPO_EXTRA) || 15,
  moeda: "eur",
  /** Componente marketing incluída por mês. */
  instagram: { posts: 1, stories: 2 },
} as const;

export function precoDestaqueMensal(nCampos: number): number {
  const extra = Math.max(0, nCampos - PLANO_DESTAQUE.camposIncluidos);
  return PLANO_DESTAQUE.precoMensal + extra * PLANO_DESTAQUE.precoCampoExtra;
}

/** Destaque ativo só com período válido — sem migration, ninguém está. */
export function destaqueAtivo(campo: CampoLike, agora = new Date()): boolean {
  if (campo?.destaque_ativo !== true) return false;
  const ate = campo?.destaque_ate ? new Date(campo.destaque_ate) : null;
  if (ate && ate.getTime() < agora.getTime()) return false;
  const desde = campo?.destaque_desde ? new Date(campo.destaque_desde) : null;
  if (desde && desde.getTime() > agora.getTime()) return false;
  return true;
}

/**
 * Ordenação com destaque: destaques primeiro (identificados com badge na
 * UI — nunca disfarçados de orgânico), orgânicos mantêm a ordem dada.
 * Campos terminados nunca sobem por destaque.
 */
export function ordenarComDestaque<T extends CampoLike>(
  campos: T[],
  terminado: (c: T) => boolean = () => false,
  agora = new Date()
): T[] {
  return [...campos]
    .map((campo, i) => ({ campo, i }))
    .sort((a, b) => {
      const da = destaqueAtivo(a.campo, agora) && !terminado(a.campo) ? 0 : 1;
      const db = destaqueAtivo(b.campo, agora) && !terminado(b.campo) ? 0 : 1;
      return da - db || a.i - b.i;
    })
    .map(({ campo }) => campo);
}
