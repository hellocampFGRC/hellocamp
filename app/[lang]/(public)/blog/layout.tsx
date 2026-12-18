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
    path: "/blog",
    title: isEn ? "Blog: Guides for Parents & Organizers" : "Blog: Guias para Pais e Organizadores",
    description: isEn
      ? "Articles and guides about holiday camps: choosing, preparing and booking for parents, and promoting and managing programs for organizers."
      : "Artigos e guias sobre campos de férias: como escolher, preparar e reservar, e como divulgar e gerir programas para organizadores.",
    keywords: isEn
      ? ["holiday camps guide", "summer camps portugal", "choosing a camp for children", "camp preparation parents"]
      : ["campos de férias guia pais", "como escolher campo de férias", "preparar criança campo de férias", "colónias de férias portugal"],
  });
}

export default function MetadataLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return <>{children}</>;
}
