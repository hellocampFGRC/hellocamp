// Apresentação de preço/idades dos campos — fonte única para cartões e ficha.
// Regra: a unidade só aparece quando os dados a indicam (pacote mais barato,
// campo explícito ou título do pacote/variante). Sem dados, só o preço.

import { precoEfetivoVariante, promocaoDaVariante, promocaoDoCampo, type Promocao } from "./promocoes.ts";

type Unidade = { pt: string; en: string };

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type CampoLike = any;

function parsePacotes(campo: CampoLike): CampoLike[] {
  if (Array.isArray(campo?.pacotes)) return campo.pacotes;
  if (typeof campo?.pacotes === "string") {
    try {
      const parsed = JSON.parse(campo.pacotes);
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  }
  return [];
}

const UNIDADES: Record<string, Unidade> = {
  dia: { pt: "dia", en: "day" },
  day: { pt: "dia", en: "day" },
  semana: { pt: "semana", en: "week" },
  week: { pt: "semana", en: "week" },
  aula: { pt: "aula", en: "lesson" },
  lesson: { pt: "aula", en: "lesson" },
  class: { pt: "aula", en: "lesson" },
  mes: { pt: "mês", en: "month" },
  mês: { pt: "mês", en: "month" },
  month: { pt: "mês", en: "month" },
  noite: { pt: "noite", en: "night" },
  night: { pt: "noite", en: "night" },
  turno: { pt: "turno", en: "session" },
  session: { pt: "turno", en: "session" },
};

function unidadeExplicita(...fontes: CampoLike[]): Unidade | null {
  for (const f of fontes) {
    if (!f) continue;
    const bruto =
      f.unidade_preco ?? f.preco_unidade ?? f.unidade ?? f.periodicidade;
    if (typeof bruto !== "string") continue;
    const limpo = bruto.trim().replace(/^\//, "").toLowerCase();
    if (UNIDADES[limpo]) return UNIDADES[limpo];
    // Texto livre curto vindo dos dados (ex.: "5 dias") — usar tal como está.
    if (limpo && limpo.length <= 20) return { pt: limpo, en: limpo };
  }
  return null;
}

function unidadeDoTexto(texto: string): Unidade | null {
  const t = ` ${texto.toLowerCase()} `;
  const plural = t.match(
    /\b(\d+)\s*(aulas?|lessons?|classes|dias?|days?|semanas?|weeks?|noites?|nights?|meses|months?)\b/
  );
  if (plural) {
    const n = parseInt(plural[1], 10);
    const palavra = plural[2];
    if (n > 1) {
      if (/aula|lesson|class/.test(palavra))
        return { pt: `${n} aulas`, en: `${n} lessons` };
      if (/dia|day/.test(palavra)) return { pt: `${n} dias`, en: `${n} days` };
      if (/semana|week/.test(palavra))
        return { pt: `${n} semanas`, en: `${n} weeks` };
      if (/noite|night/.test(palavra))
        return { pt: `${n} noites`, en: `${n} nights` };
      return { pt: `${n} meses`, en: `${n} months` };
    }
  }
  if (/\b(aulas?|lessons?|classes)\b/.test(t)) return UNIDADES.aula;
  return null;
}

function unidadeDoPacote(pacote: CampoLike, variante: CampoLike): Unidade | null {
  const explicita = unidadeExplicita(variante, pacote);
  if (explicita) return explicita;

  const doTexto = unidadeDoTexto(
    `${pacote?.titulo || ""} ${pacote?.titulo_en || ""} ${variante?.nome || ""} ${
      variante?.nome_en || ""
    }`
  );
  if (doTexto) return doTexto;

  const tipo = String(pacote?.tipo || "").toLowerCase();
  const quantidade = Math.max(1, Number(pacote?.quantidade) || 1);
  if (tipo === "dia")
    return quantidade === 1
      ? UNIDADES.dia
      : { pt: `${quantidade} dias`, en: `${quantidade} days` };
  if (tipo === "semana")
    return quantidade === 1
      ? UNIDADES.semana
      : { pt: `${quantidade} semanas`, en: `${quantidade} weeks` };
  if (UNIDADES[tipo]) return UNIDADES[tipo];
  return null;
}

export interface PrecoCampo {
  preco: number;
  /** Promoção ativa do preço mostrado (original cortado), ou null. */
  promocao: Promocao | null;
  /** "70€" quando há promoção; "" sem promoção. */
  textoOriginal: string;
  /** Sufixo pronto a colar ao preço, ex.: "/dia" — vazio se desconhecido. */
  sufixoUnidade: string;
  /** "44€/dia" (ou "44€" sem unidade conhecida); "" se sem preço. */
  texto: string;
}

export function precoDoCampo(campo: CampoLike, isEn = false): PrecoCampo {
  const precoCampo = Number(campo?.preco) || 0;

  const agora = new Date();
  let maisBarato: { preco: number; pacote: CampoLike; variante: CampoLike } | null = null;
  for (const pacote of parsePacotes(campo)) {
    const variantes = Array.isArray(pacote?.variantes) ? pacote.variantes : [];
    for (const variante of variantes) {
      const p = precoEfetivoVariante(variante, agora);
      if (p > 0 && (!maisBarato || p < maisBarato.preco)) {
        maisBarato = { preco: p, pacote, variante };
      }
    }
  }

  const promoCampo = promocaoDoCampo(campo, agora);
  const precoCampoEfetivo = promoCampo ? promoCampo.precoPromo : precoCampo;
  // O preço mostrado é o mais baixo que o cliente pode pagar agora:
  // promoção de pacote pode ficar abaixo do preço base do campo.
  const usaPacote =
    maisBarato !== null &&
    (precoCampoEfetivo <= 0 ||
      maisBarato.preco < precoCampoEfetivo ||
      (maisBarato.preco === precoCampoEfetivo &&
        promocaoDaVariante(maisBarato.variante, agora) !== null));
  const preco = usaPacote ? maisBarato!.preco : precoCampoEfetivo;
  if (preco <= 0)
    return { preco: 0, promocao: null, textoOriginal: "", sufixoUnidade: "", texto: "" };
  const promocao = usaPacote
    ? promocaoDaVariante(maisBarato!.variante, agora)
    : promoCampo;

  // A unidade do pacote mais barato só é atribuível se o preço mostrado
  // for o desse pacote (preço do campo ausente ou igual ao mínimo).
  let unidade: Unidade | null = unidadeExplicita(campo);
  if (!unidade && usaPacote && maisBarato) {
    unidade = unidadeDoPacote(maisBarato.pacote, maisBarato.variante);
  }

  const sufixoUnidade = unidade ? `/${isEn ? unidade.en : unidade.pt}` : "";
  return {
    preco,
    promocao,
    textoOriginal: promocao ? `${promocao.precoOriginal}€${sufixoUnidade}` : "",
    sufixoUnidade,
    texto: `${preco}€${sufixoUnidade}`,
  };
}

/** Só para adultos (ex.: 50+): fora das listagens infantis. */
export function isCampoSoAdultos(campo: CampoLike): boolean {
  const min = Number(campo?.idade_min);
  if (min >= 18) return true;
  if (!min) {
    const match = String(campo?.idade || "").match(/(\d+)\s*[-–aàto]+\s*\d+/i);
    if (match && parseInt(match[1], 10) >= 18) return true;
  }
  return false;
}

/**
 * Idades apresentáveis: "6-99 anos" vira "6+ anos"; intervalos normais
 * mantêm-se. Devolve "" quando não há dados de idade.
 */
export function textoIdades(campo: CampoLike, isEn = false): string {
  const bruto = String(
    (isEn && campo?.idade_en ? campo.idade_en : campo?.idade) || ""
  ).trim();
  const min = Number(campo?.idade_min) || 0;
  const max = Number(campo?.idade_max) || 0;

  if (bruto) {
    const match = bruto.match(/(\d+)\s*[-–]\s*(\d+)/);
    if (match && parseInt(match[2], 10) >= 90) {
      return `${match[1]}+ ${isEn ? "years" : "anos"}`;
    }
    return bruto;
  }
  if (min > 0 && max >= 90) return `${min}+ ${isEn ? "years" : "anos"}`;
  if (min > 0 && max > 0)
    return `${min}-${max} ${isEn ? "years" : "anos"}`;
  if (min > 0) return `${min}+ ${isEn ? "years" : "anos"}`;
  return "";
}

/** Rating só é mostrável com reviews reais. */
export function temAvaliacoes(campo: CampoLike): boolean {
  return (
    (Number(campo?.total_reviews) || 0) > 0 &&
    (Number(campo?.rating_score) || 0) > 0
  );
}
