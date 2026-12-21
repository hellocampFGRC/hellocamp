import React from "react";
import { supabase } from "@/lib/supabase";
import { getCampoUrl } from "@/lib/campoSlug";
import Link from "next/link";
import { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import BotaoFavorito from "../components/BotaoFavorito";
import { precoDoCampo, textoIdades, temAvaliacoes } from "@/lib/preco";
import PrecoPromo from "../components/PrecoPromo";
import { ordenarCampos, rotuloCategoria, campoTerminado } from "@/lib/campos";
import { filtrarCamposTemporada, TEMPORADAS, type Temporada } from "@/lib/temporadas";
import { ordenarComDestaque } from "@/lib/campoFlexivel";
import { Search } from "lucide-react";
import { camposReais, TEMPORADAS_SEO } from "@/lib/seoProgramatico";

export const dynamic = "force-dynamic";

const MAPA_TEMPORADAS: Record<
  string,
  {
    pt: string;
    en: string;
    descricaoPt: string;
    descricaoEn: string;
    icone: string;
    termosBusca?: string[];
  }
> = {
  verao: {
    pt: "Campos de Férias de Verão",
    en: "Summer Holiday Camps",
    descricaoPt:
      "Campos de férias de verão em Portugal e no estrangeiro: aventura, surf e desporto, em regime residencial ou externato. Compare preços e reserve online.",
    descricaoEn:
      "Discover summer camps in Portugal and abroad: adventure, surf and sports, residential or day camp. Compare prices and book online with HelloCamp.",
    icone: "",
  },
  natal: {
    pt: "Campos de Férias de Natal",
    en: "Christmas Holiday Camps",
    descricaoPt:
      "Campos de férias e ateliês de Natal para as pausas escolares: oficinas criativas, desporto e diversão para crianças e jovens. Compare e reserve online.",
    descricaoEn:
      "Christmas holiday camps and creative workshops for the school winter break, for children and teens. Compare prices and book online with HelloCamp.",
    icone: "",
  },
  pascoa: {
    pt: "Campos de Férias da Páscoa",
    en: "Easter Holiday Camps",
    descricaoPt:
      "Campos de férias da Páscoa para crianças e jovens: desporto, ciência e artes na interrupção letiva. Compare preços, datas e reserve online.",
    descricaoEn:
      "Easter holiday camps for children and teenagers: sports, science and arts during the spring school break. Compare prices and book online.",
    icone: "",
  },
  carnaval: {
    pt: "Campos de Férias de Carnaval",
    en: "Carnival Holiday Camps",
    descricaoPt:
      "Campos de férias de Carnaval de curta duração para a pausa escolar: atividades e diversão para crianças e jovens. Compare preços e reserve online.",
    descricaoEn:
      "Short Carnival holiday camps and activities for the school break, for children and teenagers. Compare prices and book online with HelloCamp.",
    icone: "",
  },
  // Hubs de categoria principais (/pt/surf, /pt/futebol, ...): antes
  // davam 404 e só existia /pt/surf/<local>. Com campos reais são a
  // página-hub da categoria; sem oferta real redirecionam (ver página).
  aventura: {
    pt: "Campos de Férias de Aventura e Natureza",
    en: "Adventure & Nature Camps",
    descricaoPt:
      "Campos de férias de aventura e natureza para crianças e jovens: outdoor, escalada e vida ao ar livre. Compare preços, datas e reserve online.",
    descricaoEn:
      "Adventure and nature holiday camps for children and teens: outdoor activities and life in nature. Compare prices and dates and book online.",
    termosBusca: ["aventura", "natureza"],
    icone: "",
  },
  natureza: {
    pt: "Campos de Férias na Natureza",
    en: "Nature & Outdoor Camps",
    descricaoPt:
      "Campos de férias na natureza para crianças e jovens: aventura ao ar livre, floresta e atividades outdoor. Compare preços e reserve online.",
    descricaoEn:
      "Nature and outdoor holiday camps for children and teens: adventure, forest and outdoor activities. Compare prices and book online.",
    termosBusca: ["natureza", "aventura"],
    icone: "",
  },
  linguas: {
    pt: "Campos de Línguas no Estrangeiro",
    en: "Language Camps Abroad",
    descricaoPt:
      "Campos de férias de línguas e cursos no estrangeiro para crianças e jovens: inglês, espanhol e imersão cultural. Compare e reserve online.",
    descricaoEn:
      "Language holiday camps and courses abroad for children and teens: English, Spanish and cultural immersion. Compare prices and book online.",
    termosBusca: ["linguas", "ingles"],
    icone: "",
  },
  ingles: {
    pt: "Campos de Férias de Inglês",
    en: "English Holiday Camps",
    descricaoPt:
      "Campos de férias de inglês para crianças e jovens em Portugal e no estrangeiro, com imersão e atividades. Compare preços e reserve online.",
    descricaoEn:
      "English holiday camps for children and teens in Portugal and abroad, with immersion and activities. Compare prices and book online.",
    termosBusca: ["ingles", "english"],
    icone: "",
  },
  surf: {
    pt: "Campos de Férias de Surf",
    en: "Surf Camps for Kids & Teens",
    descricaoPt:
      "Campos e aulas de surf para crianças e jovens: iniciação e aperfeiçoamento com monitores certificados. Compare preços, praias e reserve online.",
    descricaoEn:
      "Surf camps and lessons for children and teens: beginner to advanced with certified instructors. Compare prices and beaches and book online.",
    termosBusca: ["surf"],
    icone: "",
  },
  desporto: {
    pt: "Campos de Férias Desportivos",
    en: "Multi-Sports Holiday Camps",
    descricaoPt:
      "Campos de férias desportivos para crianças e jovens: futebol, judo e multi-desporto com monitores qualificados. Compare e reserve online.",
    descricaoEn:
      "Multi-sports holiday camps for children and teens: football, judo and more with qualified coaches. Compare prices and book online.",
    termosBusca: ["desporto"],
    icone: "",
  },
  futebol: {
    pt: "Campos de Férias de Futebol",
    en: "Football Camps for Kids & Teens",
    descricaoPt:
      "Campos de férias de futebol para crianças e jovens: treinos, técnica e jogos com treinadores qualificados. Compare preços e reserve online.",
    descricaoEn:
      "Football holiday camps for children and teens: training, technique and matches with qualified coaches. Compare prices and book online.",
    termosBusca: ["futebol", "football"],
    icone: "",
  },
  tecnologia: {
    pt: "Campos de Tecnologia e Robótica",
    en: "Tech, Science & Robotics Camps",
    descricaoPt:
      "Campos de férias de tecnologia, ciência e robótica para crianças e jovens: programação e projetos práticos. Compare preços e reserve online.",
    descricaoEn:
      "Technology, science and robotics holiday camps for children and teens: coding and hands-on projects. Compare prices and book online.",
    termosBusca: ["tecnologia", "robotica"],
    icone: "",
  },
  artes: {
    pt: "Campos de Artes e Criatividade",
    en: "Arts & Creative Holiday Camps",
    descricaoPt:
      "Campos de férias de artes, teatro e criatividade para crianças e jovens: música, dança e oficinas. Compare preços, datas e reserve online.",
    descricaoEn:
      "Arts, theatre and creative holiday camps for children and teens: music, dance and workshops. Compare prices and dates and book online.",
    termosBusca: ["artes", "criatividade"],
    icone: "",
  },
};

// Só estes slugs PT existem (em /pt e /en): temporadas + hubs de
// categoria. Qualquer outro segmento único é 404, não uma landing
// inventada. "campos-de-ferias" é a intenção genérica da pesquisa.
const TEMPORADAS_VALIDAS = new Set([
  ...Object.keys(MAPA_TEMPORADAS),
  "campos-de-ferias",
]);

const REDIRECT_SEM_OFERTA: Record<string, string> = {
  futebol: "/desporto",
  tecnologia: "/pesquisa?categoria=tecnologia",
  artes: "/pesquisa?categoria=artes",
};

function dadosTemporadaOu404(temporada: string) {
  if (!TEMPORADAS_VALIDAS.has(temporada)) notFound();
  return (
    MAPA_TEMPORADAS[temporada] ?? {
      pt: "Campos de Férias",
      en: "Holiday Camps",
      descricaoPt: "Compare e reserve campos de férias na HelloCamp.",
      descricaoEn: "Compare and book holiday camps on HelloCamp.",
      termosBusca: [],
      icone: "",
    }
  );
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ lang: string; categoria: string }>;
}): Promise<Metadata> {
  const { lang, categoria: temporada } = await params;
  const isEn = lang === "en";
  const anoAtual = new Date().getFullYear();

  const tempNorm = temporada;
  const dadosTemp = dadosTemporadaOu404(temporada);

  // Sem sufixo de marca: o template do root layout acrescenta
  // " | HelloCamp" (title final <= 60 chars; description <= 160).
  const metaTitle = isEn
    ? `${dadosTemp.en} (${anoAtual}) | Prices`
    : `${dadosTemp.pt} (${anoAtual}) | Preços`;

  const metaDesc = isEn ? dadosTemp.descricaoEn : dadosTemp.descricaoPt;

  // Natureza é alias de aventura (mesmos campos): uma só URL canónica.
  const slugCanonico = tempNorm === "natureza" ? "aventura" : tempNorm;

  // Hub/temporada só indexa com pelo menos 1 campo real; sem oferta a
  // página redireciona (categorias) ou mostra sugestões noindex.
  // Se a DB falhar, não noindexar em massa.
  let indexable = tempNorm !== "campos-de-ferias";
  if (indexable) {
    const { data, error } = await supabase
      .from("campos")
      .select(
        'nome, nome_en, categoria, categoria_en, "Distrito", local, local_en, pais, pais_en, idade, idade_min, descricao, pacotes, calendario_funcionamento'
      )
      .eq("ativo", true);
    if (!error) indexable = camposReais(data || [], slugCanonico).length >= 1;
  }

  return {
    title: metaTitle,
    description: metaDesc,
    robots: { index: indexable, follow: true },
    alternates: {
      canonical: `https://www.hellocamp.pt/${lang}/${slugCanonico}`,
      languages: {
        "pt-PT": `https://www.hellocamp.pt/pt/${slugCanonico}`,
        "en-US": `https://www.hellocamp.pt/en/${slugCanonico}`,
        "x-default": `https://www.hellocamp.pt/pt/${slugCanonico}`,
      },
    },
    openGraph: {
      title: `${metaTitle} | HelloCamp`,
      description: metaDesc,
      url: `https://www.hellocamp.pt/${lang}/${tempNorm}`,
      siteName: "HelloCamp",
      locale: isEn ? "en_US" : "pt_PT",
      type: "website",
      images: [
        {
          url: "https://www.hellocamp.pt/og-image.jpg",
          width: 1200,
          height: 630,
          alt: metaTitle,
        },
      ],
    },
  };
}

