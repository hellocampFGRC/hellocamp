"use client";

import React, { useEffect, useState, use } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { supabase } from "@/lib/supabase";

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
      if (perfil && !perfil.is_superadmin) {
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
    icon: string;
    badge?: number | null;
  }[] = [
    {
      href: `/${activeLang}/admin/dashboard`,
      label: isEn ? "Dashboard" : "Painel Geral",
      icon: "📊",
    },
    {
      href: `/${activeLang}/admin/perfil`,
      label: isEn ? "Profile & Showcase" : "Perfil & Montra",
      icon: "🏢",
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
      icon: isAutarquia ? "🏛️" : "🏕️",
    },
    ...(!isAutarquia
      ? [
          {
            href: `/${activeLang}/admin/reservas`,
            label: isEn ? "Bookings & Kids" : "Inscrições & Fichas",
            icon: "📋",
          },
          {
            href: `/${activeLang}/admin/link-externo`,
            label: isEn ? "External Link & Leads" : "Link Externo & Leads",
            icon: "🔗",
            badge: pendingExternalCount > 0 ? pendingExternalCount : null,
          },
        ]
      : []),
    {
      href: `/${activeLang}/admin/recrutamento`,
      label: isEn ? "Staff Recruitment" : "Recrutamento",
      icon: "🧑‍🏫",
    },
    {
      href: `/${activeLang}/admin/inbox`,
      label: isEn ? "Messages" : "Mensagens",
      icon: "💬",
      badge: unreadCount > 0 ? unreadCount : null,
    },
    ...(!isAutarquia
      ? [
          {
            href: `/${activeLang}/admin/faturacao`,
            label: isEn ? "Finance & Stripe" : "Finanças & Stripe",
            icon: "💰",
          },
          {
            href: `/${activeLang}/admin/contrato`,
            label: isEn ? "Global Contract" : "Contrato Global",
            icon: "📝",
          },
        ]
      : []),
  ];

  const novoProgramaHref = isAutarquia
    ? `/${activeLang}/admin/campos/editar/novo?tipo=autarquia`
    : `/${activeLang}/admin/campos/novo`;

  return (
    <div className="min-h-screen bg-[#F8FAFC] font-sans text-[#0F172A] flex flex-col md:flex-row">
      {/* SIDEBAR DESKTOP */}
      <aside className="hidden md:flex md:w-64 lg:w-72 bg-[#0F172A] text-white flex-col justify-between shrink-0 border-r border-slate-800">
        <div>
          {/* LOGO HELLO CAMP */}
          <div className="p-6 border-b border-slate-800 flex items-center justify-between">
            <Link
              href={`/${activeLang}`}
              className="text-2xl font-black tracking-tight no-underline flex items-center"
            >
              <span className="text-white">Hello</span>
              <span className="text-[#F59E0B]">Camp</span>
              <span className="ml-2 bg-[#2563EB] text-white text-[9px] font-black uppercase tracking-widest px-2 py-0.5 rounded-md">
                {isAutarquia ? "🏛️" : "B2B"}
              </span>
            </Link>
          </div>

          {/* INFO DA ENTIDADE */}
          <div className="p-5 border-b border-slate-800 bg-slate-900/60">
            <span className="block text-[9px] font-black uppercase tracking-widest text-slate-400 mb-1">
              {isAutarquia
                ? isEn
                  ? "Municipality Account"
                  : "Conta de Autarquia"
                : isEn
                ? "Organizer Account"
                : "Entidade Organizadora"}
            </span>
            <div className="font-black text-sm text-white truncate">
              {empresaNome || "..."}
            </div>
            <div className="mt-2 flex items-center gap-2">
              <span
                className={`text-[9px] font-black uppercase tracking-widest px-2 py-0.5 rounded-md text-white ${
                  statusContrato === "Aprovado" || isAutarquia
                    ? "bg-[#16A34A]"
                    : "bg-[#F59E0B]"
                }`}
              >
                {statusContrato === "Aprovado" || isAutarquia
                  ? isEn
                    ? "✓ Verified"
                    : "✓ Verificado"
                  : isEn
                  ? "⏳ Pending"
                  : "⏳ Pendente"}
              </span>
              {userId && (
                <Link
                  href={
                    isAutarquia
                      ? `/${activeLang}/institucional`
                      : `/${activeLang}/parceiro/${userId}?preview=admin`
                  }
                  target="_blank"
                  className="text-[10px] font-black text-[#F59E0B] hover:underline no-underline"
                >
                  {isAutarquia
                    ? isEn
                      ? "Municipalities ↗"
                      : "Autarquias ↗"
                    : isEn
                    ? "Public Page ↗"
                    : "Ver Montra ↗"}
                </Link>
              )}
            </div>
          </div>

          {/* NAVEGAÇÃO PRINCIPAL */}
          <nav className="p-4 space-y-1.5">
            {navLinks.map((item) => {
              const isActive =
                pathname === item.href ||
                (item.href !== `/${activeLang}/admin/dashboard` &&
                  pathname?.startsWith(item.href));

              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`flex items-center justify-between px-4 py-3 rounded-md text-xs font-black uppercase tracking-wider no-underline transition-colors ${
                    isActive
                      ? "bg-[#2563EB] text-white shadow-sm"
                      : "text-slate-300 hover:bg-slate-800 hover:text-white"
                  }`}
                >
                  <span className="flex items-center gap-3">
                    <span className="text-base">{item.icon}</span>
                    <span>{item.label}</span>
                  </span>
                  {item.badge && (
                    <span className="bg-[#F43F5E] text-white text-[10px] font-black px-2 py-0.5 rounded-md">
                      {item.badge}
                    </span>
                  )}
                </Link>
              );
            })}
          </nav>
        </div>

        {/* RODAPÉ DA SIDEBAR */}
        <div className="p-4 border-t border-slate-800 space-y-2">
          <Link
            href={novoProgramaHref}
            className="w-full flex items-center justify-center gap-2 bg-[#16A34A] hover:bg-green-700 text-white font-black text-xs uppercase tracking-widest py-3 px-4 rounded-md no-underline transition-colors shadow-sm"
          >
            <span>+</span>
            <span>
              {isAutarquia
                ? isEn
                  ? "New Municipal Program"
                  : "Novo Programa Municipal"
                : isEn
                ? "New Camp"
                : "Criar Novo Campo"}
            </span>
          </Link>

          <button
            type="button"
            onClick={handleLogout}
            className="w-full bg-[#F43F5E] hover:bg-rose-700 text-white font-black text-xs uppercase tracking-widest py-2.5 px-4 rounded-md cursor-pointer border-0 transition-colors"
          >
            {isEn ? "Sign Out" : "Terminar Sessão"}
          </button>
        </div>
      </aside>

      {/* HEADER MOBILE */}
      <header className="md:hidden bg-[#0F172A] text-white px-4 py-3.5 flex items-center justify-between border-b border-slate-800 sticky top-0 z-40">
        <Link
          href={`/${activeLang}/admin/dashboard`}
          className="text-xl font-black tracking-tight no-underline flex items-center"
        >
          <span className="text-white">Hello</span>
          <span className="text-[#F59E0B]">Camp</span>
          <span className="ml-2 bg-[#2563EB] text-white text-[9px] font-black uppercase tracking-widest px-2 py-0.5 rounded-md">
            {isAutarquia ? "🏛️" : "B2B"}
          </span>
        </Link>

        <button
          type="button"
          onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
          className="bg-[#2563EB] text-white px-3 py-2 rounded-md text-xs font-black uppercase tracking-widest border-0 cursor-pointer"
        >
          {mobileMenuOpen ? "✕" : "☰ Menu"}
        </button>
      </header>

      {/* MENU MOBILE EXPANDIDO */}
      {mobileMenuOpen && (
        <div className="md:hidden bg-[#0F172A] text-white px-4 pt-2 pb-6 border-b border-slate-800 space-y-2 z-30">
          {navLinks.map((item) => {
            const isActive =
              pathname === item.href ||
              (item.href !== `/${activeLang}/admin/dashboard` &&
                pathname?.startsWith(item.href));
            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setMobileMenuOpen(false)}
                className={`flex items-center justify-between px-4 py-3 rounded-md text-xs font-black uppercase tracking-wider no-underline ${
                  isActive
                    ? "bg-[#2563EB] text-white"
                    : "text-slate-300 hover:bg-slate-800"
                }`}
              >
                <span className="flex items-center gap-3">
                  <span>{item.icon}</span>
                  <span>{item.label}</span>
                </span>
                {item.badge && (
                  <span className="bg-[#F43F5E] text-white text-[10px] font-black px-2 py-0.5 rounded-md">
                    {item.badge}
                  </span>
                )}
              </Link>
            );
          })}
          <div className="pt-2 flex gap-2">
            <Link
              href={novoProgramaHref}
              onClick={() => setMobileMenuOpen(false)}
              className="flex-1 text-center bg-[#16A34A] text-white font-black text-xs uppercase tracking-widest py-3 rounded-md no-underline"
            >
              +{" "}
              {isAutarquia
                ? isEn
                  ? "New Program"
                  : "Novo Programa"
                : isEn
                ? "New Camp"
                : "Novo Campo"}
            </Link>
            <button
              type="button"
              onClick={handleLogout}
              className="bg-[#F43F5E] text-white font-black text-xs uppercase tracking-widest px-4 py-3 rounded-md border-0 cursor-pointer"
            >
              {isEn ? "Exit" : "Sair"}
            </button>
          </div>
        </div>
      )}

      {/* CONTEÚDO PRINCIPAL */}
      <div className="flex-1 p-4 sm:p-6 lg:p-10 overflow-y-auto">
        {children}
      </div>
    </div>
  );
}