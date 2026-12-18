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
    path: "/login",
    title: isEn ? "Log In" : "Entrar na Conta",
    description: isEn
      ? "Access your HelloCamp account to manage bookings, children and messages."
      : "Aceda à sua conta HelloCamp para gerir reservas, crianças e mensagens.",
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
