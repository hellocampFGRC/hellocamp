import Link from "next/link";
import { Metadata } from "next";
import { buildMetadata } from "@/lib/seo";
import {
  ArrowRight,
  Award,
  Briefcase,
  Building,
  CalendarDays,
  Check,
  ClipboardList,
  Globe,
  GraduationCap,
  Languages,
  MapPin,
  MessageSquare,
  ShieldCheck,
  Tent,
  Users,
} from "lucide-react";

export const dynamic = "force-dynamic";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ lang: string }>;
}): Promise<Metadata> {
  const { lang } = await params;
  const isEn = lang === "en";
  return buildMetadata({
    lang,
    path: "/monitores",
    title: isEn
      ? "National Monitor Pool: Camp Jobs"
      : "Bolsa Nacional de Monitores",
    description: isEn
      ? "Create your free monitor profile (ages 16-35), set your availability and receive job offers from camps, clubs and municipalities."
      : "Cria o teu perfil gratuito de monitor (16-35 anos), define a tua disponibilidade e recebe propostas de campos, clubes e autarquias.",
    keywords: [
      "bolsa de monitores campos de férias",
      "trabalho de verão monitores portugal",
      "emprego monitor campo de férias",
      "recrutamento monitores campos de férias",
      "trabalho sazonal jovens portugal",
      "coordenador campo de férias ipdj",
    ],
  });
}

