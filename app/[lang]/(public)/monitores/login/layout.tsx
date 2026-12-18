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
    path: "/monitores/login",
    title: isEn ? "Monitor Log In" : "Login de Monitores",
    description: isEn
      ? "Access the HelloCamp National Monitor Pool portal."
      : "Aceda ao portal da Bolsa Nacional de Monitores da HelloCamp.",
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
