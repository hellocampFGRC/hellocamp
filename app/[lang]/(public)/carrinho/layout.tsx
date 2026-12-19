import type { Metadata } from "next";
import { buildMetadata } from "@/lib/seo";

// Carrinho é transacional e pessoal: noindex (antes herdava a metadata
// da homepage, indexável e com canonical para a home).
export async function generateMetadata({
  params,
}: {
  params: Promise<{ lang: string }>;
}): Promise<Metadata> {
  const { lang } = await params;
  const isEn = lang === "en";
  return buildMetadata({
    lang,
    path: "/carrinho",
    title: isEn ? "Your Cart" : "O Seu Carrinho",
    description: isEn
      ? "Review the holiday camps in your cart and complete your booking on HelloCamp."
      : "Reveja os campos de férias no seu carrinho e conclua a reserva na HelloCamp.",
    indexable: false,
    follow: false,
  });
}

export default function CarrinhoLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return <>{children}</>;
}
