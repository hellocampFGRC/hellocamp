"use client";

import SelectCustom from "@/app/_components/SelectCustom";

import React, { useState, useEffect, use } from "react";
import { supabase, authHeaders } from "@/lib/supabase";
import { useRouter } from "next/navigation";
import Link from "next/link";

interface LeadExterno {
  id: string;
  created_at: string;
  campo_id: string;
  nome_pai: string;
  email_pai: string;
  telefone_pai: string;
  nome_crianca: string;
  idade_crianca: number | null;
  datas_escolhidas: string | null;
  preco_total: number;
  status: string;
  status_lead_externo:
    | "pendente_confirmacao"
    | "pago_confirmado"
    | "nao_concretizou";
  valor_confirmado_parceiro: number | null;
  data_confirmacao_parceiro: string | null;
  campos?: {
    nome: string;
    nome_en?: string;
    taxa_comissao?: number;
  };
}

export default function GestaoLinkExternoParceiro({
  params,
}: {
  params: Promise<{ lang: string }>;
}) {
  const { lang } = use(params);
  const isEn = lang === "en";
  const router = useRouter();

  const [loading, setLoading] = useState(true);
  const [savingLink, setSavingLink] = useState(false);
  const [updatingLeadId, setUpdatingLeadId] = useState<string | null>(null);
  const [sendingReport, setSendingReport] = useState(false);

  const [perfil, setPerfil] = useState<any>(null);
  const [campos, setCampos] = useState<any[]>([]);
  const [leads, setLeads] = useState<LeadExterno[]>([]);

  const [linkGlobal, setLinkGlobal] = useState("");
  const [linksPorCampo, setLinksPorCampo] = useState<Record<string, string>>(
    {}
  );

  const mesAtualISO = new Date().toISOString().slice(0, 7);
  const [mesFiltro, setMesFiltro] = useState<string>(mesAtualISO);
  const [filtroEstado, setFiltroEstado] = useState<string>("todos");

  useEffect(() => {
    const carregarDados = async () => {
      const {
        data: { session },
      } = await supabase.auth.getSession();

      if (!session) {
        router.push(`/${lang}/login`);
        return;
      }

      const uid = session.user.id;

      const [{ data: perfilData }, { data: camposData }, { data: reservasData }] =
        await Promise.all([
          supabase.from("perfis").select("*").eq("id", uid).maybeSingle(),
          supabase
            .from("campos")
            .select(
              "id, nome, nome_en, link_externo_reserva, modalidade_reserva, taxa_comissao"
            )
            .eq("organizador_id", uid)
            .order("created_at", { ascending: true }),
          supabase
            .from("reservas")
            .select("*, campos(nome, nome_en, taxa_comissao)")
            .eq("organizador_id", uid)
            .order("created_at", { ascending: false }),
        ]);

      if (perfilData) {
        setPerfil(perfilData);
        setLinkGlobal(
          perfilData.link_externo_reserva ||
            perfilData.contrato_dados?.linkExternoReserva ||
            ""
        );
      }

      const listaCampos = camposData || [];
      setCampos(listaCampos);

      const mapaLinks: Record<string, string> = {};
      listaCampos.forEach((c: any) => {
        mapaLinks[c.id] =
          c.link_externo_reserva || perfilData?.link_externo_reserva || "";
      });
      setLinksPorCampo(mapaLinks);

      const leadsFiltradas = (reservasData || []).filter(
        (r: any) =>
          r.origem === "link_externo" ||
          String(r.status || "").toLowerCase().includes("lead") ||
          String(r.metodo_pagamento || "").toLowerCase().includes("externo")
      );

      setLeads(leadsFiltradas);
      setLoading(false);
    };

    carregarDados();
  }, [lang, router]);

  const handleGuardarLinks = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!perfil?.id) return;
    setSavingLink(true);

    try {
      const { error: perfErr } = await supabase
        .from("perfis")
        .update({
          link_externo_reserva: linkGlobal.trim() || null,
        })
        .eq("id", perfil.id);

      if (perfErr) throw perfErr;

      for (const campo of campos) {
        const urlCampo = (linksPorCampo[campo.id] || linkGlobal).trim();
        await supabase
          .from("campos")
          .update({
            link_externo_reserva: urlCampo || null,
          })
          .eq("id", campo.id);
      }

      alert(
        isEn
          ? "External redirection links updated successfully!"
          : "Links externos de inscrição atualizados com sucesso!"
      );
    } catch (err: any) {
      alert("Erro ao guardar links: " + err.message);
    } finally {
      setSavingLink(false);
    }
  };

  const handleAtualizarEstadoLead = async (
    lead: LeadExterno,
    novoEstado:
      | "pago_confirmado"
      | "nao_concretizou"
      | "pendente_confirmacao",
    valorCustom?: number
  ) => {
    setUpdatingLeadId(lead.id);
    try {
      const agora = new Date().toISOString();
      const valorFinal =
        novoEstado === "pago_confirmado"
          ? valorCustom !== undefined
            ? valorCustom
            : Number(lead.valor_confirmado_parceiro || lead.preco_total || 0)
          : 0;

      const statusPrincipal =
        novoEstado === "pago_confirmado"
          ? "Confirmada (Link Externo)"
          : novoEstado === "nao_concretizou"
          ? "Lead Não Concretizada"
          : "Lead Externa";

      const { error } = await supabase
        .from("reservas")
        .update({
          status: statusPrincipal,
          status_lead_externo: novoEstado,
          valor_confirmado_parceiro: valorFinal,
          data_confirmacao_parceiro: agora,
        })
        .eq("id", lead.id);

      if (error) throw error;

      setLeads((prev) =>
        prev.map((item) =>
          item.id === lead.id
            ? {
                ...item,
                status: statusPrincipal,
                status_lead_externo: novoEstado,
                valor_confirmado_parceiro: valorFinal,
                data_confirmacao_parceiro: agora,
              }
            : item
        )
      );
    } catch (err: any) {
      alert("Erro ao atualizar estado: " + err.message);
    } finally {
      setUpdatingLeadId(null);
    }
  };

  const handleDispararRelatorioMensal = async () => {
    if (!perfil?.id) return;
    setSendingReport(true);
    try {
      const res = await fetch("/api/admin/relatorio-leads-mensal", {
        method: "POST",
        headers: { "Content-Type": "application/json", ...(await authHeaders()) },
        body: JSON.stringify({
          organizadorId: perfil.id,
          mes: mesFiltro,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Erro ao enviar relatório.");

      alert(
        isEn
          ? `Monthly report for ${mesFiltro} sent to your email and to HelloCamp HQ!`
          : `Relatório mensal (${mesFiltro}) enviado com sucesso para o seu e-mail e para a HelloCamp!`
      );
    } catch (err: any) {
      alert("Aviso: " + err.message);
    } finally {
      setSendingReport(false);
    }
  };

  const leadsFiltradas = leads.filter((l: LeadExterno) => {
    if (mesFiltro && !String(l.created_at || "").startsWith(mesFiltro)) {
      return false;
    }
    const st = l.status_lead_externo || "pendente_confirmacao";
    if (filtroEstado !== "todos" && st !== filtroEstado) {
      return false;
    }
    return true;
  });

  const totalCliquesMes = leadsFiltradas.length;
  const totalPagosMes = leadsFiltradas.filter(
    (l: LeadExterno) => l.status_lead_externo === "pago_confirmado"
  ).length;
  const totalPendentesMes = leadsFiltradas.filter(
    (l: LeadExterno) =>
      !l.status_lead_externo ||
      l.status_lead_externo === "pendente_confirmacao"
  ).length;
  const receitaConfirmadaMes = leadsFiltradas
    .filter((l: LeadExterno) => l.status_lead_externo === "pago_confirmado")
    .reduce(
      (acc: number, l: LeadExterno) =>
        acc + Number(l.valor_confirmado_parceiro || l.preco_total || 0),
      0
    );

  if (loading) {
    return (
      <div className="p-12 text-center text-slate-400 font-black text-xs uppercase tracking-widest animate-pulse">
        {isEn
          ? "Loading external link leads..."
          : "A carregar cliques e leads externas..."}
      </div>
    );
  }

  const pendentesAntigos = leads.filter(
    (l: LeadExterno) =>
      (!l.status_lead_externo || l.status_lead_externo === "pendente_confirmacao") &&
      !String(l.created_at || "").startsWith(mesAtualISO)
  ).length;

  return (
    <div className="max-w-6xl mx-auto font-sans pb-20 text-[#0F172A] space-y-8">
      {(totalPendentesMes > 0 || pendentesAntigos > 0) && (
        <div role="alert" className="rounded-lg border border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-900">
          <strong>{isEn ? "Monthly validation pending (Art. 8): " : "Validação mensal por fazer (Art. 8.º): "}</strong>
          {isEn
            ? `${totalPendentesMes} lead(s) this month and ${pendentesAntigos} from previous months still need payment confirmation. Confirm each one below — paid or not completed — so commissions stay correct.`
            : `${totalPendentesMes} lead(s) deste mês e ${pendentesAntigos} de meses anteriores aguardam confirmação de pagamento. Confirme cada uma abaixo — pago ou não concretizado — para a comissão ficar correta.`}
        </div>
      )}
      {/* CABEÇALHO */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <Link
            href={`/${lang}/admin/dashboard`}
            className="inline-flex items-center gap-2 text-xs font-black uppercase tracking-widest text-slate-400 hover:text-slate-800 no-underline mb-3"
          >
            &larr; {isEn ? "Back to Dashboard" : "Voltar ao Painel"}
          </Link>
          <div className="flex flex-wrap items-center gap-2 mb-1">
            <span className="bg-[#2563EB] text-white text-[10px] font-black uppercase tracking-widest px-2.5 py-1 rounded-md">
              {isEn
                ? "External Link Redirection"
                : "Redirecionamento Link Externo"}
            </span>
            <span className="bg-slate-900 text-white text-[10px] font-black uppercase tracking-widest px-2.5 py-1 rounded-md">
              {isEn
                ? "Contractual Audit Active"
                : "Auditoria Contratual Ativa"}
            </span>
          </div>
          <h1 className="text-2xl md:text-3xl font-black text-slate-900 m-0 tracking-tight">
            {isEn
              ? "External Link Leads & Payment Confirmation"
              : "Gestão de Cliques Externos e Confirmação de Inscrições"}
          </h1>
        </div>

        <button
          type="button"
          onClick={handleDispararRelatorioMensal}
          disabled={sendingReport}
          className="bg-[#0F172A] hover:bg-slate-800 text-white font-black text-xs uppercase tracking-widest px-5 py-3.5 rounded-xl shadow-md cursor-pointer border-0 transition-colors shrink-0"
        >
          {sendingReport
            ? isEn
              ? "Sending Report..."
              : "A Enviar Relatório..."
            : isEn
            ? "Send Monthly Reconciliation Email"
            : "Enviar Resumo Mensal por E-mail"}
        </button>
      </div>

      {/* AVISO CONTRATUAL E JUDICIAL OBRIGATÓRIO */}
      <div className="bg-amber-50 border-2 border-amber-400 rounded-2xl p-6 shadow-sm">
        <div className="flex items-start gap-4">
          <div className="w-11 h-11 rounded-xl bg-amber-500 text-white flex items-center justify-center text-xl font-black shrink-0">
            !
          </div>
          <div className="space-y-2">
            <h2 className="text-sm md:text-base font-black text-amber-950 uppercase tracking-wide m-0">
              {isEn
                ? "Binding Contractual Obligation & Cross-Verification Policy"
                : "Vinculação Contratual, Auditoria Cruzada e Responsabilidade Legal"}
            </h2>
            <p className="text-xs md:text-sm text-amber-900 leading-relaxed m-0 font-medium">
              {isEn
                ? "Under Annex 1 and Article 4 of your signed Global Partnership Agreement, your organization is legally bound to report truthfully which referred participants completed payment/registration on your external website. HelloCamp automatically sends post-camp satisfaction and attendance surveys to all referred parents and participants to cross-verify actual attendance. Providing false declarations or omitting paid registrations constitutes a material breach of contract and may result in immediate account termination, retroactive invoicing, and legal proceedings."
                : "Nos termos do Anexo 1 e do Artigo 4.º do Contrato Global de Parceria assinado, a sua entidade encontra-se contratualmente vinculada a declarar com rigor e boa-fé quais os participantes encaminhados pela HelloCamp que efetivamente concluíram o pagamento/inscrição no vosso site. A HelloCamp envia automaticamente formulários de satisfação e verificação de frequência aos encarregados de educação e participantes após o término de cada turno para cruzar os dados reais de participação. A prestação de declarações falsas ou omissão de inscrições pagas constitui incumprimento contratual grave, sujeito a faturação retroativa, exclusão imediata da plataforma e instauração dos competentes processos judiciais."}
            </p>
          </div>
        </div>
      </div>

      {/* GESTÃO DE LINKS EXTERNOS DE DESTINO */}
      <form
        onSubmit={handleGuardarLinks}
        className="bg-white rounded-3xl border border-slate-200 shadow-sm p-6 md:p-8 space-y-6"
      >
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-100 pb-4">
          <div>
            <h2 className="text-lg font-black text-slate-900 m-0">
              {isEn
                ? "Configured Destination Links"
                : "Links Externos de Inscrição Configurados"}
            </h2>
            <p className="text-xs text-slate-500 m-0 mt-1">
              {isEn
                ? "Whenever a parent clicks 'Book / Register' on your HelloCamp page, their details are logged here and they are redirected to the URL below."
                : "Sempre que um encarregado de educação clica em 'Inscrever' na sua página HelloCamp, o registo fica gravado abaixo e é redirecionado para o link definido."}
            </p>
          </div>
          <button
            type="submit"
            disabled={savingLink}
            className="bg-[#16A34A] hover:bg-green-700 text-white font-black text-xs uppercase tracking-widest px-6 py-3 rounded-xl shadow-sm cursor-pointer border-0 shrink-0"
          >
            {savingLink ? "..." : isEn ? "Save Links" : "Guardar Links"}
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          <div className="md:col-span-2 bg-slate-50 p-4 rounded-2xl border border-slate-200">
            <label className="block text-[10px] font-black text-slate-500 uppercase tracking-widest mb-1.5">
              {isEn
                ? "Default Organization Registration URL"
                : "Link Externo Principal da Entidade (Padrão)"}
            </label>
            <input
              type="url"
              value={linkGlobal}
              onChange={(e: React.ChangeEvent<HTMLInputElement>) =>
                setLinkGlobal(e.target.value)
              }
              placeholder="https://www.oseusite.pt/inscricoes"
              className="w-full p-3.5 bg-white border border-slate-200 rounded-xl text-sm font-bold text-slate-800 outline-none focus:border-[#2563EB]"
            />
          </div>

          {campos.map((c: any) => (
            <div
              key={c.id}
              className="p-4 rounded-2xl border border-slate-200 bg-white space-y-2"
            >
              <label className="block text-xs font-black text-slate-800 truncate">
                {isEn && c.nome_en ? c.nome_en : c.nome}
              </label>
              <input
                type="url"
                value={linksPorCampo[c.id] || ""}
                onChange={(e: React.ChangeEvent<HTMLInputElement>) =>
                  setLinksPorCampo((prev) => ({
                    ...prev,
                    [c.id]: e.target.value,
                  }))
                }
                placeholder={linkGlobal || "https://..."}
                className="w-full p-3 bg-slate-50 border border-slate-200 rounded-xl text-xs font-bold text-slate-700 outline-none focus:border-[#2563EB] focus:bg-white"
              />
            </div>
          ))}
        </div>
      </form>

      {/* KPIs DO MÊS SELECIONADO */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm">
          <span className="text-[10px] font-black uppercase tracking-widest text-slate-400 block mb-1">
            {isEn ? "Clicks / Referred Leads" : "Cliques / Encaminhados"}
          </span>
          <span className="text-3xl font-black text-[#0F172A]">
            {totalCliquesMes}
          </span>
        </div>

        <div className="bg-white p-5 rounded-2xl border border-amber-200 bg-amber-50/30 shadow-sm">
          <span className="text-[10px] font-black uppercase tracking-widest text-amber-700 block mb-1">
            {isEn ? "Awaiting Confirmation" : "Por Confirmar"}
          </span>
          <span className="text-3xl font-black text-amber-600">
            {totalPendentesMes}
          </span>
        </div>

        <div className="bg-white p-5 rounded-2xl border border-emerald-200 bg-emerald-50/30 shadow-sm">
          <span className="text-[10px] font-black uppercase tracking-widest text-emerald-700 block mb-1">
            {isEn ? "Confirmed & Paid" : "Pagos & Confirmados"}
          </span>
          <span className="text-3xl font-black text-[#16A34A]">
            {totalPagosMes}
          </span>
        </div>

        <div className="bg-white p-5 rounded-2xl border border-blue-200 bg-blue-50/30 shadow-sm">
          <span className="text-[10px] font-black uppercase tracking-widest text-[#2563EB] block mb-1">
            {isEn ? "Confirmed Volume" : "Volume Confirmado"}
          </span>
          <span className="text-3xl font-black text-[#2563EB]">
            {receitaConfirmadaMes.toFixed(0)}€
          </span>
        </div>
      </div>

      {/* TABELA DE LEADS / CLIQUES PARA CONFIRMAÇÃO */}
      <div className="bg-white rounded-3xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="p-6 border-b border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h2 className="text-lg font-black text-slate-900 m-0">
              {isEn
                ? "Referred Participants & Payment Status"
                : "Participantes Encaminhados para o Seu Link"}
            </h2>
            <p className="text-xs text-slate-500 m-0 mt-1">
              {isEn
                ? "Mark each lead as Paid or Not Completed. Changes sync immediately with HelloCamp HQ."
                : "Indique se cada participante encaminhado concluiu o pagamento. A sincronização com o SuperAdmin é imediata."}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <input
              type="month"
              value={mesFiltro}
              onChange={(e: React.ChangeEvent<HTMLInputElement>) =>
                setMesFiltro(e.target.value)
              }
              className="px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-black text-slate-800 outline-none"
            />
            <SelectCustom
              value={filtroEstado}
              onChange={setFiltroEstado}
              tamanho="compacto"
              wrapperClassName="w-auto"
              ariaLabel={isEn ? "Filter by status" : "Filtrar por estado"}
              className="px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-black text-slate-800 outline-none"
              options={[
                { value: "todos", label: isEn ? "All Statuses" : "Todos os Estados" },
                { value: "pendente_confirmacao", label: isEn ? "Pending Confirmation" : "Por Confirmar" },
                { value: "pago_confirmado", label: isEn ? "Paid & Confirmed" : "Pago / Confirmado" },
                { value: "nao_concretizou", label: isEn ? "Did Not Complete" : "Não Concretizou" },
              ]}
            />
          </div>
        </div>

        {leadsFiltradas.length === 0 ? (
          <div className="p-12 text-center">
            <h3 className="text-base font-black text-slate-800 m-0 mb-1">
              {isEn
                ? "No external link clicks recorded for this period"
                : "Sem registos de cliques externos neste período"}
            </h3>
            <p className="text-xs text-slate-500 m-0">
              {isEn
                ? "Try selecting another month or clearing the status filter."
                : "Selecione outro mês no filtro acima ou aguarde novas visitas encaminhadas pela HelloCamp."}
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-[10px] font-black uppercase tracking-widest text-slate-400">
                  <th className="p-4">{isEn ? "Date" : "Data Clique"}</th>
                  <th className="p-4">
                    {isEn ? "Parent & Participant" : "Encarregado & Participante"}
                  </th>
                  <th className="p-4">{isEn ? "Program" : "Programa"}</th>
                  <th className="p-4">
                    {isEn ? "Paid Value (€)" : "Valor Pago (€)"}
                  </th>
                  <th className="p-4">
                    {isEn ? "Current Status" : "Estado Atual"}
                  </th>
                  <th className="p-4 text-right">
                    {isEn ? "Partner Action" : "Confirmar Pagamento"}
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs">
                {leadsFiltradas.map((lead: LeadExterno) => {
                  const estado =
                    lead.status_lead_externo || "pendente_confirmacao";
                  const nomeCamp =
                    isEn && lead.campos?.nome_en
                      ? lead.campos.nome_en
                      : lead.campos?.nome || "Programa";
                  const isBusy = updatingLeadId === lead.id;

                  return (
                    <tr key={lead.id} className="hover:bg-slate-50/70">
                      <td className="p-4 font-bold text-slate-500 whitespace-nowrap">
                        {new Date(lead.created_at).toLocaleDateString(
                          isEn ? "en-GB" : "pt-PT"
                        )}
                      </td>

                      <td className="p-4">
                        <p className="font-black text-slate-900 m-0">
                          {lead.nome_crianca || "Participante"}
                          {lead.idade_crianca
                            ? ` (${lead.idade_crianca} ${
                                isEn ? "yrs" : "anos"
                              })`
                            : ""}
                        </p>
                        <p className="text-[11px] font-bold text-slate-500 m-0 mt-0.5">
                          {lead.nome_pai} • {lead.email_pai}
                          {lead.telefone_pai ? ` • ${lead.telefone_pai}` : ""}
                        </p>
                      </td>

                      <td className="p-4">
                        <span className="font-bold text-slate-800 block">
                          {nomeCamp}
                        </span>
                        {lead.datas_escolhidas && (
                          <span className="text-[11px] text-slate-400">
                            {lead.datas_escolhidas}
                          </span>
                        )}
                      </td>

                      <td className="p-4">
                        <input
                          type="number"
                          min="0"
                          step="1"
                          defaultValue={
                            lead.valor_confirmado_parceiro ??
                            lead.preco_total ??
                            0
                          }
                          onBlur={(e: React.FocusEvent<HTMLInputElement>) => {
                            const val = Math.max(
                              0,
                              Number(e.target.value) || 0
                            );
                            if (estado === "pago_confirmado") {
                              handleAtualizarEstadoLead(
                                lead,
                                "pago_confirmado",
                                val
                              );
                            }
                          }}
                          className="w-24 px-2.5 py-1.5 bg-slate-50 border border-slate-200 rounded-lg font-black text-slate-800 text-right"
                        />
                        <span className="ml-1 font-bold text-slate-400">€</span>
                      </td>

                      <td className="p-4 whitespace-nowrap">
                        {estado === "pago_confirmado" ? (
                          <span className="inline-flex items-center gap-1 bg-emerald-100 text-emerald-800 border border-emerald-200 px-2.5 py-1 rounded-md text-[10px] font-black uppercase">
                            {isEn ? "Paid & Confirmed" : "Pago & Confirmado"}
                          </span>
                        ) : estado === "nao_concretizou" ? (
                          <span className="inline-flex items-center gap-1 bg-slate-100 text-slate-600 border border-slate-200 px-2.5 py-1 rounded-md text-[10px] font-black uppercase">
                            {isEn ? "Not Completed" : "Não Concretizou"}
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 bg-amber-100 text-amber-800 border border-amber-200 px-2.5 py-1 rounded-md text-[10px] font-black uppercase">
                            {isEn ? "Pending" : "Por Confirmar"}
                          </span>
                        )}
                      </td>

                      <td className="p-4 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-2">
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() =>
                              handleAtualizarEstadoLead(lead, "pago_confirmado")
                            }
                            className={`px-3 py-2 rounded-lg text-[10px] font-black uppercase tracking-wider cursor-pointer border transition-colors ${
                              estado === "pago_confirmado"
                                ? "bg-[#16A34A] text-white border-[#16A34A]"
                                : "bg-emerald-50 hover:bg-[#16A34A] text-emerald-800 hover:text-white border-emerald-200"
                            }`}
                          >
                            {isEn ? "Paid" : "Pagou"}
                          </button>

                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() =>
                              handleAtualizarEstadoLead(lead, "nao_concretizou")
                            }
                            className={`px-3 py-2 rounded-lg text-[10px] font-black uppercase tracking-wider cursor-pointer border transition-colors ${
                              estado === "nao_concretizou"
                                ? "bg-slate-800 text-white border-slate-800"
                                : "bg-slate-50 hover:bg-slate-800 text-slate-600 hover:text-white border-slate-200"
                            }`}
                          >
                            {isEn ? "No" : "Não Pagou"}
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}