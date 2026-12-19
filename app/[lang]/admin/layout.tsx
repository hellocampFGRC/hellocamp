import type { Metadata } from "next";
import AdminShell from "./_components/AdminShell";

// Backoffice do parceiro: nunca indexar (o robots.txt bloqueia o crawl,
// mas isso não é mecanismo de exclusão garantido — o noindex é).
export const metadata: Metadata = {
  title: { absolute: "Portal do Parceiro | HelloCamp" },
  robots: { index: false, follow: false },
};

export default function AdminLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ lang: string }>;
}) {
  return <AdminShell params={params}>{children}</AdminShell>;
}
