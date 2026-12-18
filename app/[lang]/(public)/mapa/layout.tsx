import type { Metadata } from "next";
import { buildMetadata } from "@/lib/seo";

// Metadata própria desta rota (a página é um Client Component).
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
    title: isEn ? "Holiday Camps Map" : "Mapa de Campos de Férias",
    description: isEn
      ? "Explore holiday camps near you on the map in Portugal and abroad and compare prices, ages and programs on HelloCamp."
      : "Explore no mapa os campos de férias perto de si em Portugal e no estrangeiro e compare preços, idades e programas na HelloCamp.",
  });
}

export default function MetadataLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return <>{children}</>;
}
