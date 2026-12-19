"use client";

import SelectCustom from "@/app/_components/SelectCustom";

import React, { useCallback, useEffect, useMemo, useState, use } from "react";
import { supabase } from "@/lib/supabase";
import {
  AlertCircle,
  Inbox,
  Loader2,
  Mail,
  Phone,
  RefreshCw,
  Search,
  UserX,
  Users,
  Wallet,
  CalendarClock,
} from "lucide-react";

type Lead = {
  id: string;
  nome_cliente: string | null;
  email_cliente: string | null;
  telefone_cliente: string | null;
  turno_interesse: string | null;
  preco_estimado: number | null;
  status: string | null;
  created_at: string | null;
  fase_funil: string | null;
  ultimo_contacto: string | null;
  idioma: string | null;
  unsubscribed: boolean | null;
};

const LIMITE_FETCH = 1000;
const PAGINA = 50;

const inputCls =
  "h-10 w-full rounded-md border border-slate-300 bg-white px-3 text-sm text-slate-900 placeholder:text-slate-400 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600";
const btnCls =
  "inline-flex h-10 items-center justify-center gap-2 rounded-md border border-slate-300 bg-white px-4 text-sm font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 disabled:opacity-50 disabled:cursor-not-allowed";

export default function SuperAdminLeads({
  params,
}: {
  params: Promise<{ lang: string }>;
}) {
  const { lang } = use(params);
  const isEn = lang === "en";
  const t = (pt: string, en: string) => (isEn ? en : pt);

  const [leads, setLeads] = useState<Lead[]>([]);
  const [loading, setLoading] = useState(true);
  const [erro, setErro] = useState<string | null>(null);
  const [pesquisa, setPesquisa] = useState("");
  const [filtroEstado, setFiltroEstado] = useState("todos");
  const [filtroIdioma, setFiltroIdioma] = useState("todos");
  const [visiveis, setVisiveis] = useState(PAGINA);
  const [carregadoEm, setCarregadoEm] = useState(0);

  const carregar = useCallback(async (mostrarLoading = true) => {
    if (mostrarLoading) {
      setLoading(true);
      setErro(null);
    }
    const { data, error } = await supabase
      .from("leads_externas")
      .select(
        "id, nome_cliente, email_cliente, telefone_cliente, turno_interesse, preco_estimado, status, created_at, fase_funil, ultimo_contacto, idioma, unsubscribed"
      )
      .order("created_at", { ascending: false })
      .limit(LIMITE_FETCH);
    if (error) {
      setErro(error.message);
      setLeads([]);
    } else {
      setLeads((data ?? []) as Lead[]);
    }
    setCarregadoEm(Date.now());
    setLoading(false);
  }, []);

  useEffect(() => {
    // Carga inicial: loading já começa a true, sem setState síncrono.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    carregar(false);
  }, [carregar]);

  const estados = useMemo(
    () =>
      Array.from(
        new Set(leads.map((l) => l.status).filter((s): s is string => !!s))
      ).sort((a, b) => a.localeCompare(b)),
    [leads]
  );
  const idiomas = useMemo(
    () =>
      Array.from(
        new Set(leads.map((l) => l.idioma).filter((s): s is string => !!s))
      ).sort((a, b) => a.localeCompare(b)),
    [leads]
  );

  const filtradas = useMemo(() => {
    const q = pesquisa.trim().toLowerCase();
    return leads.filter((l) => {
      if (filtroEstado !== "todos" && l.status !== filtroEstado) return false;
      if (filtroIdioma !== "todos" && l.idioma !== filtroIdioma) return false;
      if (!q) return true;
      return [l.nome_cliente, l.email_cliente, l.telefone_cliente, l.turno_interesse, l.fase_funil]
        .some((v) => v?.toLowerCase().includes(q));
    });
  }, [leads, pesquisa, filtroEstado, filtroIdioma]);

  const kpis = useMemo(() => {
    const limite7d = carregadoEm - 7 * 24 * 60 * 60 * 1000;
    return {
      total: leads.length,
      ultimos7: leads.filter(
        (l) => l.created_at && new Date(l.created_at).getTime() >= limite7d
      ).length,
      cancelaram: leads.filter((l) => l.unsubscribed).length,
      valorEstimado: leads.reduce(
        (acc, l) => acc + (Number(l.preco_estimado) || 0),
        0
      ),
    };
  }, [leads, carregadoEm]);

  const fmtData = (iso: string | null) => {
    if (!iso) return "—";
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return "—";
    return new Intl.DateTimeFormat(isEn ? "en-GB" : "pt-PT", {
      day: "2-digit",
      month: "short",
      year: "numeric",
    }).format(d);
  };
  const fmtEuro = (v: number | null) =>
    v == null || Number.isNaN(Number(v))
      ? "—"
      : new Intl.NumberFormat(isEn ? "en-GB" : "pt-PT", {
          style: "currency",
          currency: "EUR",
          maximumFractionDigits: 0,
        }).format(Number(v));

  const kpiCards = [
    { label: t("Leads no total", "Total leads"), valor: String(kpis.total), Icon: Users },
    { label: t("Últimos 7 dias", "Last 7 days"), valor: String(kpis.ultimos7), Icon: CalendarClock },
    { label: t("Cancelaram subscrição", "Unsubscribed"), valor: String(kpis.cancelaram), Icon: UserX },
    { label: t("Valor estimado total", "Total estimated value"), valor: fmtEuro(kpis.valorEstimado), Icon: Wallet },
  ];

  const badgeEstado = (l: Lead) => (
    <span className="inline-flex flex-wrap items-center gap-1.5">
      <span className="inline-flex rounded-full bg-blue-50 px-2 py-0.5 text-xs font-semibold text-blue-700">
        {l.status || t("Sem estado", "No status")}
      </span>
      {l.fase_funil && (
        <span className="inline-flex rounded-full bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-600">
          {l.fase_funil}
        </span>
      )}
      {l.unsubscribed && (
        <span className="inline-flex rounded-full bg-red-50 px-2 py-0.5 text-xs font-semibold text-red-700">
          {t("Cancelou", "Unsubscribed")}
        </span>
      )}
    </span>
  );

  const contacto = (l: Lead) => (
    <span className="block space-y-0.5">
      {l.email_cliente && (
        <a
          href={`mailto:${l.email_cliente}`}
          className="flex items-center gap-1.5 text-slate-600 no-underline hover:text-blue-700 break-all focus-visible:outline-2 focus-visible:outline-blue-600 rounded-sm"
        >
          <Mail className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          {l.email_cliente}
        </a>
      )}
      {l.telefone_cliente && (
        <a
          href={`tel:${l.telefone_cliente}`}
          className="flex items-center gap-1.5 text-slate-600 no-underline hover:text-blue-700 focus-visible:outline-2 focus-visible:outline-blue-600 rounded-sm"
        >
          <Phone className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          {l.telefone_cliente}
        </a>
      )}
      {!l.email_cliente && !l.telefone_cliente && <span className="text-slate-400">—</span>}
    </span>
  );

  return (
    <div className="font-sans">
      <div className="mb-6 flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 m-0">
            {t("Leads externas", "External leads")}
          </h1>
          <p className="mt-1 text-sm text-slate-500 m-0">
            {t(
              "Pedidos de contacto recebidos fora da reserva direta. Só leitura.",
              "Contact requests received outside direct booking. Read-only."
            )}
          </p>
        </div>
        <button type="button" onClick={() => carregar()} disabled={loading} className={btnCls}>
          <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} aria-hidden="true" />
          {t("Atualizar", "Refresh")}
        </button>
      </div>

      {/* KPIs */}
      <div className="mb-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
        {kpiCards.map(({ label, valor, Icon }) => (
          <div key={label} className="rounded-lg border border-slate-200 bg-white p-4">
            <div className="flex items-center gap-2 text-slate-500">
              <Icon className="h-4 w-4" aria-hidden="true" />
              <span className="text-xs font-semibold uppercase tracking-wide">{label}</span>
            </div>
            <p className="mt-2 text-2xl font-bold text-slate-900 m-0">
              {loading ? "…" : valor}
            </p>
          </div>
        ))}
      </div>
      {!loading && !erro && leads.length >= LIMITE_FETCH && (
        <p className="mb-4 text-xs text-amber-700 m-0">
          {t(
            `A mostrar as ${LIMITE_FETCH} leads mais recentes; os totais acima referem-se a este conjunto.`,
            `Showing the ${LIMITE_FETCH} most recent leads; totals above refer to this set.`
          )}
        </p>
      )}

      {/* Filtros */}
      <div className="mb-4 grid gap-3 rounded-lg border border-slate-200 bg-white p-4 sm:grid-cols-[1fr_180px_140px]">
        <div className="relative">
          <Search
            className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
            aria-hidden="true"
          />
          <input
            type="search"
            value={pesquisa}
            onChange={(e) => { setPesquisa(e.target.value); setVisiveis(PAGINA); }}
            placeholder={t("Pesquisar nome, email, telefone ou turno…", "Search name, email, phone or session…")}
            aria-label={t("Pesquisar leads", "Search leads")}
            className={`${inputCls} pl-9`}
          />
        </div>
        <SelectCustom
          value={filtroEstado}
          onChange={(v) => { setFiltroEstado(v); setVisiveis(PAGINA); }}
          ariaLabel={t("Filtrar por estado", "Filter by status")}
          tamanho="compacto"
          className={inputCls}
          options={[
            { value: "todos", label: t("Todos os estados", "All statuses") },
            ...estados.map((s) => ({ value: s, label: s })),
          ]}
        />
        <SelectCustom
          value={filtroIdioma}
          onChange={(v) => { setFiltroIdioma(v); setVisiveis(PAGINA); }}
          ariaLabel={t("Filtrar por idioma", "Filter by language")}
          tamanho="compacto"
          className={inputCls}
          options={[
            { value: "todos", label: t("Todos os idiomas", "All languages") },
            ...idiomas.map((s) => ({ value: s, label: s.toUpperCase() })),
          ]}
        />
      </div>

      {loading ? (
        <div className="flex items-center justify-center gap-2 rounded-lg border border-slate-200 bg-white p-10 text-sm text-slate-500">
          <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
          {t("A carregar leads…", "Loading leads…")}
        </div>
      ) : erro ? (
        <div role="alert" className="rounded-lg border border-red-200 bg-red-50 p-6 text-center">
          <AlertCircle className="mx-auto h-6 w-6 text-red-600" aria-hidden="true" />
          <p className="mt-2 text-sm font-semibold text-red-800 m-0">
            {t("Não foi possível carregar as leads.", "Could not load leads.")}
          </p>
          <p className="mt-1 text-xs text-red-600 m-0 break-words">{erro}</p>
          <button type="button" onClick={() => carregar()} className={`${btnCls} mt-4`}>
            <RefreshCw className="h-4 w-4" aria-hidden="true" />
            {t("Tentar novamente", "Try again")}
          </button>
        </div>
      ) : filtradas.length === 0 ? (
        <div className="rounded-lg border border-slate-200 bg-white p-10 text-center">
          <Inbox className="mx-auto h-6 w-6 text-slate-400" aria-hidden="true" />
          <p className="mt-2 text-sm font-semibold text-slate-700 m-0">
            {leads.length === 0
              ? t("Ainda não há leads externas.", "No external leads yet.")
              : t("Nenhuma lead corresponde aos filtros.", "No leads match the filters.")}
          </p>
        </div>
      ) : (
        <>
          <p className="mb-3 text-xs text-slate-500 m-0" aria-live="polite">
            {t(
              `A mostrar ${Math.min(visiveis, filtradas.length)} de ${filtradas.length} leads`,
              `Showing ${Math.min(visiveis, filtradas.length)} of ${filtradas.length} leads`
            )}
          </p>

          {/* Tabela desktop */}
          <div className="hidden overflow-x-auto rounded-lg border border-slate-200 bg-white md:block">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
                  <th scope="col" className="px-4 py-3 font-semibold">{t("Cliente", "Client")}</th>
                  <th scope="col" className="px-4 py-3 font-semibold">{t("Turno de interesse", "Session of interest")}</th>
                  <th scope="col" className="px-4 py-3 font-semibold">{t("Preço estimado", "Estimated price")}</th>
                  <th scope="col" className="px-4 py-3 font-semibold">{t("Estado", "Status")}</th>
                  <th scope="col" className="px-4 py-3 font-semibold">{t("Idioma", "Language")}</th>
                  <th scope="col" className="px-4 py-3 font-semibold">{t("Criada", "Created")}</th>
                  <th scope="col" className="px-4 py-3 font-semibold">{t("Último contacto", "Last contact")}</th>
                </tr>
              </thead>
              <tbody>
                {filtradas.slice(0, visiveis).map((l) => (
                  <tr key={l.id} className="border-b border-slate-100 last:border-0 hover:bg-slate-50">
                    <td className="px-4 py-3 align-top">
                      <span className="block font-semibold text-slate-900">
                        {l.nome_cliente || t("Sem nome", "No name")}
                      </span>
                      <span className="mt-0.5 block text-xs">{contacto(l)}</span>
                    </td>
                    <td className="px-4 py-3 align-top text-slate-700">{l.turno_interesse || "—"}</td>
                    <td className="px-4 py-3 align-top font-medium text-slate-900">{fmtEuro(l.preco_estimado)}</td>
                    <td className="px-4 py-3 align-top">{badgeEstado(l)}</td>
                    <td className="px-4 py-3 align-top uppercase text-slate-600">{l.idioma || "—"}</td>
                    <td className="px-4 py-3 align-top whitespace-nowrap text-slate-600">{fmtData(l.created_at)}</td>
                    <td className="px-4 py-3 align-top whitespace-nowrap text-slate-600">{fmtData(l.ultimo_contacto)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Cartões mobile */}
          <div className="space-y-3 md:hidden">
            {filtradas.slice(0, visiveis).map((l) => (
              <article key={l.id} className="rounded-lg border border-slate-200 bg-white p-4">
                <div className="flex items-start justify-between gap-3">
                  <h2 className="text-sm font-bold text-slate-900 m-0">
                    {l.nome_cliente || t("Sem nome", "No name")}
                  </h2>
                  <span className="shrink-0 text-sm font-semibold text-slate-900">
                    {fmtEuro(l.preco_estimado)}
                  </span>
                </div>
                <div className="mt-2 text-xs">{contacto(l)}</div>
                {l.turno_interesse && (
                  <p className="mt-2 text-sm text-slate-700 m-0">{l.turno_interesse}</p>
                )}
                <div className="mt-3">{badgeEstado(l)}</div>
                <p className="mt-3 text-xs text-slate-500 m-0">
                  {t("Criada", "Created")}: {fmtData(l.created_at)}
                  {" · "}
                  {t("Último contacto", "Last contact")}: {fmtData(l.ultimo_contacto)}
                  {l.idioma ? ` · ${l.idioma.toUpperCase()}` : ""}
                </p>
              </article>
            ))}
          </div>

          {visiveis < filtradas.length && (
            <div className="mt-4 text-center">
              <button
                type="button"
                onClick={() => setVisiveis((v) => v + PAGINA)}
                className={btnCls}
              >
                {t(
                  `Ver mais (${filtradas.length - visiveis} restantes)`,
                  `Show more (${filtradas.length - visiveis} remaining)`
                )}
              </button>
            </div>
          )}
        </>
      )}
    </div>
  );
}
