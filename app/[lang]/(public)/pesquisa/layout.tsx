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
    path: "/pesquisa",
    title: isEn ? "Search Holiday Camps" : "Pesquisar Campos de Férias",
    description: isEn
      ? "Search and compare holiday camps by district, age, category and price in Portugal and abroad. Book online on HelloCamp."
      : "Pesquise e compare campos de férias por distrito, idade, categoria e preço em Portugal e no estrangeiro. Reserve online na HelloCamp.",
    keywords: isEn
      ? ["holiday camps", "summer camps Portugal", "surf camp", "language camp", "kids activities"]
      : ["campos de férias", "colónias de férias", "campo de férias verão", "surf camp Portugal", "atividades crianças"],
  });
}

export default function MetadataLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return <>{children}</>;
}
