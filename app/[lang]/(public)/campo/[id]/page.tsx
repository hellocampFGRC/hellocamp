import { supabase } from "@/lib/supabase";
import { getDictionary } from "@/lib/getDictionary";
import { getCampoSlug, getCampoUrl, slugifyTexto } from "@/lib/campoSlug";
import { buildMetadata, TITLE_SUFFIX, TITLE_MAX } from "@/lib/seo";
import { unstable_noStore as noStore } from "next/cache";
import { permanentRedirect } from "next/navigation";
import Link from "next/link";
import { Metadata } from "next";
import BotaoFavorito from "../../components/BotaoFavorito";
import BotaoPartilha from "../../components/BotaoPartilha";
import DescricaoExpansivel from "../../components/DescricaoExpansivel";
import FormContactoCampo from "../../components/FormContactoCampo";
import { precoDoCampo, textoIdades } from "@/lib/preco";
import GaleriaAirbnb from "./GaleriaAirbnb";
import {
  ReservaProvider,
  SeletorOpcoes,
  CaixaResumo,
} from "./CaixaReserva";
import { FileDown, ShieldCheck, Tent, Users } from "lucide-react";
import { normalizarBrochuras } from "@/lib/brochura";

export const dynamic = "force-dynamic";
export const revalidate = 0;
export const fetchCache = "force-no-store";

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

async function getCampoLive(slugOrId: string) {
  noStore();
  const decoded = decodeURIComponent(slugOrId).trim();

  if (UUID_REGEX.test(decoded)) {
    const { data } = await supabase
      .from("campos")
      .select("*")
      .eq("id", decoded)
      .maybeSingle();
    return data;
  }

  const { data: bySlug } = await supabase
    .from("campos")
    .select("*")
    .or(`slug.eq.${decoded},slug_en.eq.${decoded}`)
    .maybeSingle();

  if (bySlug) return bySlug;

  const { data: todos } = await supabase
    .from("campos")
    .select("*");

  if (Array.isArray(todos)) {
    return (
      todos.find(
        (c: any) =>
          slugifyTexto(c.nome) === decoded ||
          slugifyTexto(c.nome_en) === decoded
      ) || null
    );
  }

  return null;
}

function pareceMorada(texto: string): boolean {
  const t = texto.trim();
  if (!t) return true;
  return (
    /\d/.test(t) ||
    /^(rua|av\.?|avenida|estrada|travessa|largo|praça|praca|road|street|st\.?|ave\.?)\b/i.test(
      t
    )
  );
}

function extrairDistritoLimpo(distrito?: string | null): string {
  if (!distrito) return "";
  const limpo = distrito.split(",")[0].split("(")[0].trim();
  if (limpo.length < 2 || pareceMorada(limpo)) return "";
  return limpo;
}

function extrairCidade(
  local?: string | null,
  distrito?: string | null,
  pais?: string | null
): string {
  const distLimpo = extrairDistritoLimpo(distrito);
  if (distLimpo) return distLimpo;

  if (local) {
    const partes = local
      .split(",")
      .map((p) => p.split("(")[0].trim())
      .filter((p) => p.length > 2 && !pareceMorada(p));
    if (partes.length > 0) {
      return partes[partes.length - 1];
    }
  }
  return pais || "Portugal";
}

function detetarTemporadaCampo(
  nome: string,
  desc: string,
  isEn: boolean
): { label: string; slug: string } {
  const t = `${nome} ${desc}`.toLowerCase();
  if (t.includes("natal") || t.includes("christmas") || t.includes("dezembro")) {
    return { label: isEn ? "Christmas" : "Natal", slug: "natal" };
  }
  if (
    t.includes("páscoa") ||
    t.includes("pascoa") ||
    t.includes("easter") ||
    t.includes("abril")
  ) {
    return { label: isEn ? "Easter" : "Páscoa", slug: "pascoa" };
  }
  if (t.includes("carnaval") || t.includes("carnival")) {
    return { label: isEn ? "Carnival" : "Carnaval", slug: "carnaval" };
  }
  return { label: isEn ? "Summer" : "Verão", slug: "verao" };
}

function detetarRegimeCampo(alojamento?: string | null, desc?: string | null) {
  const t = `${alojamento || ""} ${desc || ""}`.toLowerCase();
  const isResidencial =
    t.includes("residencial") ||
    t.includes("dormida") ||
    t.includes("alojamento inclu") ||
    t.includes("pensão completa") ||
    t.includes("pensao completa") ||
    t.includes("residential") ||
    t.includes("overnight") ||
    t.includes("full board") ||
    t.includes("residence");

  const isExternato =
    t.includes("externato") ||
    t.includes("sem alojamento") ||
    t.includes("sem dormida") ||
    t.includes("diurno") ||
    t.includes("day camp") ||
    t.includes("without accommodation");

  if (isResidencial && isExternato) return "misto";
  if (isResidencial) return "residencial";
  return "externato";
}

function calcularPrecoMinimo(campo: any): number {
  let preco =
    campo.preco !== null && campo.preco !== undefined ? Number(campo.preco) : 0;
  if (!preco && Array.isArray(campo.pacotes) && campo.pacotes.length > 0) {
    const todos = campo.pacotes.flatMap((p: any) =>
      Array.isArray(p.variantes)
        ? p.variantes.map((v: any) => Math.max(0, Number(v.preco) || 0))
        : []
    );
    const positivos = todos.filter((v: number) => v > 0);
    if (positivos.length > 0) preco = Math.min(...positivos);
  }
  return preco;
}