export default async function TemporadaPage({
  params,
}: {
  params: Promise<{ lang: string; categoria: string }>;
}) {
  const { lang, categoria: temporada } = await params;
  const isEn = lang === "en";
  const anoAtual = new Date().getFullYear();

  const tempNorm = temporada;
  const dadosTemp = dadosTemporadaOu404(temporada);

  // A intenção genérica "campos de férias" é a pesquisa.
  if (tempNorm === "campos-de-ferias") redirect(`/${lang}/pesquisa`);

  const { data: todosCampos, error: erroCampos } = await supabase
    .from("campos")
    .select("*")
    .eq("ativo", true);

  const listaCampos = todosCampos || [];

  // Temporadas: só programas infantis reais da época (texto/datas da
  // época, sem adultos 16+), sem fallback genérico. Categorias: campos
  // reais da categoria (mesma regra do sitemap).
  const ehTemporada = (TEMPORADAS_SEO as readonly string[]).includes(tempNorm);
  const camposDaTemporada = ehTemporada
    ? filtrarCamposTemporada(listaCampos, tempNorm as Temporada)
    : camposReais(listaCampos, tempNorm);

  // Hub de categoria sem um único campo real: redirect sensato para a
  // categoria-mãe/pesquisa filtrada, em vez de 404 ou página fina.
  // Temporadas mantêm a página (sugestões + noindex). Sem dados da DB
  // não redirecionar: pode ser falha temporária.
  if (!erroCampos && !ehTemporada && camposDaTemporada.length === 0) {
    redirect(`/${lang}${REDIRECT_SEM_OFERTA[tempNorm] ?? "/pesquisa"}`);
  }

  // Destaque ativo primeiro (nunca um terminado), depois completude.
  const camposParaMostrar = ordenarComDestaque(
    ordenarCampos(camposDaTemporada),
    campoTerminado
  );

  const semProgramas = camposParaMostrar.length === 0;

  // Alternativas reais para o estado vazio: outras épocas que têm mesmo
  // programas publicados (com contagem) e artigos reais do blog.
  const outrasTemporadas = semProgramas
    ? TEMPORADAS.filter((t) => t !== tempNorm)
        .map((t) => ({
          slug: t,
          label: isEn ? MAPA_TEMPORADAS[t].en : MAPA_TEMPORADAS[t].pt,
          total: filtrarCamposTemporada(listaCampos, t).length,
        }))
        .filter((t) => t.total > 0)
    : [];

  let artigosBlog: Array<{ slug: string; titulo: string; titulo_en?: string }> = [];
  if (semProgramas) {
    const { data: posts } = await supabase
      .from("blog_posts")
      .select("slug, titulo, titulo_en")
      .eq("publicado", true)
      .order("created_at", { ascending: false })
      .limit(3);
    artigosBlog = posts || [];
  }

  let precoMinimo = 0;
  let precoMinimoTexto = "";
  camposParaMostrar.forEach((c) => {
    const info = precoDoCampo(c, isEn);
    if (info.preco > 0 && (precoMinimo === 0 || info.preco < precoMinimo)) {
      precoMinimo = info.preco;
      precoMinimoTexto = info.texto;
    }
  });

  const faqs = isEn
    ? [
        {
          q: `When do ${dadosTemp.en} take place?`,
          a: `Programs are scheduled according to the school break calendar. You can check exact weekly dates, day camp (externato) or residential options directly on each camp's profile.`,
        },
        {
          q: `What is the average price for ${dadosTemp.en.toLowerCase()}?`,
          a:
            precoMinimo > 0
              ? `Prices on HelloCamp start from ${precoMinimoTexto}, including activities, qualified monitors, and insurance.`
              : `We do not have ${dadosTemp.en.toLowerCase()} published yet, so there are no prices to show for this season. You can browse all available programs in the search.`,
        },
        {
          q: `How does registration work?`,
          a: `You can compare programs, fill out the secure digital medical form, and book online with instant confirmation.`,
        },
      ]
    : [
        {
          q: `Quando se realizam os ${dadosTemp.pt.toLowerCase()}?`,
          a: `Os programas decorrem durante a interrupção letiva correspondente. Pode consultar os turnos semanais exatos, horários de acolhimento e se incluem regime residencial ou de externato diretamente na página de cada campo.`,
        },
        {
          q: `Qual é o preço médio para estes campos de férias?`,
          a:
            precoMinimo > 0
              ? `Os valores na HelloCamp começam desde ${precoMinimoTexto}, variando consoante o programa inclua alojamento e pensão completa ou apenas atividades diárias.`
              : `Ainda não temos ${dadosTemp.pt.toLowerCase()} publicados, por isso não há preços para mostrar nesta época. Pode ver todos os programas disponíveis na pesquisa.`,
        },
        {
          q: `Como posso garantir a vaga para o meu filho?`,
          a: `Basta comparar as opções disponíveis, preencher a Ficha Clínica Digital integrada na reserva e garantir a vaga com pagamento seguro.`,
        },
      ];

  const baseUrl = "https://www.hellocamp.pt";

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
            name: isEn ? dadosTemp.en : dadosTemp.pt,
            item: `${baseUrl}/${lang}/${tempNorm}`,
          },
        ],
      },
      {
        "@type": "ItemList",
        name: isEn ? dadosTemp.en : dadosTemp.pt,
        numberOfItems: camposParaMostrar.length,
        itemListElement: camposParaMostrar.map((c, idx) => ({
          "@type": "ListItem",
          position: idx + 1,
          url: `${baseUrl}${getCampoUrl(c, lang)}`,
          name: isEn && c.nome_en ? c.nome_en : c.nome,
        })),
      },
      {
        "@type": "FAQPage",
        mainEntity: faqs.map((f) => ({
          "@type": "Question",
          name: f.q,
          acceptedAnswer: { "@type": "Answer", text: f.a },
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
      <section className="bg-[#0F172A] text-white pt-16 pb-20 px-4 md:px-8 border-b-8 border-[#F59E0B] relative overflow-hidden">
        <div className="max-w-[1280px] mx-auto relative z-10">
          <nav
            aria-label="Breadcrumb"
            className="flex items-center gap-2 text-xs font-bold text-slate-400 uppercase tracking-widest mb-6"
          >
            <Link href={`/${lang}`} className="hover:text-[#F59E0B] text-slate-300 no-underline">
              {isEn ? "Home" : "Início"}
            </Link>
            <span>/</span>
            <span className="text-[#F59E0B]">{isEn ? dadosTemp.en : dadosTemp.pt}</span>
          </nav>

          <div className="inline-flex items-center gap-2 bg-[#2563EB] text-white text-[11px] font-black uppercase tracking-widest px-3.5 py-1.5 rounded-md mb-4">
            <span>{dadosTemp.icone}</span>
            {ehTemporada ? (isEn ? `Season ${anoAtual}` : `Edição ${anoAtual}`) : isEn ? "Verified programs" : "Programas verificados"}
          </div>

          <h1 className="text-3xl md:text-5xl lg:text-6xl font-black tracking-tight text-white mb-6 leading-[1.1]">
            {isEn ? dadosTemp.en : dadosTemp.pt}
          </h1>

          <p className="text-slate-300 text-base md:text-xl font-medium max-w-3xl leading-relaxed mb-8">
            {isEn ? dadosTemp.descricaoEn : dadosTemp.descricaoPt}
          </p>

          <div className="flex flex-wrap items-center gap-2.5 pt-2">
            {[
              { slug: "verao", label: isEn ? "Summer" : "Verão" },
              { slug: "natal", label: isEn ? "Christmas" : "Natal" },
              { slug: "pascoa", label: isEn ? "Easter" : "Páscoa" },
              { slug: "carnaval", label: isEn ? "Carnival" : "Carnaval" },
              { slug: "aventura", label: isEn ? "Adventure" : "Aventura" },
              { slug: "surf", label: "Surf" },
              { slug: "linguas", label: isEn ? "Languages" : "Línguas" },
              { slug: "ingles", label: isEn ? "English" : "Inglês" },
              { slug: "desporto", label: isEn ? "Sports" : "Desporto" },
            ].map((e) => (
              <Link
                key={e.slug}
                href={`/${lang}/${e.slug}`}
                className={`px-4 py-2 rounded-md text-xs font-black uppercase tracking-wider no-underline transition-all ${
                  tempNorm === e.slug
                    ? "bg-[#F59E0B] text-[#0F172A]"
                    : "bg-white/10 hover:bg-white/20 text-white"
                }`}
              >
                {e.label}
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* LISTAGEM */}
      <section className="max-w-[1280px] mx-auto px-4 md:px-8 py-16">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between mb-8 gap-4">
          <div>
            <span className="text-xs font-black text-[#2563EB] uppercase tracking-widest block mb-1">
              {semProgramas
                ? isEn
                  ? "No programs yet"
                  : "Ainda sem programas"
                : isEn
                  ? "Direct Registration"
                  : "Inscrições Abertas"}
            </span>
            <h2 className="text-2xl md:text-3xl font-black text-[#0F172A] m-0">
              {semProgramas
                ? isEn
                  ? `No ${dadosTemp.en} published yet`
                  : `Ainda sem ${dadosTemp.pt.toLowerCase()} publicados`
                : isEn
                  ? `${camposParaMostrar.length} Program${camposParaMostrar.length === 1 ? "" : "s"} Available`
                  : `${camposParaMostrar.length} Programa${camposParaMostrar.length === 1 ? "" : "s"} Disponíve${camposParaMostrar.length === 1 ? "l" : "is"}`}
            </h2>
          </div>
          <Link
            href={`/${lang}/pesquisa`}
            className="inline-flex items-center gap-2 bg-white border border-slate-200 hover:border-[#2563EB] text-[#0F172A] px-4 py-2.5 rounded-md text-xs font-black uppercase tracking-wider no-underline shadow-sm"
          >
            <span><Search className="inline-block h-5 w-5 shrink-0" aria-hidden="true" /></span> {isEn ? "Advanced Search" : "Pesquisa Avançada"}
          </Link>
        </div>

        {semProgramas ? (
          <div className="bg-white border border-slate-200 rounded-md shadow-sm p-8 md:p-10 max-w-3xl">
            <p className="text-base md:text-lg font-medium text-slate-600 leading-relaxed m-0 mb-6">
              {isEn
                ? `We do not have any children's programs for this season published on HelloCamp yet. Rather than showing camps from another season, here are the real alternatives available right now:`
                : `Ainda não temos programas para crianças desta época publicados na HelloCamp. Em vez de mostrarmos campos de outra época, aqui ficam as alternativas reais disponíveis neste momento:`}
            </p>
            <div className="flex flex-wrap gap-3 mb-8">
              <Link
                href={`/${lang}/pesquisa`}
                className="bg-[#2563EB] hover:bg-[#0F172A] text-white px-5 py-3 rounded-md text-xs font-black uppercase tracking-wider no-underline transition-colors"
              >
                {isEn ? "Search all programs" : "Pesquisar todos os programas"}
              </Link>
              {outrasTemporadas.map((t) => (
                <Link
                  key={t.slug}
                  href={`/${lang}/${t.slug}`}
                  className="bg-white border border-slate-200 hover:border-[#2563EB] text-[#0F172A] px-5 py-3 rounded-md text-xs font-black uppercase tracking-wider no-underline transition-colors"
                >
                  {t.label} ({t.total})
                </Link>
              ))}
            </div>
            {artigosBlog.length > 0 && (
              <>
                <h3 className="text-sm font-black uppercase tracking-widest text-[#0F172A] m-0 mb-3">
                  {isEn ? "From the HelloCamp blog" : "Do blog da HelloCamp"}
                </h3>
                <ul className="m-0 p-0 list-none space-y-2">
                  {artigosBlog.map((post) => (
                    <li key={post.slug}>
                      <Link
                        href={`/${lang}/blog/${post.slug}`}
                        className="text-sm font-bold text-[#2563EB] hover:underline no-underline"
                      >
                        {isEn && post.titulo_en ? post.titulo_en : post.titulo}
                      </Link>
                    </li>
                  ))}
                </ul>
              </>
            )}
          </div>
        ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
          {camposParaMostrar.map((campo) => {
            const campoHref = getCampoUrl(campo, lang);
            const nome = isEn && campo.nome_en ? campo.nome_en : campo.nome;
            const cat = rotuloCategoria(campo, isEn);
            const local =
              isEn && campo.local_en
                ? campo.local_en
                : campo.local || campo.Distrito || campo.pais || "Portugal";

            const precoInfo = precoDoCampo(campo, isEn);
            const preco = precoInfo.preco;
            const idadesCampo = textoIdades(campo, isEn);

            const img =
              campo.imagem && campo.imagem.startsWith("http")
                ? campo.imagem
                : "/og-image.jpg";

            return (
              <article
                key={campo.id}
                className="group flex flex-col bg-white border border-slate-200 rounded-md shadow-sm hover:shadow-xl hover:border-[#2563EB] transition-all duration-300 hover:-translate-y-1 overflow-hidden relative"
              >
                <Link href={campoHref} className="absolute inset-0 z-10">
                  <span className="sr-only">{nome}</span>
                </Link>
                <div className="absolute top-4 right-4 z-20">
                  <BotaoFavorito campoId={campo.id} />
                </div>

                <div className="relative h-60 w-full bg-slate-100 overflow-hidden">
                  <img
                    src={img}
                    alt={nome}
                    loading="lazy"
                    className="absolute inset-0 w-full h-full object-cover transition-transform duration-700 group-hover:scale-105"
                  />
                  <div className="absolute top-4 left-4 bg-white/95 px-3.5 py-1.5 text-[11px] font-black uppercase tracking-widest text-[#0F172A] rounded-md shadow-sm">
                    {cat}
                  </div>
                </div>

                <div className="flex flex-col p-6 flex-1 pointer-events-none">
                  <div className="text-xs font-bold text-slate-500 uppercase tracking-widest mb-2">
                     {local}
                    {idadesCampo && <span> •  {idadesCampo}</span>}
                    {temAvaliacoes(campo) && (
                      <span className="text-amber-600">
                        {" "}
                        • ★ {Number(campo.rating_score).toFixed(1)} (
                        {Number(campo.total_reviews)})
                      </span>
                    )}
                  </div>
                  <h3 className="text-xl font-black text-[#0F172A] leading-snug mb-4 line-clamp-2">
                    {nome}
                  </h3>

                  <div className="mt-auto pt-4 flex items-center justify-between border-t border-slate-100">
                    <div>
                      <span className="text-[10px] font-black uppercase tracking-widest text-slate-400 block">
                        {isEn ? "From" : "Desde"}
                      </span>
                      {preco > 0 ? (
                        <PrecoPromo info={precoInfo} isEn={isEn} />
                      ) : (
                        <span className="text-2xl font-black text-[#2563EB]">
                          {isEn ? "On Request" : "Sob Consulta"}
                        </span>
                      )}
                    </div>
                    <span className="bg-[#0F172A] group-hover:bg-[#2563EB] text-white px-5 py-2.5 rounded-md text-xs font-black uppercase tracking-widest transition-colors shadow-sm">
                      {isEn ? "View Camp" : "Ver Vagas"}
                    </span>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
        )}
      </section>

      {/* SEO FAQ SECTION */}
      <section className="bg-white border-t border-slate-200 py-16 px-4 md:px-8">
        <div className="max-w-4xl mx-auto">
          <h2 className="text-2xl md:text-3xl font-black text-[#0F172A] mb-6">
            {isEn ? `FAQ about ${dadosTemp.en}` : `Perguntas Frequentes sobre ${dadosTemp.pt}`}
          </h2>
          <div className="space-y-4">
            {faqs.map((f, i) => (
              <div key={i} className="bg-[#F8FAFC] border border-slate-200 rounded-md p-6">
                <h3 className="text-base font-black text-[#0F172A] m-0 mb-2">{f.q}</h3>
                <p className="text-xs md:text-sm text-slate-600 leading-relaxed font-medium m-0">
                  {f.a}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>
    </main>
  );
}