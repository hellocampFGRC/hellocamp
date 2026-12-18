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
    path: "/cliente/dashboard",
    title: isEn ? "My Bookings" : "As Minhas Reservas",
    description: isEn
      ? "View and manage your holiday camp bookings on HelloCamp."
      : "Veja e gira as suas reservas de campos de férias na HelloCamp.",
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
