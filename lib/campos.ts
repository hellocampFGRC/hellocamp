// Normalização e qualidade de listagem dos campos (Fase 2).
// Fonte única para tolerar dados atuais (acentos, variantes, idade_max=99,
// datas em jsonb com chaves diferentes) sem partir filtros nem esconder
// campos ativos válidos. A normalização definitiva dos dados vai em
// migration preparada (supabase/migrations/), não aqui.

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type CampoLike = any;

export function normalizarTexto(str: unknown): string {
  return String(str ?? "")
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .trim();
}

/** Categorias canónicas (PT) e variantes encontradas nos dados/URLs. */
const CATEGORIAS: Record<string, { pt: string; en: string }> = {
  linguas: { pt: "Línguas", en: "Languages" },
  ingles: { pt: "Línguas", en: "Languages" },
  aventura: { pt: "Aventura & Natureza", en: "Adventure & Nature" },
  "aventura & natureza": { pt: "Aventura & Natureza", en: "Adventure & Nature" },
  desporto: { pt: "Desporto", en: "Sports" },
  futebol: { pt: "Desporto", en: "Sports" },
  surf: { pt: "Surf", en: "Surf" },
  tecnologia: { pt: "Tecnologia & Ciência", en: "Tech & Science" },
  "tecnologia & ciencia": { pt: "Tecnologia & Ciência", en: "Tech & Science" },
  artes: { pt: "Artes & Criatividade", en: "Arts & Creativity" },
  "artes & criatividade": { pt: "Artes & Criatividade", en: "Arts & Creativity" },
};

export function categoriaCanonica(valor: unknown): string {
  const n = normalizarTexto(valor);
  return CATEGORIAS[n]?.pt ?? String(valor ?? "").trim();
}

export function rotuloCategoria(campo: CampoLike, isEn = false): string {
  const bruto = isEn && campo?.categoria_en ? campo.categoria_en : campo?.categoria;
  const canonica = CATEGORIAS[normalizarTexto(bruto)] || CATEGORIAS[normalizarTexto(campo?.categoria)];
  if (canonica) return isEn ? canonica.en : canonica.pt;
  return String(bruto || (isEn ? "Holiday Camp" : "Campo de Férias")).trim();
}

/** Um filtro de categoria casa com o campo mesmo com variantes/acentos. */
export function categoriaCorresponde(campo: CampoLike, filtro: string): boolean {
  const f = normalizarTexto(filtro);
  if (!f) return true;
  const alvo = normalizarTexto(
    `${campo?.categoria || ""} ${campo?.categoria_en || ""} ${categoriaCanonica(campo?.categoria)}`
  );
  if (alvo.includes(f)) return true;
  const canonFiltro = normalizarTexto(categoriaCanonica(filtro));
  return !!canonFiltro && alvo.includes(canonFiltro);
}

/** Países canónicos PT/EN, incluindo os que faltam na tabela `paises`. */
const PAISES: Record<string, { pt: string; en: string }> = {
  portugal: { pt: "Portugal", en: "Portugal" },
  espanha: { pt: "Espanha", en: "Spain" },
  spain: { pt: "Espanha", en: "Spain" },
  "reino unido": { pt: "Reino Unido", en: "United Kingdom" },
  "united kingdom": { pt: "Reino Unido", en: "United Kingdom" },
  uk: { pt: "Reino Unido", en: "United Kingdom" },
  malta: { pt: "Malta", en: "Malta" },
  italia: { pt: "Itália", en: "Italy" },
  italy: { pt: "Itália", en: "Italy" },
  chipre: { pt: "Chipre", en: "Cyprus" },
  cyprus: { pt: "Chipre", en: "Cyprus" },
  marrocos: { pt: "Marrocos", en: "Morocco" },
  morocco: { pt: "Marrocos", en: "Morocco" },
  suica: { pt: "Suíça", en: "Switzerland" },
  switzerland: { pt: "Suíça", en: "Switzerland" },
  "africa do sul": { pt: "África do Sul", en: "South Africa" },
  "south africa": { pt: "África do Sul", en: "South Africa" },
  online: { pt: "Online", en: "Online" },
};

export function paisCanonico(valor: unknown, isEn = false): string {
  const p = PAISES[normalizarTexto(valor)];
  return p ? (isEn ? p.en : p.pt) : String(valor ?? "").trim();
}

