"use client";

import SelectCustom from "@/app/_components/SelectCustom";

import React, { useEffect, useState, use } from "react";
import { supabase, authHeaders } from "@/lib/supabase";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { isValidIban, formatIban } from "@/lib/partnerOnboarding";

export default function FaturacaoPage({
  params,
}: {
  params: Promise<{ lang: string }>;
}) {
  const { lang } = use(params);
  const isEn = lang === "en";
  const router = useRouter();

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [connectLoading, setConnectLoading] = useState(false);
  const [perfil, setPerfil] = useState<any>(null);

  const [camposParceiro, setCamposParceiro] = useState<any[]>([]);
  const [reservasFull, setReservasFull] = useState<any[]>([]);
  const [filtroCampoId, setFiltroCampoId] = useState<string>("todos");
  const [filtroEstado, setFiltroEstado] = useState<
    "confirmadas" | "abandonadas" | "todas"
  >("confirmadas");

  const [ibanForm, setIbanForm] = useState("");
  const [notice, setNotice] = useState<{ kind: "ok" | "err"; text: string } | null>(null);
  const [stripeStatus, setStripeStatus] = useState<any>(null);
  const [nifForm, setNifForm] = useState("");
  const [empresaForm, setEmpresaForm] = useState("");

  useEffect(() => {
    const carregarDados = async () => {
      setLoading(true);
      const {
        data: { session },
      } = await supabase.auth.getSession();
      if (!session) {
        router.push(`/${lang}/login`);
        return;
      }

      const uid = session.user.id;

      const [
        { data: perfilData },
        { data: camposData },
        { data: reservasData },
      ] = await Promise.all([
        supabase.from("perfis").select("*").eq("id", uid).maybeSingle(),
        supabase
          .from("campos")
          .select(
            "id, nome, preco, taxa_comissao, base_comissao, regras_comissao, contrato_parceiro_url"
          )
          .eq("organizador_id", uid),
        supabase
          .from("reservas")
          .select("*")
          .eq("organizador_id", uid)
          .order("created_at", { ascending: false }),
      ]);
      // Só os participantes/pais das reservas DESTE parceiro (nunca tabelas inteiras)
      const criancaIds = [...new Set((reservasData || []).map((r: any) => r.crianca_id).filter(Boolean))];
      const clienteIds = [...new Set((reservasData || []).map((r: any) => r.cliente_id).filter(Boolean))];
      const [{ data: criancasData }, { data: perfisPaisData }] = await Promise.all([
        criancaIds.length ? supabase.from("criancas").select("id, nome").in("id", criancaIds) : Promise.resolve({ data: [] as any[] }),
        clienteIds.length ? supabase.from("perfis").select("id, nome_completo, nif, email").in("id", clienteIds) : Promise.resolve({ data: [] as any[] }),
      ]);

      setPerfil(perfilData || {});
      setIbanForm(perfilData?.iban || "");
      setNifForm(
        perfilData?.nif_empresa ? String(perfilData.nif_empresa) : ""
      );
      setEmpresaForm(
        perfilData?.empresa_nome ||
          perfilData?.nome_empresa ||
          perfilData?.nome ||
          ""
      );
      setCamposParceiro(camposData || []);

      if (reservasData) {
        const reservasConstruidas = reservasData.map((res: any) => {
          const campoEncontrado =
            camposData?.find((c: any) => c.id === res.campo_id) || {};
          const criancaEncontrada =
            criancasData?.find((cr: any) => cr.id === res.crianca_id) || {};
          const paiEncontrado =
            perfisPaisData?.find((p: any) => p.id === res.cliente_id) || {};

          const dataReserva = new Date(res.created_at).getTime();
          const minutosPassados =
            (new Date().getTime() - dataReserva) / (1000 * 60);

          let estadoReal = res.status_pagamento || "Pendente";
          if (estadoReal === "Pendente" && minutosPassados > 15) {
            estadoReal = "Abandonada";
          }

          return {
            ...res,
            status_pagamento_real: estadoReal,
            campos: campoEncontrado,
            criancas: criancaEncontrada,
            perfis: paiEncontrado,
          };
        });
        setReservasFull(reservasConstruidas);
      }

      setLoading(false);
      if (perfilData?.stripe_account_id) {
        try {
          const res = await fetch("/api/stripe-connect", { method: "POST", headers: { "Content-Type": "application/json", ...(await authHeaders()) }, body: JSON.stringify({ action: "status", lang }) });
          if (res.ok) setStripeStatus(await res.json());
        } catch {}
      }
      const q = new URLSearchParams(window.location.search).get("stripe");
      if (q === "return") setNotice({ kind: "ok", text: isEn ? "Welcome back from Stripe — check the status below. If something is missing, continue the setup." : "Bem-vindo de volta do Stripe — confirme o estado abaixo. Se faltar algo, continue a configuração." });
      if (q === "refresh") setNotice({ kind: "err", text: isEn ? "The Stripe link expired. Click the button to continue." : "O link do Stripe expirou. Clique no botão para continuar." });
    };

    carregarDados();
  }, [lang, router, isEn]);

  // Ligar ou aceder ao Stripe Connect Express
  const handleStripeConnect = async () => {
    if (!perfil?.id) return;
    setConnectLoading(true);
    try {
      const res = await fetch("/api/stripe-connect", {
        method: "POST",
        headers: { "Content-Type": "application/json", ...(await authHeaders()) },
        body: JSON.stringify({
          userId: perfil.id,
          email: perfil.email,
          lang,
        }),
      });
      const data = await res.json();
      if (!res.ok)
        throw new Error(
          data.error || "Não foi possível iniciar ligação Stripe Connect."
        );
      if (data.url) {
        window.location.href = data.url;
      }
    } catch (err: any) {
      setNotice({ kind: "err", text: err.message });
    } finally {
      setConnectLoading(false);
    }
  };

  // Guardar IBAN e Dados Fiscais
  const handleGuardarDadosFiscais = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!perfil?.id) return;
    if (ibanForm.trim() && !isValidIban(ibanForm)) {
      setNotice({ kind: "err", text: isEn ? "That IBAN looks invalid — check the digits and try again." : "Esse IBAN parece inválido — confirme os dígitos e tente outra vez." });
      return;
    }
    setSaving(true);
    try {
      const { error } = await supabase
        .from("perfis")
        .update({
          iban: ibanForm.trim() ? formatIban(ibanForm) : null,
          nif_empresa: nifForm.trim() || null,
          empresa_nome: empresaForm.trim() || null,
          nome_empresa: empresaForm.trim() || null,
        })
        .eq("id", perfil.id);

      if (error) throw error;
setNotice({ kind: "ok", text: isEn ? "Billing & IBAN details saved." : "Dados fiscais e IBAN guardados." });
    } catch (err: any) {
      setNotice({ kind: "err", text: err.message });
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="p-12 text-center font-black text-xs uppercase tracking-widest text-slate-400 animate-pulse">
        {isEn
          ? "Loading financial data & invoices..."
          : "A carregar dados financeiros, Stripe Connect e faturas..."}
      </div>
    );
  }

  const taxaComissaoGeral = Number(perfil?.taxa_comissao ?? 12);
  const baseIncidenciaGeral = perfil?.base_comissao || "total";

  const reservasPorCampo =
    filtroCampoId === "todos"
      ? reservasFull
      : reservasFull.filter((r: any) => r.campo_id === filtroCampoId);

  const reservasExibidas = reservasPorCampo.filter((r: any) => {
    const st = r.status_pagamento_real;
    if (filtroEstado === "confirmadas") {
      return st === "Pago" || st === "Sinal Pago" || st === "Externo";
    }
    if (filtroEstado === "abandonadas") {
      return (
        st === "Abandonada" ||
        st === "Pendente" ||
        st === "Cancelada" ||
        st === "Reembolsado"
      );
    }
    return true;
  });

  // Cálculos Financeiros Reais sobre Reservas Pagas HelloCamp
  let totalVolume = 0;
  let totalComissoesGeradas = 0;
  let saldoParceiroSeraTransferido = 0;

  reservasPorCampo.forEach((r: any) => {
    const isPagaOnline =
      (r.status_pagamento_real === "Pago" ||
        r.status_pagamento_real === "Sinal Pago") &&
      r.status_pagamento !== "Externo";

    if (isPagaOnline) {
      const valPago = Number(r.valor_pago) || Number(r.valor_total) || 0;
      const taxaAplicada =
        r.campos?.taxa_comissao !== null &&
        r.campos?.taxa_comissao !== undefined
          ? Number(r.campos.taxa_comissao)
          : taxaComissaoGeral;

      const comissao = (valPago * taxaAplicada) / 100;
      totalVolume += valPago;
      totalComissoesGeradas += comissao;
      saldoParceiroSeraTransferido += valPago - comissao;
    }
  });


  return (
    <div className="max-w-6xl mx-auto font-sans text-[#0F172A] pb-20 space-y-8">
      {notice && (
        <div role={notice.kind === "err" ? "alert" : "status"} className={`rounded-xl border p-4 text-sm font-medium ${notice.kind === "err" ? "border-red-200 bg-red-50 text-red-800" : "border-green-200 bg-green-50 text-green-800"}`}>
          {notice.text}
        </div>
      )}
      {/* CABEÇALHO */}
      <div className="bg-white p-6 md:p-8 rounded-md border border-slate-200 shadow-sm flex flex-col md:flex-row justify-between items-start md:items-end gap-4">
        <div>
          <span className="inline-block bg-[#16A34A] text-white text-[10px] font-black uppercase tracking-widest px-3 py-1 rounded-md mb-2">
            {isEn ? "Finance & Stripe Connect" : "Finanças & Stripe Connect"}
          </span>
          <h1 className="text-2xl md:text-3xl font-black text-[#0F172A] m-0 tracking-tight">
            {isEn
              ? "Financial Control, Payouts & Commissions"
              : "Controlo Financeiro, Transferências e Comissões"}
          </h1>
          <p className="text-slate-500 mt-1 mb-0 text-xs md:text-sm font-medium">
            {isEn
              ? "Manage your Stripe Connect account, IBAN, agreed commission rates, and booking statements."
              : "Gira a sua ligação Stripe Connect, IBAN, taxas de comissão contratadas e extrato detalhado de inscrições."}
          </p>
        </div>

        <Link
          href={`/${lang}/admin/contrato`}
          className="bg-[#2563EB] hover:bg-blue-700 text-white font-black text-xs uppercase tracking-widest px-5 py-3.5 rounded-md no-underline shrink-0 shadow-sm"
        >
           {isEn ? "View Global Contract" : "Ver Contrato Global"}
        </Link>
      </div>

      {/* SECÇÃO 1: STRIPE CONNECT & DADOS BANCÁRIOS */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* CARTÃO STRIPE CONNECT */}
        <div className="lg:col-span-5 bg-white p-6 md:p-8 rounded-2xl border border-slate-200 shadow-sm flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-4">
              <span className="bg-[#2563EB] text-white text-[10px] font-black uppercase tracking-widest px-3 py-1 rounded-md">
                Stripe Connect
              </span>
              {stripeStatus?.payoutsEnabled ? (
                <span className="bg-green-100 text-green-800 text-[11px] font-semibold px-2.5 py-1 rounded-full">{isEn ? "Payouts active" : "Recebimentos ativos"}</span>
              ) : perfil?.stripe_account_id ? (
                <span className="bg-amber-100 text-amber-800 text-[11px] font-semibold px-2.5 py-1 rounded-full">{isEn ? "Setup incomplete" : "Configuração incompleta"}</span>
              ) : (
                <span className="bg-slate-100 text-slate-600 text-[11px] font-semibold px-2.5 py-1 rounded-full">{isEn ? "Not connected" : "Não ligado"}</span>
              )}
            </div>

            <h2 className="text-xl font-bold text-slate-900 m-0 mb-2">
              {perfil?.stripe_account_id
                ? isEn
                  ? "Automatic Payouts Active"
                  : "Recebimentos Automáticos Ativos"
                : isEn
                ? "Connect Your Stripe Account"
                : "Ativar Transferências Automáticas Stripe"}
            </h2>
            <p className="text-sm text-slate-600 leading-relaxed mb-4">
              {isEn
                ? "With Stripe Connect, payments made by parents by Card, MB WAY, or Multibanco are automatically split and transferred to your bank account."
                : "Com o Stripe Connect, os pagamentos dos pais por Cartão, MB WAY ou Multibanco são divididos automaticamente e transferidos para a sua conta bancária."}
            </p>

            <ol className="mb-6 space-y-2.5 text-sm text-slate-600">
              {[
                isEn ? "Click the button — you go to Stripe's secure site (HelloCamp never sees your bank details)." : "Clique no botão — vai para o site seguro do Stripe (a HelloCamp nunca vê os seus dados bancários).",
                isEn ? "Confirm identity and add the IBAN where payouts should land. Takes ~5 minutes; have an ID document handy." : "Confirme a identidade e indique o IBAN onde quer receber. Demora ~5 minutos; tenha um documento de identificação à mão.",
                isEn ? "You return here automatically. If Stripe asks for more documents, this page will say setup is incomplete." : "Volta aqui automaticamente. Se o Stripe pedir mais documentos, esta página indica configuração incompleta.",
                isEn ? "Each booking is split automatically: HelloCamp commission out, the rest paid to your IBAN." : "Cada inscrição é dividida automaticamente: sai a comissão HelloCamp e o resto é pago no seu IBAN.",
              ].map((t, i) => (
                <li key={i} className="flex gap-3">
                  <span aria-hidden="true" className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-blue-50 text-xs font-bold text-blue-700">{i + 1}</span>
                  <span>{t}</span>
                </li>
              ))}
            </ol>
            {stripeStatus && !stripeStatus.payoutsEnabled && perfil?.stripe_account_id && (
              <p role="status" className="mb-4 rounded-lg bg-amber-50 border border-amber-200 p-3 text-xs font-medium text-amber-800">
                {isEn ? "Stripe still needs information before payouts can start — continue the setup below." : "O Stripe ainda precisa de informação antes de iniciar os pagamentos — continue a configuração abaixo."}
              </p>
            )}
          </div>

          <button
            type="button"
            disabled={connectLoading}
            onClick={handleStripeConnect}
            className="w-full py-3.5 bg-blue-600 hover:bg-blue-700 disabled:opacity-60 text-white font-semibold text-sm rounded-lg cursor-pointer border-0 transition-colors"
          >
            {connectLoading
              ? isEn
                ? "Opening Stripe..."
                : "A abrir Stripe..."
              : perfil?.stripe_account_id
              ? isEn
                ? "Continue Stripe setup →"
                : "Continuar configuração Stripe →"
              : isEn
              ? "Connect bank account via Stripe →"
              : "Ligar conta bancária via Stripe →"}
          </button>
        </div>

        {/* FORMULÁRIO IBAN E DADOS FISCAIS */}
        <form
          onSubmit={handleGuardarDadosFiscais}
          className="lg:col-span-7 bg-white p-6 md:p-8 rounded-md border border-slate-200 shadow-sm flex flex-col justify-between"
        >
          <div>
            <span className="inline-block bg-[#F59E0B] text-white text-[10px] font-black uppercase tracking-widest px-2.5 py-1 rounded-md mb-2">
              {isEn ? "Bank Transfer & Tax ID" : "Dados Fiscais e IBAN Direto"}
            </span>
            <h2 className="text-lg font-black text-[#0F172A] m-0 mb-4">
              {isEn
                ? "IBAN & Billing Entity Details"
                : "Conta IBAN e Identificação de Faturação"}
            </h2>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="sm:col-span-2">
                <label htmlFor="fat-empresa" className="block text-[10px] font-black uppercase tracking-widest text-slate-500 mb-1">
                  {isEn ? "Legal Entity Name" : "Designação Social da Entidade"}
                </label>
                <input id="fat-empresa"
                  type="text"
                  value={empresaForm}
                  onChange={(e) => setEmpresaForm(e.target.value)}
                  className="w-full py-2.5 px-3.5 bg-[#F8FAFC] border border-slate-300 rounded-md text-xs font-bold text-[#0F172A] outline-none focus:border-[#2563EB]"
                />
              </div>
              <div>
                <label htmlFor="fat-iban" className="block text-[10px] font-black uppercase tracking-widest text-slate-500 mb-1">
                  IBAN
                </label>
                <input id="fat-iban" autoComplete="off" inputMode="text"
                  type="text"
                  value={ibanForm}
                  onChange={(e) => setIbanForm(e.target.value)}
                  placeholder="PT50 0000 0000 0000 0000 0000 0"
                  className="w-full py-2.5 px-3.5 bg-[#F8FAFC] border border-slate-300 rounded-md text-xs font-mono font-bold text-[#0F172A] outline-none focus:border-[#2563EB]"
                />
              </div>
              <div>
                <label htmlFor="fat-nif" className="block text-[10px] font-black uppercase tracking-widest text-slate-500 mb-1">
                  NIF / NIPC / Tax ID
                </label>
                <input id="fat-nif"
                  type="text"
                  value={nifForm}
                  onChange={(e) => setNifForm(e.target.value)}
                  placeholder="500 000 000"
                  className="w-full py-2.5 px-3.5 bg-[#F8FAFC] border border-slate-300 rounded-md text-xs font-bold text-[#0F172A] outline-none focus:border-[#2563EB]"
                />
              </div>
            </div>
          </div>

          <div className="mt-5 pt-4 border-t border-slate-100 flex items-center justify-between gap-4">
            <span className="text-[11px] font-bold text-slate-500">
              {isEn ? "Agreed base fee:" : "Taxa base acordada:"} <strong>{taxaComissaoGeral}%</strong> (
              {baseIncidenciaGeral === "apenas_programa"
                ? (isEn ? "Program only" : "Apenas programa")
                : (isEn ? "Booking total" : "Total da reserva")}
              )
            </span>
            <button
              type="submit"
              disabled={saving}
              className="bg-[#2563EB] hover:bg-blue-700 text-white font-black text-xs uppercase tracking-widest px-6 py-3 rounded-md cursor-pointer border-0 shadow-sm"
            >
              {saving
                ? isEn
                  ? "Saving..."
                  : "A guardar..."
                : isEn
                ? "✓ Save Details"
                : "✓ Guardar Dados"}
            </button>
          </div>
        </form>
      </div>

      {/* SECÇÃO 2: KPIs FINANCEIROS */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <div className="bg-white p-6 rounded-md border border-slate-200 border-b-4 border-b-[#2563EB] shadow-sm">
          <span className="text-[10px] font-black uppercase tracking-widest text-slate-400 block mb-2">
            {isEn ? "Gross Volume (Online)" : "Volume Bruto Cobrado (Online)"}
          </span>
          <span className="text-3xl font-black text-[#0F172A] block">
            {totalVolume.toFixed(2)}€
          </span>
          <span className="text-xs font-bold text-slate-500 mt-1 block">
            {isEn ? "Paid by parents" : "Pago pelos encarregados"}
          </span>
        </div>

        <div className="bg-white p-6 rounded-md border border-slate-200 border-b-4 border-b-[#F59E0B] shadow-sm">
          <span className="text-[10px] font-black uppercase tracking-widest text-slate-400 block mb-2">
            {isEn
              ? `HelloCamp Commission (${taxaComissaoGeral}%)`
              : `Comissão HelloCamp (${taxaComissaoGeral}%)`}
          </span>
          <span className="text-3xl font-black text-[#F59E0B] block">
            {totalComissoesGeradas.toFixed(2)}€
          </span>
          <span className="text-xs font-bold text-slate-500 mt-1 block">
            {isEn ? "Intermediation fee (VAT included)" : "Comissão de intermediação (IVA incluído)"}
          </span>
        </div>

        <div className="bg-[#0F172A] text-white p-6 rounded-md border-b-4 border-b-[#16A34A] shadow-sm">
          <span className="text-[10px] font-black uppercase tracking-widest text-emerald-300 block mb-2">
            {isEn ? "Net Partner Payout" : "Receita Líquida a Transferir"}
          </span>
          <span className="text-3xl font-black text-white block">
            {saldoParceiroSeraTransferido.toFixed(2)}€
          </span>
          <span className="text-xs font-bold text-slate-300 mt-1 block">
            {isEn ? "Net amount for your organisation" : "Valor líquido para a sua entidade"}
          </span>
        </div>
      </div>

      {/* SECÇÃO 3: FILTROS E TABELA DE EXTRATO DE TRANSAÇÕES */}
      <div className="bg-white rounded-md border border-slate-200 shadow-sm overflow-hidden">
        <div className="p-5 bg-[#F8FAFC] border-b border-slate-200 flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
          <div className="flex flex-wrap items-center gap-2">
            {[
              {
                id: "confirmadas",
                label: isEn ? "Confirmed & Paid" : "Pagas / Confirmadas",
                bg: "bg-[#16A34A]",
              },
              {
                id: "abandonadas",
                label: isEn
                  ? "Abandoned / Canceled"
                  : "Abandonadas / Reembolsadas",
                bg: "bg-[#F43F5E]",
              },
              {
                id: "todas",
                label: isEn ? "All Transactions" : "Todo o Histórico",
                bg: "bg-[#2563EB]",
              },
            ].map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setFiltroEstado(t.id as any)}
                className={`px-4 py-2.5 rounded-md text-[10px] font-black uppercase tracking-widest cursor-pointer border-0 transition-colors ${
                  filtroEstado === t.id
                    ? `${t.bg} text-white`
                    : "bg-slate-200 text-[#0F172A] hover:bg-slate-300"
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>

          <div className="w-full md:w-72">
            <label htmlFor="fat-campo" className="sr-only">{isEn ? "Filter by camp" : "Filtrar por campo"}</label>
            <SelectCustom id="fat-campo" value={filtroCampoId} onChange={setFiltroCampoId}
              tamanho="compacto"
              className="w-full rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm font-medium text-slate-900 focus-visible:outline-2 focus-visible:outline-blue-600"
              options={[
                { value: "todos", label: isEn ? "All programs" : "Todos os campos" },
                ...camposParceiro.map((c: any) => ({ value: c.id, label: c.nome })),
              ]} />
          </div>
        </div>


        {/* Cartões (mobile) */}
        <div className="divide-y divide-slate-100 md:hidden">
          {reservasExibidas.length === 0 ? (
            <p className="p-8 text-center text-sm text-slate-400">{isEn ? "No transactions in this filter." : "Nenhum movimento financeiro neste filtro."}</p>
          ) : reservasExibidas.map((r: any) => {
            const valBruto = Number(r.valor_pago) || Number(r.valor_total) || 0;
            const taxa = r.campos?.taxa_comissao !== null && r.campos?.taxa_comissao !== undefined ? Number(r.campos.taxa_comissao) : taxaComissaoGeral;
            const isExterna = r.status_pagamento_real === "Externo";
            const liquido = valBruto - (isExterna ? 0 : (valBruto * taxa) / 100);
            return (
              <article key={r.id} className="p-4">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="truncate text-sm font-semibold text-slate-900">{r.nome_encarregado || r.perfis?.nome_completo || (isEn ? "Client" : "Cliente")}</div>
                    <div className="text-xs text-slate-500">{r.campos?.nome || ""} · {new Date(r.created_at).toLocaleDateString(isEn ? "en-GB" : "pt-PT")}</div>
                  </div>
                  <span className="shrink-0 rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-semibold text-slate-700">{r.status_pagamento_real}</span>
                </div>
                <div className="mt-2 flex justify-between text-sm">
                  <span className="text-slate-500">{isEn ? "Gross" : "Bruto"} {valBruto.toFixed(2)}€</span>
                  <span className="font-bold text-green-700">{isEn ? "Net" : "Líquido"} {liquido.toFixed(2)}€</span>
                </div>
              </article>
            );
          })}
        </div>

        <div className="hidden overflow-x-auto md:block">
          <table className="w-full text-left border-collapse min-w-[850px]">
            <thead>
              <tr className="bg-white border-b border-slate-200">
                <th className="px-6 py-4 text-[10px] font-black text-slate-500 uppercase tracking-widest">
                  {isEn ? "Date & client (VAT)" : "Data e cliente (NIF)"}
                </th>
                <th className="px-6 py-4 text-[10px] font-black text-slate-500 uppercase tracking-widest">
                  {isEn ? "Camp / participant" : "Campo / participante"}
                </th>
                <th className="px-6 py-4 text-[10px] font-black text-slate-500 uppercase tracking-widest">
                  {isEn ? "Status" : "Estado"}
                </th>
                <th className="px-6 py-4 text-[10px] font-black text-slate-500 uppercase tracking-widest">
                  {isEn ? "Gross" : "Valor bruto"}
                </th>
                <th className="px-6 py-4 text-[10px] font-black text-slate-500 uppercase tracking-widest">
                  {isEn ? "Fee" : "Comissão"}
                </th>
                <th className="px-6 py-4 text-[10px] font-black text-slate-500 uppercase tracking-widest text-right">
                  {isEn ? "Net" : "Valor líquido"}
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 text-xs">
              {reservasExibidas.length === 0 ? (
                <tr>
                  <td
                    colSpan={6}
                    className="p-12 text-center text-slate-400 font-bold"
                  >
                    {isEn ? "No transactions in this filter." : "Nenhum movimento financeiro neste filtro."}
                  </td>
                </tr>
              ) : (
                reservasExibidas.map((r: any) => {
                  const valBruto =
                    Number(r.valor_pago) || Number(r.valor_total) || 0;
                  const taxa =
                    r.campos?.taxa_comissao !== null &&
                    r.campos?.taxa_comissao !== undefined
                      ? Number(r.campos.taxa_comissao)
                      : taxaComissaoGeral;
                  const isExterna = r.status_pagamento_real === "Externo";
                  const comissao = isExterna ? 0 : (valBruto * taxa) / 100;
                  const liquido = valBruto - comissao;

                  return (
                    <tr key={r.id} className="hover:bg-[#F8FAFC]">
                      <td className="px-6 py-4">
                        <div className="font-black text-[#0F172A]">
                          {r.nome_encarregado ||
                            r.perfis?.nome_completo ||
                            (isEn ? "Client" : "Cliente")}
                        </div>
                        <div className="text-[11px] text-slate-500 font-bold">
                          {new Date(r.created_at).toLocaleDateString("pt-PT")} •
                          NIF:{" "}
                          {r.nif_encarregado ||
                            r.nif_faturacao ||
                            r.perfis?.nif ||
                            (isEn ? "No VAT no." : "S/ NIF")}
                        </div>
                      </td>

                      <td className="px-6 py-4">
                        <div className="font-black text-[#2563EB]">
                          {r.campos?.nome || "Campo"}
                        </div>
                        <div className="text-[11px] font-bold text-slate-600">
                          {" "}
                          {r.criancas?.nome ||
                            r.respostas_customizadas?.nome_crianca ||
                            (isEn ? "Participant" : "Participante")}{" "}
                          • {r.turno_nome}
                        </div>
                      </td>

                      <td className="px-6 py-4">
                        <span
                          className={`px-2.5 py-1 rounded-md text-[10px] font-black uppercase tracking-wider text-white ${
                            r.status_pagamento_real === "Pago" ||
                            r.status_pagamento_real === "Sinal Pago"
                              ? "bg-[#16A34A]"
                              : r.status_pagamento_real === "Externo"
                              ? "bg-[#2563EB]"
                              : r.status_pagamento_real === "Abandonada"
                              ? "bg-slate-500"
                              : "bg-[#F43F5E]"
                          }`}
                        >
                          {r.status_pagamento_real}
                        </span>
                      </td>

                      <td className="px-6 py-4 font-black text-[#0F172A]">
                        {valBruto.toFixed(2)}€
                      </td>

                      <td className="px-6 py-4 font-bold text-[#F59E0B]">
                        {isExterna
                          ? (isEn ? "€0.00 (exempt)" : "0,00€ (isento)")
                          : `-${comissao.toFixed(2)}€ (${taxa}%)`}
                      </td>

                      <td className="px-6 py-4 text-right font-black text-sm text-[#16A34A]">
                        {liquido.toFixed(2)}€
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}