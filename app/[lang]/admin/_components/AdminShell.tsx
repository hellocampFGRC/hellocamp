"use client";

import React, { useEffect, useState, use } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { supabase } from "@/lib/supabase";
import PartnerTour, { TOUR_OPEN_EVENT } from "./PartnerTour";
import { BrandBar } from "@/app/_components/PortalVisuals";
import { Building2, ChartColumn, ClipboardList, Landmark, LayoutDashboard, Link2, MessageCircle, NotebookPen, Sparkles, Tent, Users, Wallet } from "lucide-react";

function normalizeStr(raw?: unknown): string {
  if (!raw) return "";
  return String(raw)
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();
}

function isPortugueseLocation(texto: string, email = ""): boolean {
  const t = normalizeStr(texto);
  const e = normalizeStr(email);

  if (
    /\b(portugal|portugues|portuguese|lisboa|lisbon|porto|faro|algarve|coimbra|braga|santarem|setubal|aveiro|leiria|evora|beja|viseu|guarda|vila real|viana do castelo|braganca|castelo branco|portalegre|madeira|acores|cascais|sintra|oeiras|almada|amadora|matosinhos|anadia|estoril|brasil|brazil)\b/i.test(
      t
    )
  ) {
    return true;
  }

  if (e.endsWith(".pt") || e.endsWith(".br")) {
    return true;
  }

  return false;
}

function detectPartnerLang(perfil: any, campos: any[]): "pt" | "en" {
  // Autarquias portuguesas abrem sempre em PT
  if (perfil?.role === "autarquia") {
    return "pt";
  }

  // 1. Prioridade máxima: país dos campos do parceiro
  if (Array.isArray(campos) && campos.length > 0) {
    const campoComPais = campos.find((c) => c?.pais || c?.pais_en);
    if (campoComPais) {
      const pais = normalizeStr(campoComPais.pais || campoComPais.pais_en);
      return /\b(portugal|brasil|brazil)\b/i.test(pais) ? "pt" : "en";
    }

    // Se os campos não tiverem país preenchido, verifica local / Distrito
    const locaisTexto = campos
      .map((c) => `${c?.local || ""} ${c?.Distrito || ""}`)
      .join(" ");
    if (isPortugueseLocation(locaisTexto)) {
      return "pt";
    }
  }

  // 2. Fallback pela morada_sede e e-mail do perfil
  const morada = perfil?.morada_sede || "";
  const email = perfil?.email_publico || perfil?.email || "";
  if (isPortugueseLocation(morada, email)) {
    return "pt";
  }

  // 3. Tudo o resto abre em Inglês
  return "en";
}

