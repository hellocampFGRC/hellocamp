"use client";

import React, { useState, useEffect, useRef, use, Suspense } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { supabase } from "@/lib/supabase";
import { getCampoUrl } from "@/lib/campoSlug";
import BotaoFavorito from "../components/BotaoFavorito";
import { precoDoCampo, isCampoSoAdultos, textoIdades, temAvaliacoes } from "@/lib/preco";
import { ordenarComDestaque, destaqueAtivo } from "@/lib/campoFlexivel";
import { ordenarCampos, rotuloCategoria, categoriaCorresponde, paisCorresponde, idadeCorresponde, campoTerminado } from "@/lib/campos";
import { Landmark, Map, Tent } from "lucide-react";

const normalize = (str: string) =>
  (str || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();

function slugify(str: string) {
  return normalize(str)
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}

interface OptionItem {
  value: string;
  label: string;
}

function CustomDropdown({
  label,
  value,
  options,
  onChange,
  placeholder,
}: {
  label: string;
  value: string;
  options: OptionItem[];
  onChange: (val: string) => void;
  placeholder: string;
}) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const selectedLabel =
    options.find((o) => o.value === value)?.label || placeholder;

  return (
    <div ref={ref} className="relative w-full">
      <label className="block text-[10px] font-black uppercase tracking-widest text-slate-400 mb-1">
        {label}
      </label>
      <button
        type="button"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-label={label}
        onClick={() => setOpen((prev) => !prev)}
        className={`w-full bg-[#F8FAFC] border ${
          open ? "border-[#2563EB] bg-white" : "border-slate-200"
        } rounded-md px-3.5 py-3 text-left text-sm font-bold text-[#0F172A] flex items-center justify-between transition-all cursor-pointer shadow-sm hover:border-[#2563EB]`}
      >
        <span className="truncate">{selectedLabel}</span>
        <svg
          className={`w-4 h-4 text-slate-500 transition-transform flex-shrink-0 ml-2 ${
            open ? "rotate-180 text-[#2563EB]" : ""
          }`}
          fill="none"
          viewBox="0 0 24 24"
          stroke="currentColor"
          strokeWidth="2.5"
        >
          <path strokeLinecap="round" strokeLinejoin="round" d="M19 9l-7 7-7-7" />
        </svg>
      </button>

      {open && (
        <div role="listbox" aria-label={label} className="absolute z-50 left-0 right-0 mt-1.5 bg-white border border-slate-200 rounded-md shadow-2xl max-h-64 overflow-y-auto py-1">
          {options.map((opt) => {
            const active = opt.value === value;
            return (
              <button
                key={opt.value}
                type="button"
                role="option"
                aria-selected={active}
                onClick={() => {
                  onChange(opt.value);
                  setOpen(false);
                }}
                className={`w-full text-left px-4 py-2.5 text-xs font-bold flex items-center justify-between cursor-pointer border-0 transition-colors ${
                  active
                    ? "bg-[#2563EB] text-white font-black"
                    : "bg-white text-[#0F172A] hover:bg-slate-100"
                }`}
              >
                <span className="truncate">{opt.label}</span>
                {active && <span></span>}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}

function normalizarCategoriaParam(v: string): string {
  const n = normalize(v);
  if (!n) return "";
  if (["verao", "natal", "pascoa"].includes(n)) return n;
  if (n.includes("lingua") || n.includes("ingles")) return "linguas";
  if (n.includes("aventura")) return "aventura";
  if (n.includes("tecnologia")) return "tecnologia";
  if (n.includes("artes")) return "artes";
  if (n.includes("surf")) return "surf";
  if (n.includes("desporto") || n.includes("futebol")) return "desporto";
  return v;
}

function PesquisaConteudo({ lang }: { lang: string }) {
  const isEn = lang === "en";
  const router = useRouter();
  const searchParams = useSearchParams();

  const [todosCampos, setTodosCampos] = useState<any[]>([]);
  const [todasAutarquias, setTodasAutarquias] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [erro, setErro] = useState(false);

  const [q, setQ] = useState(searchParams.get("q") || "");
  const [pais, setPais] = useState(searchParams.get("pais") || "");
  const [distrito, setDistrito] = useState(searchParams.get("distrito") || "");
  const [categoria, setCategoria] = useState(normalizarCategoriaParam(searchParams.get("categoria") || ""));
  const [idade, setIdade] = useState(searchParams.get("idade") || "");
  const [dataInicio, setDataInicio] = useState(searchParams.get("data") || "");
  const [ordem, setOrdem] = useState(searchParams.get("ordem") || "relevancia");

  useEffect(() => {
    setQ(searchParams.get("q") || "");
    setPais(searchParams.get("pais") || "");
    setDistrito(searchParams.get("distrito") || "");
    setCategoria(normalizarCategoriaParam(searchParams.get("categoria") || ""));
    setIdade(searchParams.get("idade") || "");
    setDataInicio(searchParams.get("data") || "");
    setOrdem(searchParams.get("ordem") || "relevancia");
  }, [searchParams]);

  useEffect(() => {
    async function carregarDados() {
      setLoading(true);
      const [{ data: camposData, error: camposErro }, { data: autarquiasData }] = await Promise.all([
        supabase
          .from("campos")
          .select("*")
          .eq("ativo", true)
          .order("created_at", { ascending: false }),
        supabase
          .from("institucional_iniciativas")
          .select("id, distrito, concelho, titulo")
          .eq("is_active", true),
      ]);

      setErro(!!camposErro);
      setTodosCampos(camposData || []);
      setTodasAutarquias(autarquiasData || []);
      setLoading(false);
    }
    carregarDados();
  }, []);

  const paisesOpcoes: OptionItem[] = [
    { value: "", label: isEn ? "All Countries" : "Todos os Países" },
    { value: "Portugal", label: "Portugal" },
    { value: "Espanha", label: isEn ? "Spain" : "Espanha" },
    { value: "Reino Unido", label: isEn ? "United Kingdom" : "Reino Unido" },
    { value: "Malta", label: "Malta" },
    { value: "Itália", label: isEn ? "Italy" : "Itália" },
    { value: "Chipre", label: isEn ? "Cyprus" : "Chipre" },
    { value: "Marrocos", label: isEn ? "Morocco" : "Marrocos" },
    { value: "Suíça", label: isEn ? "Switzerland" : "Suíça" },
    { value: "África do Sul", label: isEn ? "South Africa" : "África do Sul" },
    { value: "Online", label: "Online" },
  ];

  const distritosOpcoes: OptionItem[] = [
    { value: "", label: isEn ? "All Districts" : "Todos os Distritos" },
    ...[
      "Aveiro",
      "Anadia",
      "Beja",
      "Braga",
      "Bragança",
      "Castelo Branco",
      "Coimbra",
      "Évora",
      "Faro",
      "Guarda",
      "Leiria",
      "Lisboa",
      "Cascais",
      "Portalegre",
      "Porto",
      "Santarém",
      "Setúbal",
      "Viana do Castelo",
      "Vila Real",
      "Viseu",
    ].map((d) => ({ value: d, label: d })),
  ];

  const categoriasOpcoes: OptionItem[] = [
    { value: "", label: isEn ? "All Categories" : "Todas as Categorias" },
    { value: "verao", label: isEn ? "Summer Camps" : "Férias de Verão" },
    { value: "natal", label: isEn ? "Christmas Camps" : "Férias de Natal" },
    { value: "pascoa", label: isEn ? "Easter Camps" : "Férias da Páscoa" },
    { value: "desporto", label: isEn ? "Sports & Football" : "Desporto & Futebol" },
    { value: "surf", label: isEn ? "Surf & Water Sports" : "Surf & Náutica" },
    { value: "aventura", label: isEn ? "Adventure & Nature" : "Aventura & Natureza" },
    { value: "tecnologia", label: isEn ? "Tech & Science" : "Tecnologia & Ciência" },
    { value: "artes", label: isEn ? "Arts & Creativity" : "Artes & Criatividade" },
    { value: "linguas", label: isEn ? "Languages" : "Línguas" },
  ];

  const idadesOpcoes: OptionItem[] = [
    { value: "", label: isEn ? "All Ages" : "Todas as Idades" },
    { value: "3-6", label: isEn ? "3 to 6 years" : "3 a 6 anos" },
    { value: "7-12", label: isEn ? "7 to 12 years" : "7 a 12 anos" },
    { value: "13-18", label: isEn ? "13 to 18 years" : "13 a 18 anos" },
    { value: "15-25", label: isEn ? "Youth (15+ years)" : "Jovens (15+ anos)" },
  ];

  const ordemOpcoes: OptionItem[] = [
    { value: "relevancia", label: isEn ? "Featured" : "Relevância" },
    { value: "preco_asc", label: isEn ? "Price: Low to High" : "Preço: Mais Baixo" },
    { value: "preco_desc", label: isEn ? "Price: High to Low" : "Preço: Mais Alto" },
  ];

  const obterPrecoMinimo = (campo: any) => precoDoCampo(campo, isEn).preco;

  const filtroIdadeAdulta =
    !!idade && parseInt(idade.match(/(\d+)/)?.[1] || "0", 10) >= 18;

  const resultados = todosCampos
    .filter((c: any) => {
      if (!filtroIdadeAdulta && isCampoSoAdultos(c)) return false;
      if (q) {
        const qNorm = normalize(q);
        const texto = normalize(
          `${c.nome || ""} ${c.nome_en || ""} ${c.categoria || ""} ${
            c.pais || ""
          } ${c.Pais || ""} ${c.Distrito || ""} ${c.local || ""} ${
            c.descricao || ""
          }`
        );
        if (!texto.includes(qNorm)) return false;
      }

      if (pais && !paisCorresponde(c, pais)) {
        // fallback: país pode vir só no local/distrito em registos antigos
        const locPais = normalize(`${c.Distrito || ""} ${c.local || ""}`);
        if (!locPais.includes(normalize(pais))) return false;
      }

      if (distrito) {
        const locCampo = normalize(`${c.Distrito || ""} ${c.local || ""}`);
        if (!locCampo.includes(normalize(distrito))) return false;
      }

      if (categoria) {
        const catNorm = normalize(categoria);
        const catCampo = normalize(
          `${c.categoria || ""} ${c.categoria_en || ""} ${c.nome || ""} ${
            c.descricao || ""
          }`
        );
        if (catNorm === "verao") {
          if (catCampo.includes("natal") && !catCampo.includes("verao")) {
            return false;
          }
          return true;
        }
        if (!categoriaCorresponde(c, categoria) && !catCampo.includes(catNorm)) {
          return false;
        }
      }

      if (idade && !idadeCorresponde(c, idade)) return false;

      if (dataInicio) {
        const dataText =
          JSON.stringify(c.pacotes || "") +
          JSON.stringify(c.calendario_funcionamento || "") +
          (c.datas || "");
        if (dataText.length > 5 && !dataText.includes(dataInicio.slice(0, 7))) {
          return false;
        }
      }

      return true;
    })
    .sort((a, b) => {
      if (ordem === "preco_asc" || ordem === "preco_desc") {
        const pa = obterPrecoMinimo(a) || Number.MAX_SAFE_INTEGER;
        const pb = obterPrecoMinimo(b) || Number.MAX_SAFE_INTEGER;
        return ordem === "preco_asc" ? pa - pb : pb - pa;
      }
      return 0;
    });
  const resultadosOrdenados =
    ordem === "relevancia" ? ordenarComDestaque(ordenarCampos(resultados), campoTerminado) : resultados;

  const autarquiasNaZona = distrito
    ? todasAutarquias.filter((a) =>
        normalize(`${a.distrito || ""} ${a.concelho || ""}`).includes(
          normalize(distrito)
        )
      )
    : todasAutarquias;

  const linkAutarquias =
    distrito &&
    autarquiasNaZona.length > 0 &&
    distrito !== "Cascais" &&
    distrito !== "Anadia"
      ? `/${lang}/institucional/distrito/${slugify(distrito)}`
      : `/${lang}/institucional`;

  const limparFiltros = () => {
    setQ("");
    setPais("");
    setDistrito("");
    setCategoria("");
    setIdade("");
    setDataInicio("");
    setOrdem("relevancia");
    router.push(`/${lang}/pesquisa`);
  };

  const temFiltros = q || pais || distrito || categoria || idade || dataInicio;

  const baseUrl = "https://www.hellocamp.pt";
  const pageTitle = pais
    ? isEn
      ? `Holiday & Summer Camps in ${pais} | HelloCamp`
      : `Campos de Férias em ${pais} — Preços e Inscrições | HelloCamp`
    : isEn
    ? "Search Holiday & Summer Camps in Portugal & Abroad | HelloCamp"
    : "Pesquisar Campos de Férias em Portugal e no Estrangeiro | HelloCamp";

  const pageDesc = isEn
    ? "Filter and compare verified summer camps, surf camps, adventure programs, and language courses by country, age group, and dates on HelloCamp."
    : "Filtre e compare campos de férias de verão, Natal, Páscoa, surf, desporto e cursos de línguas por país, distrito, idade e datas na HelloCamp.";

  return (
    <>
      <head>
        <title>{pageTitle}</title>
        <meta name="description" content={pageDesc} />
        <link rel="canonical" href={`${baseUrl}/${lang}/pesquisa`} />
        <link rel="alternate" hrefLang="pt-PT" href={`${baseUrl}/pt/pesquisa`} />
        <link rel="alternate" hrefLang="en-US" href={`${baseUrl}/en/pesquisa`} />
        <link rel="alternate" hrefLang="x-default" href={`${baseUrl}/pt/pesquisa`} />
      </head>

      <main className="min-h-screen bg-[#F8FAFC] font-sans text-[#0F172A] pb-24">
        {/* HEADER DA PESQUISA */}
        <section className="bg-[#2563EB] text-white pt-14 pb-20 px-4 md:px-8 border-b-8 border-[#F59E0B] relative overflow-hidden">
          <div className="absolute -top-20 -right-20 w-80 h-80 bg-[#F59E0B] rounded-full opacity-90 pointer-events-none hidden lg:block" />
          <div className="max-w-[1280px] mx-auto flex flex-col md:flex-row md:items-end justify-between gap-6 relative z-10">
            <div>
              <span className="inline-block bg-[#F59E0B] text-[#0F172A] text-[10px] font-black uppercase tracking-widest px-3.5 py-1.5 rounded-md mb-3">
                {isEn ? "Directory & Booking" : "Diretório Oficial HelloCamp"}
              </span>
              <h1 className="text-3xl md:text-5xl font-black tracking-tight text-white m-0">
                {pais
                  ? isEn
                    ? `Holiday Camps in ${pais}`
                    : `Campos de Férias em ${pais}`
                  : isEn
                  ? "Explore Holiday Camps"
                  : "Explorar Campos de Férias"}
              </h1>
              <p className="text-blue-100 text-sm md:text-base font-medium mt-2 mb-0">
                {isEn
                  ? "Compare verified private programs, dates, and prices in Portugal & abroad."
                  : "Compare programas verificados, datas e preços em Portugal e no estrangeiro num só lugar."}
              </p>
            </div>

            <Link
              href={`/${lang}/mapa`}
              className="bg-[#F59E0B] hover:bg-amber-500 text-[#0F172A] px-6 py-4 rounded-md text-xs font-black uppercase tracking-widest no-underline transition-all shadow-lg flex items-center justify-center gap-2 w-full md:w-fit"
            >
              <span><Map className="inline-block h-5 w-5 shrink-0" aria-hidden="true" /></span>{" "}
              {isEn ? "Open Interactive Map" : "Ver no Mapa Interativo"}
            </Link>
          </div>
        </section>

        {/* BARRA DE FILTROS */}
        <section className="max-w-[1280px] mx-auto px-4 md:px-8 -mt-10 relative z-30 mb-8">
          <div className="bg-white p-5 md:p-6 rounded-md shadow-xl border border-slate-200 space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-12 gap-4">
              <div className="md:col-span-3">
                <label className="block text-[10px] font-black uppercase tracking-widest text-slate-400 mb-1">
                  {isEn ? "Keyword" : "Pesquisa Livre"}
                </label>
                <input
                  type="text"
                  value={q}
                  onChange={(e) => setQ(e.target.value)}
                  placeholder={
                    isEn
                      ? "Surf, Football, Robotics, Anadia..."
                      : "Surf, Futebol, Quinta da Escola, Anadia..."
                  }
                  className="w-full bg-[#F8FAFC] border border-slate-200 rounded-md px-4 py-3 text-base sm:text-sm font-bold text-[#0F172A] outline-none focus:border-[#2563EB] focus:bg-white shadow-sm"
                />
              </div>

              <div className="md:col-span-2">
                <CustomDropdown
                  label={isEn ? "Country" : "País"}
                  value={pais}
                  options={paisesOpcoes}
                  onChange={setPais}
                  placeholder={isEn ? "All Countries" : "Todos os Países"}
                />
              </div>

              <div className="md:col-span-3">
                <CustomDropdown
                  label={isEn ? "District / Location" : "Distrito / Localidade"}
                  value={distrito}
                  options={distritosOpcoes}
                  onChange={setDistrito}
                  placeholder={isEn ? "All Districts" : "Todos os Distritos"}
                />
              </div>

              <div className="md:col-span-2">
                <CustomDropdown
                  label={isEn ? "Category / Season" : "Categoria / Época"}
                  value={categoria}
                  options={categoriasOpcoes}
                  onChange={setCategoria}
                  placeholder={isEn ? "All Categories" : "Todas"}
                />
              </div>

              <div className="md:col-span-2">
                <CustomDropdown
                  label={isEn ? "Age Group" : "Faixa Etária"}
                  value={idade}
                  options={idadesOpcoes}
                  onChange={setIdade}
                  placeholder={isEn ? "All Ages" : "Todas"}
                />
              </div>
            </div>

            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pt-4 border-t border-slate-100">
              <div className="flex flex-wrap items-center gap-3">
                <span className="bg-[#2563EB] text-white text-xs font-black px-3.5 py-1.5 rounded-md">
                  {resultadosOrdenados.length}{" "}
                  {isEn ? "programs found" : "programas encontrados"}
                </span>
                {temFiltros && (
                  <button
                    type="button"
                    onClick={limparFiltros}
                    className="bg-[#F43F5E] hover:bg-rose-600 text-white text-[10px] font-black uppercase tracking-widest px-3.5 py-2 rounded-md border-0 cursor-pointer"
                  >
                    ✕ {isEn ? "Clear Filters" : "Limpar Filtros"}
                  </button>
                )}
              </div>

              <div className="w-full sm:w-60">
                <CustomDropdown
                  label={isEn ? "Sort by" : "Ordenar por"}
                  value={ordem}
                  options={ordemOpcoes}
                  onChange={setOrdem}
                  placeholder={isEn ? "Featured" : "Relevância"}
                />
              </div>
            </div>
          </div>
        </section>

        {/* PONTE PARA AUTARQUIAS E PROGRAMAS SOCIAIS GRATUITOS */}
        {!loading &&
          (!pais || normalize(pais) === "portugal") &&
          autarquiasNaZona.length > 0 && (
            <section className="max-w-[1280px] mx-auto px-4 md:px-8 mb-8">
              <div className="bg-emerald-50 border border-emerald-200 rounded-md p-4 md:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="flex items-start sm:items-center gap-3">
                  <span className="text-2xl shrink-0"><Landmark className="inline-block h-5 w-5 shrink-0" aria-hidden="true" /></span>
                  <div>
                    <p className="text-sm font-black text-[#0F172A] m-0">
                      {distrito
                        ? isEn
                          ? `We also found ${autarquiasNaZona.length} free/municipal programs in ${distrito}`
                          : `Encontrámos também ${autarquiasNaZona.length} programas gratuitos/sociais de Autarquias em ${distrito}`
                        : isEn
                        ? `Also explore ${autarquiasNaZona.length} free/municipal youth programs across Portugal`
                        : `Explore também ${autarquiasNaZona.length} programas gratuitos de Autarquias e Associações em Portugal`}
                    </p>
                    <p className="text-xs text-slate-600 font-medium m-0 mt-0.5">
                      {isEn
                        ? "City Councils, Parishes, and non-profits listed 100% free on HelloCamp."
                        : "Câmaras Municipais, Juntas de Freguesia e associações divulgadas gratuitamente na HelloCamp."}
                    </p>
                  </div>
                </div>
                <Link
                  href={linkAutarquias}
                  className="bg-[#16A34A] hover:bg-emerald-700 text-white text-xs font-black uppercase tracking-widest px-5 py-3 rounded-md no-underline text-center shrink-0 transition-colors"
                >
                  {isEn ? "View Free Programs →" : "Ver Programas Gratuitos →"}
                </Link>
              </div>
            </section>
          )}

        {/* GRELHA DE RESULTADOS */}
        <section className="max-w-[1280px] mx-auto px-4 md:px-8">
          {loading ? (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 md:gap-8" aria-busy="true" aria-label={isEn ? "Loading camps" : "A carregar campos"}>
              {[1, 2, 3, 4, 5, 6].map((n) => (
                <div
                  key={n}
                  className="bg-white rounded-md border border-slate-200 h-96 animate-pulse"
                />
              ))}
            </div>
          ) : erro ? (
            <div className="bg-white rounded-md border border-rose-200 p-10 md:p-12 text-center shadow-sm max-w-xl mx-auto" role="alert">
              <h2 className="text-2xl font-black text-[#0F172A] mb-2">{isEn ? "We could not load the camps" : "Não foi possível carregar os campos"}</h2>
              <p className="text-slate-500 text-sm font-medium mb-6">{isEn ? "Check your connection and try again." : "Verifique a ligação e tente novamente."}</p>
              <button type="button" onClick={() => window.location.reload()} className="bg-[#2563EB] hover:bg-blue-700 text-white font-black uppercase tracking-widest text-xs px-8 py-4 rounded-md border-0 cursor-pointer shadow-sm">{isEn ? "Try again" : "Tentar novamente"}</button>
            </div>
          ) : resultadosOrdenados.length === 0 ? (
            <div className="bg-white rounded-md border border-slate-200 p-10 md:p-12 text-center shadow-sm max-w-xl mx-auto">
              <span className="text-5xl block mb-4"><Tent className="inline-block h-5 w-5 shrink-0" aria-hidden="true" /></span>
              <h2 className="text-2xl font-black text-[#0F172A] mb-2">
                {isEn
                  ? "No camps match your exact filters"
                  : "Nenhum campo encontrado com estes filtros"}
              </h2>
              <p className="text-slate-500 text-sm font-medium mb-6">
                {isEn
                  ? "Try clearing some filters or exploring all active programs."
                  : "Experimente limpar os filtros selecionados para ver todos os programas ativos."}
              </p>
              <button
                type="button"
                onClick={limparFiltros}
                className="bg-[#2563EB] hover:bg-blue-700 text-white font-black uppercase tracking-widest text-xs px-8 py-4 rounded-md border-0 cursor-pointer shadow-sm"
              >
                {isEn ? "Show All Camps" : "Ver Todos os Campos"}
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 md:gap-8">
              {resultadosOrdenados.map((campo: any) => {
                const campoHref = getCampoUrl(campo, lang);
                const nome = isEn && campo.nome_en ? campo.nome_en : campo.nome;
                const cat = rotuloCategoria(campo, isEn);
                const local =
                  isEn && campo.local_en
                    ? campo.local_en
                    : campo.Distrito || campo.local || campo.pais || campo.Pais || "Portugal";
                const precoInfo = precoDoCampo(campo, isEn);
                const preco = precoInfo.preco;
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
                    key={campo.id}
                    className="group flex flex-col bg-white border border-slate-200 rounded-md shadow-sm hover:shadow-xl hover:border-[#2563EB] transition-all duration-300 hover:-translate-y-1 overflow-hidden relative"
                  >
                    <Link href={campoHref} className="absolute inset-0 z-10 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[#2563EB] rounded-md">
                      <span className="sr-only">{isEn ? `View ${nome}` : `Ver ${nome}`}</span>
                    </Link>

                    <div className="absolute top-4 right-4 z-20">
                      <BotaoFavorito campoId={campo.id} />
                    </div>

                    <div className="relative h-56 md:h-60 w-full bg-slate-100 overflow-hidden">
                      <img
                        src={imgUrl}
                        alt={nome}
                        loading="lazy"
                        className="w-full h-full object-cover transition-transform duration-700 group-hover:scale-105"
                      />
                      {destaqueAtivo(campo) && (
                        <span className="absolute bottom-4 left-4 bg-amber-400 text-slate-900 px-3 py-1 text-[10px] font-black uppercase tracking-widest rounded-md shadow-sm">
                          {isEn ? "Featured" : "Destaque"}
                        </span>
                      )}
                      <div className="absolute top-4 left-4 bg-[#2563EB] text-white px-3.5 py-1.5 text-[10px] font-black uppercase tracking-widest rounded-md shadow-sm">
                        {cat}
                      </div>
                      {campoTerminado(campo) && (
                        <div className="absolute bottom-4 left-4 bg-[#0F172A]/90 text-white px-3 py-1.5 text-[10px] font-black uppercase tracking-widest rounded-md shadow-sm">
                          {isEn ? "Edition ended" : "Edição terminada"}
                        </div>
                      )}
                    </div>

                    <div className="flex flex-col p-5 md:p-6 flex-1 pointer-events-none">
                      <div className="flex items-center gap-2 text-xs font-bold text-slate-400 uppercase tracking-widest mb-2 truncate">
                        <span className="truncate"> {local}</span>
                        {idadesCampo && (
                          <span className="shrink-0">•  {idadesCampo}</span>
                        )}
                        {temAvaliacoes(campo) && (
                          <span className="shrink-0 text-amber-600">
                            • ★ {Number(campo.rating_score).toFixed(1)} (
                            {Number(campo.total_reviews)})
                          </span>
                        )}
                      </div>

                      <h3 className="text-lg md:text-xl font-black text-[#0F172A] leading-tight mb-4 line-clamp-2">
                        {nome}
                      </h3>

                      <div className="mt-auto pt-4 flex items-center justify-between border-t border-slate-100">
                        <div>
                          <span className="text-[10px] font-black uppercase tracking-widest text-slate-400 block">
                            {isEn ? "From" : "Desde"}
                          </span>
                          <span className="text-2xl font-black text-[#2563EB]">
                            {preco > 0
                              ? precoInfo.texto
                              : isEn
                              ? "On Request"
                              : "Sob Consulta"}
                          </span>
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
          )}
        </section>
      </main>
    </>
  );
}

export default function PesquisaPage({
  params,
}: {
  params: Promise<{ lang: string }>;
}) {
  const { lang } = use(params);
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-[#F8FAFC] flex items-center justify-center text-xs font-black uppercase tracking-widest text-slate-400">
          {lang === "en" ? "Loading camps…" : "A carregar campos…"}
        </div>
      }
    >
      <PesquisaConteudo lang={lang} />
    </Suspense>
  );
}