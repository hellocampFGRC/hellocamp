import type { Metadata } from "next";
import SuperAdminShell from "./_components/SuperAdminShell";

// Backoffice interno: nunca indexar (o robots.txt bloqueia o crawl,
// mas isso não é mecanismo de exclusão garantido — o noindex é).
export const metadata: Metadata = {
  title: { absolute: "Superadmin | HelloCamp" },
  robots: { index: false, follow: false },
};

export default function SuperAdminLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ lang: string }>;
}) {
  return <SuperAdminShell params={params}>{children}</SuperAdminShell>;
}
