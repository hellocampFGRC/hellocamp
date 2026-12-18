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
    path: "/cliente/mensagens",
    title: isEn ? "Family Messages" : "Mensagens da Família",
    description: isEn
      ? "Your messages with holiday camp organizers on HelloCamp."
      : "As suas mensagens com organizadores de campos de férias na HelloCamp.",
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