export function paisCorresponde(campo: CampoLike, filtro: string): boolean {
  const f = normalizarTexto(filtro);
  if (!f) return true;
  const candidatos = [campo?.pais, campo?.pais_en, campo?.Pais].map(normalizarTexto);
  if (candidatos.includes(f)) return true;
  const canonFiltro = normalizarTexto(paisCanonico(filtro));
  const canonEn = normalizarTexto(paisCanonico(filtro, true));
  return candidatos.some(
    (c) => c && (normalizarTexto(paisCanonico(c)) === canonFiltro || c === canonEn)
  );
}

/** Intervalo de idades efetivo; idade_max>=90 significa "sem limite". */
export function intervaloIdades(campo: CampoLike): { min: number; max: number } {
  let min = Number(campo?.idade_min) || 0;
  let max = Number(campo?.idade_max) || 0;
  if (!min || !max) {
    const m = String(campo?.idade || "").match(/(\d+)\s*[-–]\s*(\d+)/);
    if (m) {
      min = min || parseInt(m[1], 10);
      max = max || parseInt(m[2], 10);
    }
  }
  if (max >= 90) max = 99;
  return { min, max };
}

export function idadeCorresponde(campo: CampoLike, filtro: string): boolean {
  const m = filtro.match(/(\d+)\D+(\d+)/);
  if (!m) return true;
  const { min, max } = intervaloIdades(campo);
  if (!min && !max) return true; // sem dados: não esconder
  return !(max && max < parseInt(m[1], 10)) && !(min && min > parseInt(m[2], 10));
}

function datasDoCampo(campo: CampoLike): string[] {
  const texto = JSON.stringify(campo?.calendario_funcionamento ?? "") +
    JSON.stringify(campo?.pacotes ?? "");
  return texto.match(/\d{4}-\d{2}-\d{2}/g) ?? [];
}

/** true só quando há datas e todas já passaram (campo terminado). */
export function campoTerminado(campo: CampoLike, hoje = new Date()): boolean {
  const datas = datasDoCampo(campo);
  if (!datas.length) return false;
  const hojeISO = hoje.toISOString().split("T")[0];
  return datas.every((d) => d < hojeISO);
}

export interface Completude {
  score: number; // 0-100
  faltas: string[]; // chaves internas: preco, imagem, descricao, datas, idades, local
}

/** Padrão mínimo de listagem: foto real, preço, descrição, datas, idades, local. */
export function completudeCampo(campo: CampoLike): Completude {
  const faltas: string[] = [];
  let score = 0;
  const temImagem =
    (typeof campo?.imagem === "string" && campo.imagem.startsWith("http")) ||
    (Array.isArray(campo?.galeria) && campo.galeria.some((g: unknown) => typeof g === "string" && g.startsWith("http")));
  if (temImagem) score += 25; else faltas.push("imagem");
  const precoPacote = JSON.stringify(campo?.pacotes ?? "").match(/"preco"\s*:\s*(\d+(?:\.\d+)?)/);
  if ((Number(campo?.preco) || 0) > 0 || (precoPacote && Number(precoPacote[1]) > 0)) score += 20;
  else faltas.push("preco");
  if (String(campo?.descricao || "").trim().length >= 200) score += 20; else faltas.push("descricao");
  if (datasDoCampo(campo).length) score += 15; else faltas.push("datas");
  const { min, max } = intervaloIdades(campo);
  if (min > 0 && max > 0) score += 10; else faltas.push("idades");
  if (String(campo?.local || campo?.Distrito || campo?.pais || "").trim()) score += 10;
  else faltas.push("local");
  return { score, faltas };
}

/**
 * Ordenação de listagem: terminados e incompletos despromovidos (nunca
 * escondidos), depois completude, depois recência. Estável e determinística.
 */
export function ordenarCampos<T extends CampoLike>(campos: T[]): T[] {
  return [...campos].sort((a, b) => {
    const termA = campoTerminado(a) ? 1 : 0;
    const termB = campoTerminado(b) ? 1 : 0;
    if (termA !== termB) return termA - termB;
    const diff = completudeCampo(b).score - completudeCampo(a).score;
    if (diff) return diff;
    return String((b as CampoLike)?.created_at || "").localeCompare(String((a as CampoLike)?.created_at || ""));
  });
}
