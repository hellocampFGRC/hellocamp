// SEO programático — fonte única da regra "oferta real".
//
// Problema (análise 2026-12-18 §5): o sitemap anunciava 1.854 URLs para
// 25 campos ativos — 1.654 combinações categoria×localização, a maioria
// sem um único campo dessa categoria nesse local (thin content/doorway).
//
// Regra agora partilhada por sitemap, página categoria×localização e
// hubs de categoria (para contarem exatamente o mesmo):
// - Uma combinação categoria×localização só é indexável (e só entra no
//   sitemap) com >= MIN_CAMPOS_INDEXAVEL campos ativos, não só-adultos,
//   cuja categoria E localização reais correspondem à combinação.
// - Categoria real = campo `categoria`/`categoria_en` (e nome, nos
//   subconjuntos inglês/futebol/surf). Não chega a descrição mencionar
//   "praia" para contar como surf, nem "desporto" para contar futebol.
// - Local real = `local`/`local_en`/`Distrito`/`pais`/`pais_en`.
//   Não chega o nome/descrição mencionar o local.
// - Aliases com a mesma intenção têm uma só URL canónica:
//   natureza -> aventura, verao/<local> -> intenção local canónica,
//   campos-de-ferias/<distrito> -> /distrito/<slug>,
//   campos-de-ferias/<país> -> /pesquisa/pais/<slug>.

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type CampoLike = any;

export const MIN_CAMPOS_INDEXAVEL = 2;

export const CATEGORIAS_SEO = [
  "campos-de-ferias",
  "verao",
  "natal",
  "pascoa",
  "carnaval",
  "aventura",
  "natureza",
  "linguas",
  "ingles",
  "surf",
  "desporto",
  "futebol",
  "tecnologia",
  "artes",
] as const;

export type CategoriaSeo = (typeof CATEGORIAS_SEO)[number];

/** Hubs de categoria principais em /<lang>/<categoria> (além das temporadas). */
export const HUBS_CATEGORIA = [
  "aventura",
  "natureza",
  "linguas",
  "ingles",
  "surf",
  "desporto",
  "futebol",
  "tecnologia",
  "artes",
] as const;

export const TEMPORADAS_SEO = ["verao", "natal", "pascoa", "carnaval"] as const;

/** Distritos PT: a intenção local destes slugs vive em /distrito/<slug>. */
export const DISTRITOS_PT_SLUGS = new Set([
  "aveiro",
  "beja",
  "braga",
  "braganca",
  "castelo-branco",
  "coimbra",
  "evora",
  "faro",
  "guarda",
  "leiria",
  "lisboa",
  "portalegre",
  "porto",
  "santarem",
  "setubal",
  "viana-do-castelo",
  "vila-real",
  "viseu",
  "madeira",
  "acores",
]);

/** Países conhecidos: a intenção país vive em /pesquisa/pais/<slug>. */
export const PAISES_SLUGS = new Set([
  "portugal",
  "espanha",
  "reino-unido",
  "malta",
  "italia",
  "chipre",
  "marrocos",
  "suica",
  "franca",
  "africa-do-sul",
  "estados-unidos",
  "online",
]);

export function normalizarSeo(texto: unknown): string {
  return String(texto ?? "")
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .trim();
}

