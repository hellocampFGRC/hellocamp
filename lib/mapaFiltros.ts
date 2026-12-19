// Lógica pura do mapa (filtros, época, preço, clustering, query string).
// Sem React/MapLibre para ser testável com node --test (tests/mapaFiltros.test.ts).
// Os matchers de categoria/país/idade/preço vêm de lib/campos + lib/preco
// por injeção (imports relativos com extensão .ts não passam no tsc do
// projeto, e sem extensão não correm no node --test).

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type CampoLike = any;

export type Epoca = "verao" | "natal" | "pascoa" | "carnaval";
export const EPOCAS: Epoca[] = ["verao", "natal", "pascoa", "carnaval"];

export const FAIXAS_IDADE = ["3-6", "7-12", "13-18"] as const;
export type FaixaIdade = (typeof FAIXAS_IDADE)[number];

/** Tetos de preço máximo (€); 0 = sem limite. */
export const TETOS_PRECO = [100, 200, 300, 500, 750, 1000] as const;

export interface FiltrosMapa {
  q: string;
  categoria: string; // rótulo canónico PT ("" = todas)
  pais: string; // nome canónico PT ("" = todos)
  distrito: string; // "" = todos
  idade: string; // faixa "3-6" | "7-12" | "13-18" | ""
  epoca: string; // Epoca | ""
  precoMax: number; // 0 = sem limite
}

export const FILTROS_VAZIOS: FiltrosMapa = {
  q: "",
  categoria: "",
  pais: "",
  distrito: "",
  idade: "",
  epoca: "",
  precoMax: 0,
};

export function temFiltrosAtivos(f: FiltrosMapa): boolean {
  return Boolean(
    f.q.trim() || f.categoria || f.pais || f.distrito || f.idade || f.epoca || f.precoMax > 0
  );
}

/** Matchers reais: lib/campos (categoria/país/idade) + lib/preco (preço). */
export interface MatchersMapa {
  categoriaCorresponde: (campo: CampoLike, filtro: string) => boolean;
  paisCorresponde: (campo: CampoLike, filtro: string) => boolean;
  idadeCorresponde: (campo: CampoLike, filtro: string) => boolean;
  /** Preço mínimo apresentável; 0 = sem preço conhecido. */
  precoMinimo: (campo: CampoLike) => number;
}

