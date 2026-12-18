import type { Metadata } from "next";
import { getDictionary } from "@/lib/getDictionary";
import {
  SITE_URL,
  DEFAULT_OG_IMAGE,
  alternates,
  buildTitle,
  buildDescription,
  normalizeLang,
} from "@/lib/seo";
import Header from "./components/header";
import Footer from "./components/Footer";
import { Analytics } from "@vercel/analytics/react";
import { SpeedInsights } from "@vercel/speed-insights/next";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ lang: string }>;
}): Promise<Metadata> {
  const { lang: rawLang } = await params;
  const lang = normalizeLang(rawLang);
  const isEn = lang === "en";

  // Fallback PT/EN para páginas públicas sem metadata própria.
  // O canonical/hreflang daqui é o da homepage; cada página indexável
  // define o seu (lib/seo.ts) e as noindex anulam-no explicitamente.
  const title = buildTitle(
    isEn
      ? "Holiday Camps in Portugal and Europe"
      : "Campos de Férias em Portugal e na Europa"
  );
  const description = buildDescription(
    isEn
      ? "Discover and book holiday camps, sports programs and creative workshops for children and teens in Portugal and Europe."
      : "Descubra e reserve campos de férias, programas desportivos e workshops criativos para crianças e jovens em Portugal e na Europa."
  );

  return {
    metadataBase: new URL(SITE_URL),
    title: {
      template: "%s | HelloCamp",
      default: title,
    },
    description,
    alternates: alternates(lang, ""),
    openGraph: {
      title,
      description,
      url: `${SITE_URL}/${lang}`,
      siteName: "HelloCamp",
      images: [
        {
          url: DEFAULT_OG_IMAGE,
          width: 1200,
          height: 630,
          alt: title,
        },
      ],
      locale: isEn ? "en_US" : "pt_PT",
      alternateLocale: isEn ? ["pt_PT"] : ["en_US"],
      type: "website",
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
      images: [DEFAULT_OG_IMAGE],
    },
    robots: {
      index: true,
      follow: true,
    },
  };
}

export default async function PublicLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ lang: string }>;
}) {
  const { lang } = await params;
  const dict = await getDictionary(lang as "pt" | "en");

  return (
    <div className="flex flex-col min-h-screen">
      <Header dict={dict} lang={lang} />

      <main className="flex-grow flex flex-col w-full">{children}</main>

      <Footer dict={dict} lang={lang} />

      <Analytics />
      <SpeedInsights />
    </div>
  );
}