function obterImagemCapaValida(campo: any): string {
  if (typeof campo?.imagem === "string" && campo.imagem.startsWith("http")) {
    return campo.imagem;
  }
  if (Array.isArray(campo?.galeria)) {
    const primeiraGaleria = campo.galeria.find(
      (u: any) => typeof u === "string" && u.startsWith("http")
    );
    if (primeiraGaleria) return primeiraGaleria;
  }
  return "https://www.hellocamp.pt/og-image.jpg";
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ lang: string; id: string }>;
}): Promise<Metadata> {
  noStore();
  const { lang, id } = await params;
  const isEn = lang === "en";
  const campo = await getCampoLive(id);

  if (!campo) {
    return buildMetadata({
      lang,
      path: `/campo/${id}`,
      title: isEn ? "Camp Not Found" : "Campo não encontrado",
      indexable: false,
      follow: false,
    });
  }

  const slugPt = getCampoSlug(campo, "pt");
  const slugEn = getCampoSlug(campo, "en");

  const nomeCampo = isEn && campo.nome_en ? campo.nome_en : campo.nome;
  const catCampo =
    isEn && campo.categoria_en
      ? campo.categoria_en
      : campo.categoria || (isEn ? "Holiday Camp" : "Campo de Férias");
  const distrito = extrairDistritoLimpo(
    isEn && campo.Distrito_en
      ? campo.Distrito_en
      : campo.Distrito || campo.distrito
  );
  const pais =
    isEn && campo.pais_en
      ? campo.pais_en
      : campo.Pais || campo.pais || "Portugal";
  const localRaw =
    (isEn && campo.local_en ? campo.local_en : campo.local) || "";
  const cidade = extrairCidade(localRaw, distrito, pais);
  const descRaw =
    (isEn && campo.descricao_en ? campo.descricao_en : campo.descricao) || "";
  const alojRaw =
    (isEn && campo.alojamento_en ? campo.alojamento_en : campo.alojamento) ||
    "";
  const temporada = detetarTemporadaCampo(nomeCampo, descRaw, isEn);
  const regime = detetarRegimeCampo(alojRaw, descRaw);
  const precoMin = calcularPrecoMinimo(campo);
  // Nunca inventar idades: sem dados reais, omite-se da descrição/keywords.
  const idades =
    (isEn && campo.idade_en ? campo.idade_en : campo.idade) ||
    (campo.idade_min || campo.idade_max
      ? `${campo.idade_min ?? ""}${campo.idade_min && campo.idade_max ? "-" : ""}${campo.idade_max ?? "+"} ${isEn ? "yrs" : "anos"}`
      : "");

  const regimeLabel = isEn
    ? regime === "residencial"
      ? "Residential Camp"
      : regime === "misto"
      ? "Residential & Day Camp"
      : "Day Camp"
    : regime === "residencial"
    ? "Colónia Residencial"
    : regime === "misto"
    ? "Residencial e Externato"
    : "Campo de Férias";

  // Título: nome + local, <= 60 já com o sufixo (buildMetadata trunca
  // por palavra se o nome, só por si, já exceder o limite).
  const temLocalNoNome = nomeCampo.toLowerCase().includes(cidade.toLowerCase());
  const tituloComLocal = temLocalNoNome
    ? nomeCampo
    : isEn
      ? `${nomeCampo} in ${cidade}`
      : `${nomeCampo} em ${cidade}`;
  const title =
    tituloComLocal.length + TITLE_SUFFIX.length <= TITLE_MAX
      ? tituloComLocal
      : nomeCampo;

  const resumoLimpo = descRaw
    .replace(/|•|\*\*/g, "")
    .replace(/\s+/g, " ")
    .trim();

  // Descrição: local + idades + preço primeiro (nunca cortados),
  // depois o resumo do campo; buildMetadata garante <= 160.
  const precoTxt =
    precoMin > 0
      ? isEn
        ? ` · from €${precoMin}`
        : ` · desde ${precoMin}€`
      : "";
  const description = isEn
    ? `${cidade}, ${pais}${idades ? ` · ages ${idades}` : ""}${precoTxt}. ${
        resumoLimpo || `${regimeLabel} — ${catCampo}. Book online on HelloCamp.`
      }`
    : `${cidade}${
        distrito && distrito !== cidade ? `, ${distrito}` : ""
      }${idades ? ` · ${idades}` : ""}${precoTxt}. ${
        resumoLimpo || `${regimeLabel} de ${catCampo}. Reserve online na HelloCamp.`
      }`;

  const keywords = isEn
    ? [
        `holiday camps in ${pais}`,
        `summer camps in ${cidade}`,
        `${catCampo.toLowerCase()} camp in ${cidade}`,
        `${temporada.label.toLowerCase()} camps ${pais}`,
        `${regimeLabel.toLowerCase()} ${cidade}`,
        `kids and teen camps ${distrito || pais}${idades ? ` ${idades}` : ""}`,
        `youth holiday programs ${cidade}`,
        nomeCampo,
        "book holiday camp online",
      ]
    : [
        `campos de férias em ${pais}`,
        `campos de férias em ${cidade}`,
        `colónia de férias ${cidade}`,
        `campos de férias de ${temporada.label.toLowerCase()} em ${pais}`,
        `campos de férias de ${temporada.label.toLowerCase()} em ${cidade}`,
        `campos de férias de ${catCampo.toLowerCase()} em ${cidade}`,
        `${regimeLabel.toLowerCase()} ${cidade}`,
        ...(distrito
          ? [
              `campos de férias em ${distrito}`,
              `férias escolares ${distrito}`,
              `colónias de férias ${distrito}`,
            ]
          : []),
        `atl férias ${cidade}`,
        `atividades de férias para jovens${idades ? ` ${idades}` : ""}`,
        nomeCampo,
      ];

  return buildMetadata({
    lang,
    path: `/campo/${slugPt}`,
    pathEn: `/campo/${slugEn}`,
    title,
    description,
    keywords,
    ogImage: obterImagemCapaValida(campo),
    ogImageAlt: `${nomeCampo} — ${cidade}, ${pais}`,
    indexable: campo.ativo === true,
    follow: campo.ativo === true,
  });
}

