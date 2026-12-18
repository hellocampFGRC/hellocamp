"use client";

// Plano Destaque no portal do parceiro: escolher campos, ver preço,
// subscrever (Stripe) e estado atual. Sem migration executada, o estado
// lê-se como "sem plano" e a subscrição continua possível (webhook regista).

import React, { useEffect, useState, use } from "react";
import { supabase, authHeaders } from "@/lib/supabase";
import { PLANO_DESTAQUE, precoDestaqueMensal, destaqueAtivo } from "@/lib/campoFlexivel";
import { MAX_CAMPOS_DESTAQUE } from "@/lib/stripeDestaque";

export default function DestaqueParceiro({
  params,
}: {
  params: Promise<{ lang: string }>;
}) {
  const { lang } = use(params);
  const isEn = lang === "en";
  const t = (pt: string, en: string) => (isEn ? en : pt);

  const [campos, setCampos] = useState<
    { id: string; nome: string; nome_en?: string; ativo: boolean; destaque_ativo?: boolean; destaque_ate?: string }[]
  >([]);
  const [escolhidos, setEscolhidos] = useState<string[]>([]);
  const [perfil, setPerfil] = useState<{ plano_destaque_estado?: string; plano_destaque_ate?: string } | null>(null);
  const [loading, setLoading] = useState(true);
  const [aSubscrever, setASubscrever] = useState(false);
  const [erro, setErro] = useState("");
  const [aAbrirPortal, setAAbrirPortal] = useState(false);
  const estadoRetorno =
    typeof window !== "undefined"
      ? new URLSearchParams(window.location.search).get("estado")
      : null;

  useEffect(() => {
    (async () => {
      const {
        data: { session },
      } = await supabase.auth.getSession();
      if (!session) {
        window.location.href = `/${lang}/login`;
        return;
      }
      const [{ data: meus }, { data: meuPerfil }] = await Promise.all([
        supabase
          .from("campos")
          .select("id, nome, nome_en, ativo, destaque_ativo, destaque_ate")
          .eq("organizador_id", session.user.id)
          .order("created_at", { ascending: false }),
        supabase.from("perfis").select("*").eq("id", session.user.id).maybeSingle(),
      ]);
      setCampos(meus || []);
      setPerfil(meuPerfil);
      setEscolhidos((meus || []).filter((c) => destaqueAtivo(c)).map((c) => c.id));
      setLoading(false);
    })();
  }, [lang]);

  const preco = precoDestaqueMensal(Math.max(1, escolhidos.length));
  const planoAtivo = perfil?.plano_destaque_estado === "ativo";

  const subscrever = async () => {
    setErro("");
    if (!escolhidos.length) {
      setErro(t("Escolha pelo menos um campo.", "Choose at least one camp."));
      return;
    }
    setASubscrever(true);
    try {
      const res = await fetch("/api/destaque/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json", ...(await authHeaders()) },
        body: JSON.stringify({ campoIds: escolhidos, lang }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || t("Erro ao iniciar pagamento.", "Could not start payment."));
      if (data.url) window.location.href = data.url;
    } catch (e) {
      setErro(e instanceof Error ? e.message : String(e));
      setASubscrever(false);
    }
  };

  const abrirPortalFaturacao = async () => {
    setErro("");
    setAAbrirPortal(true);
    try {
      const res = await fetch("/api/destaque/portal", {
        method: "POST",
        headers: { "Content-Type": "application/json", ...(await authHeaders()) },
        body: JSON.stringify({ lang }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || t("Erro ao abrir faturação.", "Could not open billing."));
      if (data.url) window.location.href = data.url;
    } catch (e) {
      setErro(e instanceof Error ? e.message : String(e));
      setAAbrirPortal(false);
    }
  };

  if (loading) return <p className="text-slate-500">{t("A carregar…", "Loading…")}</p>;

  return (
    <div className="max-w-3xl mx-auto space-y-6 pb-16">
      <div>
        <h1 className="text-2xl font-black text-slate-900 m-0">
          {t("Plano Destaque", "Featured Plan")}
        </h1>
        <p className="text-slate-500 mt-1">
          {t(
            "Os seus campos no topo das pesquisas, identificados com o selo Destaque, mais divulgação no Instagram da HelloCamp. A comissão de 12% mantém-se só nas reservas concretizadas. Sem fidelização: cancele quando quiser.",
            "Your camps at the top of search, clearly labelled Featured, plus promotion on HelloCamp's Instagram. The 12% commission still applies only to completed bookings. No lock-in: cancel anytime."
          )}
        </p>
      </div>

      <div className="rounded-lg border border-slate-200 bg-white p-5 space-y-2 text-sm text-slate-700">
        <p className="m-0">
          <strong>{PLANO_DESTAQUE.precoMensal}€/{t("mês", "month")}</strong>{" "}
          {t(
            `até ${PLANO_DESTAQUE.camposIncluidos} campos incluídos; +${PLANO_DESTAQUE.precoCampoExtra}€/mês por campo extra.`,
            `up to ${PLANO_DESTAQUE.camposIncluidos} camps included; +€${PLANO_DESTAQUE.precoCampoExtra}/month per extra camp.`
          )}
        </p>
        <p className="m-0">
          {t(
            `Inclui ${PLANO_DESTAQUE.instagram.posts} publicação e ${PLANO_DESTAQUE.instagram.stories} stories por mês no @hellocamp.pt.`,
            `Includes ${PLANO_DESTAQUE.instagram.posts} post and ${PLANO_DESTAQUE.instagram.stories} stories per month on @hellocamp.pt.`
          )}
        </p>
        {estadoRetorno === "sucesso" && (
          <p role="status" className="m-0 font-semibold text-emerald-700">
            {t("Pagamento recebido. O destaque fica ativo assim que a Stripe confirmar (segundos).", "Payment received. Featured activates as soon as Stripe confirms (seconds).")}
          </p>
        )}
        {estadoRetorno === "cancelado" && (
          <p role="status" className="m-0 font-semibold text-slate-600">
            {t("Pagamento cancelado — nada foi cobrado.", "Payment cancelled — nothing was charged.")}
          </p>
        )}
        {planoAtivo && (
          <p className="m-0 font-semibold text-emerald-700">
            {t("Plano ativo", "Plan active")}
            {perfil?.plano_destaque_ate
              ? ` — ${t("renova a", "renews on")} ${String(perfil.plano_destaque_ate).slice(0, 10)}`
              : ""}
            .
          </p>
        )}
        {planoAtivo && (
          <button
            type="button"
            disabled={aAbrirPortal}
            onClick={abrirPortalFaturacao}
            className="rounded-md border border-slate-300 bg-white px-4 py-2 text-sm font-bold text-slate-800 hover:bg-slate-50 disabled:opacity-50"
          >
            {aAbrirPortal
              ? t("A abrir…", "Opening…")
              : t("Faturas, cartão e cancelamento", "Invoices, card and cancellation")}
          </button>
        )}
      </div>

      <section className="rounded-lg border border-slate-200 bg-white p-5 space-y-3">
        <h2 className="text-base font-bold text-slate-900 m-0">
          {t("Campos em destaque", "Featured camps")}
        </h2>
        {campos.length === 0 && (
          <p className="text-slate-500 text-sm m-0">
            {t("Ainda não tem campos. Crie um campo primeiro.", "You have no camps yet. Create one first.")}
          </p>
        )}
        {campos.map((c) => (
          <label key={c.id} className="flex items-center gap-3 rounded-md border border-slate-200 px-3 py-2.5 cursor-pointer hover:bg-slate-50">
            <input
              type="checkbox"
              className="w-4 h-4 accent-blue-600"
              checked={escolhidos.includes(c.id)}
              onChange={(e) =>
                setEscolhidos((prev) => {
                  if (!e.target.checked) return prev.filter((x) => x !== c.id);
                  if (prev.length >= MAX_CAMPOS_DESTAQUE) {
                    setErro(t(`Máximo de ${MAX_CAMPOS_DESTAQUE} campos em destaque.`, `Maximum ${MAX_CAMPOS_DESTAQUE} featured camps.`));
                    return prev;
                  }
                  return [...prev, c.id];
                })
              }
            />
            <span className="text-sm font-semibold text-slate-800 flex-1">
              {isEn && c.nome_en ? c.nome_en : c.nome}
            </span>
            {destaqueAtivo(c) && (
              <span className="text-xs font-bold text-amber-700 bg-amber-50 border border-amber-200 rounded px-2 py-0.5">
                {t("Destaque ativo", "Featured")}
              </span>
            )}
            {!c.ativo && (
              <span className="text-xs text-slate-400">{t("não publicado", "not published")}</span>
            )}
          </label>
        ))}
        {erro && (
          <p role="alert" className="text-sm font-semibold text-rose-600 m-0">{erro}</p>
        )}
        <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
          <p className="text-sm text-slate-600 m-0">
            {escolhidos.length} {t("campo(s)", "camp(s)")} —{" "}
            <strong className="text-slate-900">{preco}€/{t("mês", "month")}</strong>
          </p>
          <button
            type="button"
            disabled={aSubscrever || !escolhidos.length}
            onClick={subscrever}
            className="rounded-md bg-blue-600 px-5 py-2.5 text-sm font-bold text-white hover:bg-blue-700 disabled:opacity-50"
          >
            {aSubscrever
              ? t("A abrir pagamento seguro…", "Opening secure payment…")
              : planoAtivo
                ? t("Atualizar plano", "Update plan")
                : t("Ativar Destaque", "Activate Featured")}
          </button>
        </div>
        <p className="text-xs text-slate-400 m-0">
          {t(
            "Pagamento seguro via Stripe. O destaque aparece nas pesquisas e páginas de categoria com o selo “Destaque”; os restantes campos continuam visíveis logo a seguir.",
            "Secure payment via Stripe. Featured camps appear in search and category pages with a “Featured” label; other camps remain visible right after."
          )}
        </p>
      </section>
    </div>
  );
}
