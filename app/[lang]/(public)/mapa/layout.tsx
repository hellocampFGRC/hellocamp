import type { Metadata } from "next";
import { buildMetadata } from "@/lib/seo";

// Metadata própria desta rota (a página é um Client Component).
// buildMetadata garante title <= 60 (com " | HelloCamp"), description
// <= 160, canonical próprio e hreflang pt-PT/en-US/x-default.
// Não duplicar title/meta na page.tsx (sem <head> manual).
export async function generateMetadata({
  params,
}: {
  params: Promise<{ lang: string }>;
}): Promise<Metadata> {
  const { lang } = await params;
  const isEn = lang === "en";
  return buildMetadata({
    lang,
    path: "/mapa",
    // PT: 36 + sufixo = 48 chars; EN: 36 + sufixo = 48 chars.
    title: isEn
      ? "Holiday Camps Map: Portugal & Abroad"
      : "Mapa de Campos de Férias em Portugal",
    description: isEn
      ? "Explore holiday camps near you on the map in Portugal and abroad and compare prices, ages and programs on HelloCamp."
      : "Explore no mapa os campos de férias perto de si em Portugal e no estrangeiro e compare preços, idades e programas na HelloCamp.",
    keywords: isEn
      ? [
          "holiday camps map",
          "summer camps portugal map",
          "camps near me portugal",
          "surf camps map",
          "kids holiday camps abroad",
        ]
      : [
          "mapa campos de férias",
          "campos de férias perto de mim",
          "campos de férias portugal mapa",
          "colónias de férias mapa",
          "surf camps portugal",
        ],
  });
}

export default function MetadataLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return <>{children}</>;
}
