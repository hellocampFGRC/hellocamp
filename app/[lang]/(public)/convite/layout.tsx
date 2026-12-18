import type { Metadata } from "next";
import { buildMetadata } from "@/lib/seo";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ lang: string }>;
}): Promise<Metadata> {
  const { lang } = await params;
  const isEn = lang === "en";
  return buildMetadata({
    lang,
    path: "/convite",
    title: isEn ? "Special Invitation" : "Convite Especial",
    description: isEn
      ? "You have received a special invitation from HelloCamp."
      : "Recebeu um convite especial da HelloCamp.",
    indexable: false,
    follow: false,
  });
}

export default function ConviteLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return <>{children}</>;
}
