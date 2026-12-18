import React from "react";
import { supabase } from "@/lib/supabase";
import { getCampoUrl } from "@/lib/campoSlug";
import Link from "next/link";
import { Metadata } from "next";
import { getDictionary } from "@/lib/getDictionary";
import BotaoFavorito from "./components/BotaoFavorito";
import { buildMetadata } from "@/lib/seo";
import { precoDoCampo, isCampoSoAdultos, textoIdades, temAvaliacoes } from "@/lib/preco";
import { ordenarCampos, rotuloCategoria, } from "@/lib/campos";
import { Map, Search } from "lucide-react";

export const dynamic = "force-dynamic";

function normalizeStr(str: string | null | undefined): string {
  if (!str) return "";
  return str
    .toString()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ lang: string }>;
}): Promise<Metadata> {
  const { lang } = await params;
  const isEn = lang === "en";
  const ano = new Date().getFullYear();

  return buildMetadata({
    lang,
    path: "",
    title: isEn
      ? `Summer & Holiday Camps ${ano} in Portugal`
      : `Campos de Férias ${ano}: Verão, Natal e Páscoa`,
    description: isEn
      ? "Compare and book summer camps, surf, sports and language programs plus free municipal camps in Portugal, the UK, Spain, Malta and beyond."
      : "Compare e reserve campos de férias e programas gratuitos de autarquias em Portugal e no estrangeiro: verão, Natal, Páscoa, surf e línguas.",
    keywords: isEn
      ? [
          "summer camps portugal",
          "holiday camps europe",
          "kids adventure camps",
          "junior surf camps portugal morocco",
          "english summer camps uk malta",
          "youth holiday programs",
          "swiss adventure summer camps",
        ]
      : [
          "campos de férias",
          "campos de férias portugal",
          "campos de férias de verão",
          "campos de férias de natal",
          "campos de férias da páscoa",
          "colónias de férias",
          "férias escolares crianças e jovens",
          "campos de férias lisboa porto algarve cascais",
          "campos de férias no estrangeiro",
          "campos de férias gratuitos autarquias",
          "atividades para crianças nas férias",
          "campos de férias natureza e aventura",
          "campos de férias surf desporto línguas",
          "férias escolares atividades crianças",
        ],
    ogImageAlt: isEn
      ? "HelloCamp — Holiday Camps in Portugal and Abroad"
      : "HelloCamp — Campos de Férias em Portugal e no Estrangeiro",
  });
}

