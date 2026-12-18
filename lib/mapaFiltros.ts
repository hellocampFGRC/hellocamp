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
  const celula =
    zoom < 5 ? 2.5 : zoom < 6.5 ? 1.2 : zoom < 8 ? 0.5 : zoom < 9.5 ? 0.2 : zoom < 11 ? 0.07 : 0.0005;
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
