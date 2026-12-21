"use client";

import React, { useEffect, useState, use } from "react";
import { supabase } from "@/lib/supabase";
import { useRouter, usePathname } from "next/navigation";
import Link from "next/link";
import {
  Compass,
  Info,
  LogOut,
  MapPin,
  MessageSquare,
  Tent,
  UserRound,
} from "lucide-react";
import { BrandBar, PORTAL_PHOTOS } from "@/app/_components/PortalVisuals";

type MonitorResumo = {
  nome_completo?: string | null;
  fotografia_url?: string | null;
  distrito_residencia?: string | null;
  titulo_profissional?: string | null;
  disponivel?: boolean | null;
};

function NavLink({
  href,
  active,
  icon: Icon,
  text,
  badge,
}: {
  href: string;
  active: boolean;
  icon: React.ComponentType<{ className?: string }>;
  text: string;
  badge?: number;
}) {
  return (
    <Link
      href={href}
      aria-current={active ? "page" : undefined}
      className={`flex shrink-0 items-center gap-2.5 rounded-xl px-4 py-2.5 text-sm font-semibold no-underline transition-colors md:w-full md:justify-between ${
        active
          ? "bg-blue-600 text-white"
          : "text-slate-700 hover:bg-slate-100 hover:text-slate-900"
      }`}
    >
      <span className="flex items-center gap-2.5">
        <Icon className="h-4.5 w-4.5 shrink-0" />
        <span>{text}</span>
      </span>
      {badge !== undefined && badge > 0 && (
        <span className="rounded-full bg-amber-400 px-2 py-0.5 text-[11px] font-bold text-slate-900">
          {badge}
        </span>
      )}
    </Link>
  );
}

