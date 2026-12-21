"use client";

import React, { useEffect, useState, useRef, use, useMemo, useCallback, Suspense } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  Search, SlidersHorizontal, X, MapPin, Users, List, Map as MapIcon, RotateCcw,
} from "lucide-react";
import SelectCustom, { type OpcaoSelect } from "@/app/_components/SelectCustom";
import { supabase } from "@/lib/supabase";
import { getCampoUrl } from "@/lib/campoSlug";
import MapaWrapper from "./MapaWrapper";
import { isCampoSoAdultos, precoDoCampo, textoIdades } from "@/lib/preco";
import PrecoPromo from "../components/PrecoPromo";
import {
  ordenarCampos, rotuloCategoria, categoriaCanonica, paisCanonico,
  categoriaCorresponde, paisCorresponde, idadeCorresponde,
} from "@/lib/campos";
import {
  filtrarCamposMapa, filtrosDeQuery, queryDeFiltros, temFiltrosAtivos,
  opcoesDistrito, coordenadasDoCampo, contagemMapa, textoContagemMapa,
  FAIXAS_IDADE, TETOS_PRECO,
  type FiltrosMapa,
} from "@/lib/mapaFiltros";

// Só colunas necessárias ao mapa/lista/filtros (sem select *).
const COLUNAS =
  'id, nome, nome_en, slug, slug_en, categoria, categoria_en, pais, pais_en, "Distrito", local, descricao, descricao_en, idade, idade_en, idade_min, idade_max, preco, pacotes, calendario_funcionamento, imagem, galeria, latitude, longitude, created_at';

const EPOCA_LABEL: Record<string, { pt: string; en: string }> = {
  verao: { pt: "Verão", en: "Summer" },
  natal: { pt: "Natal", en: "Christmas" },
  pascoa: { pt: "Páscoa", en: "Easter" },
  carnaval: { pt: "Carnaval", en: "Carnival" },
};

function SelectFiltro({
  id, label, value, onChange, options,
}: {
  id: string;
  label: string;
  value: string;
  onChange: (v: string) => void;
  options: OpcaoSelect[];
}) {
  return (
    <div className="min-w-0">
      <label htmlFor={id} className="block text-[10px] font-black uppercase tracking-widest text-slate-500 mb-1">
        {label}
      </label>
      <SelectCustom
        id={id}
        value={value}
        onChange={onChange}
        tamanho="compacto"
        options={options}
        className="h-[42px] w-full bg-white border border-slate-300 rounded-md px-3 py-2.5 text-sm font-bold text-[#0F172A] cursor-pointer focus:outline-none focus:border-[#2563EB] focus:ring-2 focus:ring-[#2563EB]/30"
      />
    </div>
  );
}

