"use client";

import React, { useCallback, useEffect, useMemo, useState, use } from "react";
import { supabase } from "@/lib/supabase";
import Link from "next/link";
import {
  AlertCircle,
  CheckCircle2,
  ExternalLink,
  Eye,
  EyeOff,
  FileText,
  ImageOff,
  Inbox,
  Loader2,
  NotebookPen,
  RefreshCw,
  Search,
  Tags,
} from "lucide-react";

type Artigo = {
  id: string;
  titulo: string | null;
  titulo_en: string | null;
  slug: string | null;
  resumo: string | null;
  imagem_url: string | null;
  categoria: string | null;
  destinatario: string | null;
  publicado: boolean | null;
  created_at: string | null;
};

const LIMITE_FETCH = 500;

const inputCls =
  "h-10 w-full rounded-md border border-slate-300 bg-white px-3 text-sm text-slate-900 placeholder:text-slate-400 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600";
const btnCls =
  "inline-flex h-10 items-center justify-center gap-2 rounded-md border border-slate-300 bg-white px-4 text-sm font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 disabled:opacity-50 disabled:cursor-not-allowed";

export default function SuperAdminBlog({
  params,
}: {
  params: Promise<{ lang: string }>;
}) {
  const { lang } = use(params);
  const isEn = lang === "en";
  const t = (pt: string, en: string) => (isEn ? en : pt);

  const [artigos, setArtigos] = useState<Artigo[]>([]);
  const [loading, setLoading] = useState(true);
  const [erro, setErro] = useState<string | null>(null);
  const [erroAcao, setErroAcao] = useState<string | null>(null);
  const [pesquisa, setPesquisa] = useState("");
  const [filtro, setFiltro] = useState<"todos" | "publicados" | "rascunhos">("todos");
  const [aAlternar, setAAlternar] = useState<string | null>(null);

  const carregar = useCallback(async (mostrarLoading = true) => {
    if (mostrarLoading) {
      setLoading(true);
      setErro(null);
    }
    const { data, error } = await supabase
      .from("blog_posts")
      .select(
        "id, titulo, titulo_en, slug, resumo, imagem_url, categoria, destinatario, publicado, created_at"
      )
      .order("created_at", { ascending: false })
      .limit(LIMITE_FETCH);
    if (error) {
      setErro(error.message);
      setArtigos([]);
    } else {
      setArtigos((data ?? []) as Artigo[]);
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    // Carga inicial: loading já começa a true, sem setState síncrono.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    carregar(false);
  }, [carregar]);

  const filtrados = useMemo(() => {
    const q = pesquisa.trim().toLowerCase();
    return artigos.filter((a) => {
      if (filtro === "publicados" && !a.publicado) return false;
      if (filtro === "rascunhos" && a.publicado) return false;
      if (!q) return true;
      return [a.titulo, a.titulo_en, a.slug, a.categoria, a.destinatario]
        .some((v) => v?.toLowerCase().includes(q));
    });
  }, [artigos, pesquisa, filtro]);

  const kpis = useMemo(
    () => ({
      total: artigos.length,
      publicados: artigos.filter((a) => a.publicado).length,
      rascunhos: artigos.filter((a) => !a.publicado).length,
      categorias: new Set(
        artigos.map((a) => a.categoria).filter((c): c is string => !!c)
      ).size,
    }),
    [artigos]
  );

  const alternarPublicado = async (artigo: Artigo) => {
    const novoValor = !artigo.publicado;
    const titulo = (isEn && artigo.titulo_en) || artigo.titulo || artigo.slug || "";
    const confirmado = window.confirm(
      novoValor
        ? t(
            `Publicar o artigo "${titulo}"? Fica visível no site.`,
            `Publish the article "${titulo}"? It will become visible on the site.`
          )
        : t(
            `Despublicar o artigo "${titulo}"? Deixa de estar visível no site.`,
            `Unpublish the article "${titulo}"? It will no longer be visible on the site.`
          )
    );
    if (!confirmado) return;

    setErroAcao(null);
    setAAlternar(artigo.id);
    const { data, error } = await supabase
      .from("blog_posts")
      .update({ publicado: novoValor })
      .eq("id", artigo.id)
      .select("id, publicado")
      .single();
    setAAlternar(null);

    if (error) {
      setErroAcao(
        t(
          `Não foi possível ${novoValor ? "publicar" : "despublicar"} "${titulo}": ${error.message}`,
          `Could not ${novoValor ? "publish" : "unpublish"} "${titulo}": ${error.message}`
        )
      );
      return;
    }
    setArtigos((prev) =>
      prev.map((a) =>
        a.id === artigo.id ? { ...a, publicado: data.publicado } : a
      )
    );
  };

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

  const kpiCards = [
    { label: t("Artigos no total", "Total articles"), valor: kpis.total, Icon: NotebookPen },
    { label: t("Publicados", "Published"), valor: kpis.publicados, Icon: CheckCircle2 },
    { label: t("Rascunhos", "Drafts"), valor: kpis.rascunhos, Icon: FileText },
    { label: t("Categorias", "Categories"), valor: kpis.categorias, Icon: Tags },
  ];

  const filtros: { id: typeof filtro; label: string }[] = [
    { id: "todos", label: t("Todos", "All") },
    { id: "publicados", label: t("Publicados", "Published") },
    { id: "rascunhos", label: t("Rascunhos", "Drafts") },
  ];

  return (
    <div className="font-sans">
      <div className="mb-6 flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 m-0">Blog</h1>
          <p className="mt-1 text-sm text-slate-500 m-0">
            {t(
              "Artigos do blog: publicar ou despublicar com um clique.",
              "Blog articles: publish or unpublish with one click."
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

      {/* Filtros */}
      <div className="mb-4 flex flex-col gap-3 rounded-lg border border-slate-200 bg-white p-4 sm:flex-row sm:items-center">
        <div className="relative flex-1">
          <Search
            className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
            aria-hidden="true"
          />
          <input
            type="search"
            value={pesquisa}
            onChange={(e) => setPesquisa(e.target.value)}
            placeholder={t("Pesquisar título, slug ou categoria…", "Search title, slug or category…")}
            aria-label={t("Pesquisar artigos", "Search articles")}
            className={`${inputCls} pl-9`}
          />
        </div>
        <div className="flex gap-2" role="group" aria-label={t("Filtrar por estado", "Filter by status")}>
          {filtros.map((f) => (
            <button
              key={f.id}
              type="button"
              onClick={() => setFiltro(f.id)}
              aria-pressed={filtro === f.id}
              className={`inline-flex h-10 items-center rounded-md px-3 text-sm font-semibold cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 ${
                filtro === f.id
                  ? "bg-blue-600 text-white hover:bg-blue-700"
                  : "border border-slate-300 bg-white text-slate-700 hover:bg-slate-50"
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>
      </div>

      {erroAcao && (
        <div
          role="alert"
          className="mb-4 flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-800"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <span className="break-words">{erroAcao}</span>
        </div>
      )}

      {loading ? (
        <div className="flex items-center justify-center gap-2 rounded-lg border border-slate-200 bg-white p-10 text-sm text-slate-500">
          <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
          {t("A carregar artigos…", "Loading articles…")}
        </div>
      ) : erro ? (
        <div role="alert" className="rounded-lg border border-red-200 bg-red-50 p-6 text-center">
          <AlertCircle className="mx-auto h-6 w-6 text-red-600" aria-hidden="true" />
          <p className="mt-2 text-sm font-semibold text-red-800 m-0">
            {t("Não foi possível carregar os artigos.", "Could not load articles.")}
          </p>
          <p className="mt-1 text-xs text-red-600 m-0 break-words">{erro}</p>
          <button type="button" onClick={() => carregar()} className={`${btnCls} mt-4`}>
            <RefreshCw className="h-4 w-4" aria-hidden="true" />
            {t("Tentar novamente", "Try again")}
          </button>
        </div>
      ) : filtrados.length === 0 ? (
        <div className="rounded-lg border border-slate-200 bg-white p-10 text-center">
          <Inbox className="mx-auto h-6 w-6 text-slate-400" aria-hidden="true" />
          <p className="mt-2 text-sm font-semibold text-slate-700 m-0">
            {artigos.length === 0
              ? t("Ainda não há artigos no blog.", "No blog articles yet.")
              : t("Nenhum artigo corresponde aos filtros.", "No articles match the filters.")}
          </p>
        </div>
      ) : (
        <ul className="space-y-3 list-none p-0 m-0">
          {filtrados.map((a) => {
            const titulo = (isEn && a.titulo_en) || a.titulo || t("Sem título", "Untitled");
            const ocupado = aAlternar === a.id;
            return (
              <li
                key={a.id}
                className="flex flex-col gap-4 rounded-lg border border-slate-200 bg-white p-4 sm:flex-row"
              >
                {a.imagem_url ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={a.imagem_url}
                    alt=""
                    loading="lazy"
                    className="h-36 w-full shrink-0 rounded-md object-cover sm:h-24 sm:w-36"
                  />
                ) : (
                  <div className="flex h-36 w-full shrink-0 items-center justify-center rounded-md bg-slate-100 text-slate-400 sm:h-24 sm:w-36">
                    <ImageOff className="h-6 w-6" aria-hidden="true" />
                  </div>
                )}

                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="text-base font-bold text-slate-900 m-0">{titulo}</h2>
                    <span
                      className={`inline-flex rounded-full px-2 py-0.5 text-xs font-semibold ${
                        a.publicado
                          ? "bg-green-50 text-green-700"
                          : "bg-amber-50 text-amber-700"
                      }`}
                    >
                      {a.publicado ? t("Publicado", "Published") : t("Rascunho", "Draft")}
                    </span>
                  </div>
                  {a.resumo && (
                    <p className="mt-1 line-clamp-2 text-sm text-slate-600 m-0">{a.resumo}</p>
                  )}
                  <p className="mt-2 flex flex-wrap gap-x-3 gap-y-1 text-xs text-slate-500 m-0">
                    {a.categoria && <span>{a.categoria}</span>}
                    {a.destinatario && <span>{a.destinatario}</span>}
                    <span>{fmtData(a.created_at)}</span>
                    {a.slug && <span className="break-all">/{a.slug}</span>}
                  </p>
                </div>

                <div className="flex shrink-0 flex-row gap-2 sm:flex-col sm:items-stretch">
                  <button
                    type="button"
                    onClick={() => alternarPublicado(a)}
                    disabled={ocupado}
                    className={
                      a.publicado
                        ? btnCls
                        : "inline-flex h-10 items-center justify-center gap-2 rounded-md bg-blue-600 px-4 text-sm font-semibold text-white hover:bg-blue-700 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 disabled:opacity-50 disabled:cursor-not-allowed"
                    }
                  >
                    {ocupado ? (
                      <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                    ) : a.publicado ? (
                      <EyeOff className="h-4 w-4" aria-hidden="true" />
                    ) : (
                      <Eye className="h-4 w-4" aria-hidden="true" />
                    )}
                    {a.publicado ? t("Despublicar", "Unpublish") : t("Publicar", "Publish")}
                  </button>
                  {a.slug && (
                    <Link
                      href={`/${lang}/blog/${a.slug}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className={`${btnCls} no-underline`}
                    >
                      <ExternalLink className="h-4 w-4" aria-hidden="true" />
                      {t("Ver artigo", "View article")}
                    </Link>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
