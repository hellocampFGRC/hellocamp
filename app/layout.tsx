import type { Metadata } from "next";
import { headers } from "next/headers";
import { Inter } from "next/font/google";
import { Analytics } from "@vercel/analytics/react";
import { SpeedInsights } from "@vercel/speed-insights/next";
import "./globals.css";
import {
  SITE_URL,
  DEFAULT_OG_IMAGE,
  buildTitle,
  buildDescription,
} from "@/lib/seo";

const inter = Inter({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700", "800", "900"],
  variable: "--font-inter",
  display: "swap",
});

// Título/descrição por defeito (fallback): curtos e sem canonical —
// cada página pública define o seu canonical/hreflang (lib/seo.ts),
// para nenhuma herdar o canonical da homepage.
const DEFAULT_TITLE = buildTitle(
  "Campos de Férias em Portugal e no Estrangeiro"
);
const DEFAULT_DESCRIPTION = buildDescription(
  "Descubra e reserve campos de férias de verão, Natal e Páscoa, surf, desporto e línguas em Portugal e no estrangeiro para crianças e jovens."
);

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: {
    default: DEFAULT_TITLE,
    template: "%s | HelloCamp",
  },
  description: DEFAULT_DESCRIPTION,
  keywords: [
    "campos de férias",
    "campos de férias portugal",
    "campos de férias de verão",
    "campos de férias de natal",
    "campos de férias da páscoa",
    "colónias de férias",
    "férias escolares crianças e jovens",
    "summer camps portugal",
    "holiday camps uk spain malta south africa",
    "junior surf camps",
    "youth holiday programs",
  ],
  authors: [{ name: "HelloCamp", url: SITE_URL }],
  creator: "HelloCamp",
  publisher: "HelloCamp",
  openGraph: {
    type: "website",
    locale: "pt_PT",
    alternateLocale: ["en_US"],
    url: SITE_URL,
    siteName: "HelloCamp",
    title: DEFAULT_TITLE,
    description: DEFAULT_DESCRIPTION,
    images: [
      {
        url: DEFAULT_OG_IMAGE,
        width: 1200,
        height: 630,
        alt: "HelloCamp — Campos de Férias em Portugal e no Estrangeiro",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: DEFAULT_TITLE,
    description: DEFAULT_DESCRIPTION,
    images: [DEFAULT_OG_IMAGE],
  },
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      "max-image-preview": "large",
      "max-snippet": -1,
      "max-video-preview": -1,
    },
  },
};

export default async function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  // O layout raiz não recebe o param [lang]; o proxy expõe o pathname em
  // x-pathname. Fallback "pt" (ex.: render sem proxy / rotas sem locale).
  const pathname = (await headers()).get("x-pathname") ?? "";
  const lang = pathname === "/en" || pathname.startsWith("/en/") ? "en" : "pt";

  return (
    <html lang={lang} className={inter.variable}>
      <body className="min-h-screen flex flex-col bg-[#F8FAFC] text-[#0F172A] font-sans antialiased selection:bg-[#F59E0B]/20 selection:text-[#0F172A]">
        {children}
        <Analytics />
        <SpeedInsights />
      </body>
    </html>
  );
}