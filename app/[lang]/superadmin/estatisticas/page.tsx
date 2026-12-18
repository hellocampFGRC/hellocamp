"use client";

import React, { useCallback, useEffect, useState, use } from "react";
import { supabase } from "@/lib/supabase";
import {
  AlertCircle,
  BarChart3,
  Building2,
  Inbox,
  Loader2,
  NotebookPen,
  RefreshCw,
  Star,
  Tent,
  Ticket,
  UserCheck,
  Users,
  Wallet,
} from "lucide-react";

type Contagem = { valor: number | null; erro: string | null };

type Dados = {
  camposTotal: Contagem;
  camposAtivos: Contagem;
  parceiros: Contagem;
  clientes: Contagem;
  monitores: Contagem;
  reservas: Contagem;
  reviews: Contagem;
  leads: Contagem;
  blogTotal: Contagem;
  blogPublicados: Contagem;
  reservasPorEstado: { estado: string; total: number }[] | null;
  reservasErro: string | null;
  reservasAmostra: number;
  valorPagoTotal: number | null;
  valorTotalReservas: number | null;
  camposPorCategoria: { categoria: string; total: number }[] | null;
  categoriasErro: string | null;
  categoriasAmostra: number;
};

const LIMITE_AMOSTRA = 1000;

const btnCls =
  "inline-flex h-10 items-center justify-center gap-2 rounded-md border border-slate-300 bg-white px-4 text-sm font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 disabled:opacity-50 disabled:cursor-not-allowed";

async function contar(
  query: PromiseLike<{ count: number | null; error: { message: string } | null }>
): Promise<Contagem> {
  const { count, error } = await query;
  return error
    ? { valor: null, erro: error.message }
    : { valor: count ?? 0, erro: null };
}