export default async function MonitoresLandingPage({
  params,
}: {
  params: Promise<{ lang: string }>;
}) {
  const { lang } = await params;
  const isEn = lang === "en";
  const t = (pt: string, en: string) => (isEn ? en : pt);

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "WebPage",
    name: isEn
      ? "HelloCamp National Staff Pool"
      : "Bolsa Nacional de Monitores HelloCamp",
    description: isEn
      ? "Free talent network connecting youth (16-35) with holiday camps, sports clubs, and municipalities in Portugal."
      : "Rede gratuita que liga jovens monitores e coordenadores (16-35 anos) a campos de férias, clubes e autarquias em Portugal.",
    url: `https://www.hellocamp.pt/${lang}/monitores`,
  };

  const passos = [
    {
      icon: ClipboardList,
      titulo: t("Cria o teu perfil", "Build your profile"),
      texto: t(
        "Título profissional, experiência, certificações (IPDJ, primeiros socorros, nadador salvador), línguas, foto e CV. Se tiveres 16 ou 17 anos, geras a minuta de autorização parental em PDF na própria página.",
        "Professional headline, experience, certifications (IPDJ, first aid, lifeguard), languages, photo and CV. If you are 16 or 17, you can generate the parental authorisation PDF right on the page."
      ),
    },
    {
      icon: CalendarDays,
      titulo: t("Define onde e quando trabalhas", "Set where and when you work"),
      texto: t(
        "Países e regiões, raio de deslocação, épocas e dias exatos no calendário, idades e modalidades que preferes — e o valor que esperas por dia.",
        "Countries and regions, travel radius, seasons and exact days on the calendar, preferred age groups and camp types — plus your expected day rate."
      ),
    },
    {
      icon: MessageSquare,
      titulo: t("Recebe propostas e responde", "Get offers and reply"),
      texto: t(
        "Os organizadores pesquisam a bolsa por região, disponibilidade e certificações e falam contigo diretamente nas mensagens do portal.",
        "Organisers search the pool by region, availability and certifications and message you directly in the portal."
      ),
    },
  ];

  const funcoes = [
    {
      icon: Tent,
      titulo: t("Monitores de campo", "Camp monitors"),
      texto: t(
        "Acompanhamento de grupos, jogos, dinâmicas de equipa, atividades na natureza e dormidas.",
        "Group supervision, games, team dynamics, outdoor activities and overnight stays."
      ),
    },
    {
      icon: Award,
      titulo: t("Instrutores desportivos", "Sports instructors"),
      texto: t(
        "Surf, desportos náuticos, futebol, escalada, arvorismo, dança e artes marciais.",
        "Surf, watersports, football, climbing, treetop courses, dance and martial arts."
      ),
    },
    {
      icon: Users,
      titulo: t("Coordenadores", "Coordinators"),
      texto: t(
        "Chefes de equipa e coordenadores certificados (IPDJ) para gerir equipas e logística.",
        "Team leaders and certified coordinators (IPDJ) managing staff and logistics."
      ),
    },
    {
      icon: Languages,
      titulo: t("Oficinas, línguas e apoio NEE", "Workshops, languages & SEN support"),
      texto: t(
        "Oficinas criativas, ciência, línguas, socorrismo e apoio a necessidades educativas especiais.",
        "Creative workshops, science, languages, first aid and special educational needs support."
      ),
    },
  ];

  return (
    <main className="min-h-screen bg-slate-50 font-sans text-slate-900">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />

      {/* HERO */}
      <section className="border-b border-slate-200 bg-white">
        <div className="mx-auto grid max-w-6xl gap-10 px-4 py-12 md:grid-cols-2 md:items-center md:px-8 md:py-20">
          <div>
            <span className="inline-flex items-center gap-2 rounded-full bg-blue-50 px-3 py-1 text-xs font-semibold text-blue-700">
              <GraduationCap className="h-4 w-4" aria-hidden="true" />
              {t("Bolsa Nacional de Monitores · 16–35 anos", "National Monitor Pool · Ages 16–35")}
            </span>
            <h1 className="mt-4 text-3xl font-bold leading-tight tracking-tight md:text-5xl">
              {t(
                "O LinkedIn dos campos de férias, para quem neles trabalha.",
                "The LinkedIn of holiday camps, for the people who work in them."
              )}
            </h1>
            <p className="mt-4 max-w-xl text-base leading-relaxed text-slate-600 md:text-lg">
              {t(
                "Cria um perfil profissional gratuito, mostra as tuas certificações, línguas e disponibilidade — e deixa que campos de férias, clubes, associações e autarquias te encontrem e te façam propostas.",
                "Create a free professional profile, showcase your certifications, languages and availability — and let holiday camps, clubs, associations and municipalities find you and send you offers."
              )}
            </p>
            <div className="mt-7 flex flex-col gap-3 sm:flex-row">
              <Link
                href={`/${lang}/monitores/registo`}
                className="inline-flex items-center justify-center gap-2 rounded-xl bg-blue-600 px-6 py-3.5 text-sm font-semibold text-white no-underline transition-colors hover:bg-blue-700"
              >
                {t("Criar perfil gratuito", "Create free profile")}
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
              <Link
                href={`/${lang}/monitores/login`}
                className="inline-flex items-center justify-center rounded-xl border border-slate-300 bg-white px-6 py-3.5 text-sm font-semibold text-slate-800 no-underline transition-colors hover:border-blue-600 hover:text-blue-700"
              >
                {t("Já tenho perfil — entrar", "I have a profile — sign in")}
              </Link>
            </div>
            <ul className="mt-6 flex flex-wrap gap-x-5 gap-y-2 text-sm text-slate-600">
              {[
                t("Perfil gratuito", "Free profile"),
                t("Carnaval, Páscoa, verão e Natal", "Carnival, Easter, summer & Christmas"),
                t("Contacto direto com organizadores", "Direct contact with organisers"),
              ].map((item) => (
                <li key={item} className="flex items-center gap-1.5">
                  <Check className="h-4 w-4 text-green-600" aria-hidden="true" />
                  {item}
                </li>
              ))}
            </ul>
          </div>

          {/* Cartão de perfil ilustrativo (exemplo, sem dados reais) */}
          <div aria-hidden="true" className="mx-auto w-full max-w-md">
            <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
              <div className="h-20 bg-gradient-to-r from-blue-600 to-green-600" />
              <div className="px-6 pb-6">
                <div className="-mt-10 flex h-20 w-20 items-center justify-center rounded-full border-4 border-white bg-blue-100 text-2xl font-bold text-blue-700">
                  M
                </div>
                <p className="mt-3 text-lg font-bold">{t("O teu nome", "Your name")}</p>
                <p className="text-sm text-slate-600">
                  {t("Monitor de campos de férias · IPDJ", "Holiday camp monitor · IPDJ")}
                </p>
                <p className="mt-1 flex items-center gap-1 text-sm text-slate-500">
                  <MapPin className="h-4 w-4" /> Lisboa · Portugal
                </p>
                <div className="mt-4 flex flex-wrap gap-2">
                  {[t("Primeiros socorros", "First aid"), t("Inglês", "English"), t("Surf", "Surf")].map(
                    (chip) => (
                      <span
                        key={chip}
                        className="rounded-full bg-slate-100 px-3 py-1 text-xs font-medium text-slate-700"
                      >
                        {chip}
                      </span>
                    )
                  )}
                  <span className="rounded-full bg-green-50 px-3 py-1 text-xs font-semibold text-green-700">
                    {t("Disponível no verão", "Available in summer")}
                  </span>
                </div>
                <div className="mt-5">
                  <div className="flex items-center justify-between text-xs font-medium text-slate-500">
                    <span>{t("Força do perfil (exemplo)", "Profile strength (example)")}</span>
                    <span className="text-green-700">80%</span>
                  </div>
                  <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-slate-100">
                    <div className="h-full w-4/5 rounded-full bg-green-600" />
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* DUAS AUDIÊNCIAS */}
      <section className="mx-auto max-w-6xl px-4 py-12 md:px-8 md:py-16">
        <div className="grid gap-6 md:grid-cols-2">
          <article className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm md:p-8">
            <span className="inline-flex h-11 w-11 items-center justify-center rounded-xl bg-blue-50 text-blue-700">
              <Briefcase className="h-5 w-5" aria-hidden="true" />
            </span>
            <h2 className="mt-4 text-xl font-bold">{t("Para monitores", "For monitors")}</h2>
            <p className="mt-2 text-sm leading-relaxed text-slate-600">
              {t(
                "Um só perfil para todas as épocas: define disponibilidade uma vez, mantém-na atualizada e recebe propostas sem enviar currículos campo a campo.",
                "One profile for every season: set your availability once, keep it updated and receive offers without sending CVs camp by camp."
              )}
            </p>
            <Link
              href={`/${lang}/monitores/registo`}
              className="mt-5 inline-flex items-center gap-2 text-sm font-semibold text-blue-700 no-underline hover:underline"
            >
              {t("Criar o meu perfil", "Create my profile")}
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          </article>

          <article className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm md:p-8">
            <span className="inline-flex h-11 w-11 items-center justify-center rounded-xl bg-green-50 text-green-700">
              <Building className="h-5 w-5" aria-hidden="true" />
            </span>
            <h2 className="mt-4 text-xl font-bold">{t("Para organizadores", "For organisers")}</h2>
            <p className="mt-2 text-sm leading-relaxed text-slate-600">
              {t(
                "Pesquisa monitores por região, épocas, certificações e línguas, vê a compatibilidade com o teu campo e envia propostas diretamente pelo portal de parceiro.",
                "Search monitors by region, seasons, certifications and languages, see compatibility with your camp and send offers directly from the partner portal."
              )}
            </p>
            <Link
              href={`/${lang}/parceiro`}
              className="mt-5 inline-flex items-center gap-2 text-sm font-semibold text-green-700 no-underline hover:underline"
            >
              {t("Recrutar na HelloCamp", "Recruit on HelloCamp")}
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          </article>
        </div>
      </section>

      {/* COMO FUNCIONA */}
      <section className="border-y border-slate-200 bg-white">
        <div className="mx-auto max-w-6xl px-4 py-12 md:px-8 md:py-16">
          <h2 className="text-2xl font-bold tracking-tight md:text-3xl">
            {t("Como funciona", "How it works")}
          </h2>
          <ol className="mt-8 grid gap-6 md:grid-cols-3">
            {passos.map((passo, i) => (
              <li key={passo.titulo} className="rounded-2xl border border-slate-200 bg-slate-50 p-6">
                <div className="flex items-center gap-3">
                  <span className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-white text-blue-700 shadow-sm">
                    <passo.icon className="h-5 w-5" aria-hidden="true" />
                  </span>
                  <span className="text-xs font-bold uppercase tracking-wider text-slate-400">
                    {t("Passo", "Step")} {i + 1}
                  </span>
                </div>
                <h3 className="mt-4 text-base font-bold">{passo.titulo}</h3>
                <p className="mt-2 text-sm leading-relaxed text-slate-600">{passo.texto}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      {/* FUNÇÕES */}
      <section className="mx-auto max-w-6xl px-4 py-12 md:px-8 md:py-16">
        <h2 className="text-2xl font-bold tracking-tight md:text-3xl">
          {t("Que funções podes desempenhar", "Roles you can take on")}
        </h2>
        <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {funcoes.map((funcao) => (
            <article key={funcao.titulo} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
              <span className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-amber-50 text-amber-600">
                <funcao.icon className="h-5 w-5" aria-hidden="true" />
              </span>
              <h3 className="mt-3 text-sm font-bold">{funcao.titulo}</h3>
              <p className="mt-1.5 text-sm leading-relaxed text-slate-600">{funcao.texto}</p>
            </article>
          ))}
        </div>

        <div className="mt-10 flex flex-col gap-5 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm md:flex-row md:items-center md:justify-between md:p-8">
          <div className="flex gap-4">
            <span className="hidden h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-green-50 text-green-700 sm:inline-flex">
              <ShieldCheck className="h-5 w-5" aria-hidden="true" />
            </span>
            <div>
              <h3 className="text-base font-bold">
                {t("O teu CV e contactos não são públicos", "Your CV and contacts are not public")}
              </h3>
              <p className="mt-1 max-w-2xl text-sm leading-relaxed text-slate-600">
                {t(
                  "O perfil não aparece nos motores de busca nem ao público geral. Só organizadores com conta de parceiro na HelloCamp acedem à bolsa de recrutamento.",
                  "Your profile does not appear on search engines or to the general public. Only organisers with a HelloCamp partner account can access the recruitment pool."
                )}
              </p>
              <p className="mt-2 flex items-center gap-1.5 text-sm text-slate-500">
                <Globe className="h-4 w-4" aria-hidden="true" />
                {t(
                  "Queres trabalhar fora de Portugal? Indica os países no perfil.",
                  "Want to work outside Portugal? Add the countries to your profile."
                )}
              </p>
            </div>
          </div>
          <Link
            href={`/${lang}/monitores/registo`}
            className="inline-flex shrink-0 items-center justify-center gap-2 rounded-xl bg-blue-600 px-6 py-3.5 text-sm font-semibold text-white no-underline transition-colors hover:bg-blue-700"
          >
            {t("Começar agora", "Get started")}
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Link>
        </div>
      </section>
    </main>
  );
}
