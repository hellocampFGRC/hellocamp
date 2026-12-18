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
    path: "/registo",
    title: isEn ? "Create Account" : "Criar Conta",
    description: isEn
      ? "Create your HelloCamp account to book holiday camps and manage your children."
      : "Crie a sua conta HelloCamp para reservar campos de férias e gerir as suas crianças.",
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