function MapaConteudo({ lang }: { lang: string }) {
  const isEn = lang === "en";
  const router = useRouter();
  const searchParams = useSearchParams();

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const [campos, setCampos] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [erro, setErro] = useState(false);
  const [filtros, setFiltros] = useState<FiltrosMapa>(() =>
    filtrosDeQuery(new URLSearchParams(searchParams.toString()))
  );
  const [selecionadoId, setSelecionadoId] = useState<string | number | null>(null);
  const [destacadoId, setDestacadoId] = useState<string | number | null>(null);
  const [vistaMobile, setVistaMobile] = useState<"lista" | "mapa">("mapa");
  const [filtrosAbertos, setFiltrosAbertos] = useState(false);
  const cartoesRef = useRef(new Map<string, HTMLElement>());
  const queryEscrita = useRef<string | null>(null);

  const carregar = useCallback(async () => {
    setLoading(true);
    setErro(false);
    const { data, error } = await supabase
      .from("campos")
      .select(COLUNAS)
      .eq("ativo", true)
      .eq("status_aprovacao", "Aprovado")
      .eq("em_breve", false)
      .order("created_at", { ascending: false });
    if (error) {
      setErro(true);
      setCampos([]);
    } else {
      setCampos(
        ordenarCampos((data || []).filter((c) => !isCampoSoAdultos(c)))
      );
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    // Fetch inicial (sistema externo: Supabase).
    // eslint-disable-next-line react-hooks/set-state-in-effect
    carregar();
  }, [carregar]);

  // Filtros -> URL (partilhável), com debounce para a pesquisa de texto.
  useEffect(() => {
    const query = queryDeFiltros(filtros);
    if (query === searchParams.toString()) return;
    const t = setTimeout(() => {
      queryEscrita.current = query;
      router.replace(query ? `/${lang}/mapa?${query}` : `/${lang}/mapa`, {
        scroll: false,
      });
    }, 350);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [filtros, lang]);

  // URL -> filtros (voltar/avançar do browser, links partilhados).
  useEffect(() => {
    const query = searchParams.toString();
    if (query === queryEscrita.current) return;
    if (query === queryDeFiltros(filtros)) return;
    // Sincronização com a URL (sistema externo: history do browser).
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setFiltros(filtrosDeQuery(new URLSearchParams(query)));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchParams]);

  const atualizar = (patch: Partial<FiltrosMapa>) =>
    setFiltros((f) => ({ ...f, ...patch }));

  const categorias = useMemo(() => {
    const mapa = new Map<string, string>();
    for (const c of campos) {
      const valor = categoriaCanonica(c.categoria);
      if (valor && !mapa.has(valor)) mapa.set(valor, rotuloCategoria(c, isEn));
    }
    return [...mapa.entries()].sort((a, b) => a[1].localeCompare(b[1], isEn ? "en" : "pt"));
  }, [campos, isEn]);

  const paises = useMemo(() => {
    const mapa = new Map<string, string>();
    for (const c of campos) {
      const valor = paisCanonico(c.pais || c.Pais);
      if (valor && !mapa.has(valor)) mapa.set(valor, paisCanonico(c.pais || c.Pais, isEn));
    }
    return [...mapa.entries()].sort((a, b) => a[1].localeCompare(b[1], isEn ? "en" : "pt"));
  }, [campos, isEn]);

  const distritos = useMemo(
    () =>
      opcoesDistrito(
        filtros.pais
          ? campos.filter((c) => paisCanonico(c.pais || c.Pais) === filtros.pais)
          : campos
      ),
    [campos, filtros.pais]
  );

  const camposFiltrados = useMemo(
    () =>
      filtrarCamposMapa(campos, filtros, {
        categoriaCorresponde,
        paisCorresponde,
        idadeCorresponde,
        precoMinimo: (c) => precoDoCampo(c).preco,
      }),
    [campos, filtros]
  );
  const contagem = useMemo(() => contagemMapa(camposFiltrados), [camposFiltrados]);
  const comCoordenadas = contagem.noMapa;
  const filtrosAtivos = temFiltrosAtivos(filtros);
  const ajusteKey = queryDeFiltros(filtros);

  // Pin selecionado no mapa -> cartão visível na lista.
  useEffect(() => {
    if (selecionadoId == null) return;
    cartoesRef.current
      .get(String(selecionadoId))
      ?.scrollIntoView({ block: "nearest", behavior: "smooth" });
  }, [selecionadoId]);

  const baseUrl = "https://www.hellocamp.pt";
  const structuredData = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "BreadcrumbList",
        itemListElement: [
          { "@type": "ListItem", position: 1, name: isEn ? "Home" : "Início", item: `${baseUrl}/${lang}` },
          { "@type": "ListItem", position: 2, name: isEn ? "Camps Map" : "Mapa de Campos", item: `${baseUrl}/${lang}/mapa` },
        ],
      },
      {
        "@type": "ItemList",
        name: isEn ? "Holiday camps on the HelloCamp map" : "Campos de férias no mapa HelloCamp",
        numberOfItems: campos.length,
        itemListElement: campos.slice(0, 20).map((c, idx) => ({
          "@type": "ListItem",
          position: idx + 1,
          name: isEn && c.nome_en ? c.nome_en : c.nome,
          url: `${baseUrl}${getCampoUrl(c, lang)}`,
        })),
      },
    ],
  };

  const t = {
    titulo: isEn ? "Holiday camps map" : "Mapa de campos de férias",
    subtitulo: isEn
      ? "Find camps near you, compare prices and ages, and open each camp for details."
      : "Encontre campos perto de si, compare preços e idades e abra cada campo para ver os detalhes.",
    pesquisa: isEn ? "Search" : "Pesquisa",
    pesquisaPh: isEn ? "Name, place or activity" : "Nome, local ou atividade",
    categoria: isEn ? "Category" : "Categoria",
    // Opção por defeito curta ("Todas"/"Todos"): o label acima de cada
    // filtro já diz Categoria/País/Distrito/Idade/Época e a forma longa
    // ("Todas as categorias") era cortada na largura do filtro.
    todasCategorias: isEn ? "All" : "Todas",
    pais: isEn ? "Country" : "País",
    todosPaises: isEn ? "All" : "Todos",
    distrito: isEn ? "District" : "Distrito",
    todosDistritos: isEn ? "All" : "Todos",
    idade: isEn ? "Age" : "Idade",
    todasIdades: isEn ? "All" : "Todas",
    anos: isEn ? "years" : "anos",
    epoca: isEn ? "Season" : "Época",
    todasEpocas: isEn ? "All" : "Todas",
    precoMax: isEn ? "Max. price" : "Preço máximo",
    semLimite: isEn ? "No limit" : "Sem limite",
    ate: isEn ? "Up to" : "Até",
    limpar: isEn ? "Clear filters" : "Limpar filtros",
    filtros: isEn ? "Filters" : "Filtros",
    lista: isEn ? "List" : "Lista",
    mapa: isEn ? "Map" : "Mapa",
    verCampo: isEn ? "View camp" : "Ver campo",
    desde: isEn ? "From" : "Desde",
    sobConsulta: isEn ? "Price on request" : "Preço sob consulta",
    erro: isEn ? "We could not load the camps." : "Não foi possível carregar os campos.",
    tentar: isEn ? "Try again" : "Tentar novamente",
    vazio: isEn
      ? "No camps match these filters. Try widening the search."
      : "Nenhum campo corresponde a estes filtros. Alargue a pesquisa.",
    verLista: isEn ? "Search in list view" : "Pesquisar em lista",
  };

  return (
    <main className="min-h-screen bg-[#F8FAFC] font-sans text-[#0F172A]">
      {/* JSON-LD no body; title/meta/canonical/hreflang vêm do layout.tsx */}
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(structuredData) }}
      />

      <section className="bg-white border-b border-slate-200">
        <div className="max-w-[1400px] mx-auto px-4 md:px-8 py-6 flex flex-wrap items-end justify-between gap-4">
          <div>
            <h1 className="text-2xl md:text-3xl font-black tracking-tight m-0">{t.titulo}</h1>
            <p className="text-sm font-medium text-slate-500 m-0 mt-1 max-w-xl">{t.subtitulo}</p>
          </div>
          <Link
            href={`/${lang}/pesquisa`}
            className="inline-flex items-center gap-2 bg-white border border-slate-300 text-[#0F172A] hover:border-[#2563EB] hover:text-[#2563EB] px-4 py-2.5 rounded-md text-xs font-black uppercase tracking-widest no-underline"
          >
            <List size={15} aria-hidden />
            {t.verLista}
          </Link>
        </div>

        {/* FILTROS */}
        <div className="max-w-[1400px] mx-auto px-4 md:px-8 pb-5">
          <button
            type="button"
            aria-expanded={filtrosAbertos}
            onClick={() => setFiltrosAbertos((v) => !v)}
            className="md:hidden w-full inline-flex items-center justify-center gap-2 bg-[#2563EB] text-white px-4 py-3 rounded-md text-xs font-black uppercase tracking-widest border-0 cursor-pointer"
          >
            <SlidersHorizontal size={15} aria-hidden />
            {t.filtros}
            {filtrosAtivos && <span className="bg-[#F59E0B] rounded-full w-2 h-2" aria-hidden />}
          </button>

          <div className={`${filtrosAbertos ? "block" : "hidden"} md:block mt-4 md:mt-0`}>
            <div className="grid grid-cols-2 lg:grid-cols-4 xl:grid-cols-8 gap-3 items-end">
              <div className="col-span-2">
                <label htmlFor="mapa-q" className="block text-[10px] font-black uppercase tracking-widest text-slate-500 mb-1">
                  {t.pesquisa}
                </label>
                <div className="relative">
                  <Search size={16} aria-hidden className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                  <input
                    id="mapa-q"
                    type="search"
                    value={filtros.q}
                    onChange={(e) => atualizar({ q: e.target.value })}
                    placeholder={t.pesquisaPh}
                    className="h-[42px] w-full bg-white border border-slate-300 rounded-md pl-9 pr-3 py-2.5 text-sm font-bold text-[#0F172A] focus:outline-none focus:border-[#2563EB] focus:ring-2 focus:ring-[#2563EB]/30"
                  />
                </div>
              </div>

              <SelectFiltro
                id="mapa-categoria" label={t.categoria} value={filtros.categoria}
                onChange={(v) => atualizar({ categoria: v })}
                options={[
                  { value: "", label: t.todasCategorias },
                  ...categorias.map(([valor, rotulo]) => ({ value: valor, label: rotulo })),
                ]}
              />

              <SelectFiltro
                id="mapa-pais"
                label={t.pais}
                value={filtros.pais}
                onChange={(v) => atualizar({ pais: v, distrito: "" })}
                options={[
                  { value: "", label: t.todosPaises },
                  ...paises.map(([valor, rotulo]) => ({ value: valor, label: rotulo })),
                ]}
              />

              <SelectFiltro
                id="mapa-distrito" label={t.distrito} value={filtros.distrito}
                onChange={(v) => atualizar({ distrito: v })}
                options={[
                  { value: "", label: t.todosDistritos },
                  ...distritos.map((d) => ({ value: d, label: d })),
                ]}
              />

              <SelectFiltro
                id="mapa-idade" label={t.idade} value={filtros.idade}
                onChange={(v) => atualizar({ idade: v })}
                options={[
                  { value: "", label: t.todasIdades },
                  ...FAIXAS_IDADE.map((f) => ({
                    value: f,
                    label: `${f.replace("-", "–")} ${t.anos}`,
                  })),
                ]}
              />

              <SelectFiltro
                id="mapa-epoca" label={t.epoca} value={filtros.epoca}
                onChange={(v) => atualizar({ epoca: v })}
                options={[
                  { value: "", label: t.todasEpocas },
                  ...Object.entries(EPOCA_LABEL).map(([valor, rotulo]) => ({
                    value: valor,
                    label: isEn ? rotulo.en : rotulo.pt,
                  })),
                ]}
              />

              <SelectFiltro
                id="mapa-preco"
                label={t.precoMax}
                value={filtros.precoMax ? String(filtros.precoMax) : ""}
                onChange={(v) => atualizar({ precoMax: Number(v) || 0 })}
                options={[
                  { value: "", label: t.semLimite },
                  ...TETOS_PRECO.map((p) => ({
                    value: String(p),
                    label: `${t.ate} ${p}€`,
                  })),
                ]}
              />
            </div>

            <div className="flex flex-wrap items-center gap-3 mt-4" aria-live="polite">
              <p className="text-sm font-black m-0">
                {loading ? "…" : textoContagemMapa(contagem, isEn)}
              </p>
              {filtrosAtivos && (
                <button
                  type="button"
                  onClick={() => {
                    setFiltros({ q: "", categoria: "", pais: "", distrito: "", idade: "", epoca: "", precoMax: 0 });
                    setSelecionadoId(null);
                  }}
                  className="inline-flex items-center gap-1.5 bg-white border border-slate-300 hover:border-rose-500 hover:text-rose-600 text-[#0F172A] px-3 py-1.5 rounded-md text-[11px] font-black uppercase tracking-widest cursor-pointer"
                >
                  <X size={13} aria-hidden />
                  {t.limpar}
                </button>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* TABS MOBILE LISTA/MAPA */}
      <div className="lg:hidden max-w-[1400px] mx-auto px-4 pt-4" role="tablist" aria-label={isEn ? "View" : "Vista"}>
        <div className="grid grid-cols-2 bg-white border border-slate-200 rounded-md p-1">
          {(["lista", "mapa"] as const).map((vista) => (
            <button
              key={vista}
              type="button"
              role="tab"
              aria-selected={vistaMobile === vista}
              onClick={() => setVistaMobile(vista)}
              className={`inline-flex items-center justify-center gap-2 py-2.5 rounded text-xs font-black uppercase tracking-widest border-0 cursor-pointer ${
                vistaMobile === vista ? "bg-[#2563EB] text-white" : "bg-transparent text-slate-500"
              }`}
            >
              {vista === "lista" ? <List size={15} aria-hidden /> : <MapIcon size={15} aria-hidden />}
              {vista === "lista" ? `${t.lista} (${camposFiltrados.length})` : t.mapa}
            </button>
          ))}
        </div>
      </div>

      {/* LISTA + MAPA */}
      <section className="max-w-[1400px] mx-auto px-4 md:px-8 py-5 grid grid-cols-1 lg:grid-cols-[420px_1fr] gap-5 items-start">
        <div
          className={`${vistaMobile === "lista" ? "block" : "hidden"} lg:block space-y-3 lg:max-h-[calc(100vh-40px)] lg:overflow-y-auto lg:pr-1 lg:sticky lg:top-5`}
        >
          {erro && !loading ? (
            <div className="bg-white p-6 rounded-lg border border-rose-200 text-center" role="alert">
              <p className="text-sm font-bold mb-3">{t.erro}</p>
              <button
                type="button"
                onClick={carregar}
                className="inline-flex items-center gap-2 bg-[#2563EB] text-white text-xs font-black uppercase tracking-widest px-5 py-3 rounded-md border-0 cursor-pointer"
              >
                <RotateCcw size={14} aria-hidden />
                {t.tentar}
              </button>
            </div>
          ) : loading ? (
            <div className="space-y-3" aria-busy="true">
              {[1, 2, 3, 4].map((i) => (
                <div key={i} className="bg-white rounded-lg h-32 animate-pulse border border-slate-200" />
              ))}
            </div>
          ) : camposFiltrados.length === 0 ? (
            <div className="bg-white p-8 rounded-lg text-center border border-slate-200">
              <MapPin size={28} aria-hidden className="mx-auto text-slate-300 mb-3" />
              <p className="text-sm font-bold text-slate-500 m-0">{t.vazio}</p>
              {filtrosAtivos && (
                <button
                  type="button"
                  onClick={() => setFiltros({ q: "", categoria: "", pais: "", distrito: "", idade: "", epoca: "", precoMax: 0 })}
                  className="mt-4 bg-[#2563EB] text-white text-xs font-black uppercase tracking-widest px-5 py-3 rounded-md border-0 cursor-pointer"
                >
                  {t.limpar}
                </button>
              )}
            </div>
          ) : (
            camposFiltrados.map((c) => {
              const nome = isEn && c.nome_en ? c.nome_en : c.nome;
              const pais = paisCanonico(c.pais || c.Pais, isEn);
              const local = [c.Distrito || c.local, pais].filter(Boolean).join(" · ");
              const img =
                typeof c.imagem === "string" && c.imagem.startsWith("http")
                  ? c.imagem
                  : Array.isArray(c.galeria) && typeof c.galeria[0] === "string" && c.galeria[0].startsWith("http")
                    ? c.galeria[0]
                    : "/og-image.jpg";
              const preco = precoDoCampo(c, isEn);
              const idades = textoIdades(c, isEn);
              const selecionado = String(c.id) === String(selecionadoId);
              const semPin = !coordenadasDoCampo(c);
              const online = paisCanonico(c.pais || c.Pais) === "Online";

              return (
                <article
                  key={c.id}
                  ref={(el) => {
                    if (el) cartoesRef.current.set(String(c.id), el);
                    else cartoesRef.current.delete(String(c.id));
                  }}
                  onMouseEnter={() => setDestacadoId(c.id)}
                  onMouseLeave={() => setDestacadoId(null)}
                  onClick={() => setSelecionadoId(c.id)}
                  className={`flex gap-3.5 bg-white p-3 rounded-lg border-2 shadow-sm cursor-pointer transition-colors ${
                    selecionado ? "border-[#2563EB]" : "border-slate-200 hover:border-[#2563EB]/60"
                  }`}
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={img} alt={nome} loading="lazy" className="w-24 h-24 md:w-28 md:h-28 rounded-md object-cover flex-shrink-0 bg-slate-100" />
                  <div className="flex flex-col flex-1 min-w-0">
                    <span className="self-start bg-[#EFF6FF] text-[#2563EB] text-[9px] font-black uppercase tracking-widest px-2 py-0.5 rounded-full">
                      {rotuloCategoria(c, isEn)}
                    </span>
                    <h2 className="text-sm font-black leading-snug m-0 mt-1.5 line-clamp-2">{nome}</h2>
                    <p className="text-[11px] font-bold text-slate-500 m-0 mt-1 flex items-center gap-1 truncate">
                      <MapPin size={12} aria-hidden className="flex-shrink-0" />
                      <span className="truncate">{local}</span>
                    </p>
                    {idades && (
                      <p className="text-[11px] font-bold text-slate-500 m-0 mt-0.5 flex items-center gap-1">
                        <Users size={12} aria-hidden className="flex-shrink-0" />
                        {idades}
                      </p>
                    )}
                    <div className="mt-auto pt-2 flex items-end justify-between gap-2">
                      <span className="text-sm font-black">
                        {preco.texto ? (
                          <>
                            <span className="block text-[9px] font-black uppercase tracking-widest text-slate-400">{t.desde}</span>
                            <PrecoPromo info={preco} isEn={isEn} tamanho="sm" corPreco="text-slate-900" />
                          </>
                        ) : (
                          <span className="text-[11px] font-bold text-slate-400">{t.sobConsulta}</span>
                        )}
                      </span>
                      <span className="flex items-center gap-2">
                        {semPin && (
                          <span className="text-[9px] font-black uppercase tracking-widest text-slate-400">
                            {online ? "Online" : isEn ? "No pin" : "Sem pin"}
                          </span>
                        )}
                        <Link
                          href={getCampoUrl(c, lang)}
                          onClick={(e) => e.stopPropagation()}
                          className="bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-[10px] font-black uppercase tracking-widest px-3 py-2 rounded-md no-underline"
                        >
                          {t.verCampo}
                        </Link>
                      </span>
                    </div>
                  </div>
                </article>
              );
            })
          )}
        </div>

        <div
          className={`${vistaMobile === "mapa" ? "block" : "hidden"} lg:block relative bg-white rounded-lg border border-slate-200 shadow-sm overflow-hidden h-[68vh] min-h-[420px] lg:h-[calc(100vh-40px)] lg:sticky lg:top-5`}
        >
          <MapaWrapper
            campos={camposFiltrados}
            lang={lang}
            ajusteKey={ajusteKey}
            selecionadoId={selecionadoId}
            destacadoId={destacadoId}
            onSelecionar={setSelecionadoId}
          />
          {!loading && !erro && comCoordenadas === 0 && (
            <div className="absolute inset-x-4 bottom-4 z-10 bg-white/95 border border-slate-200 rounded-md px-4 py-3 text-center text-sm font-bold text-slate-600 shadow-md">
              {t.vazio}
            </div>
          )}
        </div>
      </section>
    </main>
  );
}

export default function PaginaMapa({
  params,
}: {
  params: Promise<{ lang: string }>;
}) {
  const { lang } = use(params);
  return (
    <Suspense
      fallback={
        <main className="min-h-screen bg-[#F8FAFC] flex items-center justify-center">
          <div className="w-10 h-10 rounded-full border-4 border-slate-200 border-t-[#2563EB] animate-spin" />
        </main>
      }
    >
      <MapaConteudo lang={lang} />
    </Suspense>
  );
}
