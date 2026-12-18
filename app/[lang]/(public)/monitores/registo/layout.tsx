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
    path: "/monitores/registo",
    title: isEn ? "Monitor Registration" : "Registo de Monitor",
    description: isEn
      ? "Create your free profile in the HelloCamp National Monitor Pool."
      : "Crie o seu perfil gratuito na Bolsa Nacional de Monitores da HelloCamp.",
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