export default function SuperAdminEstatisticas({
  params,
}: {
  params: Promise<{ lang: string }>;
}) {
  const { lang } = use(params);
  const isEn = lang === "en";
  const t = (pt: string, en: string) => (isEn ? en : pt);

  const [dados, setDados] = useState<Dados | null>(null);
  const [loading, setLoading] = useState(true);

  const carregar = useCallback(async (mostrarLoading = true) => {
    if (mostrarLoading) setLoading(true);

    const head = (tabela: string) =>
      supabase.from(tabela).select("id", { count: "exact", head: true });

    const [
      camposTotal,
      camposAtivos,
      parceiros,
      clientes,
      monitores,
      reservas,
      reviews,
      leads,
      blogTotal,
      blogPublicados,
      reservasDetalhe,
      camposCategorias,
    ] = await Promise.all([
      contar(head("campos")),
      contar(head("campos").eq("ativo", true)),
      contar(head("perfis").in("role", ["organizador", "autarquia"])),
      contar(head("perfis").eq("role", "cliente")),
      contar(head("monitores")),
      contar(head("reservas")),
      contar(head("reviews")),
      contar(head("leads_externas")),
      contar(head("blog_posts")),
      contar(head("blog_posts").eq("publicado", true)),
      supabase
        .from("reservas")
        .select("status_pagamento, valor_pago, valor_total")
        .limit(LIMITE_AMOSTRA),
      supabase.from("campos").select("categoria").limit(LIMITE_AMOSTRA),
    ]);

    // Reservas por estado + valores (amostra até LIMITE_AMOSTRA linhas)
    let reservasPorEstado: Dados["reservasPorEstado"] = null;
    let valorPagoTotal: number | null = null;
    let valorTotalReservas: number | null = null;
    let reservasAmostra = 0;
    if (!reservasDetalhe.error && reservasDetalhe.data) {
      const linhas = reservasDetalhe.data as {
        status_pagamento: string | null;
        valor_pago: number | null;
        valor_total: number | null;
      }[];
      reservasAmostra = linhas.length;
      const mapa = new Map<string, number>();
      valorPagoTotal = 0;
      valorTotalReservas = 0;
      for (const r of linhas) {
        const estado = r.status_pagamento || "—";
        mapa.set(estado, (mapa.get(estado) ?? 0) + 1);
        valorPagoTotal += Number(r.valor_pago) || 0;
        valorTotalReservas += Number(r.valor_total) || 0;
      }
      reservasPorEstado = Array.from(mapa, ([estado, total]) => ({ estado, total })).sort(
        (a, b) => b.total - a.total
      );
    }

    // Campos por categoria (top 8)
    let camposPorCategoria: Dados["camposPorCategoria"] = null;
    let categoriasAmostra = 0;
    if (!camposCategorias.error && camposCategorias.data) {
      const linhas = camposCategorias.data as { categoria: string | null }[];
      categoriasAmostra = linhas.length;
      const mapa = new Map<string, number>();
      for (const c of linhas) {
        const categoria = c.categoria?.trim() || t("Sem categoria", "Uncategorised");
        mapa.set(categoria, (mapa.get(categoria) ?? 0) + 1);
      }
      camposPorCategoria = Array.from(mapa, ([categoria, total]) => ({ categoria, total }))
        .sort((a, b) => b.total - a.total)
        .slice(0, 8);
    }

    setDados({
      camposTotal,
      camposAtivos,
      parceiros,
      clientes,
      monitores,
      reservas,
      reviews,
      leads,
      blogTotal,
      blogPublicados,
      reservasPorEstado,
      reservasErro: reservasDetalhe.error?.message ?? null,
      reservasAmostra,
      valorPagoTotal,
      valorTotalReservas,
      camposPorCategoria,
      categoriasErro: camposCategorias.error?.message ?? null,
      categoriasAmostra,
    });
    setLoading(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isEn]);

  useEffect(() => {
    // Carga inicial: loading já começa a true, sem setState síncrono.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    carregar(false);
  }, [carregar]);

  const fmtEuro = (v: number) =>
    new Intl.NumberFormat(isEn ? "en-GB" : "pt-PT", {
      style: "currency",
      currency: "EUR",
      maximumFractionDigits: 2,
    }).format(v);

  const errosParciais: string[] = [];
  if (dados) {
    const rotulos: [string, Contagem][] = [
      [t("campos", "camps"), dados.camposTotal],
      [t("campos ativos", "active camps"), dados.camposAtivos],
      [t("parceiros", "partners"), dados.parceiros],
      [t("clientes", "clients"), dados.clientes],
      [t("monitores", "counsellors"), dados.monitores],
      [t("reservas", "bookings"), dados.reservas],
      [t("reviews", "reviews"), dados.reviews],
      [t("leads", "leads"), dados.leads],
      [t("blog", "blog"), dados.blogTotal],
      [t("blog publicados", "published blog posts"), dados.blogPublicados],
    ];
    for (const [rotulo, c] of rotulos) {
      if (c.erro) errosParciais.push(`${rotulo}: ${c.erro}`);
    }
    if (dados.reservasErro)
      errosParciais.push(`${t("reservas por estado", "bookings by status")}: ${dados.reservasErro}`);
    if (dados.categoriasErro)
      errosParciais.push(`${t("campos por categoria", "camps by category")}: ${dados.categoriasErro}`);
  }
  const tudoFalhou =
    !!dados &&
    dados.camposTotal.valor == null &&
    dados.parceiros.valor == null &&
    dados.reservas.valor == null &&
    dados.leads.valor == null;

  const kpis = dados
    ? [
        {
          label: t("Campos ativos / total", "Active / total camps"),
          valor:
            dados.camposAtivos.valor == null || dados.camposTotal.valor == null
              ? "—"
              : `${dados.camposAtivos.valor} / ${dados.camposTotal.valor}`,
          Icon: Tent,
        },
        { label: t("Parceiros", "Partners"), valor: dados.parceiros.valor ?? "—", Icon: Building2 },
        { label: t("Clientes", "Clients"), valor: dados.clientes.valor ?? "—", Icon: Users },
        { label: t("Monitores", "Counsellors"), valor: dados.monitores.valor ?? "—", Icon: UserCheck },
        { label: t("Reservas", "Bookings"), valor: dados.reservas.valor ?? "—", Icon: Ticket },
        { label: t("Reviews", "Reviews"), valor: dados.reviews.valor ?? "—", Icon: Star },
        { label: t("Leads externas", "External leads"), valor: dados.leads.valor ?? "—", Icon: Inbox },
        {
          label: t("Artigos blog (publicados)", "Blog articles (published)"),
          valor:
            dados.blogTotal.valor == null || dados.blogPublicados.valor == null
              ? "—"
              : `${dados.blogTotal.valor} (${dados.blogPublicados.valor})`,
          Icon: NotebookPen,
        },
      ]
    : [];

  const barras = (
    itens: { rotulo: string; total: number }[],
    corBarra: string
  ) => {
    const max = Math.max(...itens.map((i) => i.total), 1);
    return (
      <ul className="space-y-3 list-none p-0 m-0">
        {itens.map((i) => (
          <li key={i.rotulo}>
            <div className="mb-1 flex items-baseline justify-between gap-3 text-sm">
              <span className="min-w-0 truncate font-medium text-slate-700">{i.rotulo}</span>
              <span className="shrink-0 font-semibold text-slate-900">{i.total}</span>
            </div>
            <div
              className="h-2.5 overflow-hidden rounded-full bg-slate-100"
              role="img"
              aria-label={`${i.rotulo}: ${i.total}`}
            >
              <div
                className={`h-full rounded-full ${corBarra}`}
                style={{ width: `${Math.max((i.total / max) * 100, 2)}%` }}
              />
            </div>
          </li>
        ))}
      </ul>
    );
  };

  const secaoVazia = (texto: string) => (
    <div className="py-6 text-center">
      <Inbox className="mx-auto h-5 w-5 text-slate-400" aria-hidden="true" />
      <p className="mt-2 text-sm text-slate-500 m-0">{texto}</p>
    </div>
  );

  return (
    <div className="font-sans">
      <div className="mb-6 flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 m-0">
            {t("Estatísticas", "Statistics")}
          </h1>
          <p className="mt-1 text-sm text-slate-500 m-0">
            {t(
              "Contagens reais da plataforma, lidas agora da base de dados.",
              "Real platform counts, read from the database just now."
            )}
          </p>
        </div>
        <button type="button" onClick={() => carregar()} disabled={loading} className={btnCls}>
          <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} aria-hidden="true" />
          {t("Atualizar", "Refresh")}
        </button>
      </div>

      {loading && !dados ? (
        <div className="flex items-center justify-center gap-2 rounded-lg border border-slate-200 bg-white p-10 text-sm text-slate-500">
          <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
          {t("A carregar estatísticas…", "Loading statistics…")}
        </div>
      ) : tudoFalhou ? (
        <div role="alert" className="rounded-lg border border-red-200 bg-red-50 p-6 text-center">
          <AlertCircle className="mx-auto h-6 w-6 text-red-600" aria-hidden="true" />
          <p className="mt-2 text-sm font-semibold text-red-800 m-0">
            {t("Não foi possível carregar as estatísticas.", "Could not load statistics.")}
          </p>
          <ul className="mx-auto mt-2 max-w-lg list-none p-0 m-0 space-y-1">
            {errosParciais.slice(0, 4).map((e) => (
              <li key={e} className="text-xs text-red-600 break-words">{e}</li>
            ))}
          </ul>
          <button type="button" onClick={() => carregar()} className={`${btnCls} mt-4`}>
            <RefreshCw className="h-4 w-4" aria-hidden="true" />
            {t("Tentar novamente", "Try again")}
          </button>
        </div>
      ) : dados ? (
        <>
          {errosParciais.length > 0 && (
            <div
              role="alert"
              className="mb-4 flex items-start gap-2 rounded-lg border border-amber-200 bg-amber-50 p-4 text-sm text-amber-800"
            >
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
              <div>
                <p className="font-semibold m-0">
                  {t(
                    "Algumas contagens falharam; os valores em falta aparecem como —.",
                    "Some counts failed; missing values are shown as —."
                  )}
                </p>
                <ul className="mt-1 list-none p-0 m-0 space-y-0.5">
                  {errosParciais.map((e) => (
                    <li key={e} className="text-xs break-words">{e}</li>
                  ))}
                </ul>
              </div>
            </div>
          )}

          {/* KPIs */}
          <div className="mb-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
            {kpis.map(({ label, valor, Icon }) => (
              <div key={label} className="rounded-lg border border-slate-200 bg-white p-4">
                <div className="flex items-center gap-2 text-slate-500">
                  <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span className="text-xs font-semibold uppercase tracking-wide">{label}</span>
                </div>
                <p className="mt-2 text-2xl font-bold text-slate-900 m-0">{valor}</p>
              </div>
            ))}
          </div>

          <div className="grid gap-4 lg:grid-cols-2">
            {/* Reservas por estado + valores */}
            <section className="rounded-lg border border-slate-200 bg-white p-5">
              <h2 className="flex items-center gap-2 text-base font-bold text-slate-900 m-0">
                <BarChart3 className="h-4 w-4 text-slate-500" aria-hidden="true" />
                {t("Reservas por estado", "Bookings by status")}
              </h2>
              <div className="mt-4">
                {dados.reservasErro ? (
                  secaoVazia(t("Não foi possível ler as reservas.", "Could not read bookings."))
                ) : !dados.reservasPorEstado || dados.reservasPorEstado.length === 0 ? (
                  secaoVazia(t("Ainda não há reservas.", "No bookings yet."))
                ) : (
                  barras(
                    dados.reservasPorEstado.map((r) => ({ rotulo: r.estado, total: r.total })),
                    "bg-blue-600"
                  )
                )}
              </div>
              {dados.valorPagoTotal != null && (
                <dl className="mt-5 grid grid-cols-2 gap-3 border-t border-slate-100 pt-4">
                  <div>
                    <dt className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-slate-500">
                      <Wallet className="h-3.5 w-3.5" aria-hidden="true" />
                      {t("Valor pago total", "Total amount paid")}
                    </dt>
                    <dd className="mt-1 text-lg font-bold text-slate-900 m-0">
                      {fmtEuro(dados.valorPagoTotal)}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                      {t("Valor total das reservas", "Total booking value")}
                    </dt>
                    <dd className="mt-1 text-lg font-bold text-slate-900 m-0">
                      {fmtEuro(dados.valorTotalReservas ?? 0)}
                    </dd>
                  </div>
                </dl>
              )}
              {dados.reservasAmostra >= LIMITE_AMOSTRA && (
                <p className="mt-3 text-xs text-amber-700 m-0">
                  {t(
                    `Baseado nas primeiras ${LIMITE_AMOSTRA} reservas.`,
                    `Based on the first ${LIMITE_AMOSTRA} bookings.`
                  )}
                </p>
              )}
            </section>

            {/* Campos por categoria */}
            <section className="rounded-lg border border-slate-200 bg-white p-5">
              <h2 className="flex items-center gap-2 text-base font-bold text-slate-900 m-0">
                <Tent className="h-4 w-4 text-slate-500" aria-hidden="true" />
                {t("Campos por categoria (top 8)", "Camps by category (top 8)")}
              </h2>
              <div className="mt-4">
                {dados.categoriasErro ? (
                  secaoVazia(t("Não foi possível ler as categorias.", "Could not read categories."))
                ) : !dados.camposPorCategoria || dados.camposPorCategoria.length === 0 ? (
                  secaoVazia(t("Ainda não há campos.", "No camps yet."))
                ) : (
                  barras(
                    dados.camposPorCategoria.map((c) => ({ rotulo: c.categoria, total: c.total })),
                    "bg-emerald-600"
                  )
                )}
              </div>
              {dados.categoriasAmostra >= LIMITE_AMOSTRA && (
                <p className="mt-3 text-xs text-amber-700 m-0">
                  {t(
                    `Baseado nos primeiros ${LIMITE_AMOSTRA} campos.`,
                    `Based on the first ${LIMITE_AMOSTRA} camps.`
                  )}
                </p>
              )}
            </section>
          </div>
        </>
      ) : null}
    </div>
  );
}
