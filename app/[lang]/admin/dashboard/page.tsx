"use client";

import React, { useEffect, useState, use } from "react";
import { optimizeImage, AVATAR_MAX_SIDE } from "@/lib/imageOptimization";
import { supabase } from "@/lib/supabase";
import Link from "next/link";
import { useRouter } from "next/navigation";
import jsPDF from "jspdf";
import { buildPartnerChecklist } from "@/lib/partnerOnboarding";
import { Building2, CalendarCheck, Heart, Mailbox, Star, Trophy } from "lucide-react";
import { PortalHero, PORTAL_PHOTOS } from "@/app/_components/PortalVisuals";

export default function AdminDashboardPage({
  params,
}: {
  params: Promise<{ lang: string }>;
}) {
  const { lang } = use(params);
  const isEn = lang === "en";
  const router = useRouter();

  const [loading, setLoading] = useState(true);
  const [userId, setUserId] = useState<string>("");
  const [nomeEmpresa, setNomeEmpresa] = useState<string>("");
  const [perfilCompleto, setPerfilCompleto] = useState<any>(null);
  const [contratoPdfUrl, setContratoPdfUrl] = useState<string | null>(null);
  const [downloadingContractPdf, setDownloadingContractPdf] = useState(false);

  // Estados para Configurar Montra Pública & Logótipo
  const [showPublicProfilePanel, setShowPublicProfilePanel] = useState(false);
  const [savingProfile, setSavingProfile] = useState(false);
  const [uploadingLogo, setUploadingLogo] = useState(false);
  const [profileForm, setProfileForm] = useState({
    empresa_nome: "",
    logotipo_url: "",
    ano_fundacao: "",
    website: "",
    email_publico: "",
    telefone_publico: "",
    morada_sede: "",
    descricao: "",
    descricao_en: "",
  });

  const [metricas, setMetricas] = useState({
    totalReservas: 0,
    vezesGuardado: 0,
    camposAtivos: 0,
    camposPendentes: 0,
    mediaEstrelas: 0,
    pedidosPendentes: 0,
  });

  const [sugestoes, setSugestoes] = useState<any[]>([]);
  const [camposChecklist, setCamposChecklist] = useState<any[]>([]);
  const [loadError, setLoadError] = useState(false);

  useEffect(() => {
    const fetchMarketingData = async () => {
      setLoading(true);
      const {
        data: { session },
      } = await supabase.auth.getSession();
      if (!session) {
        router.push(`/${lang}/login`);
        return;
      }

      const uid = session.user.id;
      setUserId(uid);

      // 1. Busca Perfil Completo
      const { data: perfil } = await supabase
        .from("perfis")
        .select("*")
        .eq("id", uid)
        .maybeSingle();

      if (perfil) {
        setPerfilCompleto(perfil);
        const empName =
          perfil.empresa_nome ||
          perfil.nome_empresa ||
          perfil.nome ||
          perfil.nome_completo ||
          (isEn ? "Organizer" : "Organizador");
        setNomeEmpresa(empName);

        setProfileForm({
          empresa_nome: empName,
          logotipo_url: perfil.logotipo_url || "",
          ano_fundacao: perfil.ano_fundacao
            ? String(Math.trunc(Number(perfil.ano_fundacao)))
            : "",
          website: perfil.website || "",
          email_publico: perfil.email_publico || perfil.email || "",
          telefone_publico: perfil.telefone_publico || perfil.telefone || "",
          morada_sede: perfil.morada_sede || "",
          descricao:
            perfil.descricao ||
            perfil.biografia_empresa ||
            perfil.biografia ||
            "",
          descricao_en:
            perfil.descricao_en ||
            perfil.biografia_empresa_en ||
            perfil.biografia_en ||
            "",
        });
      }

      // 2. Busca Campos do Parceiro
      const { data: campos } = await supabase
        .from("campos")
        .select(
          "id, nome, status_aprovacao, ativo, rating_score, total_reviews, galeria, imagem, preco, pacotes, calendario_funcionamento, programas_pdf, contrato_parceiro_url"
        )
        .eq("organizador_id", uid);

      const camposIds = campos?.map((c: any) => c.id) || [];
      setCamposChecklist(campos || []);

      const campoComPdf = (campos || []).find(
        (c: any) =>
          c.contrato_parceiro_url &&
          String(c.contrato_parceiro_url).startsWith("http")
      );
      if (campoComPdf?.contrato_parceiro_url) {
        setContratoPdfUrl(campoComPdf.contrato_parceiro_url);
      }

      let ativos = 0;
      let pendentes = 0;
      let somaEstrelas = 0;
      let totalComReviews = 0;
      const novasSugestoes: any[] = [];

      const temContratoAssinado = Boolean(
        perfil?.status_contrato === "Aprovado" ||
          perfil?.contrato_dados?.assinaturaNome
      );

      campos?.forEach((c: any) => {
        const status = (c.status_aprovacao || "").toLowerCase();
        if (
          c.ativo === true ||
          status === "aprovado" ||
          status === "validado" ||
          status === "ativo"
        ) {
          ativos++;
        } else {
          pendentes++;
        }

        if (c.rating_score > 0) {
          somaEstrelas += Number(c.rating_score);
          totalComReviews++;
        }

        if (!c.programas_pdf || c.programas_pdf.length === 0) {
          novasSugestoes.push({
            tipo: "info",
            icon: "",
            titulo: isEn
              ? "No Itinerary PDF"
              : "Falta o Programa Detalhado (PDF)",
            texto: isEn
              ? `Attach a PDF schedule to "${c.nome}" to increase parent trust.`
              : `Anexe um PDF com o horário/programa no campo "${c.nome}" para aumentar a confiança dos pais.`,
            link: `/${lang}/admin/campos/editar/${c.id}`,
            actionText: isEn ? "Attach PDF" : "Anexar PDF",
          });
        }
      });

      // 3. Busca de Reservas
      const { data: reservasDados } = await supabase
        .from("reservas")
        .select("status_pagamento, respostas_customizadas")
        .eq("organizador_id", uid);

      let countReservas = 0;
      let countPedidosUpsell = 0;

      reservasDados?.forEach((res: any) => {
        if (
          res.status_pagamento === "Pago" ||
          res.status_pagamento === "Sinal Pago"
        ) {
          countReservas++;
        }
        if (
          res.respostas_customizadas &&
          res.respostas_customizadas.pedido_pai_pendente
        ) {
          countPedidosUpsell++;
        }
      });

      // 4. Busca Wishlists
      let vezesGuardadoTotal = 0;
      if (camposIds.length > 0) {
        const { count } = await supabase
          .from("wishlist_campos")
          .select("*", { count: "exact", head: true })
          .in("campo_id", camposIds);
        vezesGuardadoTotal = count || 0;
      }

      setMetricas({
        totalReservas: countReservas,
        vezesGuardado: vezesGuardadoTotal,
        camposAtivos: ativos,
        camposPendentes: pendentes,
        mediaEstrelas:
          totalComReviews > 0 ? somaEstrelas / totalComReviews : 0,
        pedidosPendentes: countPedidosUpsell,
      });

      const prioridade: Record<string, number> = {
        critical: 1,
        warning: 2,
        info: 3,
        idea: 4,
      };
      novasSugestoes.sort((a, b) => prioridade[a.tipo] - prioridade[b.tipo]);

      setSugestoes(novasSugestoes);
      setLoading(false);
    };

    fetchMarketingData().catch(() => { setLoadError(true); setLoading(false); });
  }, [lang, isEn, router]);

  // Upload do Logótipo da Empresa
  const handleLogoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !userId) return;

    setUploadingLogo(true);
    try {
      const fileUp = await optimizeImage(file, { maxSide: AVATAR_MAX_SIDE });
      const ext = fileUp.name.split(".").pop();
      const fileName = `logo_${userId}_${Date.now()}.${ext}`;
      const { error: uploadError } = await supabase.storage
        .from("campos-imagens")
        .upload(fileName, fileUp, { upsert: true, contentType: fileUp.type || undefined });

      if (uploadError) throw uploadError;

      const { data: publicUrlData } = supabase.storage
        .from("campos-imagens")
        .getPublicUrl(fileName);

      if (publicUrlData?.publicUrl) {
        setProfileForm((prev) => ({
          ...prev,
          logotipo_url: publicUrlData.publicUrl,
        }));
      }
    } catch (err: any) {
      alert("Erro ao carregar logótipo: " + err.message);
    } finally {
      setUploadingLogo(false);
    }
  };

  // Guardar Montra Pública
  const handleGuardarMontraPublica = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!userId) return;
    setSavingProfile(true);

    try {
      const { error } = await supabase
        .from("perfis")
        .update({
          empresa_nome: profileForm.empresa_nome,
          nome_empresa: profileForm.empresa_nome,
          nome: profileForm.empresa_nome,
          logotipo_url: profileForm.logotipo_url || null,
          ano_fundacao: profileForm.ano_fundacao
            ? Number(profileForm.ano_fundacao)
            : null,
          website: profileForm.website || null,
          email_publico: profileForm.email_publico || null,
          telefone_publico: profileForm.telefone_publico || null,
          morada_sede: profileForm.morada_sede || null,
          descricao: profileForm.descricao || null,
          biografia_empresa: profileForm.descricao || null,
          biografia: profileForm.descricao || null,
          descricao_en: profileForm.descricao_en || profileForm.descricao || null,
          biografia_empresa_en:
            profileForm.descricao_en || profileForm.descricao || null,
          biografia_en:
            profileForm.descricao_en || profileForm.descricao || null,
        })
        .eq("id", userId);

      if (error) throw error;

      setNomeEmpresa(profileForm.empresa_nome);
      alert(
        isEn
          ? "Public profile and logo updated successfully!"
          : "Montra pública e logótipo atualizados com sucesso!"
      );
      setShowPublicProfilePanel(false);
    } catch (err: any) {
      alert("Erro: " + err.message);
    } finally {
      setSavingProfile(false);
    }
  };

  // Gerar e Descarregar o Contrato Global Completo em PDF
  const handleDescarregarContratoPdfDireto = () => {
    setDownloadingContractPdf(true);
    try {
      const cd = perfilCompleto?.contrato_dados || {};
      const taxaComissao = perfilCompleto?.taxa_comissao ?? cd.taxaComissao ?? 12;
      const baseComissao =
        perfilCompleto?.base_comissao || cd.baseComissao || "total";
      const dataIso =
        cd.dataSubmissao ||
        perfilCompleto?.created_at ||
        new Date().toISOString();
      const ipAssinatura = cd.ipAssinatura || "Registado no Servidor";

      const doc = new jsPDF({ format: "a4", unit: "mm" });
      const pageWidth = doc.internal.pageSize.getWidth();

      doc.setFillColor(15, 23, 42);
      doc.rect(0, 0, pageWidth, 36, "F");
      doc.setFillColor(245, 158, 11);
      doc.rect(0, 36, pageWidth, 2, "F");

      doc.setFont("helvetica", "bold");
      doc.setFontSize(20);
      doc.setTextColor(255, 255, 255);
      doc.text("HelloCamp Portugal", 16, 16);
      doc.setFontSize(11);
      doc.setTextColor(245, 158, 11);
      doc.text(
        isEn
          ? "GLOBAL B2B PARTNERSHIP & INTERMEDIATION AGREEMENT"
          : "CONTRATO GLOBAL DE PARCERIA E INTERMEDIACAO B2B",
        16,
        25
      );

      let y = 48;
      doc.setFont("helvetica", "bold");
      doc.setFontSize(11);
      doc.setTextColor(15, 23, 42);
      doc.text(
        isEn ? "1. CONTRACTING PARTIES" : "1. PARTES CONTRATANTES",
        16,
        y
      );
      y += 7;

      doc.setFont("helvetica", "normal");
      doc.setFontSize(9.5);
      doc.setTextColor(51, 65, 85);
      const textoPartes = [
        `Primeira Outorgante: HelloCamp Portugal (www.hellocamp.pt | info@hellocamp.pt)`,
        `Segunda Outorgante (Parceiro): ${
          cd.empresaNome || nomeEmpresa
        } (NIF: ${cd.nif || perfilCompleto?.nif_empresa || "N/A"})`,
        `Morada Sede: ${cd.morada || perfilCompleto?.morada_sede || "N/A"} ${
          cd.codigoPostal || ""
        }`,
        `Representante / Contacto: ${
          cd.pessoaContacto || perfilCompleto?.nome_completo || nomeEmpresa
        } | E-mail: ${cd.emailContacto || perfilCompleto?.email || ""}`,
      ];
      textoPartes.forEach((line) => {
        doc.text(line, 16, y);
        y += 5.5;
      });

      y += 4;
      doc.setFont("helvetica", "bold");
      doc.setFontSize(11);
      doc.setTextColor(15, 23, 42);
      doc.text(
        isEn
          ? "2. COMMERCIAL & OPERATIONAL TERMS"
          : "2. CONDICOES COMERCIAIS E OPERACIONAIS",
        16,
        y
      );
      y += 7;

      doc.setFont("helvetica", "normal");
      doc.setFontSize(9.5);
      doc.text(
        `• Taxa de Comissão Acordada: ${taxaComissao}% (IVA incluído) | Base: ${baseComissao}`,
        16,
        y
      );
      y += 5.5;
      doc.text(
        `• Modalidade de Reserva: ${
          cd.modalidadeReserva || perfilCompleto?.modalidade_reserva || "direta"
        }`,
        16,
        y
      );
      y += 5.5;
      doc.text(
        `• Política de Cancelamento: ${
          cd.politicaCancelamento ||
          "Moderada (Reembolso a 50% até 15 dias antes)"
        }`,
        16,
        y
      );
      y += 10;

      doc.setFont("helvetica", "bold");
      doc.setFontSize(11);
      doc.text(
        isEn
          ? "3. DIGITAL SIGNATURES & CERTIFICATION"
          : "3. ASSINATURAS DIGITAIS VINCULATIVAS",
        16,
        y
      );
      y += 7;

      doc.setFont("helvetica", "normal");
      doc.setFontSize(9.5);
      doc.text(
        `Pela HelloCamp Portugal: Administração HelloCamp Portugal (Validado HQ)`,
        16,
        y
      );
      y += 6;
      doc.text(
        `Pelo Parceiro Organizador: ${
          cd.assinaturaNome || perfilCompleto?.nome_completo || nomeEmpresa
        } (${cd.assinaturaCargo || "Representante Legal"})`,
        16,
        y
      );
      y += 6;
      doc.text(
        `Data de Assinatura: ${new Date(dataIso).toLocaleString(
          "pt-PT"
        )} | IP: ${ipAssinatura}`,
        16,
        y
      );

      doc.save(
        `Contrato_Global_HelloCamp_${(nomeEmpresa || "Parceiro").replace(
          /\s+/g,
          "_"
        )}.pdf`
      );
    } catch (err) {
      console.error(err);
    } finally {
      setDownloadingContractPdf(false);
    }
  };

  const temContrato = Boolean(
    perfilCompleto?.status_contrato === "Aprovado" ||
      perfilCompleto?.contrato_dados?.assinaturaNome ||
      contratoPdfUrl
  );

  if (loading) {
    return <div role="status" className="p-12 text-center text-sm font-medium text-slate-400 animate-pulse">{isEn ? "Loading dashboard…" : "A carregar o painel…"}</div>;
  }
  if (loadError) {
    return (
      <div role="alert" className="mx-auto max-w-xl rounded-2xl border border-red-200 bg-red-50 p-6 text-center">
        <p className="font-semibold text-red-800">{isEn ? "We couldn't load your dashboard." : "Não foi possível carregar o painel."}</p>
        <button type="button" onClick={() => window.location.reload()} className="mt-3 rounded-lg bg-red-700 px-5 py-2.5 text-sm font-semibold text-white">{isEn ? "Try again" : "Tentar novamente"}</button>
      </div>
    );
  }

  return (
    <main className="max-w-6xl mx-auto font-sans text-[#0F172A] pb-20">
      {/* CABEÇALHO DO DASHBOARD — foto real + acento azul da marca */}
      <div className="mb-8">
        <PortalHero
          accent="blue"
          photo={PORTAL_PHOTOS.parceiro}
          eyebrow={isEn ? "Partner portal" : "Portal do parceiro"}
          title={isEn ? `Welcome, ${nomeEmpresa}` : `Olá, ${nomeEmpresa}`}
          subtitle={isEn
            ? "Manage your programs, public brand profile, bookings, and global contract."
            : "Gira os seus programas, montra pública da organização, inscrições e contrato global."}
        />
      </div>


      {/* CHECKLIST DE CONFIGURAÇÃO */}
      {(() => {
        const check = buildPartnerChecklist(perfilCompleto, camposChecklist);
        const labels: Record<string, [string, string, string, string]> = {
          profile: ["Perfil e montra pública", "Profile & showcase", "Logótipo, descrição e contacto público", "Logo, description and public contact"],
          contract: ["Contrato global aprovado", "Global contract approved", "Assine e aguarde a revisão da HelloCamp", "Sign and wait for HelloCamp review"],
          payments: ["Recebimentos (Stripe/IBAN)", "Payouts (Stripe/IBAN)", "Sem isto não recebe os pagamentos das inscrições", "Without this you cannot receive booking payouts"],
          camp: ["Primeiro campo criado", "First camp created", "Crie o programa que quer vender", "Create the program you want to sell"],
          photos: ["Fotos nos campos", "Photos on camps", "Os pais decidem pelas fotos", "Parents decide based on photos"],
          priceDates: ["Preços e datas definidos", "Prices and dates set", "Sem preço/datas não há inscrições", "No price/dates means no bookings"],
          published: ["Campo publicado", "Camp published", "Visível e reservável pelas famílias", "Visible and bookable by families"],
        };
        return (
          <section aria-label={isEn ? "Setup checklist" : "Checklist de configuração"} className="mb-8 rounded-2xl border border-slate-200 border-t-4 border-t-green-600 bg-white p-6 shadow-sm">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className="m-0 text-base font-bold text-slate-900">
                {check.percent === 100 ? (isEn ? "Setup complete" : "Configuração completa") : (isEn ? "Finish your setup" : "Complete a sua configuração")}
              </h2>
              <span className={`rounded-full px-3 py-1 text-sm font-bold ${check.percent === 100 ? "bg-green-100 text-green-800" : "bg-amber-100 text-amber-800"}`}>{check.done}/{check.total} · {check.percent}%</span>
            </div>
            <div className="mt-3 h-2 overflow-hidden rounded-full bg-slate-100" role="progressbar" aria-valuenow={check.percent} aria-valuemin={0} aria-valuemax={100}>
              <div className="h-full rounded-full bg-gradient-to-r from-blue-600 via-amber-500 to-green-600 transition-all" style={{ width: `${check.percent}%` }} />
            </div>
            <ul className="mt-4 divide-y divide-slate-100">
              {check.items.map((item) => (
                <li key={item.id} className="flex flex-wrap items-center gap-3 py-3">
                  <span aria-hidden="true" className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-xs font-bold ${item.state === "done" ? "bg-green-100 text-green-700" : item.state === "pending" ? "bg-amber-100 text-amber-700" : "bg-slate-100 text-slate-400"}`}>
                    {item.state === "done" ? "✓" : item.state === "pending" ? "…" : "○"}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className={`block text-sm font-semibold ${item.state === "done" ? "text-slate-400 line-through" : "text-slate-900"}`}>{isEn ? labels[item.id][1] : labels[item.id][0]}{item.detail ? ` — ${item.detail}` : ""}</span>
                    {item.state !== "done" && <span className="block text-xs text-slate-500">{item.state === "pending" ? (isEn ? "Submitted — under review" : "Submetido — em revisão") : (isEn ? labels[item.id][3] : labels[item.id][2])}</span>}
                  </span>
                  {item.state !== "done" && (
                    <Link href={`/${lang}/admin${item.href}`} className={`rounded-lg px-4 py-2 text-sm font-semibold no-underline focus-visible:outline-2 focus-visible:outline-blue-600 ${check.next?.id === item.id ? "bg-blue-600 text-white hover:bg-blue-700" : "border border-slate-300 text-slate-700 hover:bg-slate-50"}`}>
                      {item.state === "pending" ? (isEn ? "View" : "Ver") : (isEn ? "Do now" : "Fazer agora")}
                    </Link>
                  )}
                </li>
              ))}
            </ul>
          </section>
        );
      })()}

      {/* PAINEL EXPANSÍVEL: CONFIGURAR MONTRA PÚBLICA & LOGÓTIPO */}
      {showPublicProfilePanel && (
        <section className="mb-8 bg-white p-6 md:p-8 rounded-md border-2 border-[#2563EB] shadow-lg">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-200 pb-4 mb-6">
            <div>
              <span className="inline-block bg-[#2563EB] text-white text-[10px] font-black uppercase tracking-widest px-2.5 py-1 rounded-md mb-1.5">
                {isEn ? "Public Brand Showcase" : "Montra Pública da Marca"}
              </span>
              <h2 className="text-xl font-black text-[#0F172A] m-0">
                {isEn
                  ? "Configure Official Logo, Biography & Public Contacts"
                  : "Configurar Logótipo Oficial, Biografia e Contactos Públicos"}
              </h2>
            </div>

            {userId && (
              <Link
                href={`/${lang}/parceiro/${userId}?preview=admin`}
                target="_blank"
                className="bg-[#0F172A] hover:bg-slate-800 text-white text-xs font-black uppercase tracking-widest px-4 py-2.5 rounded-md no-underline shrink-0"
              >
                 {isEn ? "Preview Public Page ↗" : "Ver Página Pública ↗"}
              </Link>
            )}
          </div>

          <form onSubmit={handleGuardarMontraPublica} className="space-y-6">
            <div className="grid grid-cols-1 md:grid-cols-12 gap-6 items-start">
              {/* UPLOAD DO LOGÓTIPO */}
              <div className="md:col-span-4 bg-[#F8FAFC] p-5 rounded-md border border-slate-200 text-center">
                <label className="block text-[10px] font-black uppercase tracking-widest text-slate-500 mb-3">
                  {isEn ? "Official Organization Logo" : "Logótipo Oficial"}
                </label>
                <div className="w-28 h-28 mx-auto bg-white border border-slate-300 rounded-md flex items-center justify-center p-2 mb-4 overflow-hidden">
                  {profileForm.logotipo_url ? (
                    <img
                      src={profileForm.logotipo_url}
                      alt="Logo"
                      className="max-w-full max-h-full object-contain"
                    />
                  ) : (
                    <span className="text-3xl"><Building2 className="inline-block h-5 w-5 shrink-0" aria-hidden="true" /></span>
                  )}
                </div>

                <label className="inline-block bg-[#2563EB] hover:bg-blue-700 text-white text-[10px] font-black uppercase tracking-widest px-4 py-2.5 rounded-md cursor-pointer">
                  {uploadingLogo
                    ? isEn
                      ? "Uploading..."
                      : "A carregar..."
                    : isEn
                    ? "Upload Logo"
                    : "Carregar Imagem"}
                  <input
                    type="file"
                    accept="image/*"
                    onChange={handleLogoUpload}
                    className="hidden"
                  />
                </label>

                <div className="mt-3">
                  <input
                    type="url"
                    value={profileForm.logotipo_url}
                    onChange={(e) =>
                      setProfileForm({
                        ...profileForm,
                        logotipo_url: e.target.value,
                      })
                    }
                    placeholder="Ou cole o URL direto do logótipo..."
                    className="w-full py-2 px-3 bg-white border border-slate-300 rounded-md text-xs font-bold text-[#0F172A] outline-none"
                  />
                </div>
              </div>

              {/* DADOS PÚBLICOS E BIOGRAFIA */}
              <div className="md:col-span-8 grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-[10px] font-black uppercase tracking-widest text-slate-500 mb-1">
                    {isEn ? "Organization Name *" : "Nome Público da Organização *"}
                  </label>
                  <input
                    required
                    value={profileForm.empresa_nome}
                    onChange={(e) =>
                      setProfileForm({
                        ...profileForm,
                        empresa_nome: e.target.value,
                      })
                    }
                    className="w-full py-2.5 px-3.5 bg-[#F8FAFC] border border-slate-300 rounded-md text-sm font-bold text-[#0F172A]"
                  />
                </div>

                <div>
                  <label className="block text-[10px] font-black uppercase tracking-widest text-slate-500 mb-1">
                    {isEn ? "Founded Year" : "Ano de Fundação"}
                  </label>
                  <input
                    type="number"
                    value={profileForm.ano_fundacao}
                    onChange={(e) =>
                      setProfileForm({
                        ...profileForm,
                        ano_fundacao: e.target.value,
                      })
                    }
                    placeholder="Ex: 1998"
                    className="w-full py-2.5 px-3.5 bg-[#F8FAFC] border border-slate-300 rounded-md text-sm font-bold text-[#0F172A]"
                  />
                </div>

                <div>
                  <label className="block text-[10px] font-black uppercase tracking-widest text-slate-500 mb-1">
                    {isEn ? "Public Email" : "E-mail Público"}
                  </label>
                  <input
                    type="email"
                    value={profileForm.email_publico}
                    onChange={(e) =>
                      setProfileForm({
                        ...profileForm,
                        email_publico: e.target.value,
                      })
                    }
                    className="w-full py-2.5 px-3.5 bg-[#F8FAFC] border border-slate-300 rounded-md text-sm font-bold text-[#0F172A]"
                  />
                </div>

                <div>
                  <label className="block text-[10px] font-black uppercase tracking-widest text-slate-500 mb-1">
                    {isEn ? "Public Phone" : "Telefone Público"}
                  </label>
                  <input
                    value={profileForm.telefone_publico}
                    onChange={(e) =>
                      setProfileForm({
                        ...profileForm,
                        telefone_publico: e.target.value,
                      })
                    }
                    className="w-full py-2.5 px-3.5 bg-[#F8FAFC] border border-slate-300 rounded-md text-sm font-bold text-[#0F172A]"
                  />
                </div>

                <div>
                  <label className="block text-[10px] font-black uppercase tracking-widest text-slate-500 mb-1">
                    Website
                  </label>
                  <input
                    value={profileForm.website}
                    onChange={(e) =>
                      setProfileForm({
                        ...profileForm,
                        website: e.target.value,
                      })
                    }
                    placeholder="https://..."
                    className="w-full py-2.5 px-3.5 bg-[#F8FAFC] border border-slate-300 rounded-md text-sm font-bold text-[#0F172A]"
                  />
                </div>

                <div>
                  <label className="block text-[10px] font-black uppercase tracking-widest text-slate-500 mb-1">
                    {isEn ? "Headquarters / Location" : "Localização / Sede"}
                  </label>
                  <input
                    value={profileForm.morada_sede}
                    onChange={(e) =>
                      setProfileForm({
                        ...profileForm,
                        morada_sede: e.target.value,
                      })
                    }
                    className="w-full py-2.5 px-3.5 bg-[#F8FAFC] border border-slate-300 rounded-md text-sm font-bold text-[#0F172A]"
                  />
                </div>

                <div className="sm:col-span-2">
                  <label className="block text-[10px] font-black uppercase tracking-widest text-slate-500 mb-1">
                    {isEn
                      ? "Biography / Description (Portuguese)"
                      : "Biografia / Apresentação da Organização (Português)"}
                  </label>
                  <textarea
                    rows={3}
                    value={profileForm.descricao}
                    onChange={(e) =>
                      setProfileForm({
                        ...profileForm,
                        descricao: e.target.value,
                      })
                    }
                    className="w-full p-3 bg-[#F8FAFC] border border-slate-300 rounded-md text-xs font-bold text-[#0F172A]"
                  />
                </div>

                <div className="sm:col-span-2">
                  <label className="block text-[10px] font-black uppercase tracking-widest text-slate-500 mb-1">
                    {isEn
                      ? "Biography / Description (English)"
                      : "Biografia / Apresentação da Organização (Inglês)"}
                  </label>
                  <textarea
                    rows={3}
                    value={profileForm.descricao_en}
                    onChange={(e) =>
                      setProfileForm({
                        ...profileForm,
                        descricao_en: e.target.value,
                      })
                    }
                    className="w-full p-3 bg-[#F8FAFC] border border-slate-300 rounded-md text-xs font-bold text-[#0F172A]"
                  />
                </div>
              </div>
            </div>

            <div className="flex justify-end gap-3 pt-4 border-t border-slate-200">
              <button
                type="button"
                onClick={() => setShowPublicProfilePanel(false)}
                className="bg-slate-600 hover:bg-slate-700 text-white font-black text-xs uppercase tracking-widest px-5 py-3 rounded-md cursor-pointer border-0"
              >
                {isEn ? "Close" : "Fechar"}
              </button>
              <button
                type="submit"
                disabled={savingProfile}
                className="bg-[#16A34A] hover:bg-green-700 text-white font-black text-xs uppercase tracking-widest px-6 py-3 rounded-md cursor-pointer border-0 shadow-sm"
              >
                {savingProfile
                  ? isEn
                    ? "Saving..."
                    : "A guardar..."
                  : isEn
                  ? "✓ Save Public Showcase"
                  : "✓ Guardar Montra Pública"}
              </button>
            </div>
          </form>
        </section>
      )}

      {/* ALERTA DE PEDIDOS DE ALTERAÇÃO DE PAIS */}
      {metricas.pedidosPendentes > 0 && (
        <div className="bg-amber-50 border-2 border-[#F59E0B] p-6 rounded-md mb-8 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 shadow-sm">
          <div className="flex items-center gap-4">
            <span className="text-3xl"><Mailbox className="inline-block h-5 w-5 shrink-0" aria-hidden="true" /></span>
            <div>
              <h3 className="m-0 text-base font-black text-[#0F172A]">
                {isEn
                  ? `You have ${metricas.pedidosPendentes} pending parent change request(s)!`
                  : `Tem ${metricas.pedidosPendentes} pedido(s) de alteração pendente(s)!`}
              </h3>
              <p className="m-0 mt-1 text-xs font-bold text-slate-600">
                {isEn
                  ? "Parents are waiting for your approval to add extras or adjust bookings."
                  : "Os encarregados de educação solicitaram alterações ou novos extras nas reservas."}
              </p>
            </div>
          </div>
          <Link
            href={`/${lang}/admin/reservas`}
            className="bg-[#F59E0B] hover:bg-amber-600 text-white px-5 py-3 rounded-md font-black text-xs uppercase tracking-widest no-underline shrink-0"
          >
            {isEn ? "Review Requests →" : "Analisar Pedidos →"}
          </Link>
        </div>
      )}

      {/* GRELHA PRINCIPAL: TRAÇÃO & MOTOR DE OTIMIZAÇÃO */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* COLUNA ESQUERDA: MÉTRICAS E ATALHOS */}
        <div className="lg:col-span-7 space-y-6">
          <h2 className="text-sm font-black uppercase tracking-widest text-[#0F172A] m-0">
            {isEn ? "Traction & Performance" : "Tração & Desempenho"}
          </h2>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="bg-white p-5 rounded-md border border-slate-200 border-t-4 border-t-green-600 shadow-sm">
              <div className="flex items-center justify-between mb-3">
                <span className="w-10 h-10 bg-green-50 text-green-700 rounded-md flex items-center justify-center"><CalendarCheck className="h-5 w-5" aria-hidden="true" /></span>
                <span className="text-[10px] font-black uppercase tracking-widest text-slate-400">
                  {isEn ? "Bookings" : "Inscrições"}
                </span>
              </div>
              <span className="text-3xl font-black text-slate-900 block">
                {metricas.totalReservas}
              </span>
              <p className="text-[11px] font-bold text-slate-500 mt-1 mb-0">
                {isEn ? "Confirmed registrations" : "Inscrições confirmadas"}
              </p>
            </div>

            <div className="bg-white p-5 rounded-md border border-slate-200 border-t-4 border-t-rose-500 shadow-sm">
              <div className="flex items-center justify-between mb-3">
                <span className="w-10 h-10 bg-rose-50 text-rose-600 rounded-md flex items-center justify-center"><Heart className="h-5 w-5" aria-hidden="true" /></span>
                <span className="text-[10px] font-black uppercase tracking-widest text-slate-400">
                  {isEn ? "Wishlists" : "Favoritos"}
                </span>
              </div>
              <span className="text-3xl font-black text-[#0F172A] block">
                {metricas.vezesGuardado}
              </span>
              <p className="text-[11px] font-bold text-slate-500 mt-1 mb-0">
                {isEn ? "Saved by families" : "Guardado por famílias"}
              </p>
            </div>

            <div className="bg-white p-5 rounded-md border border-slate-200 shadow-sm">
              <div className="flex items-center justify-between mb-3">
<span className="w-10 h-10 bg-amber-50 text-amber-600 rounded-md flex items-center justify-center"><Star className="h-5 w-5" aria-hidden="true" /></span>
                <span className="text-[10px] font-black uppercase tracking-widest text-slate-400">
                  {isEn ? "Rating" : "Avaliação"}
                </span>
              </div>
              <span className="text-3xl font-black text-[#0F172A] block">
                {metricas.mediaEstrelas > 0
                  ? metricas.mediaEstrelas.toFixed(1)
                  : "—"}
              </span>
              <p className="text-[11px] font-bold text-slate-500 mt-1 mb-0">
                {isEn ? "Global score" : "Média global de avaliações"}
              </p>
            </div>
          </div>

          {/* ATALHOS RÁPIDOS */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Link
              href={`/${lang}/admin/campos`}
              className="bg-white hover:border-blue-300 border border-slate-200 text-slate-900 p-5 rounded-md no-underline transition-colors shadow-sm flex items-center justify-between"
            >
              <div>
                <span className="text-[10px] font-black uppercase tracking-widest text-slate-400 block mb-1">
                  {metricas.camposAtivos} {isEn ? "Active" : "Ativos"} •{" "}
                  {metricas.camposPendentes} {isEn ? "Pending" : "Pendentes"}
                </span>
                <span className="text-base font-black block">
                   {isEn ? "Manage My Camps" : "Gerir Os Meus Campos"}
                </span>
              </div>
              <span className="text-xl font-black">&rarr;</span>
            </Link>

            <Link
              href={`/${lang}/admin/reservas`}
              className="bg-white hover:border-blue-300 border border-slate-200 text-slate-900 p-5 rounded-md no-underline transition-colors shadow-sm flex items-center justify-between"
            >
              <div>
                <span className="text-[10px] font-black uppercase tracking-widest text-slate-400 block mb-1">
                  {isEn ? "Attendance & Health" : "Listas & Fichas Médicas"}
                </span>
                <span className="text-base font-black block">
                   {isEn ? "Manage Logistics" : "Inscrições & Logística"}
                </span>
              </div>
              <span className="text-xl font-black">&rarr;</span>
            </Link>

            <Link
              href={`/${lang}/admin/faturacao`}
              className="bg-white hover:border-blue-300 border border-slate-200 text-slate-900 p-5 rounded-md no-underline transition-colors shadow-sm flex items-center justify-between"
            >
              <div>
                <span className="text-[10px] font-black uppercase tracking-widest text-slate-400 block mb-1">
                  {isEn ? "Payouts & IBAN" : "Pagamentos & IBAN"}
                </span>
                <span className="text-base font-black block">
                   {isEn ? "Finance & Billing" : "Finanças e Faturação"}
                </span>
              </div>
              <span className="text-xl font-black">&rarr;</span>
            </Link>

            <Link
              href={`/${lang}/admin/inbox`}
              className="bg-white hover:border-blue-300 border border-slate-200 text-slate-900 p-5 rounded-md no-underline transition-colors shadow-sm flex items-center justify-between"
            >
              <div>
                <span className="text-[10px] font-black uppercase tracking-widest text-slate-400 block mb-1">
                  {isEn ? "Direct Chat" : "Chat com Encarregados"}
                </span>
                <span className="text-base font-black block">
                   {isEn ? "Parent Messages" : "Caixa de Mensagens"}
                </span>
              </div>
              <span className="text-xl font-black">&rarr;</span>
            </Link>
          </div>
        </div>

        {/* COLUNA DIREITA: MOTOR DE OTIMIZAÇÃO */}
        <div className="lg:col-span-5 bg-white p-6 rounded-md border border-slate-200 shadow-sm">
          <div className="flex items-center justify-between mb-6 pb-3 border-b border-slate-100">
            <h2 className="text-sm font-black uppercase tracking-widest text-[#0F172A] m-0">
              {isEn ? "Optimization Engine" : "Motor de Otimização"}
            </h2>
            <span
              className={`px-3 py-1 rounded-md text-[10px] font-black uppercase tracking-widest ${
                sugestoes.length > 0 ? "bg-amber-100 text-amber-800" : "bg-green-100 text-green-800"
              }`}
            >
              {sugestoes.length} {isEn ? "Tasks" : "Avisos"}
            </span>
          </div>

          {sugestoes.length === 0 ? (
            <div className="text-center py-10 px-4 bg-[#F8FAFC] rounded-md border border-dashed border-slate-300">
              <span className="text-4xl block mb-3"><Trophy className="inline-block h-5 w-5 shrink-0" aria-hidden="true" /></span>
              <h3 className="text-base font-black text-[#0F172A] m-0 mb-1">
                {isEn ? "All set!" : "Tudo otimizado!"}
              </h3>
              <p className="text-xs font-bold text-slate-500 m-0">
                {isEn
                  ? "Your account, contract, and camps are fully configured."
                  : "A sua conta, contrato global e campos estão 100% configurados."}
              </p>
            </div>
          ) : (
            <div className="space-y-3.5">
              {sugestoes.map((sug, idx) => {
                let badgeBg = "bg-[#2563EB]";
                if (sug.tipo === "critical") badgeBg = "bg-[#F43F5E]";
                else if (sug.tipo === "warning") badgeBg = "bg-[#F59E0B]";

                return (
                  <div
                    key={idx}
                    className="p-4 rounded-md bg-[#F8FAFC] border border-slate-200 flex gap-3.5 items-start"
                  >
                    <div className="text-2xl shrink-0">{sug.icon}</div>
                    <div className="flex-1">
                      <h4 className="m-0 mb-1 text-xs font-black uppercase tracking-wider text-[#0F172A]">
                        {sug.titulo}
                      </h4>
                      <p className="m-0 mb-3 text-xs text-slate-600 leading-relaxed font-medium">
                        {sug.texto}
                      </p>
                      <Link
                        href={sug.link}
                        className={`inline-block ${badgeBg} text-white font-black text-[10px] uppercase tracking-widest px-3.5 py-2 rounded-md no-underline`}
                      >
                        {sug.actionText} &rarr;
                      </Link>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </main>
  );
}