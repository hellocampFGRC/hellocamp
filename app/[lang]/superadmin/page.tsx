"use client";

// Visão geral superadmin: números reais, pendências e atalhos.

import React, { useEffect, useState, use } from "react";
import Link from "next/link";
import { supabase } from "@/lib/supabase";
import {
  ArrowRight,
  Building2,
  FileText,
  Mail,
  NotebookPen,
  Tent,
  Users,
  Wallet,
} from "lucide-react";
import { PortalHero, PORTAL_PHOTOS, ACCENT, type PortalAccent } from "@/app/_components/PortalVisuals";

interface Kpis {
  camposAtivos: number;
  camposTotal: number;
  camposPendentes: number;
  parceiros: number;
  contratosPendentes: number;
  clientes: number;
  monitores: number;
  reservas: number;
  reviews: number;
  leads: number;
  blogPublicados: number;
}

export default function SuperAdminDashboard({
  params,
}: {
  params: Promise<{ lang: string }>;
}) {
  const { lang } = use(params);
  const isEn = lang === "en";
  const t = (pt: string, en: string) => (isEn ? en : pt);
  const [kpis, setKpis] = useState<Kpis | null>(null);
  const [erro, setErro] = useState("");

  const carregar = async () => {
    setErro("");
    const contar = (query: PromiseLike<{ count: number | null }>) =>
      query.then((r) => r.count ?? 0);
    try {
      const [
        camposAtivos,
        camposTotal,
        camposPendentes,
        parceiros,
        contratosPendentes,
        clientes,
        monitores,
        reservas,
        reviews,
        leads,
        blogPublicados,
      ] = await Promise.all([
        contar(supabase.from("campos").select("id", { count: "exact", head: true }).eq("ativo", true)),
        contar(supabase.from("campos").select("id", { count: "exact", head: true })),
        contar(supabase.from("campos").select("id", { count: "exact", head: true }).neq("status_aprovacao", "Aprovado")),
        contar(supabase.from("perfis").select("id", { count: "exact", head: true }).in("role", ["organizador", "autarquia"])),
        contar(supabase.from("perfis").select("id", { count: "exact", head: true }).in("role", ["organizador", "autarquia"]).neq("status_contrato", "Aprovado")),
        contar(supabase.from("perfis").select("id", { count: "exact", head: true }).eq("role", "cliente")),
        contar(supabase.from("monitores").select("id", { count: "exact", head: true })),
        contar(supabase.from("reservas").select("id", { count: "exact", head: true })),
        contar(supabase.from("reviews").select("id", { count: "exact", head: true })),
        contar(supabase.from("leads_externas").select("id", { count: "exact", head: true })),
        contar(supabase.from("blog_posts").select("id", { count: "exact", head: true }).eq("publicado", true)),
      ]);
      setKpis({
        camposAtivos, camposTotal, camposPendentes, parceiros,
        contratosPendentes, clientes, monitores, reservas, reviews, leads,
        blogPublicados,
      });
    } catch {
      setErro(t("Não foi possível carregar os números.", "Could not load the numbers."));
    }
  };

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    carregar();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const cartoes = kpis
    ? [
        { label: t("Campos ativos", "Active camps"), valor: `${kpis.camposAtivos} / ${kpis.camposTotal}`, href: `/${lang}/superadmin/campos`, icon: Tent },
        { label: t("Parceiros", "Partners"), valor: kpis.parceiros, href: `/${lang}/superadmin/parceiros`, icon: Building2 },
        { label: t("Clientes (pais)", "Clients (parents)"), valor: kpis.clientes, href: `/${lang}/superadmin/estatisticas`, icon: Users },
        { label: t("Monitores na Bolsa", "Monitors in pool"), valor: kpis.monitores, href: `/${lang}/superadmin/estatisticas`, icon: Users },
        { label: t("Reservas", "Bookings"), valor: kpis.reservas, href: `/${lang}/superadmin/faturacao`, icon: Wallet },
        { label: "Reviews", valor: kpis.reviews, href: `/${lang}/superadmin/estatisticas`, icon: FileText },
        { label: "Leads", valor: kpis.leads, href: `/${lang}/superadmin/leads`, icon: Users },
        { label: t("Artigos publicados", "Published articles"), valor: kpis.blogPublicados, href: `/${lang}/superadmin/blog`, icon: NotebookPen },
      ]
    : [];

  const pendencias = kpis
    ? [
        { label: t("campos por aprovar/completar", "camps to approve/complete"), valor: kpis.camposPendentes, href: `/${lang}/superadmin/campos` },
        { label: t("contratos por aprovar", "agreements to approve"), valor: kpis.contratosPendentes, href: `/${lang}/superadmin/contratos` },
      ].filter((p) => p.valor > 0)
    : [];

  return (
    <div className="space-y-6">
      <PortalHero
        compact
        accent="blue"
        photo={PORTAL_PHOTOS.grupo}
        eyebrow="Superadmin"
        title={t("Visão geral", "Overview")}
        subtitle={t(
          "Estado da plataforma e o que precisa de atenção.",
          "Platform status and what needs attention."
        )}
      />

      {erro && (
        <div role="alert" className="bg-rose-50 border border-rose-200 text-rose-800 rounded-lg p-4 flex items-center justify-between gap-3">
          <p className="text-sm font-medium m-0">{erro}</p>
          <button type="button" onClick={carregar} className="rounded-md border border-rose-300 bg-white px-4 py-2 text-sm font-semibold cursor-pointer">
            {t("Tentar novamente", "Try again")}
          </button>
        </div>
      )}

      {!kpis && !erro && (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4" aria-busy="true">
          {Array.from({ length: 8 }).map((_, i) => (
            <div key={i} className="h-24 rounded-lg bg-white border border-slate-200 animate-pulse" />
          ))}
        </div>
      )}

      {kpis && (
        <>
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            {cartoes.map((cartao, i) => {
              const Icon = cartao.icon;
              const accent = ACCENT[(["blue", "amber", "green", "coral"] as PortalAccent[])[i % 4]];
              return (
                <Link
                  key={cartao.label}
                  href={cartao.href}
                  className={`rounded-lg bg-white border border-slate-200 ${accent.topBorder} p-4 no-underline hover:border-blue-300 transition-colors`}
                >
                  <span className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-slate-400">
                    <span className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-md ${accent.chip}`}>
                      <Icon className="h-4 w-4" aria-hidden="true" />
                    </span>
                    {cartao.label}
                  </span>
                  <span className="block mt-2 text-2xl font-bold text-slate-900">
                    {cartao.valor}
                  </span>
                </Link>
              );
            })}
          </div>

          <section className="rounded-lg bg-white border border-slate-200 border-t-4 border-t-amber-500 p-5">
            <h2 className="text-base font-bold text-slate-900 m-0">
              {t("Precisa de atenção", "Needs attention")}
            </h2>
            {pendencias.length === 0 ? (
              <p className="mt-3 mb-0 flex items-center gap-2 rounded-md border border-green-200 bg-green-50 px-4 py-3 text-sm font-medium text-green-800">
                <span aria-hidden="true" className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-green-600 text-xs font-bold text-white">✓</span>
                {t("Nada pendente. Bom trabalho.", "Nothing pending. Good work.")}
              </p>
            ) : (
              <ul className="mt-3 space-y-2 list-none p-0 m-0">
                {pendencias.map((p) => (
                  <li key={p.label}>
                    <Link
                      href={p.href}
                      className="flex items-center justify-between gap-3 rounded-md border border-amber-200 bg-amber-50 px-4 py-3 text-sm font-medium text-slate-800 no-underline hover:bg-amber-100"
                    >
                      <span>
                        <strong>{p.valor}</strong> {p.label}
                      </span>
                      <ArrowRight className="h-4 w-4 shrink-0" aria-hidden="true" />
                    </Link>
                  </li>
                ))}
              </ul>
            )}
            <div className="mt-5 flex flex-wrap gap-2">
              <Link href={`/${lang}/superadmin/emails`} className="inline-flex items-center gap-2 rounded-md border border-slate-300 px-4 py-2 text-sm font-semibold text-slate-700 no-underline hover:bg-slate-50">
                <Mail className="h-4 w-4" aria-hidden="true" /> Email broadcast
              </Link>
              <Link href={`/${lang}/superadmin/estatisticas`} className="inline-flex items-center gap-2 rounded-md border border-slate-300 px-4 py-2 text-sm font-semibold text-slate-700 no-underline hover:bg-slate-50">
                {t("Ver estatísticas", "View statistics")}
              </Link>
            </div>
          </section>
        </>
      )}
    </div>
  );
}
