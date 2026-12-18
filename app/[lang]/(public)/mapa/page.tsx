"use client";

import React, { useEffect, useState, useRef, use, useMemo } from "react";
import Link from "next/link";
import { supabase } from "@/lib/supabase";
import { getCampoUrl } from "@/lib/campoSlug";
import MapaWrapper from "./MapaWrapper";
import { isCampoSoAdultos } from "@/lib/preco";
import { ordenarCampos, rotuloCategoria, categoriaCanonica } from "@/lib/campos";

const PAISES_LABEL_EN: Record<string, string> = {
  portugal: "Portugal",
  espanha: "Spain",
  spain: "Spain",
  "reino unido": "United Kingdom",
  "united kingdom": "United Kingdom",
  uk: "United Kingdom",
  malta: "Malta",
  italia: "Italy",
  italy: "Italy",
  chipre: "Cyprus",
  cyprus: "Cyprus",
  marrocos: "Morocco",
  morocco: "Morocco",
  "africa do sul": "South Africa",
  "áfrica do sul": "South Africa",
  "south africa": "South Africa",
  suica: "Switzerland",
  "suíça": "Switzerland",
  switzerland: "Switzerland",
  online: "Online",
};

function normalizarChavePais(raw?: string | null): string {
  const limpo = (raw || "").trim().toLowerCase();
  if (!limpo) return "portugal";
  if (limpo === "spain" || limpo === "espanha") return "espanha";
  if (
    limpo === "united kingdom" ||
    limpo === "reino unido" ||
    limpo === "uk"
  ) {
    return "reino unido";
  }
  if (limpo === "italy" || limpo === "italia" || limpo === "itália") {
    return "italia";
  }
  if (limpo === "cyprus" || limpo === "chipre") return "chipre";
  if (limpo === "morocco" || limpo === "marrocos") return "marrocos";
  if (
    limpo === "south africa" ||
    limpo === "africa do sul" ||
    limpo === "áfrica do sul"
  ) {
    return "africa do sul";
  }
  return limpo;
}

function formatarNomePais(chave: string, isEn: boolean): string {
  if (isEn) {
    return (
      PAISES_LABEL_EN[chave] ||
      chave.replace(/\b\w/g, (l) => l.toUpperCase())
    );
  }
  if (chave === "reino unido") return "Reino Unido";
  if (chave === "espanha") return "Espanha";
  if (chave === "italia") return "Itália";
  if (chave === "chipre") return "Chipre";
  if (chave === "marrocos") return "Marrocos";
  if (chave === "africa do sul") return "África do Sul";
  return chave.replace(/\b\w/g, (l) => l.toUpperCase());
}