export function slugifySeo(texto: unknown): string {
  return normalizarSeo(texto)
    .replace(/['’]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

/** true só para programas exclusivamente de adultos (idade_min >= 18). */
export function campoSoAdultos(campo: CampoLike): boolean {
  const min = Number(campo?.idade_min);
  if (min >= 18) return true;
  if (!min) {
    const match = String(campo?.idade || "").match(/(\d+)\s*[-–aàto]+\s*\d+/i);
    if (match && parseInt(match[1], 10) >= 18) return true;
  }
  return false;
}

function textoCategoria(campo: CampoLike): string {
  return normalizarSeo(`${campo?.categoria || ""} ${campo?.categoria_en || ""}`);
}

function textoNomeCategoria(campo: CampoLike): string {
  return normalizarSeo(
    `${campo?.nome || ""} ${campo?.nome_en || ""} ${campo?.categoria || ""} ${campo?.categoria_en || ""}`
  );
}

const TERMOS_EPOCA: Record<string, string[]> = {
  natal: ["natal", "christmas"],
  pascoa: ["pascoa", "easter"],
  carnaval: ["carnaval", "carnival"],
};

/**
 * O campo pertence mesmo a esta categoria/temporada?
 * "verao" e "campos-de-ferias" são genéricos: todo o campo ativo conta
 * (a época de verão é a época por defeito do catálogo).
 */
export function campoCorrespondeCategoria(
  campo: CampoLike,
  categoria: string
): boolean {
  const cat = slugifySeo(categoria);
  const categoriaTexto = textoCategoria(campo);
  const nomeCategoria = textoNomeCategoria(campo);

  switch (cat) {
    case "campos-de-ferias":
    case "verao":
      return true;
    case "natal":
    case "pascoa":
    case "carnaval": {
      const texto = normalizarSeo(
        `${campo?.nome || ""} ${campo?.nome_en || ""} ${campo?.categoria || ""} ${
          campo?.descricao || ""
        } ${JSON.stringify(campo?.pacotes || "")} ${JSON.stringify(
          campo?.calendario_funcionamento || ""
        )}`
      );
      return TERMOS_EPOCA[cat].some((termo) => texto.includes(termo));
    }
    case "aventura":
    case "natureza":
      return /aventura|natureza|adventure|nature/.test(categoriaTexto);
    case "linguas":
      return /linguas|ingles|languages|english/.test(categoriaTexto);
    case "ingles":
      // Subconjunto de Línguas: tem de ser mesmo inglês, não espanhol etc.
      return (
        /linguas|ingles|languages|english/.test(categoriaTexto) &&
        /ingles|english/.test(nomeCategoria)
      );
    case "surf":
      return /\bsurf\b/.test(nomeCategoria);
    case "desporto":
      return /desporto|sports/.test(categoriaTexto);
    case "futebol":
      // Subconjunto de Desporto: desporto genérico não é futebol.
      return /futebol|football|soccer/.test(nomeCategoria);
    case "tecnologia":
      return /tecnologia|ciencia|technology|science|robotica/.test(
        categoriaTexto
      );
    case "artes":
      return /artes|criatividade|arts|creative/.test(categoriaTexto);
    default:
      return false;
  }
}

/** Slugs de localização reais do campo (país, distrito, partes do local). */
function slugsLocalCampo(campo: CampoLike): string[] {
  const online = slugifySeo(campo?.pais) === "online";
  const brutos: unknown[] = [campo?.pais, campo?.pais_en];
  // Campo online com Distrito estrangeiro antigo não está nesse distrito.
  if (!online) brutos.push(campo?.Distrito);
  for (const campoLocal of [campo?.local, campo?.local_en]) {
    if (!campoLocal) continue;
    for (const parte of String(campoLocal).split(/[,;]/)) {
      brutos.push(parte.split("(")[0]);
      const entreParenteses = parte.match(/\(([^)]*)\)/)?.[1];
      if (entreParenteses) brutos.push(entreParenteses);
    }
  }
  return brutos.map(slugifySeo).filter(Boolean);
}

// Aliases locais reais: sítios que pertencem ao local da URL.
const ALIASES_LOCAL: Record<string, string[]> = {
  algarve: ["algarve", "faro", "portimao", "lagos", "albufeira", "tavira"],
  cascais: ["cascais", "estoril", "carcavelos", "guincho"],
  caparica: ["caparica", "costa-da-caparica"],
  "reino-unido": ["reino-unido", "united-kingdom", "uk", "england"],
  "africa-do-sul": ["africa-do-sul", "south-africa"],
  espanha: ["espanha", "spain"],
  italia: ["italia", "italy"],
  chipre: ["chipre", "cyprus"],
  suica: ["suica", "switzerland"],
  franca: ["franca", "france"],
  marrocos: ["marrocos", "morocco"],
  "estados-unidos": ["estados-unidos", "united-states", "usa"],
};

/** O campo está mesmo neste local (local/distrito/país reais)? */
export function campoCorrespondeLocal(
  campo: CampoLike,
  localizacao: string
): boolean {
  const loc = slugifySeo(localizacao);
  if (!loc) return false;
  if (loc === "todos" || loc === "europa" || loc === "mundo") return true;
  const alvos = ALIASES_LOCAL[loc] ?? [loc];
  return slugsLocalCampo(campo).some((slug) =>
    alvos.some(
      (alvo) =>
        slug === alvo ||
        slug.startsWith(`${alvo}-`) ||
        slug.endsWith(`-${alvo}`) ||
        slug.includes(`-${alvo}-`)
    )
  );
}

/** Campos reais (ativos já filtrados a montante, não só-adultos) da combinação. */
export function camposReais(
  campos: CampoLike[],
  categoria: string,
  localizacao?: string
): CampoLike[] {
  return (campos || []).filter(
    (campo) =>
      !campoSoAdultos(campo) &&
      campoCorrespondeCategoria(campo, categoria) &&
      (localizacao === undefined ||
        campoCorrespondeLocal(campo, localizacao))
  );
}

export function combinacaoIndexavel(
  campos: CampoLike[],
  categoria: string,
  localizacao: string
): boolean {
  return (
    camposReais(campos, categoria, localizacao).length >=
    MIN_CAMPOS_INDEXAVEL
  );
}

/**
 * Locais candidatos: seed conhecido + país/distrito reais dos campos.
 * Partes livres do campo `local` NÃO são candidatos — são moradas e
 * sítios sem intenção de pesquisa ("Sea Point", "Monte da Cabreira")
 * que duplicariam a página da cidade/distrito. Cidades com procura
 * própria entram no seed. Quem decide é a contagem de campos reais.
 */
const LOCAIS_SEED = [
  "portugal", "lisboa", "porto", "cascais", "oeiras", "sintra", "loures",
  "almada", "amadora", "anadia", "alvados", "algarve", "faro", "coimbra",
  "braga", "setubal", "aveiro", "leiria", "viseu", "santarem", "evora",
  "reino-unido", "espanha", "malta", "italia", "chipre", "marrocos",
  "africa-do-sul", "barcelona", "alicante", "tarragona", "madrid",
  "londres", "cambridge", "st-julians", "cidade-do-cabo", "milao",
  "caparica", "ericeira", "matosinhos",
];

export function locaisCandidatos(campos: CampoLike[]): string[] {
  const locais = new Set<string>(LOCAIS_SEED);
  for (const campo of campos || []) {
    // Só campos PT: slugs EN (spain, south-africa) duplicariam a intenção.
    for (const bruto of [campo?.pais, campo?.Distrito]) {
      const slug = slugifySeo(bruto);
      if (slug.length > 2 && !/\d/.test(slug)) locais.add(slug);
    }
  }
  return Array.from(locais);
}

/**
 * URL canónica da intenção "campos neste local" (sem prefixo de idioma):
 * distrito PT -> /distrito/<slug>; país -> /pesquisa/pais/<slug>;
 * resto -> /campos-de-ferias/<slug>. Slugs sempre minúsculos.
 */
export function caminhoCanonicoLocal(localizacao: string): string {
  const loc = slugifySeo(localizacao);
  if (DISTRITOS_PT_SLUGS.has(loc)) return `/distrito/${loc}`;
  if (PAISES_SLUGS.has(loc)) return `/pesquisa/pais/${loc}`;
  return `/campos-de-ferias/${loc}`;
}

/**
 * Caminho canónico de uma página categoria×localização, ou null se ela
 * própria é a canónica. Aliases (natureza, verao/<local> e a intenção
 * local genérica em distrito/país) apontam para a única URL da intenção.
 */
export function caminhoCanonicoCombinacao(
  categoria: string,
  localizacao: string
): string | null {
  const cat = slugifySeo(categoria);
  const loc = slugifySeo(localizacao);
  const locPt = ALIASES_SLUG_EN[loc];
  if (locPt) return `/${cat === "natureza" ? "aventura" : cat}/${locPt}`;
  if (cat === "natureza") return `/aventura/${loc}`;
  if (cat === "verao" || cat === "campos-de-ferias") {
    const canonico = caminhoCanonicoLocal(loc);
    return canonico === `/campos-de-ferias/${loc}` ? null : canonico;
  }
  return null;
}

/** Slugs EN do mesmo local: a URL canónica é a PT (como no resto do site). */
const ALIASES_SLUG_EN: Record<string, string> = {
  spain: "espanha",
  "united-kingdom": "reino-unido",
  italy: "italia",
  cyprus: "chipre",
  morocco: "marrocos",
  switzerland: "suica",
  france: "franca",
  "south-africa": "africa-do-sul",
  "united-states": "estados-unidos",
  lisbon: "lisboa",
  "cape-town": "cidade-do-cabo",
};

export interface CombinacaoIndexavel {
  categoria: string;
  localizacao: string;
  total: number;
  /** created_at mais recente dos campos reais (lastmod honesto). */
  ultimoCampoEm: string | null;
}

/**
 * Combinações categoria×localização com oferta real suficiente para
 * indexar/entrar no sitemap. Aliases e intenções já cobertas por
 * /distrito ou /pesquisa/pais ficam de fora (uma URL por intenção).
 */
export function combinacoesIndexaveis(
  campos: CampoLike[]
): CombinacaoIndexavel[] {
  const resultado: CombinacaoIndexavel[] = [];
  for (const categoria of CATEGORIAS_SEO) {
    if (categoria === "natureza" || categoria === "verao") continue;
    for (const localizacao of locaisCandidatos(campos)) {
      if (
        categoria === "campos-de-ferias" &&
        caminhoCanonicoCombinacao(categoria, localizacao) !== null
      ) {
        continue;
      }
      const reais = camposReais(campos, categoria, localizacao);
      if (reais.length < MIN_CAMPOS_INDEXAVEL) continue;
      const datas = reais
        .map((c) => String(c?.created_at || ""))
        .filter(Boolean)
        .sort();
      resultado.push({
        categoria,
        localizacao,
        total: reais.length,
        ultimoCampoEm: datas.length ? datas[datas.length - 1] : null,
      });
    }
  }
  return resultado;
}

/** Distritos PT com oferta real suficiente para /distrito/<slug> indexar. */
export function distritosIndexaveis(campos: CampoLike[]): string[] {
  return Array.from(DISTRITOS_PT_SLUGS).filter((slug) =>
    combinacaoIndexavel(campos, "campos-de-ferias", slug)
  );
}

/** Países com oferta real suficiente para /pesquisa/pais/<slug> indexar. */
export function paisesIndexaveis(campos: CampoLike[]): string[] {
  return Array.from(PAISES_SLUGS).filter((slug) =>
    combinacaoIndexavel(campos, "campos-de-ferias", slug)
  );
}

/** Hubs de categoria com pelo menos 1 campo real (natureza é alias). */
export function hubsIndexaveis(campos: CampoLike[]): string[] {
  return HUBS_CATEGORIA.filter(
    (hub) => hub !== "natureza" && camposReais(campos, hub).length >= 1
  );
}
