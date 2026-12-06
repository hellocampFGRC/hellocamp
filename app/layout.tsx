import type { Metadata } from "next";
import { Inter } from "next/font/google";
import { Analytics } from "@vercel/analytics/react";
import { SpeedInsights } from "@vercel/speed-insights/next";
import "./globals.css";

const inter = Inter({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700", "800", "900"],
  variable: "--font-inter",
  display: "swap",
});

const SITE_URL = "https://www.hellocamp.pt";
const DEFAULT_OG_IMAGE = `${SITE_URL}/og-image.jpg`;

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: {
    default:
      "HelloCamp | Campos de Férias em Portugal, Verão, Natal, Páscoa e no Estrangeiro",
    template: "%s | HelloCamp",
  },
  description:
    "Descubra e reserve campos de férias, colónias de verão, programas de Natal e Páscoa, surf, desporto e línguas em Portugal e no estrangeiro (Reino Unido, Espanha, Malta, Itália, Marrocos e África do Sul).",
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
  alternates: {
    canonical: `${SITE_URL}/pt`,
    languages: {
      "pt-PT": `${SITE_URL}/pt`,
      "en-US": `${SITE_URL}/en`,
      "x-default": `${SITE_URL}/pt`,
    },
  },
  openGraph: {
    type: "website",
    locale: "pt_PT",
    alternateLocale: ["en_US"],
    url: SITE_URL,
    siteName: "HelloCamp",
    title:
      "HelloCamp | Campos de Férias em Portugal, Verão, Natal, Páscoa e no Estrangeiro",
    description:
      "Compare e reserve campos de férias de verão, Natal, Páscoa, desporto, surf e línguas em Portugal, Reino Unido, Espanha, Malta, Marrocos e África do Sul.",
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
    title:
      "HelloCamp | Campos de Férias em Portugal, Verão, Natal, Páscoa e no Estrangeiro",
    description:
      "Campos de férias e atividades escolares em Portugal e no estrangeiro (UK, Espanha, Malta, África do Sul e mais).",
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

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="pt" className={inter.variable}>
      <body className="min-h-screen flex flex-col bg-[#F8FAFC] text-[#0F172A] font-sans antialiased selection:bg-[#F59E0B]/20 selection:text-[#0F172A]">
        {children}
        <Analytics />
        <SpeedInsights />
      </body>
    </html>
  );
}