export default function PortalMonitorLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ lang: string }>;
}) {
  const { lang } = use(params);
  const router = useRouter();
  const pathname = usePathname();
  const isEn = lang === "en";
  const t = (pt: string, en: string) => (isEn ? en : pt);

  const [loading, setLoading] = useState(true);
  const [erro, setErro] = useState("");
  const [email, setEmail] = useState("");
  const [monitor, setMonitor] = useState<MonitorResumo | null>(null);
  const [unreadCount, setUnreadCount] = useState(0);

  useEffect(() => {
    let cancelado = false;
    const verifyMonitor = async () => {
      try {
        const {
          data: { session },
          error,
        } = await supabase.auth.getSession();
        if (error) throw error;
        if (!session) {
          router.push(`/${lang}/monitores/login`);
          return;
        }
        if (cancelado) return;
        setEmail(session.user.email || "");

        // select * para degradar sem as colunas novas da migration
        const [{ data: monData }, { count }] = await Promise.all([
          supabase.from("monitores").select("*").eq("id", session.user.id).maybeSingle(),
          supabase
            .from("mensagens_recrutamento")
            .select("*", { count: "exact", head: true })
            .eq("monitor_id", session.user.id)
            .eq("remetente", "parceiro")
            .eq("lida", false),
        ]);
        if (cancelado) return;
        setMonitor((monData as MonitorResumo) || null);
        setUnreadCount(count || 0);
      } catch {
        if (!cancelado) {
          setErro(
            t(
              "Não foi possível confirmar a tua sessão. Verifica a ligação e tenta novamente.",
              "We could not confirm your session. Check your connection and try again."
            )
          );
        }
      } finally {
        if (!cancelado) setLoading(false);
      }
    };
    verifyMonitor();
    return () => {
      cancelado = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [router, lang, pathname]);

  const handleLogout = async () => {
    await supabase.auth.signOut();
    router.push(`/${lang}/monitores`);
  };

  if (loading) {
    return (
      <div className="flex min-h-[60vh] flex-1 items-center justify-center bg-slate-50">
        <div
          className="h-10 w-10 animate-spin rounded-full border-4 border-blue-100 border-t-blue-600"
          role="status"
          aria-label={t("A carregar", "Loading")}
        />
      </div>
    );
  }

  if (erro) {
    return (
      <div className="flex min-h-[60vh] flex-1 items-center justify-center bg-slate-50 px-4">
        <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 text-center shadow-sm">
          <Info className="mx-auto h-8 w-8 text-amber-500" aria-hidden="true" />
          <p className="mt-3 text-sm text-slate-700">{erro}</p>
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="mt-5 rounded-xl bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-blue-700"
          >
            {t("Tentar novamente", "Try again")}
          </button>
        </div>
      </div>
    );
  }

  const nome = monitor?.nome_completo || t("Monitor HelloCamp", "HelloCamp monitor");

  return (
    <div className="flex min-h-screen w-full flex-1 flex-col bg-slate-50 font-sans md:flex-row">
      <aside className="z-20 w-full shrink-0 border-b border-slate-200 bg-white md:sticky md:top-0 md:flex md:h-screen md:w-72 md:flex-col md:border-b-0 md:border-r">
        {/* Cartão de identidade (estilo LinkedIn) */}
        <div className="hidden md:block">
          <div className="relative h-20 overflow-hidden">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={PORTAL_PHOTOS.monitores} alt="" aria-hidden="true" loading="lazy" className="absolute inset-0 h-full w-full object-cover" />
            <div aria-hidden="true" className="absolute inset-0 bg-gradient-to-r from-blue-900/45 to-green-900/25" />
          </div>
          <BrandBar />
          <div className="px-6 pb-5">
            <div className="-mt-8 flex h-16 w-16 items-center justify-center overflow-hidden rounded-full border-4 border-white bg-blue-100 text-xl font-bold text-blue-700">
              {monitor?.fotografia_url ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={monitor.fotografia_url} alt={nome} className="h-full w-full object-cover" />
              ) : (
                nome.charAt(0).toUpperCase()
              )}
            </div>
            <p className="mt-2 truncate text-base font-bold text-slate-900">{nome}</p>
            {monitor?.titulo_profissional && (
              <p className="truncate text-sm text-slate-600">{monitor.titulo_profissional}</p>
            )}
            {monitor?.distrito_residencia && (
              <p className="mt-0.5 flex items-center gap-1 text-sm text-slate-500">
                <MapPin className="h-3.5 w-3.5" aria-hidden="true" />
                {monitor.distrito_residencia}
              </p>
            )}
            {monitor?.disponivel && (
              <span className="mt-2 inline-flex items-center gap-1.5 rounded-full bg-green-50 px-2.5 py-1 text-xs font-semibold text-green-700">
                <span className="h-2 w-2 rounded-full bg-green-500" />
                {t("Disponível para propostas", "Open to offers")}
              </span>
            )}
          </div>
        </div>

        <nav
          aria-label={t("Portal do monitor", "Monitor portal")}
          className="flex items-center gap-2 overflow-x-auto p-3 md:flex-col md:items-stretch md:overflow-visible md:border-t md:border-slate-100 md:p-4"
        >
          <span className="flex shrink-0 items-center gap-2 px-2 text-sm font-bold text-slate-900 md:hidden">
            <Tent className="h-5 w-5 text-blue-600" aria-hidden="true" />
            {t("Portal do Monitor", "Monitor Portal")}
          </span>
          <NavLink
            href={`/${lang}/monitores/portal/perfil`}
            active={pathname.includes("/perfil")}
            icon={UserRound}
            text={t("O meu perfil", "My profile")}
          />
          <NavLink
            href={`/${lang}/monitores/portal/mensagens`}
            active={pathname.includes("/mensagens")}
            icon={MessageSquare}
            text={t("Propostas", "Offers")}
            badge={unreadCount}
          />
          <NavLink
            href={`/${lang}/pesquisa`}
            active={false}
            icon={Compass}
            text={t("Explorar campos", "Explore camps")}
          />
          <button
            type="button"
            onClick={handleLogout}
            className="ml-auto flex shrink-0 items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold text-slate-600 hover:bg-red-50 hover:text-red-600 md:hidden"
          >
            <LogOut className="h-4 w-4" aria-hidden="true" />
            {t("Sair", "Sign out")}
          </button>
        </nav>

        <div className="mt-auto hidden border-t border-slate-100 p-4 md:block">
          {email && <p className="mb-3 truncate px-2 text-xs text-slate-500">{email}</p>}
          <button
            type="button"
            onClick={handleLogout}
            className="flex w-full items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 transition-colors hover:border-red-200 hover:bg-red-50 hover:text-red-600"
          >
            <LogOut className="h-4 w-4" aria-hidden="true" />
            {t("Terminar sessão", "Sign out")}
          </button>
        </div>
      </aside>

      <main className="w-full min-w-0 flex-1">{children}</main>
    </div>
  );
}