export default function AdminPartnerLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ lang: string }>;
}) {
  const { lang } = use(params);
  const pathname = usePathname();
  const router = useRouter();

  // Qualquer idioma na URL diferente de "pt" é tratado como "en"
  const activeLang: "pt" | "en" = lang === "pt" ? "pt" : "en";
  const isEn = activeLang === "en";

  const [empresaNome, setEmpresaNome] = useState<string>("");
  const [userId, setUserId] = useState<string>("");
  const [userRole, setUserRole] = useState<string>("organizador");
  const [statusContrato, setStatusContrato] = useState<string>("Pendente");
  const [unreadCount, setUnreadCount] = useState<number>(0);
  const [pendingExternalCount, setPendingExternalCount] = useState<number>(0);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [ready, setReady] = useState(false);

  const isAutarquia = userRole === "autarquia";

  useEffect(() => {
    const loadPartnerInfo = async () => {
      const {
        data: { session },
      } = await supabase.auth.getSession();
      if (!session) {
        router.push(`/${activeLang}/login`);
        return;
      }

      const uid = session.user.id;
      setUserId(uid);

      const [
        { data: perfil },
        { count },
        { data: camposParceiro },
        { data: reservasParceiro },
      ] = await Promise.all([
        supabase
          .from("perfis")
          .select(
            "role, empresa_nome, nome_empresa, nome, nome_completo, status_contrato, morada_sede, email, email_publico, modalidade_reserva, is_superadmin"
          )
          .eq("id", uid)
          .maybeSingle(),
        supabase
          .from("mensagens")
          .select("*", { count: "exact", head: true })
          .eq("receiver_id", uid)
          .eq("lida", false),
        supabase
          .from("campos")
          .select('pais, pais_en, local, "Distrito", modalidade_reserva')
          .eq("organizador_id", uid),
        supabase
          .from("reservas")
          .select("origem, status, metodo_pagamento, status_lead_externo")
          .eq("organizador_id", uid),
      ]);

      // Deteção automática de idioma (PT ou EN) e sincronização da rota
      // SuperAdmin fica livre para testar /pt/admin e /en/admin manualmente
      const langPref = (() => { try { return localStorage.getItem("hellocamp-partner-lang"); } catch { return null; } })();
      if (perfil && !perfil.is_superadmin && !langPref) {
        const detectedLang = detectPartnerLang(perfil, camposParceiro || []);
        if (detectedLang !== lang && pathname) {
          const segments = pathname.split("/");
          segments[1] = detectedLang;
          const search =
            typeof window !== "undefined" ? window.location.search : "";
          router.replace(`${segments.join("/")}${search}`);
          return;
        }
      }

      if (perfil) {
        setUserRole(perfil.role || "organizador");
        setEmpresaNome(
          perfil.empresa_nome ||
            perfil.nome_empresa ||
            perfil.nome ||
            perfil.nome_completo ||
            (isEn ? "Partner" : "Parceiro")
        );
        setStatusContrato(perfil.status_contrato || "Pendente");
      }

      // Contar cliques de link externo ainda por confirmar pelo parceiro
      const pendentesExt = (reservasParceiro || []).filter((r: any) => {
        const isExt =
          r.origem === "link_externo" ||
          String(r.status || "").toLowerCase().includes("lead") ||
          String(r.metodo_pagamento || "").toLowerCase().includes("externo");
        const st = r.status_lead_externo || "pendente_confirmacao";
        return isExt && st === "pendente_confirmacao";
      }).length;

      setPendingExternalCount(pendentesExt);
      setUnreadCount(count || 0);
      setReady(true);
    };

    loadPartnerInfo();
  }, [lang, activeLang, isEn, pathname, router]);

  const handleLogout = async () => {
    await supabase.auth.signOut();
    router.push(`/${activeLang}/login`);
  };

  const navLinks: {
    href: string;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
    badge?: number | null;
  }[] = [
    {
      href: `/${activeLang}/admin/dashboard`,
      label: isEn ? "Dashboard" : "Painel Geral",
      icon: LayoutDashboard,
    },
    {
      href: `/${activeLang}/admin/estatisticas`,
      label: isEn ? "Statistics" : "Estatísticas",
      icon: ChartColumn,
    },
    {
      href: `/${activeLang}/admin/perfil`,
      label: isEn ? "Profile & Showcase" : "Perfil & Montra",
      icon: Building2,
    },
    {
      href: `/${activeLang}/admin/campos`,
      label: isAutarquia
        ? isEn
          ? "Municipal Programs"
          : "Programas Municipais"
        : isEn
        ? "My Camps"
        : "Os Meus Campos",
      icon: isAutarquia ? Landmark : Tent,
    },
    ...(!isAutarquia
      ? [
          {
            href: `/${activeLang}/admin/reservas`,
            label: isEn ? "Bookings & Kids" : "Inscrições & Fichas",
            icon: ClipboardList,
          },
          {
            href: `/${activeLang}/admin/link-externo`,
            label: isEn ? "External Link & Leads" : "Link Externo & Leads",
            icon: Link2,
            badge: pendingExternalCount > 0 ? pendingExternalCount : null,
          },
        ]
      : []),
    {
      href: `/${activeLang}/admin/recrutamento`,
      label: isEn ? "Staff Recruitment" : "Recrutamento",
      icon: Users,
    },
    {
      href: `/${activeLang}/admin/inbox`,
      label: isEn ? "Messages" : "Mensagens",
      icon: MessageCircle,
      badge: unreadCount > 0 ? unreadCount : null,
    },
    ...(!isAutarquia
      ? [
          {
            href: `/${activeLang}/admin/faturacao`,
            label: isEn ? "Finance & Stripe" : "Finanças & Stripe",
            icon: Wallet,
          },
          {
            href: `/${activeLang}/admin/destaque`,
            label: isEn ? "Featured Plan" : "Plano Destaque",
            icon: Sparkles,
          },
          {
            href: `/${activeLang}/admin/contrato`,
            label: isEn ? "Global Contract" : "Contrato Global",
            icon: NotebookPen,
          },
        ]
      : []),
  ];

  const novoProgramaHref = isAutarquia
    ? `/${activeLang}/admin/campos/editar/novo?tipo=autarquia`
    : `/${activeLang}/admin/campos/novo`;

  const switchLang = (next: "pt" | "en") => {
    try { localStorage.setItem("hellocamp-partner-lang", next); } catch {}
    if (next === activeLang || !pathname) return;
    const segments = pathname.split("/");
    segments[1] = next;
    router.push(`${segments.join("/")}${window.location.search}`);
  };
  const openTour = () => { setMobileMenuOpen(false); window.dispatchEvent(new Event(TOUR_OPEN_EVENT)); };
  const isActive = (href: string) =>
    pathname === href ||
    (href !== `/${activeLang}/admin/dashboard` && pathname?.startsWith(href));

  const navItem = (item: (typeof navLinks)[number], onClick?: () => void) => (
    <Link
      key={item.href}
      href={item.href}
      onClick={onClick}
      aria-current={isActive(item.href) ? "page" : undefined}
      className={`flex items-center justify-between rounded-lg px-3.5 py-2.5 text-sm font-medium no-underline transition-colors focus-visible:outline-2 focus-visible:outline-blue-600 ${
        isActive(item.href)
          ? "bg-blue-50 text-blue-800"
          : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
      }`}
    >
      <span className="flex items-center gap-2.5"><item.icon className="h-4 w-4 shrink-0" aria-hidden="true" />{item.label}</span>
      {item.badge ? (
        <span className="rounded-full bg-amber-500 px-2 py-0.5 text-[11px] font-bold text-white" aria-label={`${item.badge}`}>
          {item.badge}
        </span>
      ) : null}
    </Link>
  );

  const langSwitch = (
    <div className="flex rounded-lg border border-slate-200 p-0.5" role="group" aria-label={isEn ? "Language" : "Idioma"}>
      {(["pt", "en"] as const).map((l) => (
        <button key={l} type="button" onClick={() => switchLang(l)} aria-pressed={activeLang === l}
          className={`flex-1 rounded-md px-3 py-1.5 text-xs font-semibold uppercase focus-visible:outline-2 focus-visible:outline-blue-600 ${activeLang === l ? "bg-slate-900 text-white" : "text-slate-500 hover:text-slate-900"}`}>
          {l}
        </button>
      ))}
    </div>
  );

  return (
    <div className="min-h-screen bg-slate-50 font-sans text-slate-900 flex flex-col md:flex-row">
      <PartnerTour lang={activeLang} isAutarquia={isAutarquia} ready={ready} />

      {/* SIDEBAR DESKTOP — neutra, marca só no logótipo e no estado ativo */}
      <aside className="hidden md:flex md:w-64 shrink-0 flex-col justify-between border-r border-slate-200 bg-white">
        <BrandBar />
        <div>
          <div className="px-5 pt-6 pb-4">
            <Link href={`/${activeLang}`} className="text-[22px] font-extrabold tracking-tight no-underline focus-visible:outline-2 focus-visible:outline-blue-600">
              <span className="text-slate-900">Hello</span><span className="text-amber-500">Camp</span>
            </Link>
            <span className="mt-1 block text-[11px] font-semibold uppercase tracking-widest text-slate-400">
              {isAutarquia ? (isEn ? "Municipality portal" : "Portal da autarquia") : (isEn ? "Partner portal" : "Portal do parceiro")}
            </span>
          </div>

          <div className="mx-4 mb-4 rounded-xl border border-blue-100 bg-blue-50/60 px-4 py-3">
            <div className="truncate text-sm font-semibold text-slate-900">{empresaNome || "…"}</div>
            <div className="mt-1.5 flex flex-wrap items-center gap-2">
              <span className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${statusContrato === "Aprovado" || isAutarquia ? "bg-green-100 text-green-800" : "bg-amber-100 text-amber-800"}`}>
                {statusContrato === "Aprovado" || isAutarquia ? (isEn ? "Verified" : "Verificado") : (isEn ? "Contract pending" : "Contrato pendente")}
              </span>
              {userId && (
                <Link href={isAutarquia ? `/${activeLang}/institucional` : `/${activeLang}/parceiro/${userId}?preview=admin`} target="_blank"
                  className="text-xs font-medium text-blue-700 hover:underline">
                  {isEn ? "Public page ↗" : "Página pública ↗"}
                </Link>
              )}
            </div>
          </div>

          <nav aria-label={isEn ? "Partner portal" : "Portal do parceiro"} className="space-y-0.5 px-3">
            {navLinks.map((item) => navItem(item))}
          </nav>
        </div>

        <div className="space-y-2 border-t border-slate-100 p-4">
          <Link href={novoProgramaHref}
            className="flex items-center justify-center rounded-lg bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white no-underline hover:bg-blue-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600">
            + {isAutarquia ? (isEn ? "New municipal program" : "Novo programa municipal") : (isEn ? "New camp" : "Novo campo")}
          </Link>
          <div className="flex gap-2">
            <button type="button" onClick={openTour}
              className="flex-1 rounded-lg border border-slate-200 px-3 py-2 text-sm font-medium text-slate-600 hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-blue-600">
              {isEn ? "Guide" : "Guia"}
            </button>
            <div className="flex-1">{langSwitch}</div>
          </div>
          <button type="button" onClick={handleLogout}
            className="w-full rounded-lg px-3 py-2 text-sm font-medium text-slate-500 hover:bg-slate-50 hover:text-slate-900 focus-visible:outline-2 focus-visible:outline-blue-600">
            {isEn ? "Sign out" : "Terminar sessão"}
          </button>
        </div>
      </aside>

      {/* HEADER MOBILE */}
      <header className="sticky top-0 z-40 border-b border-slate-200 bg-white md:hidden">
        <BrandBar />
        <div className="flex items-center justify-between px-4 py-3">
        <Link href={`/${activeLang}/admin/dashboard`} className="text-lg font-extrabold tracking-tight no-underline">
          <span className="text-slate-900">Hello</span><span className="text-amber-500">Camp</span>
          <span className="ml-2 align-middle text-[10px] font-semibold uppercase tracking-widest text-slate-400">
            {isEn ? "Partner" : "Parceiro"}
          </span>
        </Link>
        <button type="button" onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
          aria-expanded={mobileMenuOpen} aria-controls="partner-mobile-menu"
          className="rounded-lg border border-slate-200 px-3.5 py-2 text-sm font-semibold text-slate-700 focus-visible:outline-2 focus-visible:outline-blue-600">
          {mobileMenuOpen ? (isEn ? "Close ✕" : "Fechar ✕") : (isEn ? "Menu " : "Menu ")}
          {!mobileMenuOpen && (unreadCount + pendingExternalCount) > 0 && (
            <span className="ml-2 rounded-full bg-amber-500 px-1.5 py-0.5 text-[10px] font-bold text-white">{unreadCount + pendingExternalCount}</span>
          )}
        </button>
        </div>
      </header>

      {mobileMenuOpen && (
        <div id="partner-mobile-menu" className="space-y-0.5 border-b border-slate-200 bg-white px-3 pb-5 pt-2 md:hidden">
          <div className="px-2 pb-2 text-sm font-semibold text-slate-900">{empresaNome || "…"}</div>
          <nav aria-label={isEn ? "Partner portal" : "Portal do parceiro"} className="space-y-0.5">
            {navLinks.map((item) => navItem(item, () => setMobileMenuOpen(false)))}
          </nav>
          <Link href={novoProgramaHref} onClick={() => setMobileMenuOpen(false)}
            className="mt-3 flex items-center justify-center rounded-lg bg-blue-600 px-4 py-3 text-sm font-semibold text-white no-underline">
            + {isAutarquia ? (isEn ? "New program" : "Novo programa") : (isEn ? "New camp" : "Novo campo")}
          </Link>
          <div className="mt-2 flex gap-2">
            <button type="button" onClick={openTour} className="flex-1 rounded-lg border border-slate-200 px-3 py-2.5 text-sm font-medium text-slate-600">
              {isEn ? "Guide" : "Guia"}
            </button>
            <div className="flex-1">{langSwitch}</div>
            <button type="button" onClick={handleLogout} className="flex-1 rounded-lg border border-slate-200 px-3 py-2.5 text-sm font-medium text-slate-600">
              {isEn ? "Sign out" : "Sair"}
            </button>
          </div>
        </div>
      )}

      <div className="min-w-0 flex-1 overflow-y-auto p-4 sm:p-6 lg:p-10">{children}</div>
    </div>
  );
}
