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
    path: "/cliente/favoritos",
    title: isEn ? "Favourite Camps" : "Campos Favoritos",
    description: isEn
      ? "Your favourite holiday camps saved on HelloCamp."
      : "Os seus campos de férias favoritos guardados na HelloCamp.",
    indexable: false,
  });
}

export default function MetadataLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return <>{children}</>;
}