export function normalizarTextoMapa(str: unknown): string {
  return String(str ?? "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();
}

function textoSazonal(campo: CampoLike): string {
  return normalizarTextoMapa(
    [
      campo?.nome, campo?.nome_en, campo?.descricao, campo?.descricao_en,
      campo?.categoria, campo?.categoria_en, campo?.datas,
    ]
      .filter(Boolean)
      .join(" ")
  );
}

/** Datas ISO (AAAA-MM-DD) em calendário/pacotes — só as que os dados trazem. */
export function datasDoCampoMapa(campo: CampoLike): string[] {
  const texto =
    JSON.stringify(campo?.calendario_funcionamento ?? "") +
    JSON.stringify(campo?.pacotes ?? "");
  return texto.match(/\d{4}-\d{2}-\d{2}/g) ?? [];
}

/**
 * Épocas com sinal explícito nos dados (nunca inventadas):
 * - texto: verão/summer, natal/christmas, páscoa/easter, carnaval/carnival
 *   em nome/descrição/categoria/datas;
 * - calendário/pacotes: datas em jun–set => verão; 20 dez–6 jan => natal.
 * Páscoa e Carnaval são móveis: sem campo de época na BD, só o texto os
 * identifica (março/abril ou fevereiro, sozinhos, não chegam).
 */
export function epocasExplicitas(campo: CampoLike): Set<Epoca> {
  const epocas = new Set<Epoca>();
  const texto = textoSazonal(campo);
  if (/\b(verao|summer)\b/.test(texto)) epocas.add("verao");
  if (/\b(natal|christmas|xmas)\b/.test(texto)) epocas.add("natal");
  if (/\b(pascoa|easter)\b/.test(texto)) epocas.add("pascoa");
  if (/\b(carnaval|carnival)\b/.test(texto)) epocas.add("carnaval");
  for (const iso of datasDoCampoMapa(campo)) {
    const mes = Number(iso.slice(5, 7));
    const dia = Number(iso.slice(8, 10));
    if (mes >= 6 && mes <= 9) epocas.add("verao");
    if ((mes === 12 && dia >= 20) || (mes === 1 && dia <= 6)) epocas.add("natal");
  }
  return epocas;
}

/**
 * Casa com o filtro de época. Natal/Páscoa/Carnaval exigem sinal explícito.
 * Verão segue a convenção já usada em /pesquisa: é a época por defeito dos
 * campos de férias, por isso inclui campos sem sinal de outra época
 * exclusiva (ex.: um campo só de Natal não entra em Verão).
 */
export function epocaCorresponde(campo: CampoLike, epoca: string): boolean {
  if (!epoca) return true;
  const explicitas = epocasExplicitas(campo);
  if (epoca === "verao") {
    if (explicitas.has("verao")) return true;
    return explicitas.size === 0;
  }
  return explicitas.has(epoca as Epoca);
}

export function distritoDoCampo(campo: CampoLike): string {
  return String(campo?.Distrito || campo?.distrito || "").trim();
}

function textoPesquisa(campo: CampoLike): string {
  return normalizarTextoMapa(
    [
      campo?.nome, campo?.nome_en, campo?.local, distritoDoCampo(campo),
      campo?.pais, campo?.pais_en, campo?.categoria, campo?.categoria_en,
      campo?.descricao,
    ]
      .filter(Boolean)
      .join(" ")
  );
}

export function filtrarCamposMapa<T extends CampoLike>(
  campos: T[],
  filtros: FiltrosMapa,
  matchers: MatchersMapa
): T[] {
  const q = normalizarTextoMapa(filtros.q);
  return campos.filter((c) => {
    if (q && !textoPesquisa(c).includes(q)) return false;
    if (filtros.categoria && !matchers.categoriaCorresponde(c, filtros.categoria)) return false;
    if (filtros.pais && !matchers.paisCorresponde(c, filtros.pais)) return false;
    if (
      filtros.distrito &&
      normalizarTextoMapa(distritoDoCampo(c)) !== normalizarTextoMapa(filtros.distrito)
    ) {
      return false;
    }
    if (filtros.idade && !matchers.idadeCorresponde(c, filtros.idade)) return false;
    if (!epocaCorresponde(c, filtros.epoca)) return false;
    if (filtros.precoMax > 0) {
      const preco = matchers.precoMinimo(c);
      // Sem preço conhecido não se pode garantir "até X€": fica de fora.
      if (!preco || preco > filtros.precoMax) return false;
    }
    return true;
  });
}

/** Distritos presentes nos dados, ordenados (sem duplicar variantes de caixa). */
export function opcoesDistrito(campos: CampoLike[]): string[] {
  const porChave = new Map<string, string>();
  for (const c of campos) {
    const d = distritoDoCampo(c);
    if (d && !porChave.has(normalizarTextoMapa(d))) porChave.set(normalizarTextoMapa(d), d);
  }
  return [...porChave.values()].sort((a, b) => a.localeCompare(b, "pt"));
}

// --- URL query <-> filtros (partilhável; valores inválidos são ignorados) ---

export function filtrosDeQuery(params: URLSearchParams): FiltrosMapa {
  const idade = params.get("idade") || "";
  const epoca = normalizarTextoMapa(params.get("epoca") || "");
  const precoMax = Number(params.get("preco_max")) || 0;
  return {
    q: params.get("q") || "",
    categoria: params.get("categoria") || "",
    pais: params.get("pais") || "",
    distrito: params.get("distrito") || "",
    idade: (FAIXAS_IDADE as readonly string[]).includes(idade) ? idade : "",
    epoca: (EPOCAS as string[]).includes(epoca) ? epoca : "",
    precoMax: precoMax > 0 ? precoMax : 0,
  };
}

export function queryDeFiltros(f: FiltrosMapa): string {
  const params = new URLSearchParams();
  if (f.q.trim()) params.set("q", f.q.trim());
  if (f.categoria) params.set("categoria", f.categoria);
  if (f.pais) params.set("pais", f.pais);
  if (f.distrito) params.set("distrito", f.distrito);
  if (f.idade) params.set("idade", f.idade);
  if (f.epoca) params.set("epoca", f.epoca);
  if (f.precoMax > 0) params.set("preco_max", String(f.precoMax));
  return params.toString();
}

// --- Clustering por grelha (zoom baixo) + coordenadas iguais ---

export interface PontoMapa {
  id: string | number;
  latitude: number;
  longitude: number;
}

export interface GrupoPins<T extends PontoMapa> {
  chave: string;
  latitude: number; // centro (média) do grupo
  longitude: number;
  itens: T[];
}

/**
 * Agrupa pins próximos numa grelha cuja célula encolhe com o zoom.
 * Zoom >= 11: só coordenadas (quase) iguais agrupam, para pins de preço
 * individuais estilo Booking. Determinístico e sem dependências.
 */
export function agruparPins<T extends PontoMapa>(pontos: T[], zoom: number): GrupoPins<T>[] {
  // Limiares alinhados com o enquadramento inicial PT/ES/FR (~5,75–6,25
  // em desktop, ~4,9 em telemóvel): nesse zoom os pins portugueses já
  // se separam por cidade em vez de caírem num único cluster.
  const celula =
    zoom < 4.5 ? 2.5 : zoom < 5.75 ? 1.2 : zoom < 8 ? 0.5 : zoom < 9.5 ? 0.2 : zoom < 11 ? 0.07 : 0.0005;
  const grupos = new Map<string, T[]>();
  for (const p of pontos) {
    const chave = `${Math.floor(p.latitude / celula)}:${Math.floor(p.longitude / celula)}`;
    const lista = grupos.get(chave);
    if (lista) lista.push(p);
    else grupos.set(chave, [p]);
  }
  return [...grupos.entries()].map(([chave, itens]) => ({
    chave,
    latitude: itens.reduce((s, i) => s + i.latitude, 0) / itens.length,
    longitude: itens.reduce((s, i) => s + i.longitude, 0) / itens.length,
    itens,
  }));
}

/** Coordenadas utilizáveis (exclui null/0/NaN e fora de gama). */
export function coordenadasValidas(campo: CampoLike): { lat: number; lng: number } | null {
  if (campo?.latitude == null || campo?.longitude == null) return null;
  if (campo.latitude === "" || campo.longitude === "") return null;
  const lat = Number(campo.latitude);
  const lng = Number(campo.longitude);
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return null;
  if (lat === 0 || lng === 0) return null;
  if (lat < -90 || lat > 90 || lng < -180 || lng > 180) return null;
  return { lat, lng };
}

// --- Coordenadas aproximadas (fallback) + enquadramento inicial ---

// Centroides de cidades/distritos/países frequentes. Usados SÓ quando o
// campo ativo não tem latitude/longitude na BD, para não desaparecer do
// mapa; o pin fica na cidade/localidade indicada no próprio campo.
const CENTROIDES: Array<[RegExp, number, number]> = [
  [/alges|miraflores|oeiras|carcavelos|cascais|lisboa/i, 38.7223, -9.1393],
  [/porto|matosinhos|gaia/i, 41.1579, -8.6291],
  [/braga/i, 41.5454, -8.4265],
  [/coimbra/i, 40.2033, -8.4103],
  [/faro|algarve|albufeira|lagos/i, 37.0194, -7.9322],
  [/aveiro/i, 40.6405, -8.6538],
  [/setubal|sesimbra|caparica|almada/i, 38.5244, -8.8882],
  [/barcelona/i, 41.3874, 2.1686],
  [/madri|madrid/i, 40.4168, -3.7038],
  [/tarragona/i, 41.1189, 1.2445],
  [/alicante/i, 38.3452, -0.4815],
  [/valencia/i, 39.4699, -0.3763],
  [/londres|london/i, 51.5074, -0.1278],
  [/cambridge/i, 52.2053, 0.1218],
  [/liverpool/i, 53.4084, -2.9916],
  [/edimburgo|edinburgh/i, 55.9533, -3.1883],
  [/milao|milan/i, 45.4642, 9.19],
  [/verona/i, 45.4384, 10.9916],
  [/florenca|florence/i, 43.7696, 11.2558],
  [/larnaca|larnaca|limassol|troodos|chipre|cyprus/i, 34.9229, 33.6233],
  [/malta|valeta|valletta/i, 35.8989, 14.5146],
  [/cidade do cabo|cape town/i, -33.9249, 18.4241],
  [/paris/i, 48.8566, 2.3522],
  [/berlim|berlin/i, 52.52, 13.405],
  [/munique|munich/i, 48.1351, 11.582],
  [/zurique|zurich/i, 47.3769, 8.5417],
  [/marrocos|morocco|agadir|marraquexe|marrakech/i, 31.6295, -7.9811],
];

const CENTROIDE_PAIS: Record<string, [number, number]> = {
  portugal: [39.6, -8.5],
  espanha: [40.2, -3.6],
  spain: [40.2, -3.6],
  "reino unido": [54.0, -2.5],
  "united kingdom": [54.0, -2.5],
  italia: [42.8, 12.8],
  italy: [42.8, 12.8],
  chipre: [35.1, 33.4],
  cyprus: [35.1, 33.4],
  malta: [35.9, 14.45],
  franca: [46.6, 2.5],
  france: [46.6, 2.5],
  alemanha: [51.1, 10.4],
  germany: [51.1, 10.4],
  suica: [46.8, 8.2],
  switzerland: [46.8, 8.2],
  marrocos: [31.8, -6.0],
  morocco: [31.8, -6.0],
  "africa do sul": [-29.0, 25.0],
  "south africa": [-29.0, 25.0],
};

/** Coordenadas reais ou, em falta, centroide aproximado do local/país. */
export function coordenadasDoCampo(
  campo: CampoLike
): { lat: number; lng: number; aproximada: boolean } | null {
  const pais = normalizarTextoMapa(campo?.pais || campo?.Pais || campo?.pais_en);
  if (pais === "online") return null; // programa online não tem pin físico
  const reais = coordenadasValidas(campo);
  if (reais) return { ...reais, aproximada: false };
  // Local primeiro (mais específico), depois distrito/nome.
  for (const parte of [campo?.local, campo?.local_en, campo?.Distrito, campo?.nome]) {
    const texto = normalizarTextoMapa(parte);
    if (!texto) continue;
    for (const [re, lat, lng] of CENTROIDES) {
      if (re.test(texto)) return { lat, lng, aproximada: true };
    }
  }
  const doPais = CENTROIDE_PAIS[pais];
  if (doPais) return { lat: doPais[0], lng: doPais[1], aproximada: true };
  return null;
}

export interface ContagemMapa {
  total: number;
  noMapa: number; // com pin (coordenadas reais ou aproximadas)
  online: number; // programa online: sem pin por definição
  semPin: number; // restantes sem coordenadas utilizáveis
}

/** Contagem honesta da lista vs. mapa: online não é um pin em falta. */
export function contagemMapa(campos: CampoLike[]): ContagemMapa {
  let noMapa = 0;
  let online = 0;
  for (const c of campos || []) {
    if (normalizarTextoMapa(c?.pais || c?.Pais || c?.pais_en) === "online") online++;
    else if (coordenadasDoCampo(c)) noMapa++;
  }
  const total = (campos || []).length;
  return { total, noMapa, online, semPin: Math.max(0, total - noMapa - online) };
}

/**
 * Texto da contagem. Sem campos fora do mapa mantém o formato simples
 * ("22 campos encontrados"); havendo online/sem pin explica a diferença
 * ("22 campos · 21 no mapa · 1 online").
 */
export function textoContagemMapa(contagem: ContagemMapa, isEn = false): string {
  const { total, noMapa, online, semPin } = contagem;
  if (online === 0 && semPin === 0) {
    if (isEn) return total === 1 ? "1 camp found" : `${total} camps found`;
    return total === 1 ? "1 campo encontrado" : `${total} campos encontrados`;
  }
  const partes = [
    isEn ? (total === 1 ? "1 camp" : `${total} camps`) : total === 1 ? "1 campo" : `${total} campos`,
    isEn ? `${noMapa} on the map` : `${noMapa} no mapa`,
  ];
  if (online > 0) partes.push(`${online} online`);
  if (semPin > 0) partes.push(isEn ? `${semPin} without a pin` : `${semPin} sem pin`);
  return partes.join(" · ");
}

/**
 * Pins a enquadrar na vista inicial: os europeus (maioria da oferta).
 * Sem isto, um pin na África do Sul encolhia a Europa a um canto; com
 * filtro de país, o enquadramento passa a ser o dos resultados.
 */
export function pinsParaEnquadrar<T extends PontoMapa>(pins: T[]): T[] {
  const europeus = pins.filter(
    (p) => p.latitude >= 34 && p.latitude <= 62 && p.longitude >= -13 && p.longitude <= 36
  );
  return europeus.length >= 2 ? europeus : pins;
}
