// Listagens de temporada (/pt/natal, /pt/pascoa, /pt/carnaval, /pt/verao).
// Regra: só programas infantis reais da época. Nada de meses soltos no texto
// (um curso de adultos todo o ano que menciona "dezembro"/"fevereiro" não é
// um campo de Natal/Carnaval) nem de fallback genérico disfarçado de época:
// sem programas reais, a página mostra estado vazio honesto.
//
// Sinal de época aceite, um destes:
// - texto explícito da época (nome/descrição/categoria/títulos de pacotes
//   ou turnos): natal/christmas, páscoa/easter, carnaval/carnival,
//   verão/summer;
// - datas curtas e específicas da época no calendário/turnos: Natal a
//   começar em dezembro (ou nos primeiros dias de janeiro) e a terminar
//   até 10 de janeiro; Verão com intervalo curto a sobrepor junho–setembro.
//   Intervalos longos/todo o ano não provam época nenhuma — os extremos de
//   um calendário de 14 meses caem sempre em algum mês "certo".
// Páscoa e Carnaval são festas móveis: sem texto explícito, março/abril ou
// fevereiro sozinhos não chegam para os anunciar.

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type CampoLike = any;

export type Temporada = "verao" | "natal" | "pascoa" | "carnaval";
export const TEMPORADAS: Temporada[] = ["verao", "natal", "pascoa", "carnaval"];

export function normalizarTextoTemporada(str: unknown): string {
  return String(str ?? "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();
}

function idadesDoCampo(campo: CampoLike): { min: number; max: number } {
  let min = Number(campo?.idade_min) || 0;
  let max = Number(campo?.idade_max) || 0;
  if (!min || !max) {
    const texto = `${campo?.idade || ""} ${campo?.idade_en || ""}`;
    const intervalo = texto.match(/(\d+)\s*(?:[-–]|aos|to|a)\s*(\d+)/i);
    if (intervalo) {
      min = min || parseInt(intervalo[1], 10);
      max = max || parseInt(intervalo[2], 10);
    } else if (!min) {
      // "16+ anos", "Todas as Idades (6+ anos)"
      const mais = texto.match(/(\d+)\s*\+/);
      if (mais) min = parseInt(mais[1], 10);
    }
  }
  return { min, max };
}

/**
 * Programa infantil/juvenil para listagem de temporada.
 * - idade_min >= 16 (ex.: 16–99 "para adultos") fica de fora, mesmo que
 *   isCampoSoAdultos (limiar 18, usado noutras listagens) o deixasse passar;
 * - idade_max 99 sem crianças comprovadas (sem idade_min < 16) fica de fora;
 *   6–99 inclui crianças, por isso não é excluído só pelo teto;
 * - sem dados de idade que provem crianças, não entra: a página promete
 *   programas para crianças e jovens, não se anuncia o que não se sabe.
 */
export function isProgramaInfantilTemporada(campo: CampoLike): boolean {
  const nome = normalizarTextoTemporada(`${campo?.nome || ""} ${campo?.nome_en || ""}`);
  if (/\b(para adultos|somente adultos|adults only|only adults)\b/.test(nome)) {
    return false;
  }
  const { min, max } = idadesDoCampo(campo);
  if (min > 0) return min < 16;
  if (max > 0 && max < 16) return true;
  if (max >= 90) return false;
  const texto = normalizarTextoTemporada(
    `${campo?.idade || ""} ${campo?.idade_en || ""} ${nome}`
  );
  if (/\b(todas as idades|all ages|criancas|children|kids|junior)\b/.test(texto)) {
    return true;
  }
  return false;
}

const PADROES_TEXTO: Record<Temporada, RegExp> = {
  natal: /\b(natal|christmas|xmas)\b/g,
  pascoa: /\b(pascoa|easter)\b/g,
  carnaval: /\b(carnaval|carnival)\b/g,
  verao: /\b(verao|summer)\b/g,
};

// "fechado no Natal" / "closed at Christmas" não é um programa de Natal, e
// "sem suplemento de verão" (título real de pacote GSE) não é campo de verão.
// (Sem "no/sem" genéricos: "férias no Natal" e "sem dormida no Natal" são reais.)
const NEGACAO_ANTES =
  /(\b(fechad\w*|closed|exceto|except)\b[^.]{0,30}|\b(sem|no|without)\s+(suplemento|taxa|supplement|surcharge)\b[^.]{0,20})$/;

function textoSazonal(campo: CampoLike): string {
  const partes: unknown[] = [
    campo?.nome,
    campo?.nome_en,
    campo?.descricao,
    campo?.descricao_en,
    campo?.categoria,
    campo?.categoria_en,
  ];
  const pacotes = Array.isArray(campo?.pacotes) ? campo.pacotes : [];
  for (const p of pacotes) {
    // Só títulos/nomes dos pacotes: o JSON inteiro traz meses e condições
    // incidentais que faziam cursos de adultos casar com qualquer época.
    partes.push(p?.titulo, p?.titulo_en, p?.nome, p?.nome_en);
  }
  const turnos = Array.isArray(campo?.turnos) ? campo.turnos : [];
  for (const t of turnos) {
    partes.push(t?.nome, t?.nome_en, t?.titulo, t?.titulo_en);
  }
  return normalizarTextoTemporada(partes.filter(Boolean).join(" "));
}

export function temTextoDaTemporada(campo: CampoLike, temporada: Temporada): boolean {
  const texto = textoSazonal(campo);
  const padrao = new RegExp(PADROES_TEXTO[temporada].source, "g");
  let match: RegExpExecArray | null;
  while ((match = padrao.exec(texto)) !== null) {
    const antes = texto.slice(Math.max(0, match.index - 40), match.index);
    // "No Summer Supplement" / "suplemento de verão": preço, não época.
    const depois = texto.slice(match.index + match[0].length, match.index + match[0].length + 20);
    if (/^\s+(supplement|suplemento|surcharge)\b/.test(depois)) continue;
    if (!NEGACAO_ANTES.test(antes)) return true;
  }
  return false;
}

interface Intervalo {
  inicio: Date;
  fim: Date;
  dias: number;
}

function parseDataISO(valor: unknown): Date | null {
  if (typeof valor !== "string") return null;
  const m = valor.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (!m) return null;
  const data = new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3])));
  return Number.isNaN(data.getTime()) ? null : data;
}

