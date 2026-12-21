"use client";

import React, { useEffect, useState, use } from "react";
import { supabase } from "@/lib/supabase";
import { useRouter, usePathname } from "next/navigation";
import Link from "next/link";
import {
  BarChart3,
  Building2,
  FileText,
  LayoutDashboard,
  LogOut,
  Mail,
  Menu,
  NotebookPen,
  Tent,
  Users,
  Wallet,
  X,
} from "lucide-react";
import { BrandBar } from "@/app/_components/PortalVisuals";

export default function SuperAdminLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ lang: string }>;
}) {
  const { lang } = use(params);
  const isEn = lang === "en";
  const t = (pt: string, en: string) => (isEn ? en : pt);
  const router = useRouter();
  const pathname = usePathname();

  const [estado, setEstado] = useState<"loading" | "ok" | "negado">("loading");
  const [userEmail, setUserEmail] = useState("");
  const [menuAberto, setMenuAberto] = useState(false);
  const [pendentes, setPendentes] = useState<{ campos: number; contratos: number }>({
    campos: 0,
    contratos: 0,
  });

  useEffect(() => {
    (async () => {
      const {
        data: { session },
      } = await supabase.auth.getSession();
      if (!session) {
        router.push(`/${lang}/login`);
        return;
      }
      // Guarda real: só is_superadmin entra (antes bastava ter sessão).
      const { data: perfil } = await supabase
        .from("perfis")
        .select("is_superadmin")
        .eq("id", session.user.id)
        .maybeSingle();
      if (!perfil?.is_superadmin) {
        setEstado("negado");
        return;
      }
      setUserEmail(session.user.email || "");
      setEstado("ok");

      const [{ count: camposPendentes }, { count: contratosPendentes }] =
        await Promise.all([
          supabase
            .from("campos")
            .select("id", { count: "exact", head: true })
            .neq("status_aprovacao", "Aprovado"),
          supabase
            .from("perfis")
            .select("id", { count: "exact", head: true })
            .in("role", ["organizador", "autarquia"])
            .neq("status_contrato", "Aprovado"),
        ]);
      setPendentes({
        campos: camposPendentes || 0,
        contratos: contratosPendentes || 0,
      });
    })();
  }, [lang, router]);

  const handleLogout = async () => {
    await supabase.auth.signOut();
    router.push(`/${lang}/login`);
  };

  if (estado === "loading") {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center text-slate-500 text-sm font-medium">
        {t("A carregar…", "Loading…")}
      </div>
    );
  }

  if (estado === "negado") {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center p-6">
        <div className="bg-white border border-slate-200 rounded-lg p-8 max-w-md text-center shadow-sm">
          <h1 className="text-xl font-bold text-slate-900 m-0">
            {t("Acesso restrito", "Restricted access")}
          </h1>
          <p className="text-sm text-slate-600 mt-3">
            {t(
              "Esta área é apenas para a equipa HelloCamp (superadmin). A sua conta não tem essa permissão.",
              "This area is for the HelloCamp team only (superadmin). Your account does not have that permission."
            )}
          </p>
          <Link
            href={`/${lang}`}
            className="inline-block mt-5 rounded-md bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white no-underline hover:bg-blue-700"
          >
            {t("Voltar ao site", "Back to site")}
          </Link>
        </div>
      </div>
    );
  }

  const nav = [
    { href: `/${lang}/superadmin`, label: t("Visão geral", "Overview"), icon: LayoutDashboard, exact: true },
    { href: `/${lang}/superadmin/parceiros`, label: t("Parceiros", "Partners"), icon: Building2 },
    { href: `/${lang}/superadmin/campos`, label: t("Campos", "Camps"), icon: Tent, badge: pendentes.campos },
    { href: `/${lang}/superadmin/contratos`, label: t("Contratos", "Agreements"), icon: FileText, badge: pendentes.contratos },
    { href: `/${lang}/superadmin/leads`, label: "Leads", icon: Users },
    { href: `/${lang}/superadmin/faturacao`, label: t("Faturação", "Billing"), icon: Wallet },
    { href: `/${lang}/superadmin/emails`, label: "Emails", icon: Mail },
    { href: `/${lang}/superadmin/blog`, label: "Blog", icon: NotebookPen },
    { href: `/${lang}/superadmin/estatisticas`, label: t("Estatísticas", "Statistics"), icon: BarChart3 },
  ];

  const outroLang = isEn ? "pt" : "en";
  const hrefOutroLang = pathname.replace(/^\/(pt|en)(?=\/|$)/, `/${outroLang}`);

  const sidebar = (
    <div className="flex flex-col h-full">
      <BrandBar />
      <div className="px-5 py-5 border-b border-slate-200">
        <Link href={`/${lang}/superadmin`} className="no-underline">
          <span className="text-xl font-black tracking-tight text-slate-900">
            Hello<span className="text-amber-500">Camp</span>
          </span>
        </Link>
        <span className="block mt-1 text-xs font-semibold uppercase tracking-widest text-slate-400">
          Superadmin
        </span>
      </div>

      <nav aria-label={t("Navegação superadmin", "Superadmin navigation")} className="flex-1 overflow-y-auto p-3 space-y-1">
        {nav.map((item) => {
          const active = item.exact
            ? pathname === item.href
            : pathname.startsWith(item.href);
          const Icon = item.icon;
          return (
            <Link
              key={item.href}
              href={item.href}
              onClick={() => setMenuAberto(false)}
              aria-current={active ? "page" : undefined}
              className={`flex items-center gap-3 rounded-md px-3 py-2.5 text-sm no-underline transition-colors focus-visible:outline-2 focus-visible:outline-blue-600 ${
                active
                  ? "bg-blue-50 text-blue-700 font-semibold shadow-[inset_3px_0_0_#2563eb]"
                  : "text-slate-600 font-medium hover:bg-slate-100 hover:text-slate-900"
              }`}
            >
              <Icon className="h-[18px] w-[18px] shrink-0" aria-hidden="true" />
              <span className="flex-1">{item.label}</span>
              {item.badge ? (
                <span className="rounded-full bg-amber-100 text-amber-800 text-[11px] font-bold px-2 py-0.5">
                  {item.badge}
                </span>
              ) : null}
            </Link>
          );
        })}
      </nav>

      <div className="border-t border-slate-200 p-4 space-y-2">
        <p className="text-xs text-slate-500 truncate m-0" title={userEmail}>
          {userEmail}
        </p>
        <div className="flex gap-2">
          <Link
            href={hrefOutroLang}
            className="flex-1 text-center rounded-md border border-slate-300 px-3 py-2 text-sm font-semibold text-slate-700 no-underline hover:bg-slate-50"
          >
            {isEn ? "Português" : "English"}
          </Link>
          <Link
            href={`/${lang}`}
            target="_blank"
            className="flex-1 text-center rounded-md border border-slate-300 px-3 py-2 text-sm font-semibold text-slate-700 no-underline hover:bg-slate-50"
          >
            {t("Ver site", "View site")}
          </Link>
        </div>
        <button
          type="button"
          onClick={handleLogout}
          className="w-full inline-flex items-center justify-center gap-2 rounded-md border border-slate-300 bg-white px-3 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
        >
          <LogOut className="h-4 w-4" aria-hidden="true" />
          {t("Terminar sessão", "Sign out")}
        </button>
      </div>
    </div>
  );

  return (
    <div className="superadmin-shell min-h-screen bg-slate-50 font-sans text-slate-900">
      {/* Barra superior mobile */}
      <header className="md:hidden sticky top-0 z-30 bg-white border-b border-slate-200 px-4 py-3 flex items-center justify-between">
        <span className="text-lg font-black tracking-tight">
          Hello<span className="text-amber-500">Camp</span>
          <span className="ml-2 text-[11px] font-semibold uppercase tracking-widest text-slate-400">
            Superadmin
          </span>
        </span>
        <button
          type="button"
          onClick={() => setMenuAberto((v) => !v)}
          aria-expanded={menuAberto}
          aria-label={menuAberto ? t("Fechar menu", "Close menu") : t("Abrir menu", "Open menu")}
          className="inline-flex items-center justify-center h-10 w-10 rounded-md border border-slate-300 bg-white cursor-pointer"
        >
          {menuAberto ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
        </button>
      </header>
      {menuAberto && (
        <div className="md:hidden bg-white border-b border-slate-200 max-h-[calc(100vh-57px)] overflow-y-auto">
          {sidebar}
        </div>
      )}

      <div className="flex">
        <aside className="hidden md:block w-60 shrink-0 bg-white border-r border-slate-200 sticky top-0 h-screen">
          {sidebar}
        </aside>
        <main className="flex-1 min-w-0 p-4 sm:p-6 lg:p-8">
          <div className="mx-auto max-w-6xl">{children}</div>
        </main>
      </div>
    </div>
  );
}