export default function PaginaMapa({
  params,
}: {
  params: Promise<{ lang: string }>;
}) {
  const { lang } = use(params);
  const isEn = lang === "en";

  const [campos, setCampos] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [erro, setErro] = useState(false);
  const [categoriaFiltro, setCategoriaFiltro] = useState("Todas");
  const [paisFiltro, setPaisFiltro] = useState("Todos");
  const [dropCatOpen, setDropCatOpen] = useState(false);
  const [dropPaisOpen, setDropPaisOpen] = useState(false);

  const catRef = useRef<HTMLDivElement>(null);
  const paisRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const closeDrops = (e: MouseEvent) => {
      if (catRef.current && !catRef.current.contains(e.target as Node)) {
        setDropCatOpen(false);
      }
      if (paisRef.current && !paisRef.current.contains(e.target as Node)) {
        setDropPaisOpen(false);
      }
    };
    document.addEventListener("mousedown", closeDrops);
    return () => document.removeEventListener("mousedown", closeDrops);
  }, []);

  useEffect(() => {
    async function fetchCampos() {
      setLoading(true);
      const { data, error } = await supabase
        .from("campos")
        .select("*")
        .eq("ativo", true)
        .order("created_at", { ascending: false });
      setErro(!!error);
      setCampos(ordenarCampos((data || []).filter((c: any) => !isCampoSoAdultos(c))));
      setLoading(false);
    }
    fetchCampos();
  }, []);

  const categorias = useMemo(
    () => [
      "Todas",
      ...Array.from(
        new Set(
          campos
            .map((c) => rotuloCategoria(c, isEn))
            .filter(Boolean)
        )
      ),
    ],
    [campos, isEn]
  );

  const paisesOpcoes = useMemo(() => {
    const chaves = Array.from(
      new Set(campos.map((c) => normalizarChavePais(c.pais || c.Pais)))
    ).sort();
    return ["Todos", ...chaves];
  }, [campos]);

  const camposFiltrados = useMemo(
    () =>
      campos.filter((c) => {
        const catReal = rotuloCategoria(c, isEn);
        if (categoriaFiltro !== "Todas" && catReal !== categoriaFiltro) {
          return false;
        }
        const chavePaisCampo = normalizarChavePais(c.pais || c.Pais);
        if (paisFiltro !== "Todos" && chavePaisCampo !== paisFiltro) {
          return false;
        }
        return true;
      }),
    [campos, categoriaFiltro, paisFiltro, isEn]
  );

  const hasActiveFilter =
    categoriaFiltro !== "Todas" || paisFiltro !== "Todos";

  const baseUrl = "https://www.hellocamp.pt";
  const pageUrl = `${baseUrl}/${lang}/mapa`;
  const seoTitle = isEn
    ? "Interactive Map of Holiday & Summer Camps | HelloCamp"
    : "Mapa Interativo de Campos de Férias em Portugal e no Estrangeiro | HelloCamp";
  const seoDescription = isEn
    ? "Explore holiday camps, surf camps, and youth programs across Portugal, Spain, UK, Malta, Morocco, and South Africa on the interactive HelloCamp map."
    : "Explore campos de férias, surf camps e colónias em Portugal, Espanha, Reino Unido, Malta, Marrocos e África do Sul no mapa interativo HelloCamp.";

  const structuredData = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "BreadcrumbList",
        itemListElement: [
          {
            "@type": "ListItem",
            position: 1,
            name: isEn ? "Home" : "Início",
            item: `${baseUrl}/${lang}`,
          },
          {
            "@type": "ListItem",
            position: 2,
            name: isEn ? "Interactive Map" : "Mapa Interativo",
            item: pageUrl,
          },
        ],
      },
      {
        "@type": "ItemList",
        name: seoTitle,
        numberOfItems: camposFiltrados.length,
        itemListElement: camposFiltrados.slice(0, 20).map((c, idx) => ({
          "@type": "ListItem",
          position: idx + 1,
          name: isEn && c.nome_en ? c.nome_en : c.nome,
          url: `${baseUrl}${getCampoUrl(c, lang)}`,
        })),
      },
    ],
  };

  return (
    <>
      <head>
        <title>{seoTitle}</title>
        <meta name="description" content={seoDescription} />
        <link rel="canonical" href={pageUrl} />
        <link rel="alternate" hrefLang="pt-PT" href={`${baseUrl}/pt/mapa`} />
        <link rel="alternate" hrefLang="en-US" href={`${baseUrl}/en/mapa`} />
        <link rel="alternate" hrefLang="x-default" href={`${baseUrl}/pt/mapa`} />
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(structuredData) }}
        />
      </head>

      <main className="min-h-screen bg-[#F8FAFC] font-sans text-[#0F172A] pb-16 flex flex-col">
        {/* BARRA DE TOPO DO MAPA */}
        <section className="bg-[#2563EB] text-white py-8 px-4 md:px-8 border-b-4 border-[#F59E0B]">
          <div className="max-w-[1400px] mx-auto flex flex-col lg:flex-row lg:items-center justify-between gap-6">
            <div>
              <span className="inline-block bg-[#F59E0B] text-white text-[10px] font-black uppercase tracking-widest px-3 py-1 rounded-md mb-2">
                🗺️ {isEn ? "Geolocation Explorer" : "Exploração Geográfica"}
              </span>
              <h1 className="text-2xl md:text-4xl font-black tracking-tight text-white m-0">
                {isEn
                  ? "Interactive Map of Holiday Camps"
                  : "Mapa Interativo de Campos de Férias"}
              </h1>
            </div>

            {/* FILTROS COM DROPDOWNS 100% CUSTOMIZADOS (CATEGORIA + PAÍS) */}
            <div className="flex flex-wrap items-center gap-3">
              {/* Dropdown Categoria */}
              <div ref={catRef} className="relative w-52">
                <button
                  type="button"
                  onClick={() => setDropCatOpen((p) => !p)}
                  className="w-full bg-white text-[#0F172A] px-4 py-3 rounded-md text-xs font-black uppercase tracking-wider flex items-center justify-between border-0 cursor-pointer shadow-md"
                >
                  <span className="truncate">
                    {categoriaFiltro === "Todas"
                      ? isEn
                        ? "All Categories"
                        : "Todas as Categorias"
                      : categoriaFiltro}
                  </span>
                  <span>▾</span>
                </button>
                {dropCatOpen && (
                  <div className="absolute z-50 left-0 right-0 mt-1.5 bg-white border border-slate-200 rounded-md shadow-2xl max-h-60 overflow-y-auto py-1">
                    {categorias.map((cat) => (
                      <button
                        key={cat}
                        type="button"
                        onClick={() => {
                          setCategoriaFiltro(cat);
                          setDropCatOpen(false);
                        }}
                        className={`w-full text-left px-4 py-2.5 text-xs font-bold flex items-center justify-between cursor-pointer border-0 ${
                          categoriaFiltro === cat
                            ? "bg-[#2563EB] text-white font-black"
                            : "bg-white text-[#0F172A] hover:bg-slate-100"
                        }`}
                      >
                        <span className="truncate">
                          {cat === "Todas"
                            ? isEn
                              ? "All Categories"
                              : "Todas as Categorias"
                            : cat}
                        </span>
                        {categoriaFiltro === cat && <span>✓</span>}
                      </button>
                    ))}
                  </div>
                )}
              </div>

              {/* Dropdown País */}
              <div ref={paisRef} className="relative w-52">
                <button
                  type="button"
                  onClick={() => setDropPaisOpen((p) => !p)}
                  className="w-full bg-white text-[#0F172A] px-4 py-3 rounded-md text-xs font-black uppercase tracking-wider flex items-center justify-between border-0 cursor-pointer shadow-md"
                >
                  <span className="truncate">
                    {paisFiltro === "Todos"
                      ? isEn
                        ? "All Countries"
                        : "Todos os Países"
                      : formatarNomePais(paisFiltro, isEn)}
                  </span>
                  <span>▾</span>
                </button>
                {dropPaisOpen && (
                  <div className="absolute z-50 left-0 right-0 mt-1.5 bg-white border border-slate-200 rounded-md shadow-2xl max-h-60 overflow-y-auto py-1">
                    {paisesOpcoes.map((pKey) => (
                      <button
                        key={pKey}
                        type="button"
                        onClick={() => {
                          setPaisFiltro(pKey);
                          setDropPaisOpen(false);
                        }}
                        className={`w-full text-left px-4 py-2.5 text-xs font-bold flex items-center justify-between cursor-pointer border-0 ${
                          paisFiltro === pKey
                            ? "bg-[#2563EB] text-white font-black"
                            : "bg-white text-[#0F172A] hover:bg-slate-100"
                        }`}
                      >
                        <span className="truncate">
                          {pKey === "Todos"
                            ? isEn
                              ? "All Countries"
                              : "Todos os Países"
                            : formatarNomePais(pKey, isEn)}
                        </span>
                        {paisFiltro === pKey && <span>✓</span>}
                      </button>
                    ))}
                  </div>
                )}
              </div>

              <Link
                href={`/${lang}/pesquisa`}
                className="bg-[#F59E0B] hover:bg-amber-600 text-white px-5 py-3 rounded-md text-xs font-black uppercase tracking-widest no-underline shadow-md"
              >
                {isEn ? "List View →" : "Ver em Lista →"}
              </Link>
            </div>
          </div>
        </section>

        {/* CORPO: LISTA LATERAL + MAPA INTERATIVO */}
        <section className="max-w-[1400px] mx-auto px-4 md:px-8 pt-6 grid grid-cols-1 lg:grid-cols-12 gap-6 flex-1 w-full">
          <div className="lg:col-span-4 space-y-4 max-h-[680px] overflow-y-auto pr-1">
            <div className="bg-white p-4 rounded-md border border-slate-200 flex items-center justify-between shadow-sm">
              <span className="text-xs font-black uppercase tracking-widest text-[#0F172A]">
                {camposFiltrados.length}{" "}
                {isEn ? "Camps on Map" : "Campos no Mapa"}
              </span>
              {hasActiveFilter && (
                <button
                  type="button"
                  onClick={() => {
                    setCategoriaFiltro("Todas");
                    setPaisFiltro("Todos");
                  }}
                  className="bg-[#F43F5E] text-white text-[10px] font-black uppercase tracking-widest px-3 py-1 rounded-md border-0 cursor-pointer shadow-sm"
                >
                  ✕ {isEn ? "Reset" : "Limpar"}
                </button>
              )}
            </div>

            {erro && !loading ? (
              <div className="bg-white p-6 rounded-md border border-rose-200 text-center" role="alert">
                <p className="text-sm font-bold text-[#0F172A] mb-3">{isEn ? "We could not load the camps." : "Não foi possível carregar os campos."}</p>
                <button type="button" onClick={() => window.location.reload()} className="bg-[#2563EB] text-white text-xs font-black uppercase tracking-widest px-5 py-3 rounded-md border-0 cursor-pointer">{isEn ? "Try again" : "Tentar novamente"}</button>
              </div>
            ) : loading ? (
              <div className="space-y-3">
                {[1, 2, 3].map((i) => (
                  <div
                    key={i}
                    className="bg-white p-4 rounded-md h-28 animate-pulse border border-slate-200"
                  />
                ))}
              </div>
            ) : camposFiltrados.length === 0 ? (
              <div className="bg-white p-8 rounded-md text-center border border-slate-200">
                <p className="text-sm font-bold text-slate-500 m-0">
                  {isEn
                    ? "No camps found for this filter."
                    : "Nenhum campo encontrado com estes filtros."}
                </p>
              </div>
            ) : (
              camposFiltrados.map((c) => {
                const nome = isEn && c.nome_en ? c.nome_en : c.nome;
                const paisChave = normalizarChavePais(c.pais || c.Pais);
                const paisNome = formatarNomePais(paisChave, isEn);
                const localCurto = c.Distrito || c.local || paisNome;
                const img = c.imagem?.startsWith("http")
                  ? c.imagem
                  : Array.isArray(c.galeria) &&
                    c.galeria.length > 0 &&
                    c.galeria[0]?.startsWith("http")
                  ? c.galeria[0]
                  : "/og-image.jpg";

                return (
                  <Link
                    key={c.id}
                    href={getCampoUrl(c, lang)}
                    className="flex gap-4 bg-white p-3.5 rounded-md border border-slate-200 hover:border-[#2563EB] shadow-sm transition-all no-underline group"
                  >
                    <img
                      src={img}
                      alt={nome}
                      className="w-24 h-24 rounded-md object-cover flex-shrink-0 bg-slate-100"
                    />
                    <div className="flex flex-col justify-between flex-1 min-w-0">
                      <div>
                        <span className="inline-block bg-[#2563EB] text-white text-[9px] font-black uppercase tracking-widest px-2 py-0.5 rounded-md mb-1">
                          {isEn && c.categoria_en
                            ? c.categoria_en
                            : c.categoria}
                        </span>
                        <h3 className="text-sm font-black text-[#0F172A] group-hover:text-[#2563EB] truncate m-0">
                          {nome}
                        </h3>
                        <p className="text-[11px] font-bold text-slate-400 m-0 mt-0.5 truncate">
                          📍 {localCurto} • {paisNome}
                        </p>
                      </div>
                      <span className="bg-[#F59E0B] text-white text-[10px] font-black uppercase tracking-widest px-3 py-1 rounded-md w-fit shadow-sm">
                        {isEn ? "View Camp →" : "Ver Campo →"}
                      </span>
                    </div>
                  </Link>
                );
              })
            )}
          </div>

          <div className="lg:col-span-8 bg-white rounded-md border-2 border-slate-200 shadow-xl overflow-hidden min-h-[540px] lg:h-[680px] relative">
            <MapaWrapper
              campos={camposFiltrados || []}
              lang={lang}
              hasActiveFilter={hasActiveFilter}
            />
          </div>
        </section>
      </main>
    </>
  );
}