function intervalosDoCampo(campo: CampoLike): Intervalo[] {
  const brutos: Array<[unknown, unknown]> = [];
  const calendario = campo?.calendario_funcionamento;
  if (calendario && typeof calendario === "object") {
    brutos.push([calendario.data_inicio, calendario.data_fim]);
    const turnosFlex = calendario.flexibilidade?.turnos;
    if (Array.isArray(turnosFlex)) {
      for (const t of turnosFlex) brutos.push([t?.data_inicio, t?.data_fim]);
    }
  }
  const turnos = Array.isArray(campo?.turnos) ? campo.turnos : [];
  for (const t of turnos) {
    brutos.push([t?.data_inicio ?? t?.inicio, t?.data_fim ?? t?.fim]);
  }
  const intervalos: Intervalo[] = [];
  for (const [inicioBruto, fimBruto] of brutos) {
    const inicio = parseDataISO(inicioBruto);
    const fim = parseDataISO(fimBruto) ?? inicio;
    if (!inicio || !fim || fim < inicio) continue;
    intervalos.push({
      inicio,
      fim,
      dias: Math.round((fim.getTime() - inicio.getTime()) / 86_400_000),
    });
  }
  return intervalos;
}

function intervaloDeNatal({ inicio, fim, dias }: Intervalo): boolean {
  if (dias > 45) return false;
  const mesInicio = inicio.getUTCMonth() + 1;
  const diaInicio = inicio.getUTCDate();
  const mesFim = fim.getUTCMonth() + 1;
  const diaFim = fim.getUTCDate();
  const terminaNaPausa = mesFim === 12 || (mesFim === 1 && diaFim <= 10);
  if (!terminaNaPausa) return false;
  // Começa na pausa de dezembro (ex.: 16–30 dez) ou é só a semana de
  // janeiro logo a seguir ao Ano Novo. Um programa de janeiro–fevereiro
  // (ex.: verão na África do Sul) não é Natal.
  if (mesInicio === 12 && diaInicio >= 10) return true;
  return mesInicio === 1 && diaInicio <= 3 && dias <= 10;
}

function intervaloDeVerao({ inicio, fim, dias }: Intervalo): boolean {
  // Curto e dentro da janela de verão: calendário todo-o-ano (ou de
  // outubro a dezembro do ano seguinte) não é um campo de verão.
  if (dias > 130) return false;
  const mesInicio = inicio.getUTCMonth() + 1;
  const mesFim = fim.getUTCMonth() + 1;
  if (mesInicio < 5 || mesInicio > 9) return false;
  if (mesFim < 6 || mesFim > 10) return false;
  // Sobrepõe junho–setembro do ano de início ou do ano de fim.
  for (const ano of [inicio.getUTCFullYear(), fim.getUTCFullYear()]) {
    const janelaInicio = Date.UTC(ano, 5, 1);
    const janelaFim = Date.UTC(ano, 8, 30);
    if (inicio.getTime() <= janelaFim && fim.getTime() >= janelaInicio) return true;
  }
  return false;
}

export function temDatasDaTemporada(campo: CampoLike, temporada: Temporada): boolean {
  if (temporada !== "natal" && temporada !== "verao") return false;
  return intervalosDoCampo(campo).some((intervalo) =>
    temporada === "natal" ? intervaloDeNatal(intervalo) : intervaloDeVerao(intervalo)
  );
}

/** Infantil e com sinal real (texto ou datas) da época. */
export function campoDaTemporada(campo: CampoLike, temporada: Temporada): boolean {
  if (!isProgramaInfantilTemporada(campo)) return false;
  return temTextoDaTemporada(campo, temporada) || temDatasDaTemporada(campo, temporada);
}

export function filtrarCamposTemporada<T extends CampoLike>(
  campos: T[],
  temporada: Temporada
): T[] {
  return campos.filter((c) => campoDaTemporada(c, temporada));
}
