import Link from "next/link";
import { Metadata } from "next";
import { buildMetadata } from "@/lib/seo";
import { PLANO_DESTAQUE } from "@/lib/campoFlexivel";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ lang: string }>;
}): Promise<Metadata> {
  const { lang } = await params;
  const isEn = lang === "en";
  return buildMetadata({
    lang,
    path: "/parceiro/destaque",
    title: isEn ? "Featured Plan for Camps" : "Plano Destaque para Campos",
    description: isEn
      ? "Put your holiday camp at the top of HelloCamp search, with Instagram promotion included. Monthly plan, cancel anytime."
      : "Coloque o seu campo de férias no topo das pesquisas HelloCamp, com divulgação no Instagram incluída. Plano mensal, sem fidelização.",
    keywords: isEn
      ? ["promote summer camp", "featured camp listing", "hellocamp partners"]
      : ["destacar campo de férias", "promover campo de férias", "parceiros hellocamp"],
  });
}

export default async function DestaqueLanding({
  params,
}: {
  params: Promise<{ lang: string }>;
}) {
  const { lang } = await params;
  const isEn = lang === "en";
  const t = (pt: string, en: string) => (isEn ? en : pt);

  const beneficios = [
    {
      titulo: t("Topo das pesquisas", "Top of search"),
      texto: t(
        "Os campos em destaque aparecem primeiro nas pesquisas e páginas de categoria, identificados com o selo Destaque. Quem procura vê logo o seu campo.",
        "Featured camps appear first in search and category pages, clearly labelled Featured. Families see your camp first."
      ),
    },
    {
      titulo: t("Marketing no Instagram incluído", "Instagram marketing included"),
      texto: t(
        `${PLANO_DESTAQUE.instagram.posts} publicação e ${PLANO_DESTAQUE.instagram.stories} stories por mês no @hellocamp.pt, com as suas fotos reais e identificação do seu perfil.`,
        `${PLANO_DESTAQUE.instagram.posts} post and ${PLANO_DESTAQUE.instagram.stories} stories per month on @hellocamp.pt, with your real photos and your profile tagged.`
      ),
    },
    {
      titulo: t("Gestão completa, sem custos fixos", "Full management, no fixed costs"),
      texto: t(
        "Reservas, fichas dos participantes, pagamentos, mensagens e recrutamento de monitores num só portal — para poder deixar outras ferramentas. Publicar continua gratuito; a comissão de 12% só se aplica a reservas concretizadas.",
        "Bookings, participant records, payments, messages and staff recruitment in one portal — so you can drop other tools. Listing stays free; the 12% commission applies only to completed bookings."
      ),
    },
  ];

  return (
    <main className="min-h-screen bg-slate-50 font-sans text-slate-900 pb-24">
      <section className="bg-slate-900 text-white pt-20 pb-16 px-4">
        <div className="max-w-3xl mx-auto text-center">
          <p className="text-xs font-bold uppercase tracking-widest text-amber-400">
            {t("Para organizadores", "For organisers")}
          </p>
          <h1 className="text-3xl md:text-5xl font-black tracking-tight mt-3">
            {t("O seu campo primeiro, quando os pais procuram.", "Your camp first, when parents search.")}
          </h1>
          <p className="text-slate-300 mt-4 text-lg">
            {t(
              "Plano Destaque: mensalidade simples, sem fidelização. Ative nos meses de inscrições e pause no resto do ano.",
              "Featured Plan: a simple monthly fee, no lock-in. Switch it on during enrolment months and pause the rest of the year."
            )}
          </p>
          <p className="mt-6">
            <span className="text-4xl font-black">{PLANO_DESTAQUE.precoMensal}€</span>
            <span className="text-slate-300">/{t("mês", "month")}</span>
          </p>
          <p className="text-sm text-slate-400">
            {t(
              `Até ${PLANO_DESTAQUE.camposIncluidos} campos incluídos · +${PLANO_DESTAQUE.precoCampoExtra}€/mês por campo extra · cancele quando quiser`,
              `Up to ${PLANO_DESTAQUE.camposIncluidos} camps included · +€${PLANO_DESTAQUE.precoCampoExtra}/month per extra camp · cancel anytime`
            )}
          </p>
          <div className="mt-8 flex flex-wrap justify-center gap-3">
            <Link
              href={`/${lang}/admin/destaque`}
              className="rounded-md bg-blue-600 px-6 py-3 font-bold text-white no-underline hover:bg-blue-700"
            >
              {t("Ativar no meu portal", "Activate in my portal")}
            </Link>
            <Link
              href={`/${lang}/parceiro`}
              className="rounded-md border border-slate-600 px-6 py-3 font-bold text-white no-underline hover:bg-slate-800"
            >
              {t("Ainda não sou parceiro", "I am not a partner yet")}
            </Link>
          </div>
        </div>
      </section>

      <section className="max-w-4xl mx-auto px-4 -mt-8 grid gap-4 md:grid-cols-3">
        {beneficios.map((b) => (
          <article key={b.titulo} className="rounded-lg border border-slate-200 bg-white p-5 shadow-sm">
            <h2 className="text-base font-bold m-0">{b.titulo}</h2>
            <p className="text-sm text-slate-600 mt-2 mb-0">{b.texto}</p>
          </article>
        ))}
      </section>

      <section className="max-w-3xl mx-auto px-4 mt-10 rounded-lg border border-slate-200 bg-white p-6">
        <h2 className="text-lg font-bold m-0">{t("Como funciona", "How it works")}</h2>
        <ol className="text-sm text-slate-600 space-y-2 mt-3 pl-5">
          <li>{t("Entre no portal do parceiro e abra Plano Destaque.", "Open the partner portal and go to Featured Plan.")}</li>
          <li>{t("Escolha os campos que quer no topo e confirme o pagamento seguro via Stripe.", "Choose the camps you want on top and confirm secure payment via Stripe.")}</li>
          <li>{t("O selo Destaque aparece de imediato nas pesquisas; a nossa equipa agenda a divulgação no Instagram.", "The Featured label appears in search right away; our team schedules your Instagram promotion.")}</li>
          <li>{t("Cancele quando quiser no portal — o destaque fica ativo até ao fim do mês pago.", "Cancel anytime in the portal — featuring stays active until the end of the paid month.")}</li>
        </ol>
        <p className="text-xs text-slate-400 mt-4 mb-0">
          {t(
            "Transparência: os campos em destaque são identificados como tal. A ordem dos restantes campos não muda e nenhum campo é escondido.",
            "Transparency: featured camps are labelled as such. The order of other camps does not change and no camp is hidden."
          )}
        </p>
      </section>
    </main>
  );
}