export default async function HomePage({
  params,
}: {
  params: Promise<{ lang: string }>;
}) {
  const { lang } = await params;
  const isEn = lang === "en";
  await getDictionary(lang as "pt" | "en");

  const todayISO = new Date().toISOString().split("T")[0];

  const [{ data: todosCamposAtivos }, { count: totalInstitucional }] =
    await Promise.all([
      supabase
        .from("campos")
        .select("*")
        .eq("ativo", true)
        .order("created_at", { ascending: false }),
      supabase
        .from("institucional_iniciativas")
        .select("id", { count: "exact", head: true })
        .eq("is_active", true),
    ]);

  const listaAtivos = todosCamposAtivos || [];
  const camposDeFerias = ordenarCampos(listaAtivos.filter((c) => !isCampoSoAdultos(c))).slice(0, 12);
  const qtdAutarquias = totalInstitucional || 0;

  const CATALOGO_DISTRITOS = [
    {
      nome: "Lisboa",
      nome_en: "Lisbon",
      termos: ["lisboa", "cascais", "sintra", "oeiras", "amadora", "alfragide", "estoril", "carcavelos"],
      imagem:
        "https://images.unsplash.com/photo-1585208798174-6cedd86e019a?auto=format&fit=crop&q=80&w=1200",
    },
    {
      nome: "Aveiro",
      nome_en: "Aveiro & Anadia",
      termos: ["aveiro", "anadia", "bairrada", "ilhavo", "espinho"],
      imagem:
        "https://images.unsplash.com/photo-1596464716127-f2a82984de30?auto=format&fit=crop&q=80&w=1200",
    },
    {
      nome: "Porto",
      nome_en: "Porto",
      termos: ["porto", "matosinhos", "gaia", "maia"],
      imagem:
        "https://images.unsplash.com/photo-1555881400-74d7acaacd8b?auto=format&fit=crop&q=80&w=1200",
    },
    {
      nome: "Faro",
      nome_en: "Faro (Algarve)",
      termos: ["faro", "algarve", "lagos", "portimao", "albufeira"],
      imagem:
        "https://images.unsplash.com/photo-1533556019545-21d7b322a46c?auto=format&fit=crop&q=80&w=1200",
    },
    {
      nome: "Setúbal",
      nome_en: "Setúbal & Caparica",
      termos: ["setubal", "caparica", "almada", "sesimbra", "azeitao"],
      imagem:
        "https://images.unsplash.com/photo-1507525428034-b723cf961d3e?auto=format&fit=crop&q=80&w=1200",
    },
    {
      nome: "Leiria",
      nome_en: "Leiria & Alvados",
      termos: ["leiria", "alvados", "porto de mos", "aire e candeeiros", "obidos", "nazare"],
      imagem:
        "https://images.unsplash.com/photo-1526772662000-3f88f10405ff?auto=format&fit=crop&q=80&w=1200",
    },
    {
      nome: "Coimbra",
      nome_en: "Coimbra",
      termos: ["coimbra", "figueira da foz"],
      imagem:
        "https://images.unsplash.com/photo-1563806229-37330eb02d33?auto=format&fit=crop&q=80&w=1200",
    },
    {
      nome: "Braga",
      nome_en: "Braga",
      termos: ["braga", "guimaraes", "geres"],
      imagem:
        "https://images.unsplash.com/photo-1563806229-37330eb02d33?auto=format&fit=crop&q=80&w=1200",
    },
  ];

  const CATALOGO_PAISES = [
    {
      nome: "Portugal",
      nome_en: "Portugal",
      termos: ["portugal", "lisboa", "porto", "aveiro", "anadia", "cascais", "setubal", "algarve", "leiria", "alvados"],
      imagem:
        "https://images.unsplash.com/photo-1555881400-74d7acaacd8b?auto=format&fit=crop&q=80&w=800",
      desc: "Natureza, Aventura, Desporto e Surf",
      desc_en: "Nature, Adventure, Sports and Surf",
    },
    {
      nome: "Espanha",
      nome_en: "Spain",
      termos: ["espanha", "spain", "barcelona", "alicante", "madrid", "lanzarote", "canarias", "famara", "tarragona"],
      imagem:
        "https://images.unsplash.com/photo-1543783207-ec64e4d95325?auto=format&fit=crop&q=80&w=800",
      desc: "Surf Camps, Línguas e Desporto",
      desc_en: "Surf Camps, Languages and Sports",
    },
    {
      nome: "Reino Unido",
      nome_en: "United Kingdom",
      termos: ["reino unido", "united kingdom", "uk", "cambridge", "ely", "londres", "england"],
      imagem:
        "https://images.unsplash.com/photo-1513635269975-59663e0ac1ad?auto=format&fit=crop&q=80&w=800",
      desc: "Imersão em Inglês Nativo",
      desc_en: "Native English Immersion",
    },
    {
      nome: "Malta",
      nome_en: "Malta",
      termos: ["malta"],
      imagem:
        "https://images.unsplash.com/photo-1514222134-b57cbb8ce073?auto=format&fit=crop&q=80&w=800",
      desc: "Cursos de Inglês e Praia no Mediterrâneo",
      desc_en: "English Courses & Mediterranean Sun",
    },
    {
      nome: "Itália",
      nome_en: "Italy",
      termos: ["italia", "italy", "milao", "milan", "verona", "florenca", "florence", "veneza"],
      imagem:
        "https://images.unsplash.com/photo-1515542622106-78bda8ba0e5b?auto=format&fit=crop&q=80&w=800",
      desc: "Cultura, Arte e Inglês Internacional",
      desc_en: "Culture, Art & International English",
    },
    {
      nome: "Marrocos",
      nome_en: "Morocco",
      termos: ["marrocos", "morocco", "agadir", "tamraght", "taghazout"],
      imagem:
        "https://images.unsplash.com/photo-1539020140153-e479b8c22e70?auto=format&fit=crop&q=80&w=800",
      desc: "Junior Surf Camp & Cultura Atlântica",
      desc_en: "Junior Surf Camp & Atlantic Culture",
    },
    {
      nome: "Suíça",
      nome_en: "Switzerland",
      termos: ["suica", "switzerland", "lausanne", "les diablerets", "alpes"],
      imagem:
        "https://images.unsplash.com/photo-1530122037265-a5f1f91d3b99?auto=format&fit=crop&q=80&w=800",
      desc: "Aventura nos Alpes, Escalada & BTT",
      desc_en: "Swiss Alps Adventure, Climbing & MTB",
    },
    {
      nome: "Chipre",
      nome_en: "Cyprus",
      termos: ["chipre", "cyprus"],
      imagem:
        "https://images.unsplash.com/photo-1516483638261-f4dbaf036963?auto=format&fit=crop&q=80&w=800",
      desc: "Inglês no Mediterrâneo",
      desc_en: "English in the Mediterranean",
    },
    {
      nome: "Online",
      nome_en: "Online",
      termos: ["online"],
      imagem:
        "https://images.unsplash.com/photo-1503676260728-1c00da094a0b?auto=format&fit=crop&q=80&w=800",
      desc: "Programas à distância",
      desc_en: "Remote Programs",
    },
    {
      nome: "África do Sul",
      nome_en: "South Africa",
      termos: ["africa do sul", "south africa", "cape town", "cidade do cabo"],
      imagem:
        "https://images.unsplash.com/photo-1580060839134-75a5edca2e99?auto=format&fit=crop&q=80&w=800",
      desc: "Inglês e Aventura Safari",
      desc_en: "English & Safari Adventure",
    },
  ];

  const distritosAtivosCards = CATALOGO_DISTRITOS.filter((dist) =>
    listaAtivos.some((c) => {
      const txt = normalizeStr(`${c.Distrito || ""} ${c.local || ""} ${c.nome || ""}`);
      return dist.termos.some((t) => txt.includes(t));
    })
  );

  const paisesAtivosCards = CATALOGO_PAISES.filter((pais) =>
    listaAtivos.some((c) => {
      const txt = normalizeStr(
        `${c.pais || ""} ${c.Pais || ""} ${c.Distrito || ""} ${c.local || ""} ${c.nome || ""}`
      );
      return pais.termos.some((t) => txt.includes(t));
    })
  );

  const paisesOpcoes =
    paisesAtivosCards.length > 0
      ? paisesAtivosCards.map((p) => ({ valor: p.nome, label: isEn ? p.nome_en : p.nome }))
      : [
          { valor: "Portugal", label: "Portugal" },
          { valor: "Espanha", label: isEn ? "Spain" : "Espanha" },
          { valor: "Reino Unido", label: isEn ? "United Kingdom" : "Reino Unido" },
        ];

  const distritosOpcoes = [
    { valor: "Lisboa", label: isEn ? "Lisbon / Cascais" : "Lisboa / Cascais" },
    { valor: "Aveiro", label: "Aveiro / Anadia" },
    { valor: "Porto", label: "Porto" },
    { valor: "Leiria", label: "Leiria / Alvados" },
    { valor: "Setúbal", label: "Setúbal / Caparica" },
    { valor: "Faro", label: "Faro (Algarve)" },
    { valor: "Coimbra", label: "Coimbra" },
    { valor: "Santarém", label: "Santarém" },
  ];

  const categoriasOpcoes = [
    { valor: "aventura", label: isEn ? "Adventure & Nature" : "Aventura & Natureza" },
    { valor: "desporto", label: isEn ? "Sports" : "Desporto" },
    { valor: "surf", label: isEn ? "Surf & Water Sports" : "Surf & Náutica" },
    { valor: "linguas", label: isEn ? "Languages (English/Spanish)" : "Línguas" },
    { valor: "tecnologia", label: isEn ? "Tech & Science" : "Tecnologia & Ciência" },
    { valor: "artes", label: isEn ? "Arts & Creativity" : "Artes & Criatividade" },
  ];

  const idadesOpcoes = [
    { valor: "3-6", label: isEn ? "3 to 6 years" : "3 a 6 anos" },
    { valor: "7-12", label: isEn ? "7 to 12 years" : "7 a 12 anos" },
    { valor: "13-18", label: isEn ? "13 to 18 years" : "13 a 18 anos" },
    { valor: "15-25", label: isEn ? "Youth (15+ years)" : "Jovens (15+ anos)" },
  ];

  const LINKS_SEO_PROGRAMATICOS = [
    { url: "campos-de-ferias/portugal", pt: "Campos de Férias em Portugal", en: "Holiday Camps in Portugal" },
    { url: "campos-de-ferias/lisboa", pt: "Campos de Férias em Lisboa", en: "Summer Camps in Lisbon" },
    { url: "campos-de-ferias/cascais", pt: "Campos de Férias em Cascais", en: "Summer Camps in Cascais" },
    { url: "campos-de-ferias/porto", pt: "Campos de Férias no Porto", en: "Summer Camps in Porto" },
    { url: "campos-de-ferias/anadia", pt: "Campos de Férias na Anadia", en: "Summer Camps in Anadia" },
    { url: "campos-de-ferias/alvados", pt: "Campos de Férias em Alvados", en: "Holiday Camps in Alvados" },
    { url: "verao/portugal", pt: "Campos de Férias de Verão", en: "Summer Holiday Camps" },
    { url: "natal/portugal", pt: "Campos de Férias de Natal", en: "Christmas Holiday Camps" },
    { url: "pascoa/portugal", pt: "Campos de Férias da Páscoa", en: "Easter Holiday Camps" },
    { url: "aventura/portugal", pt: "Campos de Férias de Aventura", en: "Adventure Camps in Portugal" },
    { url: "linguas/portugal", pt: "Campos de Férias de Línguas", en: "Language Camps" },
    { url: "surf/portugal", pt: "Campos de Férias de Surf", en: "Surf Camps in Portugal" },
    { url: "ingles/reino-unido", pt: "Cursos de Inglês no Reino Unido", en: "English Camps in the UK" },
    { url: "ingles/malta", pt: "Cursos de Inglês em Malta", en: "English Camps in Malta" },
    { url: "campos-de-ferias/espanha", pt: "Campos de Férias em Espanha", en: "Summer Camps in Spain" },
    { url: "campos-de-ferias/africa-do-sul", pt: "Campos de Férias na África do Sul", en: "Safari Camps in South Africa" },
    { url: "institucional", pt: "Campos Gratuitos de Autarquias", en: "Free Municipal Camps" },
    { url: "monitores", pt: "Bolsa Nacional de Monitores", en: "Camp Staff Pool" },
  ];

  const structuredData = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "WebSite",
        name: "HelloCamp",
        url: "https://www.hellocamp.pt",
        potentialAction: {
          "@type": "SearchAction",
          target: `https://www.hellocamp.pt/${lang}/pesquisa?q={search_term_string}`,
          "query-input": "required name=search_term_string",
        },
      },
      {
        "@type": "Organization",
        name: "HelloCamp",
        url: "https://www.hellocamp.pt",
        logo: "https://www.hellocamp.pt/icon.png",
        sameAs: ["https://www.instagram.com/hellocamp.pt"],
      },
      {
        "@type": "ItemList",
        name: isEn ? "Featured Holiday Camps" : "Campos de Férias em Destaque",
        numberOfItems: camposDeFerias.length,
        itemListElement: camposDeFerias.map((c: any, idx: number) => ({
          "@type": "ListItem",
          position: idx + 1,
          url: `https://www.hellocamp.pt${getCampoUrl(c, lang)}`,
          name: isEn && c.nome_en ? c.nome_en : c.nome,
        })),
      },
    ],
  };

  return (
    <main className="min-h-screen bg-[#F8FAFC] font-sans text-[#0F172A] pb-24">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(structuredData) }}
      />

      {/* HERO SECTION */}
      <section className="relative min-h-[82vh] w-full flex flex-col items-center justify-center pt-12 md:pt-16 pb-24 md:pb-32">
        <div className="absolute inset-0 z-0 bg-[#0F172A] overflow-hidden">
          <img
            src="https://images.unsplash.com/photo-1596464716127-f2a82984de30?auto=format&fit=crop&q=80&w=2000"
            alt={
              isEn
                ? "Children and teens enjoying outdoor holiday camp activities"
                : "Crianças e jovens em atividades de campo de férias na natureza"
            }
            className="absolute inset-0 w-full h-full object-cover opacity-50"
            fetchPriority="high"
          />
          <div className="absolute inset-0 bg-gradient-to-b from-[#0F172A]/65 via-transparent to-[#F8FAFC]/20" />
        </div>

        <div className="relative z-10 w-full max-w-6xl mx-auto px-4 md:px-6 flex flex-col items-center mt-6 md:mt-8">
          <div className="text-center mb-8 md:mb-12 w-full">
            <div className="inline-flex items-center gap-2 px-4 py-2 bg-white/10 border border-white/20 rounded-md text-[11px] md:text-xs font-black uppercase tracking-widest text-[#F59E0B] mb-5 backdrop-blur-md shadow-sm">
              <span className="w-2.5 h-2.5 rounded-full bg-[#F59E0B] animate-pulse" />
              {isEn
                ? "All Camps & Youth Programs in One Place"
                : "Todos os Campos e Programas Jovens num Só Lugar"}
            </div>

            <h1 className="text-3xl sm:text-5xl md:text-6xl lg:text-7xl font-black tracking-tight text-white leading-tight drop-shadow-lg">
              {isEn
                ? "Camps that create great stories."
                : "Campos que criam grandes histórias."}
            </h1>
            <p className="mt-4 md:mt-6 text-base md:text-xl font-medium text-slate-200 tracking-wide leading-relaxed max-w-3xl mx-auto drop-shadow-md">
              {isEn
                ? "Private camps in Portugal & abroad, free municipal youth programs, and our national monitor network — all in one platform."
                : "Campos de férias privados em Portugal e no estrangeiro, programas gratuitos de autarquias e associações, e a Bolsa Nacional de Monitores."}
            </p>
          </div>

          {/* CAIXA DE PESQUISA AVANÇADA */}
          <div
            id="pesquisa"
            className="relative w-full bg-white rounded-md shadow-2xl p-5 md:p-10 border border-slate-100 scroll-mt-24"
          >
            <form action={`/${lang}/pesquisa`} method="GET" className="relative pb-2 md:pb-4 mt-1">
              <div className="flex flex-wrap justify-between items-center gap-2 mb-4">
                <span className="text-xs font-black text-[#0F172A] uppercase tracking-widest hidden sm:block">
                  {isEn ? "Find your next adventure" : "Encontra a próxima aventura"}
                </span>

                <Link
                  href={`/${lang}/mapa`}
                  className="inline-flex items-center gap-2 bg-[#F8FAFC] text-[#2563EB] hover:bg-blue-50 px-4 py-2 rounded-md text-xs font-black no-underline transition-colors ml-auto shadow-sm border border-slate-200"
                >
                  <span><Map className="inline-block h-5 w-5 shrink-0" aria-hidden="true" /></span> {isEn ? "Interactive Map" : "Ver no Mapa"}
                </Link>
              </div>

              <div className="mb-5 relative">
                <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none">
                  <span className="text-slate-400 text-lg" aria-hidden="true"><Search className="inline-block h-5 w-5 shrink-0" aria-hidden="true" /></span>
                </div>
                <input
                  type="text"
                  name="q" id="home-q"
                  placeholder={
                    isEn
                      ? "What are you looking for? (e.g. Adventure in Anadia, Surf in Lisbon...)"
                      : "O que procura? (ex: Aventura na Anadia, Quinta da Escola, Surf, Inglês...)"
                  }
                  className="w-full pl-12 pr-4 py-4 rounded-md bg-[#F8FAFC] border border-slate-200 text-[#0F172A] text-base font-bold outline-none focus:bg-white focus:border-[#2563EB] transition-all placeholder:text-slate-500 shadow-sm focus-visible:ring-2 focus-visible:ring-[#2563EB]"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-3.5 md:gap-4 w-full">
                <div className="flex flex-col gap-1.5">
                  <label htmlFor="home-pais" className="text-[10px] font-black text-slate-500 uppercase tracking-wider ml-1">
                    {isEn ? "Country" : "País"}
                  </label>
                  <select
                    name="pais" id="home-pais"
                    className="w-full appearance-none rounded-md bg-[#F8FAFC] px-4 py-3.5 text-slate-700 text-base sm:text-sm font-bold outline-none border border-slate-200 focus:bg-white focus:border-[#2563EB] cursor-pointer transition-all shadow-sm"
                  >
                    <option value="">{isEn ? "All Countries" : "Todos"}</option>
                    {paisesOpcoes.map((p) => (
                      <option key={p.valor} value={p.valor}>
                        {p.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="flex flex-col gap-1.5">
                  <label htmlFor="home-distrito" className="text-[10px] font-black text-slate-500 uppercase tracking-wider ml-1">
                    {isEn ? "District / Region" : "Distrito / Região"}
                  </label>
                  <select
                    name="distrito" id="home-distrito"
                    className="w-full appearance-none rounded-md bg-[#F8FAFC] px-4 py-3.5 text-slate-700 text-base sm:text-sm font-bold outline-none border border-slate-200 focus:bg-white focus:border-[#2563EB] cursor-pointer transition-all shadow-sm"
                  >
                    <option value="">{isEn ? "All Regions" : "Todos os Distritos"}</option>
                    {distritosOpcoes.map((d) => (
                      <option key={d.valor} value={d.valor}>
                        {d.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="flex flex-col gap-1.5">
                  <label htmlFor="home-categoria" className="text-[10px] font-black text-slate-500 uppercase tracking-wider ml-1">
                    {isEn ? "Category" : "Categoria"}
                  </label>
                  <select
                    name="categoria" id="home-categoria"
                    className="w-full appearance-none rounded-md bg-[#F8FAFC] px-4 py-3.5 text-slate-700 text-base sm:text-sm font-bold outline-none border border-slate-200 focus:bg-white focus:border-[#2563EB] cursor-pointer transition-all shadow-sm"
                  >
                    <option value="">{isEn ? "All Categories" : "Todas as Categorias"}</option>
                    {categoriasOpcoes.map((cat) => (
                      <option key={cat.valor} value={cat.valor}>
                        {cat.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="flex flex-col gap-1.5">
                  <label htmlFor="home-idade" className="text-[10px] font-black text-slate-500 uppercase tracking-wider ml-1">
                    {isEn ? "Ages" : "Faixa Etária"}
                  </label>
                  <select
                    name="idade" id="home-idade"
                    className="w-full appearance-none rounded-md bg-[#F8FAFC] px-4 py-3.5 text-slate-700 text-base sm:text-sm font-bold outline-none border border-slate-200 focus:bg-white focus:border-[#2563EB] cursor-pointer transition-all shadow-sm"
                  >
                    <option value="">{isEn ? "All Ages" : "Todas as Idades"}</option>
                    {idadesOpcoes.map((faixa) => (
                      <option key={faixa.valor} value={faixa.valor}>
                        {faixa.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="flex flex-col gap-1.5">
                  <label htmlFor="home-data" className="text-[10px] font-black text-slate-500 uppercase tracking-wider ml-1">
                    {isEn ? "Start Date" : "Data de Início"}
                  </label>
                  <input
                    type="date"
                    name="data" id="home-data"
                    min={todayISO}
                    className="w-full appearance-none rounded-md bg-[#F8FAFC] px-4 py-3 text-slate-700 text-base sm:text-sm font-bold outline-none border border-slate-200 focus:bg-white focus:border-[#2563EB] cursor-pointer transition-all shadow-sm"
                  />
                </div>
              </div>

              <div className="flex justify-center mt-6 md:mt-8 md:absolute md:-bottom-[4rem] md:left-1/2 md:-translate-x-1/2">
                <button
                  type="submit"
                  className="group w-full md:w-64 bg-[#F59E0B] hover:bg-amber-500 rounded-md flex items-center justify-center gap-3 py-4 md:py-5 shadow-xl shadow-amber-500/30 transition-all hover:-translate-y-1 cursor-pointer border-0"
                >
                  <svg
                    className="w-5 h-5 text-white"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="3"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  >
                    <circle cx="11" cy="11" r="8"></circle>
                    <line x1="21" y1="21" x2="16.65" y2="16.65"></line>
                  </svg>
                  <span className="text-white text-xs font-black uppercase tracking-widest">
                    {isEn ? "Search Camps" : "Pesquisar Campos"}
                  </span>
                </button>
              </div>
            </form>
          </div>
        </div>
      </section>

      {/* DESTAQUES B2C (CAMPOS PRIVADOS) */}
      {camposDeFerias.length > 0 && (
        <section className="bg-white py-16 md:py-28 border-t border-slate-200/80">
          <div className="max-w-[1280px] mx-auto px-4 md:px-8">
            <div className="flex flex-col md:flex-row justify-between md:items-end mb-10 md:mb-12 gap-4">
              <div>
                <span className="text-xs font-black text-[#2563EB] uppercase tracking-widest block mb-2">
                  {isEn ? "Handpicked for you" : "Seleção em Destaque"}
                </span>
                <h2 className="text-2xl md:text-4xl font-black text-[#0F172A] tracking-tight m-0">
                  {isEn ? "Featured Holiday Camps" : "Próximos Campos de Férias"}
                </h2>
              </div>
              <Link
                href={`/${lang}/pesquisa`}
                className="text-sm font-black text-[#2563EB] hover:underline flex items-center gap-1 no-underline"
              >
                {isEn ? "View all programs" : "Ver todos os campos"} &rarr;
              </Link>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 md:gap-8">
              {camposDeFerias.map((campo, index) => {
                const campoId = campo.id ?? index + 1;
                const campoHref = getCampoUrl(campo, lang);
                const nomeCampo = isEn && campo.nome_en ? campo.nome_en : campo.nome;
                const catCampo = rotuloCategoria(campo, isEn);
                const localCampo =
                  isEn && campo.local_en
                    ? campo.local_en
                    : campo.Distrito || campo.local || campo.pais || campo.Pais || "Portugal";

                const precoInfo = precoDoCampo(campo, isEn);
                const precoVisivel = precoInfo.preco;
                const idadesCampo = textoIdades(campo, isEn);

                const imgUrl =
                  campo.imagem && campo.imagem.startsWith("http")
                    ? campo.imagem
                    : Array.isArray(campo.galeria) &&
                      campo.galeria.length > 0 &&
                      campo.galeria[0]?.startsWith("http")
                    ? campo.galeria[0]
                    : "/og-image.jpg";

                return (
                  <div
                    key={campoId}
                    className="group flex flex-col bg-white border border-slate-200/80 rounded-md shadow-sm hover:shadow-xl hover:border-[#2563EB] transition-all duration-300 hover:-translate-y-1 overflow-hidden relative"
                  >
                    <Link href={campoHref} className="absolute inset-0 z-10 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[#2563EB] rounded-md">
                      <span className="sr-only">
                        {isEn ? `View ${nomeCampo}` : `Ver ${nomeCampo}`}
                      </span>
                    </Link>

                    <div className="absolute top-4 right-4 z-20">
                      <BotaoFavorito campoId={campoId} />
                    </div>

                    <div className="relative h-56 md:h-60 w-full bg-slate-100 overflow-hidden">
                      <img
                        src={imgUrl}
                        alt={nomeCampo}
                        loading="lazy"
                        className="absolute inset-0 w-full h-full object-cover transition-transform duration-700 group-hover:scale-105"
                      />
                      <div className="absolute top-4 left-4 bg-white/90 backdrop-blur-sm px-3.5 py-1.5 text-[11px] font-black uppercase tracking-widest text-[#0F172A] rounded-md shadow-sm z-0">
                        {catCampo}
                      </div>
                    </div>

                    <div className="flex flex-col p-5 md:p-6 flex-1 pointer-events-none">
                      <div className="flex items-center gap-1.5 text-xs font-bold text-slate-400 uppercase tracking-widest mb-2.5">
                        <span className="truncate"> {localCampo}</span>
                        {idadesCampo && (
                          <span className="shrink-0 normal-case tracking-normal">
                            •  {idadesCampo}
                          </span>
                        )}
                        {temAvaliacoes(campo) && (
                          <span className="shrink-0 normal-case tracking-normal text-amber-600">
                            • ★ {Number(campo.rating_score).toFixed(1)} (
                            {Number(campo.total_reviews)})
                          </span>
                        )}
                      </div>
                      <h3 className="text-lg md:text-xl font-black text-[#0F172A] leading-tight mb-4 line-clamp-2">
                        {nomeCampo}
                      </h3>

                      <div className="mt-auto pt-4 flex items-center justify-between border-t border-slate-100">
                        <div>
                          <p className="text-[10px] font-black uppercase tracking-widest text-slate-400 mb-0.5">
                            {isEn ? "Prices from" : "Desde"}
                          </p>
                          <p className="text-2xl font-black text-[#2563EB] m-0">
                            {precoVisivel > 0
                              ? precoInfo.texto
                              : isEn
                              ? "On Request"
                              : "Sob Consulta"}
                          </p>
                        </div>
                        <span className="bg-[#0F172A] group-hover:bg-[#2563EB] text-white px-4 md:px-5 py-2.5 rounded-md text-xs font-black uppercase tracking-widest transition-colors shadow-sm">
                          {isEn ? "View Dates" : "Ver Detalhes"}
                        </span>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </section>
      )}

      {/* ECOSSISTEMA SOCIAL & JUVENTUDE (AUTARQUIAS + BOLSA DE MONITORES) */}
      <section className="bg-[#F8FAFC] py-16 md:py-20 border-t border-slate-200/80">
        <div className="max-w-[1280px] mx-auto px-4 md:px-8">
          <div className="text-center mb-10 md:mb-12">
            <span className="text-xs font-black text-[#16A34A] uppercase tracking-widest block mb-2">
              {isEn ? "Open Access & Youth Impact" : "Acesso Universal & Empregabilidade Jovem"}
            </span>
            <h2 className="text-2xl md:text-4xl font-black text-[#0F172A] tracking-tight m-0">
              {isEn
                ? "Public Programs & National Monitor Network"
                : "Programas Gratuitos e Oportunidades para Jovens"}
            </h2>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 md:gap-8">
            <div className="bg-white rounded-md border border-slate-200 border-t-4 border-t-[#16A34A] p-6 md:p-8 shadow-sm hover:shadow-lg transition-all flex flex-col justify-between">
              <div>
                <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
                  <span className="inline-block bg-emerald-50 text-[#16A34A] border border-emerald-200 text-[10px] font-black uppercase tracking-widest px-3 py-1 rounded-md">
                    {isEn ? "100% Free Listing" : "Divulgação 100% Gratuita"}
                  </span>
                  {qtdAutarquias > 0 && (
                    <span className="text-xs font-black text-[#16A34A]">
                      {qtdAutarquias} {isEn ? "Active Programs" : "Programas"}
                    </span>
                  )}
                </div>
                <h3 className="text-xl md:text-2xl font-black text-[#0F172A] mb-3">
                  {isEn
                    ? "Municipalities, Parishes & Social Programs"
                    : "Autarquias, Juntas e Programas Sociais"}
                </h3>
                <p className="text-sm text-slate-600 font-medium leading-relaxed mb-6">
                  {isEn
                    ? "Find free and subsidized holiday camps, youth volunteering, and sports programs organized by City Councils, Parishes, and non-profits across Portugal."
                    : "Centralizamos num só portal os campos de férias, voluntariado jovem e programas desportivos gratuitos ou subsidiados de Câmaras Municipais, Juntas de Freguesia e associações sem fins lucrativos."}
                </p>
              </div>
              <div className="flex flex-wrap gap-3">
                <Link
                  href={`/${lang}/institucional`}
                  className="bg-[#16A34A] hover:bg-emerald-700 text-white text-xs font-black uppercase tracking-widest px-6 py-3.5 rounded-md no-underline transition-colors shadow-sm"
                >
                  {isEn ? "Explore Public Programs →" : "Explorar Programas Gratuitos →"}
                </Link>
              </div>
            </div>

            <div className="bg-white rounded-md border border-slate-200 border-t-4 border-t-[#2563EB] p-6 md:p-8 shadow-sm hover:shadow-lg transition-all flex flex-col justify-between">
              <div>
                <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
                  <span className="inline-block bg-blue-50 text-[#2563EB] border border-blue-200 text-[10px] font-black uppercase tracking-widest px-3 py-1 rounded-md">
                    {isEn ? "Ages 16–35 • 0% Commission" : "Jovens 16–35 Anos • 0% Comissão"}
                  </span>
                </div>
                <h3 className="text-xl md:text-2xl font-black text-[#0F172A] mb-3">
                  {isEn
                    ? "National Camp Monitor Talent Pool"
                    : "Bolsa Nacional de Monitores e Coordenadores"}
                </h3>
                <p className="text-sm text-slate-600 font-medium leading-relaxed mb-6">
                  {isEn
                    ? "Looking for seasonal work or your first job in youth animation and sports? Create your free profile and connect directly with private camps, clubs, and municipalities."
                    : "Procuras trabalho sazonal ou a tua primeira experiência em animação juvenil e desporto? Cria o teu perfil gratuito e liga-te diretamente a campos privados, clubes e autarquias em todo o país."}
                </p>
              </div>
              <div className="flex flex-wrap gap-3">
                <Link
                  href={`/${lang}/monitores`}
                  className="bg-[#2563EB] hover:bg-blue-700 text-white text-xs font-black uppercase tracking-widest px-6 py-3.5 rounded-md no-underline transition-colors shadow-sm"
                >
                  {isEn ? "Join Staff Pool →" : "Aceder à Bolsa de Monitores →"}
                </Link>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* NAVEGAÇÃO POR DISTRITOS */}
      {distritosAtivosCards.length > 0 && (
        <section className="bg-white py-16 md:py-20 border-t border-slate-200/80">
          <div className="max-w-[1280px] mx-auto px-4 md:px-8">
            <div className="text-center mb-10 md:mb-12">
              <span className="text-xs font-black text-[#2563EB] uppercase tracking-widest block mb-2">
                {isEn ? "Explore by region" : "Explorar por Região"}
              </span>
              <h2 className="text-2xl md:text-4xl font-black text-[#0F172A] tracking-tight m-0">
                {isEn ? "Discover by District" : "Descubra os Melhores Destinos"}
              </h2>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5 md:gap-6">
              {distritosAtivosCards.map((distrito) => {
                const nomeDistrito = isEn ? distrito.nome_en : distrito.nome;
                return (
                  <Link
                    href={`/${lang}/distrito/${encodeURIComponent(distrito.nome)}`}
                    key={distrito.nome}
                    className="group relative block h-[200px] md:h-[220px] w-full overflow-hidden rounded-md bg-slate-900 shadow-sm hover:shadow-xl transition-all duration-300"
                  >
                    <img
                      src={distrito.imagem}
                      alt={nomeDistrito}
                      loading="lazy"
                      className="absolute inset-0 w-full h-full object-cover transition-transform duration-1000 group-hover:scale-110 opacity-70 group-hover:opacity-90"
                    />
                    <div className="absolute inset-0 flex items-center justify-center p-6 bg-gradient-to-t from-black/60 to-transparent">
                      <h3 className="text-2xl font-black text-white tracking-tight drop-shadow-md text-center">
                        {nomeDistrito}
                      </h3>
                    </div>
                  </Link>
                );
              })}
            </div>
          </div>
        </section>
      )}

      {/* PAÍSES COM CAMPOS ATIVOS */}
      {paisesAtivosCards.length > 0 && (
        <section className="bg-[#F8FAFC] py-16 md:py-20 border-t border-slate-200/80">
          <div className="max-w-[1280px] mx-auto px-4 md:px-8">
            <div className="text-center mb-10 md:mb-12">
              <span className="text-xs font-black text-[#16A34A] uppercase tracking-widest block mb-2">
                {isEn ? "International Programs" : "Programas Nacionais e Internacionais"}
              </span>
              <h2 className="text-2xl md:text-4xl font-black text-[#0F172A] tracking-tight m-0">
                {isEn ? "Discover by Country" : "Descubra por País"}
              </h2>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6 md:gap-8">
              {paisesAtivosCards.map((pais) => {
                const nomePais = isEn ? pais.nome_en : pais.nome;
                return (
                  <Link
                    href={`/${lang}/pesquisa/pais/${encodeURIComponent(pais.nome)}`}
                    key={pais.nome}
                    className="group relative block h-[220px] md:h-[240px] w-full overflow-hidden rounded-md bg-slate-900 shadow-sm hover:shadow-xl transition-all duration-300 hover:-translate-y-1"
                  >
                    <img
                      src={pais.imagem}
                      alt={nomePais}
                      loading="lazy"
                      className="absolute inset-0 w-full h-full object-cover transition-transform duration-1000 group-hover:scale-110 opacity-70 group-hover:opacity-90"
                    />
                    <div className="absolute inset-0 flex flex-col justify-end p-6 md:p-8 bg-gradient-to-t from-black/80 via-black/20 to-transparent">
                      <h3 className="text-2xl font-black text-white tracking-tight">{nomePais}</h3>
                      <p className="mt-1 text-sm font-bold text-[#F59E0B]">
                        {isEn ? pais.desc_en : pais.desc}
                      </p>
                    </div>
                  </Link>
                );
              })}
            </div>
          </div>
        </section>
      )}

      {/* TEXTO DE APOIO SEO + LINKS INTERNOS */}
      <section className="bg-white py-14 md:py-16 border-t border-slate-200/80">
        <div className="max-w-4xl mx-auto px-4 md:px-6 text-slate-600 font-medium leading-relaxed">
          <h2 className="text-2xl md:text-3xl font-black text-[#0F172A] tracking-tight mb-4">
            {isEn
              ? "Holiday camps and activities for children, all in one place"
              : "Campos de férias e atividades para crianças, num só lugar"}
          </h2>
          <p>
            {isEn ? (
              <>
                Compare <Link href={`/${lang}/verao`} className="text-[#2563EB] font-bold">summer camps</Link>,{" "}
                <Link href={`/${lang}/natal`} className="text-[#2563EB] font-bold">Christmas holiday programmes</Link> and{" "}
                <Link href={`/${lang}/pascoa`} className="text-[#2563EB] font-bold">Easter camps</Link> — nature and adventure,
                surf and sport, languages and technology — in Portugal and abroad, with prices, ages and dates upfront.
                Read our <Link href={`/${lang}/blog`} className="text-[#2563EB] font-bold">guides for parents</Link> before booking.
              </>
            ) : (
              <>
                Compare <Link href={`/${lang}/verao`} className="text-[#2563EB] font-bold">campos de férias de verão</Link>,{" "}
                <Link href={`/${lang}/natal`} className="text-[#2563EB] font-bold">programas de Natal</Link> e{" "}
                <Link href={`/${lang}/pascoa`} className="text-[#2563EB] font-bold">campos da Páscoa</Link> — natureza e aventura,
                surf e desporto, línguas e tecnologia — em Portugal e no estrangeiro, com preços, idades e datas claros.
                Antes de reservar, leia os nossos <Link href={`/${lang}/blog`} className="text-[#2563EB] font-bold">guias para pais</Link> e o{" "}
                <Link href={`/${lang}/guia-pais`} className="text-[#2563EB] font-bold">guia de pais</Link>.
              </>
            )}
          </p>
        </div>
      </section>

      {/* BLOCO DE SEO PROGRAMÁTICO */}
      <section className="bg-white py-14 md:py-16 border-t border-slate-200/80">
        <div className="max-w-5xl mx-auto px-4 md:px-6">
          <h2 className="text-xs font-black text-slate-400 uppercase tracking-widest mb-6 text-center">
            {isEn ? "Popular Searches by Location & Season" : "Pesquisas Frequentes de Campos de Férias"}
          </h2>
          <div className="flex flex-wrap justify-center gap-2.5 md:gap-3">
            {LINKS_SEO_PROGRAMATICOS.map((link) => (
              <Link
                key={link.url}
                href={`/${lang}/${link.url}`}
                className="bg-[#F8FAFC] border border-slate-200 hover:border-[#2563EB] text-slate-700 hover:text-[#2563EB] text-xs font-bold px-4 md:px-5 py-2.5 rounded-md transition-colors no-underline"
              >
                {isEn ? link.en : link.pt}
              </Link>
            ))}
          </div>
        </div>
      </section>
    </main>
  );
}