export default async function DetalhesDoCampo({
  params,
  searchParams,
}: {
  params: Promise<{ lang: string; id: string }>;
  searchParams?: Promise<{ preview?: string }>;
}) {
  noStore();
  const { lang, id } = await params;
  const resolvedSearch = searchParams ? await searchParams : {};
  const isPreviewAdmin = resolvedSearch?.preview === "admin";
  const isEn = lang === "en";

  const [dict, campo] = await Promise.all([
    getDictionary(lang as "pt" | "en"),
    getCampoLive(id),
  ]);

  if (!campo) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-slate-50 p-6 text-center font-sans">
        <div className="w-20 h-20 bg-white rounded-md flex items-center justify-center shadow-sm border border-slate-200 mb-6 text-4xl"></div>
        <h1 className="text-3xl font-black text-slate-900">
          {isEn ? "Camp not found" : "Campo não encontrado"}
        </h1>
        <Link
          href={`/${lang}/pesquisa`}
          className="mt-6 bg-[#0E3A68] text-white px-6 py-3 rounded-md font-bold shadow-md hover:bg-[#0b2b4d] transition-colors no-underline"
        >
          {dict.detalhe.voltar_pesquisa}
        </Link>
      </div>
    );
  }

  // Redirecionamento 308 para URL canónico com o nome do campo (preservando ?preview=admin se existir)
  const slugCanonica = getCampoSlug(campo, lang);
  const paramAtual = decodeURIComponent(id).trim();
  if (slugCanonica && paramAtual !== slugCanonica) {
    permanentRedirect(
      `/${lang}/campo/${slugCanonica}${isPreviewAdmin ? "?preview=admin" : ""}`
    );
  }

  if (campo.id && campo.organizador_id && campo.ativo === true) {
    supabase
      .rpc("registar_visualizacao_campo", {
        p_campo_id: campo.id,
        p_organizador_id: campo.organizador_id,
      })
      .then();
  }

  const [reviewsRes, orgRes, resParceiro, resSemelhantes] = await Promise.all([
    supabase
      .from("reviews")
      .select("*")
      .eq("campo_id", campo.id)
      .order("created_at", { ascending: false }),
    campo.organizador_id
      ? supabase
          .from("perfis")
          .select("*")
          .eq("id", campo.organizador_id)
          .maybeSingle()
      : Promise.resolve({ data: null }),
    campo.organizador_id
      ? supabase
          .from("campos")
          .select(
            'id, slug, slug_en, nome, nome_en, imagem, galeria, "Distrito", local, preco'
          )
          .eq("organizador_id", campo.organizador_id)
          .eq("ativo", true)
          .neq("id", campo.id)
          .limit(3)
      : Promise.resolve({ data: [] }),
    campo.categoria
      ? supabase
          .from("campos")
          .select(
            'id, slug, slug_en, nome, nome_en, imagem, galeria, "Distrito", local, preco'
          )
          .eq("categoria", campo.categoria)
          .eq("ativo", true)
          .neq("id", campo.id)
          .limit(3)
      : Promise.resolve({ data: [] }),
  ]);

  const reviews = reviewsRes.data || [];
  const parceiroInfo = orgRes.data;
  const outrosDoParceiro = resParceiro.data || [];
  const semelhantes = resSemelhantes.data || [];

  const nomeCampo = isEn && campo.nome_en ? campo.nome_en : campo.nome;
  const descCampo =
    isEn && campo.descricao_en ? campo.descricao_en : campo.descricao;
  const catCampo =
    isEn && campo.categoria_en
      ? campo.categoria_en
      : campo.categoria || (isEn ? "Holiday Camp" : "Campo de Férias");

  const distritoReal = extrairDistritoLimpo(campo.Distrito || campo.distrito);
  const distritoVisivel = extrairDistritoLimpo(
    isEn && campo.Distrito_en ? campo.Distrito_en : distritoReal
  );

  const paisReal = campo.Pais || campo.pais || "Portugal";
  const paisVisivel = isEn && campo.pais_en ? campo.pais_en : paisReal;

  const localCampo =
    isEn && campo.local_en
      ? campo.local_en
      : campo.local || distritoVisivel || paisVisivel;

  const cidadeSeo = extrairCidade(localCampo, distritoVisivel, paisVisivel);
  const temporada = detetarTemporadaCampo(nomeCampo, descCampo || "", isEn);
  const regime = detetarRegimeCampo(campo.alojamento, descCampo);

  const racioCampo =
    isEn && campo.racio_monitores_en
      ? campo.racio_monitores_en
      : campo.racio_monitores;
  const alimentacaoCampo =
    isEn && campo.alimentacao_en ? campo.alimentacao_en : campo.alimentacao;
  const alojamentoCampo =
    isEn && campo.alojamento_en ? campo.alojamento_en : campo.alojamento;
  const seguroCampo = isEn && campo.seguro_en ? campo.seguro_en : campo.seguro;
  const regrasCampo =
    isEn && campo.regras_termos_en
      ? campo.regras_termos_en
      : campo.regras_termos;

  const scoreAvaliacoes = Number(campo.rating_score) || 0;
  const totalAvaliacoes = Number(campo.total_reviews) || 0;

  const baseUrl = "https://www.hellocamp.pt";
  const campoUrlCompleto = `${baseUrl}/${lang}/campo/${slugCanonica}`;
  const calendario = campo.calendario_funcionamento || {
    data_inicio: "",
    data_fim: "",
    dias_semana: [],
  };
  const todayISO = new Date().toISOString().split("T")[0];
  const dataMaisCedo = calendario.data_inicio || campo.data_inicio || todayISO;
  const precoMinimo = calcularPrecoMinimo(campo);
  const precoInfo = precoDoCampo(campo, isEn);

  const heroImgUrl = obterImagemCapaValida(campo);

  const galeriaValida: string[] = Array.isArray(campo.galeria)
    ? campo.galeria.filter(
        (u: string) => u && u.startsWith("http") && u !== heroImgUrl
      )
    : [];

  const nomeExibicaoParceiro = parceiroInfo
    ? parceiroInfo.empresa_nome ||
      parceiroInfo.nome_empresa ||
      parceiroInfo.nome_completo ||
      "Parceiro HelloCamp"
    : "Parceiro HelloCamp";

  const descCurtaParceiro = parceiroInfo
    ? isEn && (parceiroInfo.descricao_en || parceiroInfo.biografia_empresa_en)
      ? parceiroInfo.descricao_en || parceiroInfo.biografia_empresa_en
      : parceiroInfo.descricao || parceiroInfo.biografia_empresa || ""
    : "";

  const idadesTexto =
    textoIdades(campo, isEn) ||
    `${campo.idade_min || 6} ${isEn ? "to" : "aos"} ${campo.idade_max || 17} ${
      isEn ? "years" : "anos"
    }`;

  const catSlug = slugifyTexto(campo.categoria || "campos-de-ferias");
  const cidadeSlug = slugifyTexto(cidadeSeo);
  const paisSlug = slugifyTexto(paisReal);

  const linksDescobertaAbrangente = isEn
    ? [
        {
          href: `/en/campos-de-ferias/${cidadeSlug}`,
          label: `Holiday Camps in ${cidadeSeo}`,
        },
        {
          href: `/en/${catSlug}/${paisSlug}`,
          label: `${catCampo} Camps in ${paisVisivel}`,
        },
        {
          href: `/en/${temporada.slug}`,
          label: `${temporada.label} Holiday Camps`,
        },
        {
          href: `/en/pesquisa?pais=${encodeURIComponent(paisReal)}`,
          label: `All Camps in ${paisVisivel}`,
        },
      ]
    : [
        {
          href: `/pt/campos-de-ferias/${cidadeSlug}`,
          label: `Campos de Férias em ${cidadeSeo}`,
        },
        {
          href: `/pt/${catSlug}/${paisSlug}`,
          label: `Campos de Férias de ${catCampo} em ${paisVisivel}`,
        },
        {
          href: `/pt/${temporada.slug}`,
          label: `Campos de Férias de ${temporada.label}`,
        },
        {
          href: `/pt/pesquisa?pais=${encodeURIComponent(paisReal)}`,
          label: `Todos os Campos em ${paisVisivel}`,
        },
      ];

  const faqsCampo = isEn
    ? [
        {
          q: `What age group is ${nomeCampo} designed for?`,
          a: `This ${catCampo.toLowerCase()} camp in ${cidadeSeo} (${paisVisivel}) is designed for children and teens aged ${idadesTexto}.`,
        },
        {
          q: `What is the starting price and what is included?`,
          a: `${
            precoMinimo > 0
              ? `Prices start from ${precoInfo.texto}.`
              : "Check available packages and dates on this page."
          } Meals: ${alimentacaoCampo || "Check details"}. Insurance: ${
            seguroCampo || "Included"
          }.`,
        },
        {
          q: `Does ${nomeCampo} include accommodation or is it a day camp?`,
          a:
            alojamentoCampo ||
            (regime === "residencial"
              ? "Residential camp with accommodation included."
              : "Day camp (no overnight stay included)."),
        },
        {
          q: `Where does ${nomeCampo} take place and how is supervision handled?`,
          a: `Located at ${localCampo}. Supervision: ${
            racioCampo ||
            "Qualified instructors and monitors accompanying participants throughout the programme"
          }.`,
        },
      ]
    : [
        {
          q: `Para que idades é indicado o programa ${nomeCampo}?`,
          a: `Este campo de férias de ${catCampo.toLowerCase()} em ${cidadeSeo} (${paisVisivel}) destina-se a crianças e jovens dos ${idadesTexto}.`,
        },
        {
          q: `Qual o preço e o que está incluído na inscrição?`,
          a: `${
            precoMinimo > 0
              ? `Os valores começam desde ${precoInfo.texto}.`
              : "Consulte os pacotes e datas disponíveis nesta página."
          } Alimentação: ${alimentacaoCampo || "Sob consulta"}. Seguro: ${
            seguroCampo || "Incluído"
          }.`,
        },
        {
          q: `O programa em ${cidadeSeo} é em regime residencial (com dormida) ou externato?`,
          a:
            alojamentoCampo ||
            (regime === "residencial"
              ? "Regime residencial com alojamento e pensão incluídos."
              : "Regime de externato (diurno, sem dormida)."),
        },
        {
          q: `Onde decorre o campo e como funciona o acompanhamento dos monitores?`,
          a: `Localização: ${localCampo}. Acompanhamento: ${
            racioCampo ||
            "Equipa de monitores e instrutores credenciados em permanência"
          }.`,
        },
      ];

  const breadcrumbItems: any[] = [
    {
      "@type": "ListItem",
      position: 1,
      name: isEn ? "Home" : "Início",
      item: `${baseUrl}/${lang}`,
    },
    {
      "@type": "ListItem",
      position: 2,
      name: paisVisivel,
      item: `${baseUrl}/${lang}/pesquisa/pais/${slugifyTexto(paisReal)}`,
    },
  ];

  if (distritoReal) {
    breadcrumbItems.push({
      "@type": "ListItem",
      position: 3,
      name: distritoVisivel || distritoReal,
      item: `${baseUrl}/${lang}/distrito/${slugifyTexto(distritoReal)}`,
    });
  }

  breadcrumbItems.push({
    "@type": "ListItem",
    position: breadcrumbItems.length + 1,
    name: nomeCampo,
    item: campoUrlCompleto,
  });

  const structuredDataGraph = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "BreadcrumbList",
        itemListElement: breadcrumbItems,
      },
      {
        "@type": "Event",
        "@id": `${campoUrlCompleto}#event`,
        name: nomeCampo,
        description: descCampo
          ? descCampo.replace(/\s+/g, " ").trim().slice(0, 320)
          : nomeCampo,
        startDate: dataMaisCedo,
        ...(calendario.data_fim ? { endDate: calendario.data_fim } : {}),
        eventAttendanceMode: "https://schema.org/OfflineEventAttendanceMode",
        eventStatus: "https://schema.org/EventScheduled",
        typicalAgeRange:
          Number(campo.idade_max) >= 90
            ? `${campo.idade_min || 6}+`
            : `${campo.idade_min || 6}-${campo.idade_max || 17}`,
        inLanguage: isEn ? "en" : "pt",
        image: [heroImgUrl, ...galeriaValida.slice(0, 4)],
        location: {
          "@type": "Place",
          name: localCampo,
          address: {
            "@type": "PostalAddress",
            streetAddress: localCampo,
            addressLocality: cidadeSeo,
            addressRegion: distritoVisivel || cidadeSeo,
            addressCountry: paisReal,
          },
          ...(campo.latitude && campo.longitude
            ? {
                geo: {
                  "@type": "GeoCoordinates",
                  latitude: Number(campo.latitude),
                  longitude: Number(campo.longitude),
                },
              }
            : {}),
        },
        organizer: {
          "@type": "Organization",
          name: nomeExibicaoParceiro,
          url: campo.organizador_id
            ? `${baseUrl}/${lang}/parceiro/${campo.organizador_id}`
            : baseUrl,
        },
        offers: {
          "@type": "Offer",
          url: campoUrlCompleto,
          price: precoMinimo,
          priceCurrency: "EUR",
          availability: "https://schema.org/InStock",
          validFrom: todayISO,
        },
        ...(totalAvaliacoes > 0 && scoreAvaliacoes > 0
          ? {
              aggregateRating: {
                "@type": "AggregateRating",
                ratingValue: scoreAvaliacoes.toFixed(1),
                reviewCount: totalAvaliacoes,
                bestRating: "5",
                worstRating: "1",
              },
            }
          : {}),
      },
      {
        "@type": "FAQPage",
        "@id": `${campoUrlCompleto}#faq`,
        mainEntity: faqsCampo.map((f) => ({
          "@type": "Question",
          name: f.q,
          acceptedAnswer: {
            "@type": "Answer",
            text: f.a,
          },
        })),
      },
    ],
  };

  return (
    <main className="min-h-screen bg-slate-50 font-sans text-slate-900 pb-24">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(structuredDataGraph),
        }}
      />

      {/* BARRA DE PRÉ-VISUALIZAÇÃO PARA RASCUNHOS / MODO ADMIN */}
      {(isPreviewAdmin || campo.ativo !== true) && (
        <div className="bg-[#0F172A] border-b-2 border-[#F59E0B] text-white py-3 px-4">
          <div className="max-w-[1100px] mx-auto flex flex-col sm:flex-row items-center justify-between gap-3 text-xs">
            <div className="flex items-center gap-2.5">
              <span className="bg-[#F59E0B] text-white text-[10px] font-black uppercase tracking-widest px-2.5 py-1 rounded-md">
                {isEn ? "Draft / Preview Mode" : "Modo Rascunho / Pré-Visualização"}
              </span>
              <span className="font-bold text-slate-200">
                {campo.ativo === true
                  ? isEn
                    ? "This camp is published and live."
                    : "Este campo já se encontra publicado online."
                  : isEn
                  ? "This camp is not yet public until the partner agreement is signed."
                  : "Este campo ainda está em rascunho até à assinatura do contrato."}
              </span>
            </div>
            {campo.organizador_id && (
              <div className="flex items-center gap-2">
                <Link
                  href={`/${lang}/parceiro/${campo.organizador_id}?preview=admin`}
                  className="bg-white/15 hover:bg-white/25 text-white font-black text-[10px] uppercase tracking-widest px-3.5 py-2 rounded-md no-underline"
                >
                   {isEn ? "Partner Showcase" : "Montra do Parceiro"}
                </Link>
                {campo.ativo !== true && (
                  <Link
                    href={`/${lang}/assinatura-contrato/${campo.organizador_id}`}
                    className="bg-[#16A34A] hover:bg-green-700 text-white font-black text-[10px] uppercase tracking-widest px-3.5 py-2 rounded-md no-underline"
                  >
                     {isEn ? "Sign Agreement" : "Assinar Contrato"}
                  </Link>
                )}
              </div>
            )}
          </div>
        </div>
      )}

      {/* HERO CONTIDO + GALERIA ESTILO AIRBNB */}
      <div className="bg-white border-b border-slate-200 pt-5 md:pt-6 pb-8">
        <div className="max-w-[1100px] mx-auto px-4 md:px-6">
          <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
            <nav
              aria-label="Breadcrumb"
              className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[11px] font-black text-slate-400 tracking-widest uppercase"
            >
              <Link
                href={`/${lang}`}
                className="hover:text-[#0E3A68] transition-colors no-underline text-slate-400"
              >
                {isEn ? "Home" : "Início"}
              </Link>
              <span>/</span>
              <Link
                href={`/${lang}/pesquisa/pais/${slugifyTexto(paisReal)}`}
                className="hover:text-[#0E3A68] transition-colors no-underline text-slate-400"
              >
                {paisVisivel}
              </Link>
              {distritoReal && (
                <>
                  <span>/</span>
                  <Link
                    href={`/${lang}/distrito/${slugifyTexto(distritoReal)}`}
                    className="hover:text-[#0E3A68] transition-colors no-underline text-slate-400"
                  >
                    {distritoVisivel || distritoReal}
                  </Link>
                </>
              )}
              <span>/</span>
              <span
                className="text-slate-900 max-w-[180px] sm:max-w-[280px] truncate"
                title={nomeCampo}
              >
                {nomeCampo}
              </span>
            </nav>

            <div className="flex items-center gap-2 shrink-0">
              <BotaoPartilha
                url={campoUrlCompleto}
                titulo={nomeCampo}
                isEn={isEn}
              />
              <BotaoFavorito campoId={campo.id} />
            </div>
          </div>

          <div className="mb-6">
            <div className="flex flex-wrap items-center gap-2.5 mb-3">
              <span className="rounded-sm bg-[#0E3A68] text-white px-3 py-1 text-[10px] font-black uppercase tracking-widest">
                {catCampo}
              </span>
              <span className="text-xs font-bold text-slate-600 flex items-center gap-1">
                 {localCampo}
              </span>
              {totalAvaliacoes > 0 && scoreAvaliacoes > 0 && (
                <span className="text-slate-900 bg-amber-100 border border-amber-200 px-2.5 py-0.5 rounded-sm text-xs font-black">
                  ★ {scoreAvaliacoes.toFixed(1)} ({totalAvaliacoes})
                </span>
              )}
              {precoInfo.preco > 0 && (
                <span className="text-xs font-black bg-emerald-50 border border-emerald-200 text-emerald-800 px-2.5 py-0.5 rounded-sm">
                  {isEn ? "From" : "Desde"}{" "}
                  {precoInfo.promocao && (
                    <>
                      <s className="text-slate-400 decoration-red-500 decoration-2">{precoInfo.textoOriginal}</s>{" "}
                      <span className="text-red-600">{precoInfo.texto}</span>{" "}
                      <span className="bg-red-600 text-white px-1 rounded-sm">-{precoInfo.promocao.descontoPercent}%</span>{" "}
                      {isEn ? precoInfo.promocao.nomeEn : precoInfo.promocao.nome}
                    </>
                  )}
                  {!precoInfo.promocao && precoInfo.texto}
                </span>
              )}
              <span className="text-xs font-black bg-slate-100 border border-slate-200 text-slate-700 px-2.5 py-0.5 rounded-sm">
                 {idadesTexto}
              </span>
              <span className="text-xs font-black bg-blue-50 border border-blue-200 text-[#0E3A68] px-2.5 py-0.5 rounded-sm">
                {regime === "residencial"
                  ? isEn
                    ? "Residential"
                    : "Residencial"
                  : regime === "misto"
                  ? isEn
                    ? "Residential & Day"
                    : "Residencial / Externato"
                  : isEn
                  ? "Day Camp"
                  : "Externato"}
              </span>
            </div>

            <h1 className="text-2xl sm:text-3xl md:text-4xl lg:text-5xl font-black text-slate-900 leading-tight m-0 tracking-tight">
              {nomeCampo}
            </h1>
          </div>

          <GaleriaAirbnb
            capa={heroImgUrl}
            galeria={galeriaValida}
            nomeCampo={`${nomeCampo} — ${cidadeSeo}`}
            isEn={isEn}
          />
        </div>
      </div>

      {/* CORPO DA PÁGINA */}
      <div className="max-w-[1100px] mx-auto pt-8 pb-10 px-4 md:px-6">
        <ReservaProvider campo={campo} lang={lang}>
          <div className="flex flex-col lg:flex-row gap-8 items-start w-full">
            {/* COLUNA ESQUERDA */}
            <div className="flex-1 w-full flex flex-col gap-6">
              {/* DESCRIÇÃO + BROCHURAS PDF */}
              <div className="bg-white p-6 md:p-8 rounded-md shadow-sm border border-slate-200 relative z-10">
                <h2 className="text-xl font-black text-slate-900 mb-5 pb-3 border-b border-slate-100">
                  {dict.detalhe.sobre_programa}
                </h2>
                <DescricaoExpansivel texto={descCampo} isEn={isEn} />

                {normalizarBrochuras(campo.programas_pdf).length > 0 && (
                  <div className="mt-7 pt-6 border-t border-slate-100">
                    <h3 className="text-base font-bold text-slate-900 mb-1">
                      {isEn
                        ? "Camp brochure / presentation"
                        : "Brochura / apresentação do campo"}
                    </h3>
                    <p className="text-sm text-slate-500 mt-0 mb-4">
                      {isEn
                        ? "Detailed programme provided by the organiser (PDF)."
                        : "Programa detalhado disponibilizado pelo organizador (PDF)."}
                    </p>
                    <div className="flex flex-wrap gap-3">
                      {normalizarBrochuras(campo.programas_pdf).map(
                        (doc, i) => (
                          <a
                            key={`${doc.url}-${i}`}
                            href={doc.url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-2 bg-white hover:bg-slate-50 text-slate-800 border border-slate-300 px-4 py-2.5 rounded-md text-sm font-semibold no-underline transition-colors"
                          >
                            <FileDown
                              className="h-4 w-4 shrink-0 text-blue-700"
                              aria-hidden="true"
                            />
                            {doc.nome ||
                              (isEn
                                ? "Download brochure (PDF)"
                                : "Descarregar brochura (PDF)")}
                          </a>
                        )
                      )}
                    </div>
                  </div>
                )}
              </div>

              {/* INFORMAÇÕES LOGÍSTICAS */}
              <div className="bg-white p-6 md:p-8 rounded-md shadow-sm border border-slate-200 relative z-10">
                <h2 className="text-xl font-black text-slate-900 mb-6">
                  {dict.detalhe.informacoes_importantes}
                </h2>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="flex items-start sm:items-center gap-3 p-4 bg-slate-50 rounded-md border border-slate-200">
                    <span className="text-2xl"><Users className="inline-block h-5 w-5 shrink-0" aria-hidden="true" /></span>
                    <div>
                      <h4 className="font-bold text-[10px] text-slate-400 uppercase tracking-widest mb-1">
                        {dict.detalhe.racio_monitores}
                      </h4>
                      <p className="text-sm font-black text-slate-800 m-0 leading-tight">
                        {racioCampo || dict.detalhe.sob_consulta}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-start sm:items-center gap-3 p-4 bg-slate-50 rounded-md border border-slate-200">
                    <span className="text-2xl"></span>
                    <div>
                      <h4 className="font-bold text-[10px] text-slate-400 uppercase tracking-widest mb-1">
                        {dict.detalhe.alimentacao}
                      </h4>
                      <p className="text-sm font-black text-slate-800 m-0 leading-tight">
                        {alimentacaoCampo || dict.detalhe.sob_consulta}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-start sm:items-center gap-3 p-4 bg-slate-50 rounded-md border border-slate-200">
                    <span className="text-2xl"><Tent className="inline-block h-5 w-5 shrink-0" aria-hidden="true" /></span>
                    <div>
                      <h4 className="font-bold text-[10px] text-slate-400 uppercase tracking-widest mb-1">
                        {dict.detalhe.alojamento}
                      </h4>
                      <p className="text-sm font-black text-slate-800 m-0 leading-tight">
                        {alojamentoCampo || dict.detalhe.nao_inclui_dormida}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-start sm:items-center gap-3 p-4 bg-slate-50 rounded-md border border-slate-200">
                    <span className="text-2xl"><ShieldCheck className="inline-block h-5 w-5 shrink-0" aria-hidden="true" /></span>
                    <div>
                      <h4 className="font-bold text-[10px] text-slate-400 uppercase tracking-widest mb-1">
                        {dict.detalhe.seguros}
                      </h4>
                      <p className="text-sm font-black text-slate-800 m-0 leading-tight">
                        {seguroCampo || dict.detalhe.sob_consulta}
                      </p>
                    </div>
                  </div>
                </div>
              </div>

              {/* PERFIL DO ORGANIZADOR */}
              {campo.organizador_id && parceiroInfo && (
                <div className="bg-white p-6 md:p-8 rounded-md shadow-sm border border-slate-200 relative z-10 hover:border-[#0E3A68]/40 transition-colors">
                  <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-6">
                    <div className="flex items-start sm:items-center gap-5">
                      <div className="w-20 h-20 bg-white rounded-md flex items-center justify-center overflow-hidden border border-slate-200 shadow-sm flex-shrink-0 p-2">
                        {parceiroInfo.logotipo_url ? (
                          <img
                            src={parceiroInfo.logotipo_url}
                            alt={nomeExibicaoParceiro}
                            className="w-full h-full object-contain"
                          />
                        ) : (
                          <span className="text-slate-400 font-black text-2xl">
                            {nomeExibicaoParceiro.charAt(0).toUpperCase()}
                          </span>
                        )}
                      </div>
                      <div>
                        <div className="flex flex-wrap items-center gap-2 mb-1">
                          <h3 className="text-xl font-black text-slate-900 m-0 leading-none">
                            {nomeExibicaoParceiro}
                          </h3>
                          {parceiroInfo.parceiro_verificado && (
                            <span
                              className="bg-emerald-50 border border-emerald-200 text-[#167524] rounded-sm px-2 py-0.5 text-[10px] font-black uppercase"
                              title={
                                isEn ? "Verified Partner" : "Parceiro Verificado"
                              }
                            >
                              ✓ {isEn ? "Verified" : "Verificado"}
                            </span>
                          )}
                        </div>
                        <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mt-1 mb-0">
                          {isEn ? "Official Organizer" : "Organizador Oficial"}
                        </p>
                        {descCurtaParceiro && (
                          <p className="text-xs text-slate-600 mt-2 mb-0 line-clamp-2 max-w-lg text-justify">
                            {descCurtaParceiro}
                          </p>
                        )}
                      </div>
                    </div>

                    <Link
                      href={`/${lang}/parceiro/${campo.organizador_id}`}
                      className="w-full sm:w-auto text-center bg-[#0E3A68] hover:bg-[#0b2b4d] text-white font-black text-[10px] uppercase tracking-widest px-6 py-3.5 rounded-md transition-all shadow-sm no-underline whitespace-nowrap"
                    >
                      {isEn ? "View Organizer Profile" : "Ver Perfil e Campos"}
                    </Link>
                  </div>
                </div>
              )}

              {/* LOCALIZAÇÃO E MAPA */}
              <div className="bg-white p-6 md:p-8 rounded-md shadow-sm border border-slate-200 relative z-10">
                <h2 className="text-xl font-black text-slate-900 mb-2">
                  {isEn ? "Location & Directions" : "Localização e Como Chegar"}
                </h2>
                <p className="text-sm font-medium text-slate-500 flex items-center gap-2 leading-relaxed mb-6">
                   {localCampo}
                </p>

                <div className="w-full h-64 md:h-80 bg-slate-100 rounded-md mb-6 overflow-hidden border border-slate-200 relative">
                  <iframe
                    title={
                      isEn
                        ? `Map of ${nomeCampo}`
                        : `Mapa de localização de ${nomeCampo}`
                    }
                    width="100%"
                    height="100%"
                    frameBorder="0"
                    scrolling="no"
                    marginHeight={0}
                    marginWidth={0}
                    loading="lazy"
                    src={`https://maps.google.com/maps?q=${
                      campo.latitude && campo.longitude
                        ? `${campo.latitude},${campo.longitude}`
                        : encodeURIComponent(localCampo)
                    }&z=15&output=embed`}
                    className="w-full h-full border-0 outline-none"
                  />
                </div>

                <div className="flex flex-col sm:flex-row gap-3">
                  <a
                    href={`https://maps.apple.com/?daddr=${
                      campo.latitude && campo.longitude
                        ? `${campo.latitude},${campo.longitude}`
                        : encodeURIComponent(localCampo)
                    }`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex-1 flex items-center justify-center gap-2 bg-slate-50 hover:bg-slate-100 text-slate-900 px-5 py-3 rounded-md text-[10px] font-black uppercase tracking-widest border border-slate-200 no-underline"
                  >
                    Apple Maps
                  </a>
                  <a
                    href={`https://www.google.com/maps/dir/?api=1&destination=${
                      campo.latitude && campo.longitude
                        ? `${campo.latitude},${campo.longitude}`
                        : encodeURIComponent(localCampo)
                    }`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex-1 flex items-center justify-center gap-2 bg-[#F0FDF4] hover:bg-[#DCFCE7] text-[#15803D] px-5 py-3 rounded-md text-[10px] font-black uppercase tracking-widest border border-[#BBF7D0] no-underline"
                  >
                    Google Maps
                  </a>
                  <a
                    href={`https://waze.com/ul?ll=${
                      campo.latitude && campo.longitude
                        ? `${campo.latitude},${campo.longitude}`
                        : ""
                    }&q=${encodeURIComponent(localCampo)}&navigate=yes`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex-1 flex items-center justify-center gap-2 bg-[#EEF2FF] hover:bg-[#E0E7FF] text-[#4338CA] px-5 py-3 rounded-md text-[10px] font-black uppercase tracking-widest border border-[#C7D2FE] no-underline"
                  >
                    Waze
                  </a>
                </div>
              </div>

              {/* MOTOR DE RESERVA INTERATIVO */}
              <SeletorOpcoes />

              {/* REGRAS E TERMOS ESPECÍFICOS */}
              {regrasCampo && (
                <div className="bg-white p-6 md:p-8 rounded-md shadow-sm border border-slate-200 relative z-10">
                  <h2 className="text-xl font-black text-slate-900 mb-4">
                    {isEn ? "Specific Rules & Terms" : "Regras e Termos"}
                  </h2>
                  <div className="bg-slate-50 p-6 rounded-md border border-slate-200">
                    <DescricaoExpansivel texto={regrasCampo} isEn={isEn} />
                  </div>
                </div>
              )}

              {/* SECÇÃO DE AVALIAÇÕES */}
              <div className="bg-white p-6 md:p-8 rounded-md shadow-sm border border-slate-200 relative z-10">
                <div className="flex items-center justify-between mb-6 border-b border-slate-100 pb-4">
                  <h2 className="text-xl font-black text-slate-900 m-0">
                    {isEn ? "Reviews" : "Avaliações"}
                  </h2>
                  {totalAvaliacoes > 0 && scoreAvaliacoes > 0 && (
                    <span className="text-slate-900 bg-amber-100 px-2.5 py-1 rounded-sm text-sm font-black">
                      ★ {scoreAvaliacoes.toFixed(1)} ({totalAvaliacoes})
                    </span>
                  )}
                </div>

                {!reviews || reviews.length === 0 ? (
                  <div className="text-center py-6 text-slate-500 font-bold text-sm bg-slate-50 rounded-md border border-slate-200 border-dashed">
                    {isEn
                      ? "No reviews for this camp yet. Be the first!"
                      : "Ainda não há avaliações. Seja o primeiro a deixar opinião após o campo!"}
                  </div>
                ) : (
                  <div className="flex flex-col gap-6">
                    {reviews.map((rev: any) => (
                      <div
                        key={rev.id}
                        className="flex flex-col gap-2 pb-6 border-b border-slate-100 last:border-0 last:pb-0"
                      >
                        <div className="flex items-center gap-3">
                          <div className="w-10 h-10 rounded-md bg-slate-200 flex items-center justify-center font-black text-slate-600 text-sm flex-shrink-0">
                            {rev.nome_pai
                              ? rev.nome_pai.charAt(0).toUpperCase()
                              : "A"}
                          </div>
                          <div>
                            <p className="font-black text-sm text-slate-900 m-0">
                              {rev.nome_pai || "Encarregado de Educação"}
                              {rev.verificada && (
                                <span className="ml-2 text-[10px] font-black text-emerald-600 uppercase tracking-widest">
                                  ✓ {isEn ? "Verified booking" : "Reserva verificada"}
                                </span>
                              )}
                            </p>
                            <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest m-0">
                              {new Date(rev.created_at).toLocaleDateString(
                                isEn ? "en-US" : "pt-PT"
                              )}
                            </p>
                          </div>
                        </div>
                        <div className="text-[#EBA914] text-xs">
                          {"★".repeat(rev.rating)}
                          {"".repeat(5 - rev.rating)}
                        </div>
                        <p className="text-sm text-slate-600 m-0 font-medium leading-relaxed text-justify bg-slate-50 p-4 rounded-md border border-slate-100">
                          {rev.comentario}
                        </p>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* OUTROS CAMPOS DO PARCEIRO */}
              {outrosDoParceiro.length > 0 && (
                <div className="bg-white p-6 md:p-8 rounded-md shadow-sm border border-slate-200 relative z-10">
                  <div className="flex items-center justify-between mb-6">
                    <h2 className="text-xl font-black text-slate-900 m-0">
                      {isEn
                        ? `More from ${nomeExibicaoParceiro}`
                        : `Mais de ${nomeExibicaoParceiro}`}
                    </h2>
                    {campo.organizador_id && (
                      <Link
                        href={`/${lang}/parceiro/${campo.organizador_id}`}
                        className="text-[10px] font-black uppercase tracking-widest text-[#0E3A68] hover:underline"
                      >
                        {isEn ? "View all" : "Ver todos"}
                      </Link>
                    )}
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4">
                    {outrosDoParceiro.map((c: any) => {
                      const cImg = obterImagemCapaValida(c);
                      const cNome = isEn && c.nome_en ? c.nome_en : c.nome;
                      return (
                        <Link
                          key={c.id}
                          href={getCampoUrl(c, lang)}
                          className="group flex flex-col gap-2 rounded-md bg-slate-50 p-2.5 border border-slate-200 hover:border-[#0E3A68] transition-colors no-underline"
                        >
                          <div className="w-full aspect-[4/3] rounded-sm overflow-hidden bg-slate-200 relative">
                            <img
                              src={cImg}
                              alt={cNome}
                              className="w-full h-full object-cover"
                            />
                          </div>
                          <div className="px-1 pb-1 mt-1">
                            <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-1 truncate">
                              {extrairDistritoLimpo(c.Distrito) || c.local}
                            </p>
                            <h3 className="text-sm font-black text-slate-900 leading-tight line-clamp-2 group-hover:text-[#0E3A68]">
                              {cNome}
                            </h3>
                          </div>
                        </Link>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* CAMPOS SEMELHANTES */}
              {semelhantes.length > 0 && (
                <div className="bg-white p-6 md:p-8 rounded-md shadow-sm border border-slate-200 relative z-10">
                  <div className="flex items-center justify-between mb-6">
                    <h2 className="text-xl font-black text-slate-900 m-0">
                      {isEn ? "Similar Camps" : "Campos Semelhantes"}
                    </h2>
                    <Link
                      href={`/${lang}/pesquisa?categoria=${encodeURIComponent(
                        campo.categoria || ""
                      )}`}
                      className="text-[10px] font-black uppercase tracking-widest text-[#0E3A68] hover:underline"
                    >
                      {isEn ? "View all" : "Ver mais"}
                    </Link>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4">
                    {semelhantes.map((c: any) => {
                      const cImg = obterImagemCapaValida(c);
                      const cNome = isEn && c.nome_en ? c.nome_en : c.nome;
                      return (
                        <Link
                          key={c.id}
                          href={getCampoUrl(c, lang)}
                          className="group flex flex-col gap-2 rounded-md bg-slate-50 p-2.5 border border-slate-200 hover:border-[#0E3A68] transition-colors no-underline"
                        >
                          <div className="w-full aspect-[4/3] rounded-sm overflow-hidden bg-slate-200 relative">
                            <img
                              src={cImg}
                              alt={cNome}
                              className="w-full h-full object-cover"
                            />
                          </div>
                          <div className="px-1 pb-1 mt-1">
                            <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-1 truncate">
                              {extrairDistritoLimpo(c.Distrito) || c.local}
                            </p>
                            <h3 className="text-sm font-black text-slate-900 leading-tight line-clamp-2 group-hover:text-[#0E3A68]">
                              {cNome}
                            </h3>
                          </div>
                        </Link>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* PERGUNTAS FREQUENTES SEO + LINKS ABRANGENTES */}
              <section className="bg-white p-6 md:p-8 rounded-md shadow-sm border border-slate-200 relative z-10">
                <h2 className="text-xl font-black text-slate-900 mb-5">
                  {isEn
                    ? `Frequently Asked Questions — ${nomeCampo}`
                    : `Perguntas Frequentes — ${nomeCampo}`}
                </h2>
                <div className="space-y-3 mb-6">
                  {faqsCampo.map((faq, idx) => (
                    <div
                      key={idx}
                      className="bg-slate-50 border border-slate-200 rounded-md p-4"
                    >
                      <h3 className="text-sm font-black text-slate-900 m-0 mb-1.5">
                        {faq.q}
                      </h3>
                      <p className="text-xs md:text-sm text-slate-600 leading-relaxed text-justify m-0">
                        {faq.a}
                      </p>
                    </div>
                  ))}
                </div>

                {/* Malha de Internal Linking para Pesquisas Abrangentes no Google */}
                <div className="pt-5 border-t border-slate-100">
                  <p className="text-[10px] font-black uppercase tracking-widest text-slate-400 mb-3">
                    {isEn
                      ? "Explore Related Holiday Camps"
                      : "Explorar Mais Campos de Férias Relacionados"}
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {linksDescobertaAbrangente.map((item, idx) => (
                      <Link
                        key={idx}
                        href={item.href}
                        className="text-xs font-bold text-[#0E3A68] bg-slate-100 hover:bg-[#0E3A68] hover:text-white px-3 py-1.5 rounded-sm transition-colors no-underline"
                      >
                        {item.label}
                      </Link>
                    ))}
                  </div>
                </div>
              </section>

              {/* FORMULÁRIO DE CONTACTO E DÚVIDAS */}
              <div
                id="duvidas"
                className="bg-white p-6 md:p-8 rounded-md shadow-sm border border-slate-200 relative z-10 scroll-mt-24"
              >
                <h3 className="text-xl font-black text-slate-900 mb-2">
                  {dict.detalhe.duvidas_titulo}
                </h3>
                <p className="text-sm text-slate-500 font-medium mb-6">
                  {dict.detalhe.duvidas_sub}
                </p>
                <FormContactoCampo
                  campoId={campo.id}
                  organizadorId={campo.organizador_id}
                  nomeCampo={nomeCampo}
                  dict={dict}
                  isEn={isEn}
                  lang={lang}
                />
              </div>
            </div>

            {/* BARRA LATERAL COM O RESUMO FIXO */}
            <div className="w-full lg:w-[380px] flex-shrink-0 lg:sticky lg:top-28 relative z-30">
              <CaixaResumo />
            </div>
          </div>
        </ReservaProvider>
      </div>
    </main>
  );
}