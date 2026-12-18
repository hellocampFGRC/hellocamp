"use client";

import React, { useEffect, useState, use } from "react";
import { supabase, authHeaders } from "@/lib/supabase";
import Link from "next/link";
import jsPDF from "jspdf";
import { Laptop, NotebookPen, Palmtree } from "lucide-react";

const FORMAS_JURIDICAS_PT = [
  "Sociedade por Quotas (Lda)",
  "Sociedade Unipessoal por Quotas",
  "Sociedade Anónima (S.A.)",
  "Associação Sem Fins Lucrativos",
  "Clube Desportivo / Federação",
  "Empresário em Nome Individual (ENI)",
  "Fundação / Cooperativa",
  "Entidade Pública / Autarquia",
];

const FORMAS_JURIDICAS_EN = [
  "Limited Liability Company (LLC / Ltd)",
  "Sole Proprietorship",
  "Public Limited Company (PLC / Corp)",
  "Non-Profit Association / NGO",
  "Sports Club / Federation",
  "Foundation / Cooperative",
  "Public Entity / Municipality",
];

export default function GestaoContratoGlobalPage({
  params,
}: {
  params: Promise<{ lang: string }>;
}) {
  const { lang } = use(params);
  const [contractLang, setContractLang] = useState<"pt" | "en">(
    lang === "en" ? "en" : "pt"
  );
  const isEn = contractLang === "en";

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [downloadingPdf, setDownloadingPdf] = useState(false);
  const [modoEdicao, setModoEdicao] = useState(false);

  const [perfil, setPerfil] = useState<any>(null);
  const [camposParceiro, setCamposParceiro] = useState<any[]>([]);
  const [totalCampos, setTotalCampos] = useState(0);
  const [pdfExistenteUrl, setPdfExistenteUrl] = useState<string | null>(null);

  // Estados para Contrato Personalizado / Externo do Parceiro
  const [contratoCustomUrl, setContratoCustomUrl] = useState<string | null>(
    null
  );
  const [mostrarPainelCustom, setMostrarPainelCustom] = useState(false);
  const [customUrlInput, setCustomUrlInput] = useState("");
  const [uploadingCustomPdf, setUploadingCustomPdf] = useState(false);

  // Dropdown customizado de Forma Jurídica
  const [isFormaDropdownOpen, setIsFormaDropdownOpen] = useState(false);

  const [form, setForm] = useState({
    empresaNome: "",
    nif: "",
    formaJuridica: "Sociedade por Quotas (Lda)",
    pessoaContacto: "",
    telefone: "",
    morada: "",
    codigoPostal: "",
    emailContacto: "",
    emailReservas: "",
    website: "",
    responsavelRGPD: "",
    modalidadeReserva: "direta",
    linkExternoReserva: "",
    tipoPagamento: "100_total",
    politicaCancelamento: "Flexível (Reembolso a 100% até 7 dias antes)",
    acordosComplementares: "",
    assinaturaNome: "",
    assinaturaCargo: "",
    concordaTermos: false,
    dataSubmissao: "",
    ipAssinatura: "",
  });

  useEffect(() => {
    const carregarContrato = async () => {
      setLoading(true);
      const {
        data: { session },
      } = await supabase.auth.getSession();
      if (!session) { window.location.href = `/${lang}/login`; return; }

      const uid = session.user.id;

      const [{ data: perfilData }, { data: camposData }] = await Promise.all([
        supabase.from("perfis").select("*").eq("id", uid).single(),
        supabase
          .from("campos")
          .select(
            "id, nome, nome_en, categoria, local, preco, ativo, taxa_comissao, contrato_parceiro_url"
          )
          .eq("organizador_id", uid)
          .order("created_at", { ascending: true }),
      ]);

      setPerfil(perfilData);
      setCamposParceiro(camposData || []);
      setTotalCampos(camposData?.length || 0);

      const campoComPdf = camposData?.find((c: any) => c.contrato_parceiro_url);
      if (
        campoComPdf?.contrato_parceiro_url &&
        campoComPdf.contrato_parceiro_url.startsWith("http")
      ) {
        setPdfExistenteUrl(campoComPdf.contrato_parceiro_url);
      }

      if (perfilData) {
        const cd = perfilData.contrato_dados || {};

        const urlContratoProprio =
          perfilData.contrato_custom_url ||
          perfilData.contrato_parceiro_url ||
          cd.contratoCustomUrl ||
          cd.contrato_parceiro_url ||
          (!cd.assinaturaNome &&
          campoComPdf?.contrato_parceiro_url?.startsWith("http")
            ? campoComPdf.contrato_parceiro_url
            : null);

        if (urlContratoProprio) {
          setContratoCustomUrl(urlContratoProprio);
          setCustomUrlInput(urlContratoProprio);
        }

        const jaTemContrato =
          !!cd.assinaturaNome ||
          !!urlContratoProprio ||
          perfilData.status_contrato === "Aprovado";
        setModoEdicao(!jaTemContrato);

        setForm({
          empresaNome:
            cd.empresaNome ||
            cd.nomeEmpresa ||
            perfilData.empresa_nome ||
            perfilData.nome_empresa ||
            perfilData.nome ||
            "",
          nif:
            cd.nif ||
            (perfilData.nif_empresa ? String(perfilData.nif_empresa) : ""),
          formaJuridica: cd.formaJuridica || "Sociedade por Quotas (Lda)",
          pessoaContacto: cd.pessoaContacto || perfilData.nome_completo || "",
          telefone: cd.telefone || perfilData.telefone || "",
          morada: cd.morada || perfilData.morada_sede || "",
          codigoPostal: cd.codigoPostal || "",
          emailContacto: cd.emailContacto || perfilData.email || "",
          emailReservas:
            cd.emailReservas ||
            cd.emailContacto ||
            perfilData.email_publico ||
            perfilData.email ||
            "",
          website: cd.website || perfilData.website || "",
          responsavelRGPD:
            cd.responsavelRGPD ||
            cd.pessoaContacto ||
            perfilData.nome_completo ||
            "",
          modalidadeReserva:
            cd.modalidadeReserva || perfilData.modalidade_reserva || "direta",
          linkExternoReserva:
            cd.linkExternoReserva || perfilData.link_externo_reserva || "",
          tipoPagamento: cd.tipoPagamento || cd.tipo_pagamento || "100_total",
          politicaCancelamento:
            cd.politicaCancelamento ||
            cd.politica_cancelamento ||
            "Flexível (Reembolso a 100% até 7 dias antes)",
          acordosComplementares: cd.acordosComplementares || "",
          assinaturaNome: cd.assinaturaNome || perfilData.nome_completo || "",
          assinaturaCargo: cd.assinaturaCargo || "Representante Legal",
          concordaTermos: jaTemContrato,
          dataSubmissao:
            cd.dataSubmissao ||
            perfilData.created_at ||
            new Date().toISOString(),
          ipAssinatura: cd.ipAssinatura || "Registado no Servidor",
        });
      }

      setLoading(false);
    };

    carregarContrato();
  }, []);

  // ============================================================================
  // GUARDAR OU FAZER UPLOAD DE CONTRATO PRÓPRIO DO PARCEIRO (URL OU FICHEIRO PDF)
  // ============================================================================
  const handleGuardarContratoCustom = async (urlFinal: string) => {
    if (!urlFinal.trim()) {
      alert(
        isEn
          ? "Please insert a valid PDF URL or upload a file."
          : "Por favor, insira um URL válido ou carregue um ficheiro PDF."
      );
      return;
    }

    setUploadingCustomPdf(true);
    try {
      const agoraIso = new Date().toISOString();
      const novoContratoDados = {
        ...(perfil?.contrato_dados || {}),
        ...form,
        tipoContrato: "custom_parceiro",
        contratoCustomUrl: urlFinal.trim(),
        dataSubmissao: agoraIso,
      };

      const { error: errPerfil } = await supabase
        .from("perfis")
        .update({
          status_contrato: "Pendente de Revisão",
          contrato_dados: novoContratoDados,
        })
        .eq("id", perfil.id);

      if (errPerfil) throw errPerfil;

      await supabase
        .from("campos")
        .update({ contrato_parceiro_url: urlFinal.trim() })
        .eq("organizador_id", perfil.id);

      setContratoCustomUrl(urlFinal.trim());
      setPdfExistenteUrl(urlFinal.trim());
      setPerfil((prev: any) => ({
        ...prev,
        status_contrato: "Pendente de Revisão",
        contrato_dados: novoContratoDados,
      }));
      setMostrarPainelCustom(false);
      setModoEdicao(false);

      alert(
        isEn
          ? "Custom contract submitted — HelloCamp will review it before activation."
          : "Contrato próprio submetido — a HelloCamp revê antes de ativar."
      );
    } catch (err: any) {
      alert(
        (isEn ? "Error saving contract: " : "Erro ao guardar contrato: ") +
          err.message
      );
    } finally {
      setUploadingCustomPdf(false);
    }
  };

  const handleUploadFicheiroCustom = async (
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0];
    if (!file || !perfil?.id) return;

    setUploadingCustomPdf(true);
    try {
      const formData = new FormData();
      formData.append("id", perfil.id);
      formData.append("email", perfil.email || form.emailContacto);
      formData.append("emailAcesso", perfil.email || form.emailContacto);
      formData.append("lang", contractLang);
      formData.append(
        "contratoDados",
        JSON.stringify({
          ...(perfil?.contrato_dados || {}),
          ...form,
          tipoContrato: "custom_parceiro",
          dataSubmissao: new Date().toISOString(),
        })
      );
      formData.append("pdf", file);

      const res = await fetch("/api/contratos/assinar", {
        method: "POST",
        headers: await authHeaders(),
        body: formData,
      });

      const data = await res.json();
      if (!res.ok)
        throw new Error(data.error || "Erro ao carregar PDF do contrato.");

      if (data.url) {
        await handleGuardarContratoCustom(data.url);
      }
    } catch (err: any) {
      alert(err.message);
      setUploadingCustomPdf(false);
    }
  };

  const handleRemoverContratoCustom = async () => {
    if (
      !confirm(
        isEn
          ? "Do you want to switch back to the standard HelloCamp contract template?"
          : "Deseja voltar a mostrar o modelo de Contrato Padrão da HelloCamp?"
      )
    )
      return;

    setUploadingCustomPdf(true);
    try {
      const novoContratoDados = {
        ...(perfil?.contrato_dados || {}),
        tipoContrato: "padrao_hellocamp",
        contratoCustomUrl: null,
      };

      await supabase
        .from("perfis")
        .update({ contrato_dados: novoContratoDados })
        .eq("id", perfil.id);

      setContratoCustomUrl(null);
      setCustomUrlInput("");
      setMostrarPainelCustom(false);
    } catch (err: any) {
      alert(err.message);
    } finally {
      setUploadingCustomPdf(false);
    }
  };

  // ============================================================================
  // GERADOR DO PDF OFICIAL (MULTI-PÁGINA COM CLÁUSULAS REFORÇADAS)
  // ============================================================================
  const gerarDocumentoPDF = (ipParaRegisto: string, dataIso: string) => {
    const isPt = contractLang === "pt";
    const taxaExibida =
      perfil?.taxa_comissao !== null && perfil?.taxa_comissao !== undefined
        ? perfil.taxa_comissao
        : 12;
    const baseExibida = perfil?.base_comissao || "total";

    const doc = new jsPDF({ format: "a4", unit: "mm" });
    const pageW = doc.internal.pageSize.getWidth();
    const pageH = doc.internal.pageSize.getHeight();
    const margin = 15;
    const contentW = pageW - margin * 2;

    const darkNavy: [number, number, number] = [15, 23, 42];
    const blueBrand: [number, number, number] = [37, 99, 235];
    const goldBrand: [number, number, number] = [245, 158, 11];
    const greenBrand: [number, number, number] = [22, 163, 74];
    const slateText: [number, number, number] = [51, 65, 85];
    const slateMuted: [number, number, number] = [100, 116, 139];

    let y = 20;

    const checkSpace = (needed: number) => {
      if (y + needed > pageH - 18) {
        doc.addPage();
        y = 20;
      }
    };

    const writeSectionHeader = (
      title: string,
      color: [number, number, number] = darkNavy
    ) => {
      checkSpace(16);
      doc.setFont("helvetica", "bold");
      doc.setFontSize(11);
      doc.setTextColor(...color);
      doc.text(title.toUpperCase(), margin, y);
      doc.setDrawColor(...color);
      doc.setLineWidth(0.5);
      doc.line(margin, y + 2, pageW - margin, y + 2);
      y += 8;
    };

    const writeSubTitle = (title: string) => {
      checkSpace(10);
      doc.setFont("helvetica", "bold");
      doc.setFontSize(9.5);
      doc.setTextColor(...darkNavy);
      doc.text(title, margin, y);
      y += 5;
    };

    const writeParagraph = (
      text: string,
      fontSize = 8.8,
      color: [number, number, number] = slateText,
      isBold = false
    ) => {
      doc.setFont("helvetica", isBold ? "bold" : "normal");
      doc.setFontSize(fontSize);
      doc.setTextColor(...color);
      const lines = doc.splitTextToSize(text, contentW);
      lines.forEach((line: string) => {
        checkSpace(5.5);
        doc.text(line, margin, y);
        y += 4.4;
      });
      y += 2.5;
    };

    // 1. BANNER DE TOPO
    doc.setFillColor(...darkNavy);
    doc.rect(0, 0, pageW, 38, "F");
    doc.setFillColor(...goldBrand);
    doc.rect(0, 38, pageW, 2, "F");

    doc.setFont("helvetica", "bold");
    doc.setFontSize(24);
    doc.setTextColor(255, 255, 255);
    doc.text("Hello", pageW / 2 - 9, 15, { align: "right" });
    doc.setTextColor(...goldBrand);
    doc.text("Camp", pageW / 2 - 9, 15, { align: "left" });

    doc.setTextColor(255, 255, 255);
    doc.setFontSize(12);
    doc.text(
      isPt
        ? "CONTRATO GLOBAL DE INTERMEDIAÇÃO"
        : "GLOBAL INTERMEDIATION CONTRACT",
      pageW / 2,
      24,
      { align: "center" }
    );

    doc.setFont("helvetica", "italic");
    doc.setFontSize(8.5);
    doc.setTextColor(203, 213, 225);
    doc.text(
      isPt
        ? "Um único acordo que abrange todas as suas atividades presentes e futuras na plataforma HelloCamp."
        : "A single agreement covering all your current and future activities on HelloCamp.",
      pageW / 2,
      31,
      { align: "center" }
    );

    y = 48;

    // 2. OS 4 PILARES DO ENQUADRAMENTO
    const pilares = [
      {
        num: "1",
        cor: goldBrand,
        titulo: isPt
          ? "1. Celebração do Contrato"
          : "1. Conclusion of the Contract",
        texto: isPt
          ? "Este contrato regula a divulgação e a intermediação das suas ofertas através da plataforma HelloCamp, estabelecendo os termos da colaboração entre ambas as partes. O acordo mantém-se válido até ao final do ano civil em curso, sendo automaticamente renovado por períodos sucessivos, salvo denúncia por qualquer uma das partes nos termos previstos contratualmente."
          : "This contract regulates the promotion and intermediation of your offers through the HelloCamp platform, establishing the terms of collaboration between both parties. The agreement remains valid until the end of the current calendar year and is automatically renewed for successive periods, unless terminated by either party under the contractual terms.",
      },
      {
        num: "2",
        cor: blueBrand,
        titulo: isPt ? "2. Divulgação das Ofertas" : "2. Promotion of Offers",
        texto: isPt
          ? "Após a celebração do contrato, a HelloCamp procede à recolha e organização das informações relativas às atividades disponibilizadas pelo parceiro, criando e publicando as respetivas páginas de oferta na plataforma. Paralelamente, promove os programas através dos seus canais digitais e poderá solicitar informações adicionais sempre que tal se revele necessário para garantir a qualidade e atualização dos conteúdos."
          : "After the contract is signed, HelloCamp collects and organizes the information regarding the activities provided by the partner, creating and publishing the respective offer pages on the platform. Concurrently, it promotes the programs through its digital channels and may request additional information whenever necessary to ensure content accuracy.",
      },
      {
        num: "3",
        cor: greenBrand,
        titulo: isPt
          ? "3. Reservas e Prestação de Contas"
          : "3. Bookings & Mandatory Reporting",
        texto: isPt
          ? "As reservas podem ser realizadas diretamente na plataforma HelloCamp (via Stripe), sob consulta por e-mail ou por redirecionamento para link externo do Parceiro. Nos casos de reservas finalizadas fora do checkout (e-mail ou link externo), o Parceiro compromete-se a manter sempre atualizado e validado no Portal de Parceiro (secção 'Link Externo & Leads') o estado efetivo de pagamento de todos os contactos encaminhados pela HelloCamp."
          : "Bookings may be made directly on HelloCamp (via Stripe), via email inquiry, or via external link redirection. Whenever bookings are finalized off-platform (email or external link), the Partner must keep the payment and registration status of all HelloCamp-referred leads permanently updated and validated in the Partner Portal ('External Link & Leads' page).",
      },
      {
        num: "4",
        cor: darkNavy,
        titulo: isPt
          ? "4. Pagamento da Comissão e Auditoria"
          : "4. Commission & Platform Audit",
        texto: isPt
          ? `A HelloCamp cobra uma comissão acordada de ${taxaExibida}% (IVA incluído) sobre cada reserva concretizada com origem na plataforma. Para salvaguarda da transparência contratual, a HelloCamp envia inquéritos de satisfação e verificação de frequência aos encarregados de educação e participantes encaminhados, reservando-se o direito de cobrar retroativamente comissões omitidas e acionar os meios judiciais competentes em caso de falsas declarações.`
          : `HelloCamp charges an agreed commission of ${taxaExibida}% (VAT included) on each completed booking originating from the platform. To ensure contractual transparency, HelloCamp sends satisfaction and attendance verification surveys directly to referred parents and participants, reserving the right to retroactively invoice omitted commissions and pursue legal action in case of false declarations.`,
      },
    ];

    pilares.forEach((p) => {
      const lines = doc.splitTextToSize(p.texto, contentW - 16);
      const boxH = Math.max(18, lines.length * 4.2 + 10);
      checkSpace(boxH + 4);

      doc.setFillColor(248, 250, 252);
      doc.setDrawColor(226, 232, 240);
      doc.roundedRect(margin, y, contentW, boxH, 1.5, 1.5, "FD");

      doc.setFillColor(...p.cor);
      doc.roundedRect(margin + 3, y + 3, 8, 8, 1, 1, "F");
      doc.setFont("helvetica", "bold");
      doc.setFontSize(9);
      doc.setTextColor(255, 255, 255);
      doc.text(p.num, margin + 7, y + 8.5, { align: "center" });

      doc.setFont("helvetica", "bold");
      doc.setFontSize(9.5);
      doc.setTextColor(...darkNavy);
      doc.text(p.titulo.toUpperCase(), margin + 14, y + 6.5);

      doc.setFont("helvetica", "normal");
      doc.setFontSize(8.3);
      doc.setTextColor(...slateText);
      doc.text(lines, margin + 14, y + 11.5);

      y += boxH + 3.5;
    });

    y += 3;

    // 3. PROGRAMAS ABRANGIDOS PELO CONTRATO
    if (camposParceiro.length > 0) {
      writeSectionHeader(
        isPt
          ? `Programas e Campos Abrangidos por Este Contrato (${camposParceiro.length})`
          : `Programs & Camps Covered by This Agreement (${camposParceiro.length})`,
        blueBrand
      );

      camposParceiro.forEach((c: any, idx: number) => {
        checkSpace(9);
        doc.setFillColor(240, 249, 255);
        doc.setDrawColor(191, 219, 254);
        doc.roundedRect(margin, y, contentW, 7.5, 1, 1, "FD");
        doc.setFont("helvetica", "bold");
        doc.setFontSize(8.3);
        doc.setTextColor(...darkNavy);
        const nomeProg = !isPt && c.nome_en ? c.nome_en : c.nome;
        doc.text(
          `${idx + 1}. ${nomeProg}  (${c.local || "Portugal"} • ${
            c.preco || 0
          }€ • ${c.taxa_comissao ?? taxaExibida}% ${
            isPt ? "Comissão" : "Commission"
          })`.substring(0, 108),
          margin + 3,
          y + 5
        );
        y += 9;
      });
      y += 3;
    }

    // 4. ACORDO GLOBAL DE PRESTAÇÃO DE SERVIÇOS (PARTES CONTRATANTES)
    writeSectionHeader(
      isPt
        ? "Acordo Global de Prestação de Serviços"
        : "Global Service Agreement"
    );

    writeParagraph(
      isPt
        ? 'Entre a HelloCamp Portugal, com website oficial em www.hellocamp.pt e contacto via info@hellocamp.pt, doravante designada por "Primeiro Outorgante"; e do outro lado:'
        : 'Between HelloCamp Portugal, with official website at www.hellocamp.pt and contact via info@hellocamp.pt, hereinafter referred to as the "First Party"; and on the other side:'
    );

    checkSpace(54);
    doc.setFillColor(248, 250, 252);
    doc.setDrawColor(203, 213, 225);
    doc.roundedRect(margin, y, contentW, 50, 1.5, 1.5, "FD");

    const dadosCampos = [
      [
        isPt
          ? "Nome da Empresa / Entidade (Faturação):"
          : "Company Name (Billing):",
        form.empresaNome || "—",
      ],
      [
        isPt ? "NIF / NIPC:" : "VAT / Tax ID Number:",
        `${form.nif || "—"}   |   ${
          isPt ? "Forma Jurídica:" : "Legal Form:"
        } ${form.formaJuridica || "—"}`,
      ],
      [
        isPt ? "Pessoa de Contacto:" : "Contact Person:",
        `${form.pessoaContacto || "—"}   |   ${
          isPt ? "Telefone:" : "Phone:"
        } ${form.telefone || "—"}`,
      ],
      [
        isPt ? "Morada Fiscal:" : "Billing Address:",
        `${form.morada || "—"}, ${form.codigoPostal || ""}`,
      ],
      [
        isPt ? "E-mail Comercial:" : "Commercial E-mail:",
        `${form.emailContacto || "—"}   |   ${
          isPt ? "E-mail Reservas:" : "Booking E-mail:"
        } ${form.emailReservas || "—"}`,
      ],
      [
        "Website:",
        `${form.website || "—"}   |   ${
          isPt ? "Responsável RGPD:" : "GDPR Officer:"
        } ${form.responsavelRGPD || "—"}`,
      ],
    ];

    let rowY = y + 6;
    dadosCampos.forEach(([label, val]) => {
      doc.setFont("helvetica", "bold");
      doc.setFontSize(8.2);
      doc.setTextColor(...slateMuted);
      doc.text(label, margin + 4, rowY);

      doc.setFont("helvetica", "bold");
      doc.setFontSize(8.6);
      doc.setTextColor(...darkNavy);
      doc.text(String(val).substring(0, 82), margin + 65, rowY);
      rowY += 7.5;
    });

    y += 54;

    writeParagraph(
      isPt
        ? '- doravante designado por "Parceiro" -'
        : '- hereinafter referred to as the "Partner" -',
      8.5,
      slateMuted,
      true
    );

    // Caixa Destacada de Objeto Global
    checkSpace(26);
    doc.setFillColor(240, 253, 244);
    doc.setDrawColor(187, 247, 208);
    doc.roundedRect(margin, y, contentW, 24, 1.5, 1.5, "FD");

    doc.setFont("helvetica", "bold");
    doc.setFontSize(9);
    doc.setTextColor(...darkNavy);
    doc.text(
      isPt
        ? "É celebrado o presente contrato de intermediação e divulgação comercial aplicável a:"
        : "This intermediation and commercial promotion contract applies to:",
      pageW / 2,
      y + 7,
      { align: "center" }
    );

    doc.setFont("helvetica", "bold");
    doc.setFontSize(11);
    doc.setTextColor(...greenBrand);
    doc.text(
      isPt
        ? `TODAS AS ATIVIDADES ORGANIZADAS POR ${(
            form.empresaNome || "PARCEIRO"
          ).toUpperCase()}`
        : `ALL ACTIVITIES ORGANIZED BY ${(
            form.empresaNome || "PARTNER"
          ).toUpperCase()}`,
      pageW / 2,
      y + 14,
      { align: "center" }
    );

    doc.setFont("helvetica", "normal");
    doc.setFontSize(8.2);
    doc.setTextColor(...slateText);
    doc.text(
      isPt
        ? `Taxa de Comissão Acordada: ${taxaExibida}% (IVA incluído) • Incidência: ${
            baseExibida === "apenas_programa"
              ? "Apenas Programa Base"
              : "Valor Total da Reserva"
          }`
        : `Agreed Commission Rate: ${taxaExibida}% (VAT included) • Base: ${
            baseExibida === "apenas_programa"
              ? "Base Program Only"
              : "Total Booking Value"
          }`,
      pageW / 2,
      y + 20,
      { align: "center" }
    );

    y += 30;

    // 5. CLÁUSULAS CONTRATUAIS INTEGRAIS (ARTIGOS 1.º AO 8.º)
    writeSectionHeader(
      isPt ? "Cláusulas Contratuais" : "Contractual Clauses"
    );

    writeSubTitle(isPt ? "Artigo 1.º – Comissão" : "Article 1 – Commission");
    writeParagraph(
      isPt
        ? `O Parceiro compromete-se a pagar à HelloCamp uma comissão de ${taxaExibida}% (IVA incluído) sobre cada reserva efetuada através da plataforma ou concretizada através de encaminhamento (lead/e-mail/link externo) gerado pela HelloCamp, cujos termos e incidência encontram-se definidos no presente contrato e seus anexos.`
        : `The Partner commits to paying HelloCamp a commission of ${taxaExibida}% (VAT included) on each booking made through the platform or completed via a referral (lead/email/external link) generated by HelloCamp, under the terms defined in this contract and its annexes.`
    );
    writeParagraph(
      isPt
        ? "A comissão é calculada sobre o valor efetivamente faturado pelo Parceiro ao cliente relativamente à atividade reservada, incluindo serviços adicionais contratados através da plataforma ou através de leads geradas."
        : "The commission is calculated on the amount actually paid by the client for the booked activity, including additional services contracted through the platform or referred leads."
    );
    writeParagraph(
      isPt
        ? "A comissão torna-se devida após a confirmação da reserva pelo Parceiro e a transmissão dos respetivos dados de reserva. O Parceiro deverá enviar ao cliente a confirmação da reserva e assegurar a prestação dos serviços contratados."
        : "The commission becomes due after the booking is confirmed by the Partner and the respective booking data is transmitted. The Partner must send the client the booking confirmation and ensure the provision of the contracted services."
    );
    writeParagraph(
      isPt
        ? "Caso uma reserva não possa ser realizada por motivos devidamente justificados, nomeadamente indisponibilidade da atividade ou não verificação das condições mínimas de realização, o Parceiro deverá informar a HelloCamp com a maior brevidade possível. Em caso de cancelamento por iniciativa do cliente ou desistência, aplicar-se-ão as condições previstas no Anexo 3 – Cancelamento de Reservas."
        : "If a booking cannot be fulfilled for justified reasons, the Partner must inform HelloCamp as soon as possible. In case of cancellation by the client, the conditions set out in Annex 3 – Booking Cancellation will apply."
    );

    writeSubTitle(
      isPt
        ? "Artigo 2.º – Condições de Pagamento"
        : "Article 2 – Payment Conditions"
    );
    writeParagraph(
      isPt
        ? "As comissões devidas à HelloCamp serão faturadas mensalmente ou deduzidas automaticamente via Stripe Connect de acordo com o modelo de pagamento acordado entre as partes. O Parceiro compromete-se a liquidar eventuais faturas emitidas pela HelloCamp dentro dos prazos nelas indicados. Os valores acordados incluem IVA ou outros impostos legalmente aplicáveis."
        : "Commissions due to HelloCamp will be invoiced monthly or automatically split via Stripe Connect according to the agreed payment model. The Partner commits to settling invoices within the stated deadlines. Agreed amounts include VAT or other applicable taxes."
    );

    writeSubTitle(
      isPt
        ? "Artigo 3.º – Obrigações do Parceiro"
        : "Article 3 – Partner Obligations"
    );
    writeParagraph(
      isPt
        ? "O Parceiro compromete-se a fornecer à HelloCamp todas as informações necessárias à divulgação das suas atividades, incluindo descrições, preços, disponibilidade, fotografias e demais conteúdos relevantes. O Parceiro garante que possui todos os direitos necessários sobre os conteúdos disponibilizados à HelloCamp, incluindo direitos de autor, direitos de imagem e demais autorizações legalmente exigidas."
        : "The Partner commits to providing HelloCamp with all necessary information to promote activities, including descriptions, prices, availability, photos, and relevant content. The Partner guarantees they hold all necessary rights for the provided content, including copyrights and image rights."
    );
    writeParagraph(
      isPt
        ? "A HelloCamp poderá utilizar os conteúdos fornecidos pelo Parceiro para efeitos de promoção, comercialização e divulgação das atividades na plataforma e nos seus canais de comunicação. Os preços divulgados na plataforma HelloCamp não poderão ser superiores aos preços praticados pelo Parceiro para reservas diretas da mesma atividade."
        : "HelloCamp may use the content provided by the Partner for promotion and marketing on the platform and communication channels. Prices advertised on HelloCamp must not exceed prices practiced by the Partner for direct bookings."
    );
    writeParagraph(
      isPt
        ? "O Parceiro compromete-se a informar imediatamente a HelloCamp de quaisquer alterações relativas às suas atividades, incluindo preços, disponibilidade, programas, links externos de inscrição ou condições de participação."
        : "The Partner commits to immediately informing HelloCamp of any changes regarding activities, prices, external registration links, or conditions."
    );

    writeSubTitle(
      isPt
        ? "Artigo 4.º – Duração e Renovação"
        : "Article 4 – Duration and Renewal"
    );
    writeParagraph(
      isPt
        ? "O presente contrato produz efeitos a partir da data da sua assinatura por ambas as partes e mantém-se válido até ao final do respetivo ano civil. O contrato será automaticamente renovado por períodos sucessivos de um ano, salvo denúncia por qualquer das partes comunicada por escrito com uma antecedência mínima de 30 dias relativamente ao termo do período contratual em curso."
        : "This contract is effective from the date of signature by both parties until the end of the calendar year. It automatically renews for successive one-year periods unless terminated in writing at least 30 days prior."
    );

    writeSubTitle(
      isPt
        ? "Artigo 5.º – Cláusula de Separabilidade"
        : "Article 5 – Severability Clause"
    );
    writeParagraph(
      isPt
        ? "A eventual invalidade, nulidade ou inaplicabilidade de qualquer disposição do presente contrato não prejudica a validade das restantes cláusulas, que permanecerão plenamente em vigor."
        : "The invalidity of any provision of this contract shall not affect the validity of the remaining clauses, which shall remain in full force."
    );

    writeSubTitle(
      isPt
        ? "Artigo 6.º – Limitação de Responsabilidade e Seguros"
        : "Article 6 – Limitation of Liability and Insurance"
    );
    writeParagraph(
      isPt
        ? "A HelloCamp atua exclusivamente como plataforma intermediária e motor de busca. A HelloCamp não assume qualquer responsabilidade civil, criminal ou contratual por eventuais acidentes, danos, incidentes ou disputas que ocorram durante a realização das atividades, envolvendo os participantes, monitores ou terceiros."
        : "HelloCamp acts exclusively as an intermediary booking platform. HelloCamp assumes no civil, criminal, or contractual liability for any accidents, damages, incidents, or disputes that may occur during the activities, involving participants, monitors, or third parties."
    );
    writeParagraph(
      isPt
        ? "O Parceiro é o único e exclusivo responsável pela prestação dos serviços e pela segurança dos participantes, garantindo que possui todos os seguros obrigatórios por lei (incluindo responsabilidade civil e acidentes pessoais), licenças, alvarás e verificação de registos criminais de monitores exigidos para o exercício da sua atividade."
        : "The Partner is solely and exclusively responsible for the provision of services and the safety of the participants, guaranteeing that they hold all legally mandatory insurance (including civil liability and personal accident), licenses, and staff criminal record checks required to carry out their activity."
    );

    writeSubTitle(
      isPt
        ? "Artigo 7.º – Validade da Assinatura e Convenção de Prova"
        : "Article 7 – Digital Signature and Evidence Agreement"
    );
    writeParagraph(
      isPt
        ? "As partes reconhecem expressamente a validade e a força vinculativa da aceitação do presente contrato através de meios eletrónicos (designadamente a aposição do nome do representante legal e seleção da caixa de aceitação no portal web da HelloCamp). Ao abrigo da liberdade de estipulação probatória, as partes convencionam que os registos informáticos recolhidos pela HelloCamp (incluindo o endereço IP, dados de sessão, nome digitado e timestamp) constituem meio de prova plenamente válido e suficiente, renunciando o Parceiro a invocar a nulidade com fundamento na ausência de assinatura autógrafa."
        : "The parties expressly acknowledge the validity and binding force of the acceptance of this contract through electronic means (namely by typing the legal representative's name and checking the acceptance box on the web portal). Under the freedom of probatory stipulation, the parties agree that computer records collected by HelloCamp (including IP address, session data, typed name, and timestamp) constitute fully valid and sufficient evidence."
    );

    writeSubTitle(
      isPt
        ? "Artigo 8.º – Prestação de Contas, Validação de Reservas Externas e Auditoria"
        : "Article 8 – Accountability, External Booking Validation & Platform Audit"
    );
    writeParagraph(
      isPt
        ? "1. Sempre que um potencial cliente ou participante seja encaminhado pela HelloCamp para canais externos do Parceiro (nomeadamente através da opção de Link Externo ou Reserva Sob Consulta por E-mail), o Parceiro compromete-se, sob vínculo contratual e dever de boa-fé, a manter permanentemente atualizada e validada a informação relativa às inscrições concretizadas na página dedicada do seu Portal de Parceiro ('Link Externo & Leads' em www.hellocamp.pt), indicando com rigor quais os contactos encaminhados que efetuaram o pagamento e respetivos valores."
        : "1. Whenever a prospective client or participant is referred by HelloCamp to the Partner's external channels (namely via External Link Redirection or Email Inquiry), the Partner is contractually bound to keep registration and payment records permanently updated and validated on the dedicated 'External Link & Leads' page of their Partner Portal at www.hellocamp.pt, accurately reporting which referred leads completed payment and their respective amounts."
    );
    writeParagraph(
      isPt
        ? "2. A HelloCamp envia automaticamente formulários de satisfação e confirmação de presença aos encarregados de educação e participantes encaminhados pela plataforma após o início ou término dos programas, de modo a auditar e cruzar a efetiva participação e qualidade do serviço. A omissão deliberada de inscrições pagas ou a prestação de informações falsas no Portal de Parceiro constitui incumprimento contratual grave, conferindo à HelloCamp o direito de faturar retroativamente todas as comissões devidas, suspender imediatamente a conta do Parceiro e instaurar os competentes processos judiciais."
        : "2. HelloCamp automatically sends satisfaction and attendance verification surveys directly to referred parents and participants during or after programs to cross-verify actual attendance and service quality. Deliberate omission of paid registrations or submission of false declarations in the Partner Portal constitutes a material breach of contract, entitling HelloCamp to retroactively invoice all owed commissions, immediately suspend the Partner's account, and initiate appropriate legal proceedings."
    );

    y += 3;

    // 6. ANEXOS 1, 2, 3 E 4 COMPLETOS
    writeSectionHeader(
      isPt
        ? "Anexos Operacionais e Financeiros"
        : "Operational and Financial Annexes"
    );

    writeSubTitle(
      isPt
        ? "Anexo 1 – Procedimento de Reserva e Operação"
        : "Annex 1 – Booking Procedure & Integration"
    );
    const textoAnexo1 =
      form.modalidadeReserva === "direta"
        ? isPt
          ? "OPÇÃO SELECIONADA: [X] Reserva Direta no Checkout (Recomendado)\nAs reservas efetuadas através da plataforma HelloCamp serão registadas diretamente no painel do Parceiro. Nesta modalidade, a HelloCamp terá direito à comissão acordada sobre cada reserva concluída. O formulário de reserva recolhe todas as informações médicas e logísticas necessárias para a correta gestão das inscrições."
          : "SELECTED OPTION: [X] Direct Booking with Automatic Payment (Recommended)\nBookings made through HelloCamp will be registered directly in the Partner's dashboard. HelloCamp is entitled to the agreed commission on each completed booking."
        : form.modalidadeReserva === "email"
        ? isPt
          ? "OPÇÃO SELECIONADA: [X] Comunicação por E-mail (Reserva Sob Consulta)\nA HelloCamp enviará ao Parceiro, por correio eletrónico, todas as informações necessárias para a gestão da reserva, incluindo os dados do participante e do encarregado de educação. O Parceiro dispõe de 2 (dois) dias úteis para comunicar à HelloCamp a rejeição de uma reserva por motivo devidamente justificado. Na ausência de resposta dentro deste prazo, a reserva considerar-se-á aceite, devendo o Parceiro manter o estado de pagamento atualizado e validado no Portal de Parceiro (secção 'Link Externo & Leads'), sujeito a auditoria cruzada junto dos participantes nos termos do Artigo 8.º."
          : "SELECTED OPTION: [X] Email Communication (Booking Upon Request)\nHelloCamp will send the Partner an email with all necessary booking details. The Partner has 2 business days to reject a booking. Without a response, it is considered accepted, and the Partner must keep payment status updated and validated in the Partner Portal ('External Link & Leads'), subject to cross-verification surveys under Article 8."
        : isPt
        ? `OPÇÃO SELECIONADA: [X] Formulário ou Link Externo (${
            form.linkExternoReserva || "URL"
          })\nO tráfego gerado pela HelloCamp é redirecionado para o link externo definido pelo Parceiro. Antes de reencaminhar o cliente, a HelloCamp regista a intenção de reserva (Lead: Nome, Email, Telefone e Programa) no painel do Parceiro e envia os dados para o Parceiro. Nos termos do Artigo 8.º, o Parceiro obriga-se a prestar contas e a manter sempre validada e atualizada na página 'Link Externo & Leads' do Portal de Parceiro a confirmação de pagamento de cada cliente encaminhado, estando sujeito a auditoria através dos formulários de satisfação enviados pela HelloCamp aos pais/participantes e às respetivas consequências judiciais em caso de falsas declarações.`
        : `SELECTED OPTION: [X] External Form or Link (${
            form.linkExternoReserva || "URL"
          })\nTraffic generated by HelloCamp is redirected to the Partner's external link. Before redirecting, HelloCamp logs the lead details in the Partner Portal. Under Article 8, the Partner is contractually bound to keep payment confirmation permanently updated and validated on the 'External Link & Leads' page of their Partner Portal, subject to cross-verification via HelloCamp satisfaction surveys sent to parents/participants and legal action in case of false reporting.`;

    writeParagraph(textoAnexo1, 8.6, darkNavy);

    if (form.modalidadeReserva !== "link_externo") {
      writeSubTitle(
        isPt
          ? "Anexo 2 – Pagamento e Comissão (Stripe Connect)"
          : "Annex 2 – Payment and Commission Split"
      );
      const textoAnexo2 =
        form.tipoPagamento === "sinal_30"
          ? isPt
            ? "OPÇÃO SELECIONADA: [X] Sinal de 30% Agora + 70% 1 Semana Antes\nO Parceiro autoriza a HelloCamp a processar os pagamentos através da plataforma segura Stripe Connect. O encarregado de educação paga 30% no ato da inscrição e liquida os restantes 70% até 7 dias antes do início do programa."
            : "SELECTED OPTION: [X] 30% Deposit Now + 70% One Week Before\nThe Partner authorizes HelloCamp to process payments via Stripe Connect. The client pays a 30% deposit upon booking and settles the remaining 70% up to 7 days before the camp starts."
          : form.tipoPagamento === "50_sinal"
          ? isPt
            ? "OPÇÃO SELECIONADA: [X] Sinal de 50% Agora + 50% 1 Semana Antes\nO Parceiro autoriza a HelloCamp a processar os pagamentos através da plataforma segura Stripe Connect. O encarregado de educação paga 50% no ato da inscrição e liquida os restantes 50% até 7 dias antes do início do programa."
            : "SELECTED OPTION: [X] 50% Deposit Now + 50% One Week Before\nThe Partner authorizes HelloCamp to process payments via Stripe Connect. The client pays a 50% deposit upon booking and settles the remaining 50% up to 7 days before the camp starts."
          : isPt
          ? "OPÇÃO SELECIONADA: [X] 100% Pago no Ato da Reserva (Pagamento Imediato)\nO Parceiro autoriza a HelloCamp a processar os pagamentos através da plataforma segura Stripe Connect. O cliente liquida a totalidade do valor do programa no checkout para assegurar a vaga de imediato."
          : "SELECTED OPTION: [X] 100% Paid at Booking (Immediate Payment)\nThe Partner authorizes HelloCamp to process payments via Stripe Connect. The client pays the full program amount immediately to secure the spot.";

      writeParagraph(textoAnexo2, 8.6, darkNavy);

      writeSubTitle(
        isPt
          ? "Anexo 3 – Política de Cancelamento e Reembolso"
          : "Annex 3 – Cancellation and Refund Policy"
      );
      const textoAnexo3 = isPt
        ? `OPÇÃO SELECIONADA: [X] ${form.politicaCancelamento}\nA opção selecionada ditará as regras de reembolso para os pais na plataforma. A comissão devida à HelloCamp será sempre ajustada proporcionalmente ao montante que o Parceiro retiver do cliente em caso de desistência.`
        : `SELECTED OPTION: [X] ${form.politicaCancelamento}\nThe selected option sets refund rules for parents. HelloCamp's commission adjusts proportionally to the amount retained.`;

      writeParagraph(textoAnexo3, 8.6, darkNavy);
    }

    writeSubTitle(
      isPt
        ? "Anexo 4 – Acordos Extraordinários"
        : "Annex 4 – Extraordinary Agreements"
    );
    writeParagraph(
      form.acordosComplementares
        ? form.acordosComplementares
        : isPt
        ? "Sem cláusulas de exceção adicionais (aplicam-se integralmente as condições padrão deste contrato global)."
        : "No extraordinary exception clauses (standard global contract terms apply in full).",
      8.6,
      slateText
    );

    y += 4;

    // 7. BLOCO DE ASSINATURAS FINAIS
    checkSpace(48);
    doc.setFillColor(240, 253, 244);
    doc.setDrawColor(22, 163, 74);
    doc.setLineWidth(0.6);
    doc.roundedRect(margin, y, contentW, 42, 2, 2, "FD");

    doc.setFont("helvetica", "bold");
    doc.setFontSize(8.5);
    doc.setTextColor(...blueBrand);
    doc.text(
      isPt
        ? "PELA PRIMEIRA OUTORGANTE (HELLOCAMP):"
        : "FOR THE FIRST PARTY (HELLOCAMP):",
      margin + 5,
      y + 7
    );

    doc.setFont("times", "italic");
    doc.setFontSize(13);
    doc.setTextColor(...darkNavy);
    doc.text("Administração HelloCamp Portugal", margin + 5, y + 15);
    doc.setDrawColor(148, 163, 184);
    doc.line(margin + 5, y + 17, margin + 80, y + 17);

    doc.setFont("helvetica", "normal");
    doc.setFontSize(7.5);
    doc.setTextColor(...slateMuted);
    doc.text(
      isPt
        ? "Cargo: Direção Executiva & Parcerias B2B"
        : "Role: Executive Board & B2B Partnerships",
      margin + 5,
      y + 22
    );
    doc.text(
      isPt
        ? `Data: ${new Date(dataIso).toLocaleDateString(
            "pt-PT"
          )} • Validado pela Sede`
        : `Date: ${new Date(dataIso).toLocaleDateString(
            "en-GB"
          )} • Validated by HQ`,
      margin + 5,
      y + 27
    );

    doc.setFont("helvetica", "bold");
    doc.setFontSize(8.5);
    doc.setTextColor(...greenBrand);
    doc.text(
      isPt
        ? "PELA SEGUNDA OUTORGANTE (O PARCEIRO):"
        : "FOR THE SECOND PARTY (THE PARTNER):",
      margin + 95,
      y + 7
    );

    doc.setFont("times", "italic");
    doc.setFontSize(13);
    doc.setTextColor(...darkNavy);
    doc.text(
      `${
        form.assinaturaNome || form.pessoaContacto || "Assinado Digitalmente"
      }`.substring(0, 34),
      margin + 95,
      y + 15
    );
    doc.line(margin + 95, y + 17, pageW - margin - 5, y + 17);

    doc.setFont("helvetica", "normal");
    doc.setFontSize(7.5);
    doc.setTextColor(...slateMuted);
    doc.text(
      isPt
        ? `Cargo Legal: ${form.assinaturaCargo || "Representante Legal"}`
        : `Legal Role: ${form.assinaturaCargo || "Legal Representative"}`,
      margin + 95,
      y + 22
    );
    doc.text(
      isPt
        ? `Data/Hora: ${new Date(dataIso).toLocaleString("pt-PT")} • IP: ${ipParaRegisto}`
        : `Timestamp: ${new Date(dataIso).toLocaleString("en-GB")} • IP: ${ipParaRegisto}`,
      margin + 95,
      y + 27
    );

    doc.setFont("helvetica", "bold");
    doc.setFontSize(7.2);
    doc.setTextColor(...greenBrand);
    doc.text(
      isPt
        ? "✓ Declaro ter lido e aceite os termos do Contrato Global, Artigo 7.º e Artigo 8.º (Prestação de Contas)."
        : "✓ I declare that I have read and accepted the Global Agreement, Article 7, and Article 8 (Accountability).",
      margin + 5,
      y + 36
    );

    const totalPages = (doc as any).internal.getNumberOfPages();
    for (let p = 1; p <= totalPages; p++) {
      doc.setPage(p);
      doc.setFont("helvetica", "normal");
      doc.setFontSize(7.5);
      doc.setTextColor(148, 163, 184);
      doc.text(
        `HelloCamp Portugal • www.hellocamp.pt • ${
          isPt ? "Contrato Global de Parceria" : "Global Partnership Agreement"
        } • ${isPt ? "Página" : "Page"} ${p} / ${totalPages}`,
        pageW / 2,
        pageH - 8,
        { align: "center" }
      );
    }

    return doc;
  };

  const handleDownloadPdf = () => {
    if (contratoCustomUrl) {
      window.open(contratoCustomUrl, "_blank", "noopener,noreferrer");
      return;
    }

    setDownloadingPdf(true);
    try {
      const doc = gerarDocumentoPDF(
        form.ipAssinatura || "Registado no Servidor",
        form.dataSubmissao || new Date().toISOString()
      );
      doc.save(
        `Contrato_Global_HelloCamp_${(form.empresaNome || "Parceiro").replace(
          /\s+/g,
          "_"
        )}.pdf`
      );
    } catch (err) {
      console.error("Erro ao gerar PDF:", err);
      alert(isEn ? "Error generating PDF." : "Erro ao gerar o PDF.");
    }
    setDownloadingPdf(false);
  };

  const handleSubmeterContratoGlobal = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!form.modalidadeReserva) {
      alert(
        isEn
          ? "Please select a booking modality in Annex 1."
          : "Por favor, selecione a modalidade de reserva no Anexo 1."
      );
      return;
    }
    if (
      form.modalidadeReserva === "link_externo" &&
      !form.linkExternoReserva.trim()
    ) {
      alert(
        isEn
          ? "Please provide the external booking URL in Annex 1."
          : "Por favor, insira o link externo do formulário no Anexo 1."
      );
      return;
    }
    if (
      !form.assinaturaNome.trim() ||
      !form.assinaturaCargo.trim() ||
      !form.concordaTermos
    ) {
      alert(
        isEn
          ? "Please complete the digital signature and accept the terms at the end of the contract."
          : "Por favor, preencha o nome, cargo e confirme a aceitação dos termos no final do contrato."
      );
      return;
    }

    setSaving(true);

    try {
      let userIP = form.ipAssinatura || "Registado no Servidor";
      try {
        const ipRes = await fetch("https://api.ipify.org?format=json");
        if (ipRes.ok) {
          const ipJson = await ipRes.json();
          if (ipJson.ip) userIP = ipJson.ip;
        }
      } catch {}

      const agoraIso = new Date().toISOString();

      const doc = gerarDocumentoPDF(userIP, agoraIso);
      const pdfBlob = doc.output("blob");
      const pdfFile = new File(
        [pdfBlob],
        `contrato_global_${perfil.id}.pdf`,
        { type: "application/pdf" }
      );

      const novoContratoDados = {
        ...perfil?.contrato_dados,
        ...form,
        tipoContrato: "padrao_hellocamp",
        contratoCustomUrl: null,
        nomeEmpresa: form.empresaNome,
        tipo_pagamento: form.tipoPagamento,
        politica_cancelamento: form.politicaCancelamento,
        taxaComissao: perfil?.taxa_comissao ?? 12,
        baseComissao: perfil?.base_comissao || "total",
        dataSubmissao: agoraIso,
        ipAssinatura: userIP,
      };

      const formData = new FormData();
      formData.append("id", perfil.id);
      formData.append("email", perfil.email || form.emailContacto);
      formData.append("emailAcesso", perfil.email || form.emailContacto);
      formData.append("lang", contractLang);
      formData.append("contratoDados", JSON.stringify(novoContratoDados));
      formData.append("pdf", pdfFile);

      const res = await fetch("/api/contratos/assinar", {
        method: "POST",
        headers: await authHeaders(),
        body: formData,
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Erro ao submeter contrato.");

      setForm((prev) => ({
        ...prev,
        dataSubmissao: agoraIso,
        ipAssinatura: userIP,
      }));
      setPerfil((prev: any) => ({
        ...prev,
        status_contrato: "Pendente de Revisão",
        contrato_dados: novoContratoDados,
        modalidade_reserva: form.modalidadeReserva,
      }));
      if (data.url) setPdfExistenteUrl(data.url);
      setContratoCustomUrl(null);
      setModoEdicao(false);

      alert(
        isEn
          ? "Contract signed and submitted for HelloCamp review. You will be notified once approved."
          : "Contrato assinado e submetido para revisão da HelloCamp. Será avisado quando for aprovado."
      );
    } catch (err: any) {
      alert(err.message);
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#F8FAFC] font-black text-slate-400 uppercase tracking-widest text-xs">
        {isEn
          ? "Loading Global Partnership Contract..."
          : "A Carregar Contrato Global de Parceria..."}
      </div>
    );
  }

  const taxaExibida =
    perfil?.taxa_comissao !== null && perfil?.taxa_comissao !== undefined
      ? perfil.taxa_comissao
      : 12;
  const baseExibida = perfil?.base_comissao || "total";
  const listaFormas = isEn ? FORMAS_JURIDICAS_EN : FORMAS_JURIDICAS_PT;

  const inputContractClass = `w-full border-b-2 ${
    modoEdicao
      ? "border-slate-300 bg-white px-3 py-2 rounded-md focus:border-[#0E3A68]"
      : "border-slate-300 bg-transparent py-1.5 text-slate-900 font-bold"
  } outline-none transition-colors text-sm`;

  return (
    <div className="font-sans text-slate-900">
      <div className="max-w-4xl mx-auto">
        {/* ESTADO DO CONTRATO — passos claros */}
        <section aria-label={isEn ? "Contract status" : "Estado do contrato"} className="mb-6 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="m-0 text-base font-bold text-slate-900">{isEn ? "Contract status" : "Estado do contrato"}</h2>
            <span className={`rounded-full px-3 py-1 text-xs font-semibold ${perfil?.status_contrato === "Aprovado" ? "bg-green-100 text-green-800" : perfil?.contrato_dados?.assinaturaNome || contratoCustomUrl ? "bg-amber-100 text-amber-800" : "bg-slate-100 text-slate-600"}`}>
              {perfil?.status_contrato === "Aprovado" ? (isEn ? "Approved — camps can go live" : "Aprovado — campos podem ficar online") : perfil?.contrato_dados?.assinaturaNome || contratoCustomUrl ? (isEn ? "Submitted — under HelloCamp review" : "Submetido — em revisão pela HelloCamp") : (isEn ? "Not signed yet" : "Ainda não assinado")}
            </span>
          </div>
          <ol className="mt-4 grid gap-2 text-sm text-slate-600 sm:grid-cols-3">
            {[isEn ? "Fill in and sign below" : "Preencha e assine abaixo", isEn ? "HelloCamp reviews" : "A HelloCamp revê", isEn ? "Approved: camps go live" : "Aprovado: campos online"].map((t, i) => (
              <li key={i} className="flex items-center gap-2.5"><span aria-hidden="true" className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-blue-50 text-xs font-bold text-blue-700">{i + 1}</span>{t}</li>
            ))}
          </ol>
        </section>

        {/* BARRA DE TOPO E CONTROLOS DO PARCEIRO */}
        <div className="bg-white p-4 sm:p-5 rounded-2xl border border-slate-200 shadow-sm mb-6 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <Link
              href={`/${lang}/admin/dashboard`}
              className="bg-slate-100 hover:bg-slate-200 text-slate-800 font-black uppercase tracking-widest text-[11px] px-4 py-2.5 rounded-xl no-underline transition-colors"
            >
              ← {isEn ? "Dashboard" : "Painel"}
            </Link>

            <div className="flex bg-slate-100 p-1 rounded-xl border border-slate-200">
              <button
                type="button"
                onClick={() => setContractLang("pt")}
                className={`px-3 py-1.5 text-xs font-black rounded-lg cursor-pointer border-0 transition-colors ${
                  !isEn
                    ? "bg-[#0E3A68] text-white"
                    : "bg-transparent text-slate-600"
                }`}
              >
                 PT
              </button>
              <button
                type="button"
                onClick={() => setContractLang("en")}
                className={`px-3 py-1.5 text-xs font-black rounded-lg cursor-pointer border-0 transition-colors ${
                  isEn
                    ? "bg-[#0E3A68] text-white"
                    : "bg-transparent text-slate-600"
                }`}
              >
                 EN
              </button>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={() => setMostrarPainelCustom(!mostrarPainelCustom)}
              className="bg-amber-50 hover:bg-amber-100 text-amber-900 border border-amber-300 font-black uppercase tracking-widest text-[11px] px-4 py-3 rounded-xl cursor-pointer transition-colors"
            >
               {isEn ? "Custom Partner PDF" : "Contrato Próprio (PDF)"}
            </button>

            {!contratoCustomUrl && (
              <button
                type="button"
                onClick={() => setModoEdicao(!modoEdicao)}
                className="bg-slate-800 hover:bg-slate-900 text-white font-black uppercase tracking-widest text-[11px] px-4 py-3 rounded-xl cursor-pointer transition-colors"
              >
                {" "}
                {modoEdicao
                  ? isEn
                    ? "View Mode"
                    : "Modo Leitura"
                  : isEn
                  ? "Edit Details"
                  : "Editar Dados"}
              </button>
            )}

            {pdfExistenteUrl && (
              <a
                href={pdfExistenteUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="bg-[#0E3A68] hover:bg-[#0b2b4d] text-white font-black uppercase tracking-widest text-[11px] px-4 py-3 rounded-xl no-underline shadow-sm transition-colors"
              >
                 {isEn ? "Archived PDF" : "PDF Arquivado"}
              </a>
            )}

            <button
              type="button"
              onClick={handleDownloadPdf}
              disabled={downloadingPdf}
              className="bg-[#167524] hover:bg-[#115a1b] text-white font-black uppercase tracking-widest text-[11px] px-5 py-3 rounded-xl cursor-pointer shadow-sm transition-colors"
            >
              {" "}
              {downloadingPdf
                ? "..."
                : isEn
                ? "Download Official PDF"
                : "Descarregar Contrato PDF"}
            </button>
          </div>
        </div>

        {/* PAINEL DE GESTÃO DE CONTRATO PRÓPRIO DO PARCEIRO */}
        {mostrarPainelCustom && (
          <div className="bg-amber-50 border-2 border-amber-300 rounded-2xl p-6 mb-6 space-y-4 shadow-md">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-black uppercase tracking-wider text-amber-950 m-0">
                {" "}
                {isEn
                  ? "Use Partner's Custom Contract (PDF)"
                  : "Associar Contrato Próprio do Parceiro (PDF)"}
              </h3>
              {contratoCustomUrl && (
                <button
                  type="button"
                  onClick={handleRemoverContratoCustom}
                  disabled={uploadingCustomPdf}
                  className="bg-rose-600 hover:bg-rose-700 text-white text-[10px] font-black uppercase tracking-widest px-3 py-1.5 rounded-lg cursor-pointer border-0"
                >
                  {isEn
                    ? "Revert to Standard Template"
                    : "Voltar ao Modelo Padrão HelloCamp"}
                </button>
              )}
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="bg-white p-4 rounded-xl border border-amber-200">
                <label className="block text-[10px] font-black uppercase tracking-widest text-slate-600 mb-2">
                  {isEn
                    ? "Option A: Direct PDF Link (URL)"
                    : "Opção A: Colar Link Direto do PDF (URL)"}
                </label>
                <div className="flex gap-2">
                  <input
                    type="url"
                    value={customUrlInput}
                    onChange={(e) => setCustomUrlInput(e.target.value)}
                    placeholder="https://..."
                    className="w-full border border-slate-300 rounded-lg px-3 py-2 text-xs font-bold outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => handleGuardarContratoCustom(customUrlInput)}
                    disabled={uploadingCustomPdf}
                    className="bg-[#0E3A68] text-white text-[10px] font-black uppercase tracking-widest px-4 py-2 rounded-lg cursor-pointer border-0 shrink-0"
                  >
                    {isEn ? "Save" : "Guardar"}
                  </button>
                </div>
              </div>

              <div className="bg-white p-4 rounded-xl border border-amber-200">
                <label className="block text-[10px] font-black uppercase tracking-widest text-slate-600 mb-2">
                  {isEn
                    ? "Option B: Upload PDF File from Computer"
                    : "Opção B: Carregar Ficheiro PDF do Computador"}
                </label>
                <input
                  type="file"
                  accept="application/pdf"
                  onChange={handleUploadFicheiroCustom}
                  disabled={uploadingCustomPdf}
                  className="w-full text-xs font-bold text-slate-600 cursor-pointer"
                />
              </div>
            </div>
          </div>
        )}

        {/* SE TIVER CONTRATO CUSTOMIZADO ATIVO, MOSTRA O VISUALIZADOR DO PDF */}
        {contratoCustomUrl ? (
          <div className="bg-white shadow-xl border border-slate-200 p-6 sm:p-10 rounded-3xl space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 pb-5">
              <div>
                <span className="bg-emerald-100 text-emerald-800 text-[10px] font-black uppercase tracking-widest px-3 py-1 rounded-full">
                  ✓{" "}
                  {isEn
                    ? "Active Custom Partner Agreement"
                    : "Contrato Próprio do Parceiro Ativo"}
                </span>
                <h2 className="text-xl font-black text-slate-900 mt-2 mb-0">
                  {form.empresaNome || "Parceiro"} —{" "}
                  {isEn
                    ? "Signed Contract Document"
                    : "Documento Contratual Arquivado"}
                </h2>
              </div>
              <a
                href={contratoCustomUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="bg-[#0E3A68] text-white font-black uppercase tracking-widest text-xs px-5 py-3 rounded-xl no-underline"
              >
                ↗{" "}
                {isEn ? "Open PDF in New Tab" : "Abrir PDF num Novo Separador"}
              </a>
            </div>
            <iframe
              src={contratoCustomUrl}
              className="w-full h-[780px] rounded-2xl border border-slate-200"
              title="Contrato do Parceiro"
            />
          </div>
        ) : (
          /* ===================================================================== */
          /* DOCUMENTO INTEGRAL DO CONTRATO (COM TODAS AS CLÁUSULAS E ANEXOS)      */
          /* ===================================================================== */
          <form
            onSubmit={handleSubmeterContratoGlobal}
            className="bg-white shadow-xl border border-slate-200 p-6 sm:p-10 md:p-16 text-slate-900 leading-relaxed rounded-3xl font-serif"
          >
            {/* CABEÇALHO DO CONTRATO */}
            <div className="text-center mb-12 md:mb-16">
              <div className="text-3xl md:text-4xl font-black tracking-tighter mb-4 font-sans">
                <span className="text-[#0E3A68]">Hello</span>
                <span className="text-[#EBA914]">Camp</span>
              </div>
              <h2 className="text-xl md:text-2xl font-bold uppercase mb-2 tracking-widest border-b-2 border-slate-900 inline-block pb-2">
                {isEn
                  ? "Global Intermediation Contract"
                  : "Contrato Global de Intermediação"}
              </h2>
              <p className="text-sm md:text-base italic text-slate-600 mt-3">
                {isEn
                  ? "A single agreement covering all your current and future activities on HelloCamp."
                  : "Um único acordo que abrange todas as suas atividades presentes e futuras na plataforma HelloCamp."}
              </p>
            </div>

            {/* OS 4 PILARES DO ENQUADRAMENTO */}
            <div className="space-y-8 md:space-y-10 mb-12 font-sans">
              <div className="flex flex-col sm:flex-row gap-4 sm:gap-6 items-start">
                <div className="w-12 h-12 sm:w-14 sm:h-14 bg-amber-50 border border-amber-200 rounded-2xl flex items-center justify-center text-xl sm:text-2xl flex-shrink-0 shadow-sm"><NotebookPen className="inline-block h-5 w-5 shrink-0" aria-hidden="true" /></div>
                <div>
                  <h3 className="text-base sm:text-lg font-black uppercase text-slate-900 mb-1.5 m-0">
                    {isEn
                      ? "1. Conclusion of the Contract"
                      : "1. Celebração do Contrato"}
                  </h3>
                  <p className="text-sm text-slate-600 text-justify leading-relaxed m-0">
                    {isEn
                      ? "This contract regulates the promotion and intermediation of your offers through the HelloCamp platform, establishing the terms of collaboration between both parties. The agreement remains valid until the end of the current calendar year and is automatically renewed for successive periods, unless terminated by either party under the contractual terms."
                      : "Este contrato regula a divulgação e a intermediação das suas ofertas através da plataforma HelloCamp, estabelecendo os termos da colaboração entre ambas as partes. O acordo mantém-se válido até ao final do ano civil em curso, sendo automaticamente renovado por períodos sucessivos, salvo denúncia por qualquer uma das partes nos termos previstos contratualmente."}
                  </p>
                </div>
              </div>

              <div className="flex flex-col sm:flex-row gap-4 sm:gap-6 items-start">
                <div className="w-12 h-12 sm:w-14 sm:h-14 bg-blue-50 border border-blue-200 rounded-2xl flex items-center justify-center text-xl sm:text-2xl flex-shrink-0 shadow-sm"><Palmtree className="inline-block h-5 w-5 shrink-0" aria-hidden="true" /></div>
                <div>
                  <h3 className="text-base sm:text-lg font-black uppercase text-slate-900 mb-1.5 m-0">
                    {isEn ? "2. Promotion of Offers" : "2. Divulgação das Ofertas"}
                  </h3>
                  <p className="text-sm text-slate-600 text-justify leading-relaxed m-0">
                    {isEn
                      ? "After the contract is signed, HelloCamp collects and organizes the information regarding the activities provided by the partner, creating and publishing the respective offer pages on the platform. Concurrently, it promotes the programs through its digital channels and may request additional information whenever necessary to ensure the quality and currency of the content. Publication of offers will only occur after compliance with the applicable contractual conditions and validation of all necessary information."
                      : "Após a celebração do contrato, a HelloCamp procede à recolha e organização das informações relativas às atividades disponibilizadas pelo parceiro, criando e publicando as respetivas páginas de oferta na plataforma. Paralelamente, promove os programas através dos seus canais digitais e poderá solicitar informações adicionais sempre que tal se revele necessário para garantir a qualidade e atualização dos conteúdos. A publicação das ofertas apenas ocorrerá após o cumprimento das condições contratuais aplicáveis e da validação de toda a informação necessária."}
                  </p>
                </div>
              </div>

              <div className="flex flex-col sm:flex-row gap-4 sm:gap-6 items-start">
                <div className="w-12 h-12 sm:w-14 sm:h-14 bg-emerald-50 border border-emerald-200 rounded-2xl flex items-center justify-center text-xl sm:text-2xl flex-shrink-0 shadow-sm"><Laptop className="inline-block h-5 w-5 shrink-0" aria-hidden="true" /></div>
                <div>
                  <h3 className="text-base sm:text-lg font-black uppercase text-slate-900 mb-1.5 m-0">
                    {isEn
                      ? "3. Bookings & Mandatory Accountability"
                      : "3. Reservas e Prestação de Contas"}
                  </h3>
                  <p className="text-sm text-slate-600 text-justify leading-relaxed m-0">
                    {isEn
                      ? "Bookings may be completed directly on HelloCamp (via Stripe), via email inquiry, or via external link redirection. Whenever referrals or bookings are finalized outside the platform checkout (via email or external link), the Partner must keep the registration and payment status permanently updated and validated in the Partner Portal ('External Link & Leads' page)."
                      : "As reservas das atividades podem ser efetuadas diretamente na plataforma HelloCamp (via Stripe), sob consulta por e-mail ou por redirecionamento para link externo. Nos casos de contactos encaminhados para fora do checkout (e-mail ou link externo), o Parceiro compromete-se a prestar contas e a manter sempre atualizada e validada no Portal de Parceiro (página 'Link Externo & Leads') a confirmação de pagamento de cada participante."}
                  </p>
                </div>
              </div>

              <div className="flex flex-col sm:flex-row gap-4 sm:gap-6 items-start">
                <div className="w-12 h-12 sm:w-14 sm:h-14 bg-slate-900 text-white border border-slate-700 rounded-2xl flex items-center justify-center text-xl sm:text-2xl flex-shrink-0 shadow-sm font-black">
                  €
                </div>
                <div>
                  <h3 className="text-base sm:text-lg font-black uppercase text-slate-900 mb-1.5 m-0">
                    {isEn
                      ? "4. Commission & Platform Audit"
                      : "4. Pagamento da Comissão e Auditoria"}
                  </h3>
                  <p className="text-sm text-slate-600 text-justify leading-relaxed m-0">
                    {isEn
                      ? `HelloCamp charges an agreed commission of ${taxaExibida}% (VAT included) on each completed booking originating from the platform. HelloCamp cross-verifies attendance through satisfaction surveys sent directly to referred parents and participants, reserving the right to retroactively invoice omitted commissions and take legal action in case of false declarations.`
                      : `A HelloCamp cobra uma comissão acordada de ${taxaExibida}% (IVA incluído) sobre cada reserva concluída com origem na plataforma. A HelloCamp audita a participação efetiva através de formulários de satisfação enviados diretamente aos pais e participantes encaminhados, reservando-se o direito de faturar retroativamente comissões omitidas e acionar os meios judiciais competentes em caso de falsas declarações.`}
                  </p>
                </div>
              </div>
            </div>

            {/* LISTA DE PROGRAMAS ABRANGIDOS */}
            {camposParceiro.length > 0 && (
              <div className="bg-blue-50/70 border border-blue-200 rounded-2xl p-5 md:p-6 mb-10 font-sans">
                <h3 className="text-xs sm:text-sm font-black uppercase tracking-widest text-[#0E3A68] mt-0 mb-3">
                  {" "}
                  {isEn
                    ? `Programs & Camps Covered by This Agreement (${totalCampos})`
                    : `Programas e Campos Abrangidos por Este Contrato (${totalCampos})`}
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {camposParceiro.map((c: any, idx: number) => (
                    <div
                      key={c.id}
                      className="bg-white px-3.5 py-2.5 rounded-xl border border-blue-100 flex items-center justify-between text-xs font-bold text-slate-800"
                    >
                      <span className="truncate">
                        {idx + 1}. {isEn && c.nome_en ? c.nome_en : c.nome}
                      </span>
                      <span className="text-[10px] font-black text-blue-700 bg-blue-50 px-2 py-0.5 rounded-md shrink-0 ml-2">
                        {c.preco || 0}€ • {c.taxa_comissao ?? taxaExibida}%
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            <div className="h-px bg-slate-200 w-full my-8 md:my-10" />

            {/* IDENTIFICAÇÃO DAS PARTES OUTORGANTES */}
            <div className="space-y-4 font-serif text-sm md:text-[15px]">
              <h2 className="text-lg md:text-xl font-bold text-center uppercase tracking-widest mb-6 font-sans text-slate-900">
                {isEn
                  ? "Global Service Agreement"
                  : "Acordo Global de Prestação de Serviços"}
              </h2>
              <p className="text-justify">
                {isEn
                  ? 'Between HelloCamp Portugal, with official website at www.hellocamp.pt and contact via info@hellocamp.pt, hereinafter referred to as the "First Party"; and on the other side:'
                  : 'Entre a HelloCamp Portugal, com website oficial em www.hellocamp.pt e contacto via info@hellocamp.pt, doravante designada por "Primeiro Outorgante"; e do outro lado:'}
              </p>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-y-5 gap-x-6 mt-6 bg-slate-50 p-5 md:p-8 border border-slate-200 rounded-2xl font-sans">
                <div className="flex flex-col md:col-span-2">
                  <label className="text-[10px] font-black uppercase tracking-widest text-slate-500 mb-1.5">
                    {isEn
                      ? "Company Name (Billing) *"
                      : "Nome da Empresa / Entidade (Faturação) *"}
                  </label>
                  <input
                    required
                    disabled={!modoEdicao}
                    type="text"
                    className={inputContractClass}
                    value={form.empresaNome}
                    onChange={(e) =>
                      setForm({ ...form, empresaNome: e.target.value })
                    }
                    placeholder={
                      isEn ? "Legal designation" : "Designação legal"
                    }
                  />
                </div>

                <div className="flex flex-col">
                  <label className="text-[10px] font-black uppercase tracking-widest text-slate-500 mb-1.5">
                    {isEn ? "VAT / Tax ID Number *" : "NIF / NIPC *"}
                  </label>
                  <input
                    required
                    disabled={!modoEdicao}
                    type="text"
                    className={inputContractClass}
                    value={form.nif}
                    onChange={(e) => setForm({ ...form, nif: e.target.value })}
                    placeholder={
                      isEn
                        ? "Tax Identification Number"
                        : "Número de Identificação Fiscal"
                    }
                  />
                </div>

                {/* Dropdown de Forma Jurídica */}
                <div className="flex flex-col relative">
                  <label className="text-[10px] font-black uppercase tracking-widest text-slate-500 mb-1.5">
                    {isEn ? "Legal Form *" : "Forma Jurídica *"}
                  </label>
                  {modoEdicao ? (
                    <>
                      <div
                        onClick={() =>
                          setIsFormaDropdownOpen(!isFormaDropdownOpen)
                        }
                        className={`${inputContractClass} cursor-pointer flex justify-between items-center`}
                      >
                        <span className="truncate">{form.formaJuridica}</span>
                        <span className="text-[10px] text-slate-400">▼</span>
                      </div>
                      {isFormaDropdownOpen && (
                        <div className="absolute top-[calc(100%+4px)] left-0 w-full bg-white border border-slate-300 rounded-xl shadow-xl z-30 max-h-56 overflow-y-auto">
                          {listaFormas.map((fj) => (
                            <div
                              key={fj}
                              onClick={() => {
                                setForm({ ...form, formaJuridica: fj });
                                setIsFormaDropdownOpen(false);
                              }}
                              className="p-3 text-xs font-bold hover:bg-blue-50 cursor-pointer border-b border-slate-100 last:border-0"
                            >
                              {fj}
                            </div>
                          ))}
                        </div>
                      )}
                    </>
                  ) : (
                    <input
                      disabled
                      type="text"
                      className={inputContractClass}
                      value={form.formaJuridica}
                    />
                  )}
                </div>

                <div className="flex flex-col">
                  <label className="text-[10px] font-black uppercase tracking-widest text-slate-500 mb-1.5">
                    {isEn ? "Contact Person *" : "Pessoa de Contacto *"}
                  </label>
                  <input
                    required
                    disabled={!modoEdicao}
                    type="text"
                    className={inputContractClass}
                    value={form.pessoaContacto}
                    onChange={(e) =>
                      setForm({ ...form, pessoaContacto: e.target.value })
                    }
                  />
                </div>

                <div className="flex flex-col">
                  <label className="text-[10px] font-black uppercase tracking-widest text-slate-500 mb-1.5">
                    {isEn ? "Phone Number *" : "Número de Telefone *"}
                  </label>
                  <input
                    required
                    disabled={!modoEdicao}
                    type="text"
                    className={inputContractClass}
                    value={form.telefone}
                    onChange={(e) =>
                      setForm({ ...form, telefone: e.target.value })
                    }
                  />
                </div>

                <div className="flex flex-col md:col-span-2">
                  <label className="text-[10px] font-black uppercase tracking-widest text-slate-500 mb-1.5">
                    {isEn ? "Billing Address *" : "Morada Fiscal *"}
                  </label>
                  <input
                    required
                    disabled={!modoEdicao}
                    type="text"
                    className={inputContractClass}
                    value={form.morada}
                    onChange={(e) =>
                      setForm({ ...form, morada: e.target.value })
                    }
                  />
                </div>

                <div className="flex flex-col">
                  <label className="text-[10px] font-black uppercase tracking-widest text-slate-500 mb-1.5">
                    {isEn
                      ? "Postal Code and City *"
                      : "Código Postal e Cidade *"}
                  </label>
                  <input
                    required
                    disabled={!modoEdicao}
                    type="text"
                    className={inputContractClass}
                    value={form.codigoPostal}
                    onChange={(e) =>
                      setForm({ ...form, codigoPostal: e.target.value })
                    }
                  />
                </div>

                <div className="flex flex-col">
                  <label className="text-[10px] font-black uppercase tracking-widest text-slate-500 mb-1.5">
                    {isEn ? "Commercial E-mail *" : "E-mail Comercial *"}
                  </label>
                  <input
                    required
                    disabled={!modoEdicao}
                    type="email"
                    className={inputContractClass}
                    value={form.emailContacto}
                    onChange={(e) =>
                      setForm({ ...form, emailContacto: e.target.value })
                    }
                  />
                </div>

                <div className="flex flex-col">
                  <label className="text-[10px] font-black uppercase tracking-widest text-slate-500 mb-1.5">
                    {isEn ? "Booking E-mail *" : "E-mail para Reservas *"}
                  </label>
                  <input
                    required
                    disabled={!modoEdicao}
                    type="email"
                    className={inputContractClass}
                    value={form.emailReservas}
                    onChange={(e) =>
                      setForm({ ...form, emailReservas: e.target.value })
                    }
                  />
                </div>

                <div className="flex flex-col">
                  <label className="text-[10px] font-black uppercase tracking-widest text-slate-500 mb-1.5">
                    {isEn ? "Website (Optional)" : "Website (Opcional)"}
                  </label>
                  <input
                    disabled={!modoEdicao}
                    type="text"
                    className={inputContractClass}
                    value={form.website}
                    onChange={(e) =>
                      setForm({ ...form, website: e.target.value })
                    }
                  />
                </div>

                <div className="flex flex-col md:col-span-2">
                  <label className="text-[10px] font-black uppercase tracking-widest text-slate-500 mb-1.5">
                    {isEn
                      ? "Data Protection Officer (GDPR) *"
                      : "Responsável de Dados (RGPD) *"}
                  </label>
                  <input
                    required
                    disabled={!modoEdicao}
                    type="text"
                    className={inputContractClass}
                    value={form.responsavelRGPD}
                    onChange={(e) =>
                      setForm({ ...form, responsavelRGPD: e.target.value })
                    }
                  />
                </div>
              </div>

              <p className="mt-6 italic text-center text-slate-500">
                {isEn
                  ? '- hereinafter referred to as the "Partner" -'
                  : '- doravante designado por "Parceiro" -'}
              </p>

              <div className="text-center p-6 sm:p-8 mt-6 border-2 border-emerald-200 bg-emerald-50/50 rounded-2xl font-sans">
                <p className="font-bold text-sm sm:text-base text-slate-800 m-0">
                  {isEn
                    ? "This intermediation and commercial promotion contract applies to:"
                    : "É celebrado o presente contrato de intermediação e divulgação comercial aplicável a:"}
                </p>
                <span className="block text-lg sm:text-2xl font-black text-[#167524] uppercase tracking-wider mt-3">
                  {isEn
                    ? "All activities organized by"
                    : "Todas as atividades organizadas por"}{" "}
                  <br />
                  {form.empresaNome || "..."}
                </span>
                <span className="inline-block mt-3 bg-white border border-emerald-200 px-4 py-1.5 rounded-full text-xs font-black text-slate-700">
                  {isEn
                    ? `Agreed Commission Rate: ${taxaExibida}% (VAT included) • Base: ${
                        baseExibida === "apenas_programa"
                          ? "Base Program Only"
                          : "Total Booking Value"
                      }`
                    : `Taxa de Comissão Acordada: ${taxaExibida}% (IVA incluído) • Incidência: ${
                        baseExibida === "apenas_programa"
                          ? "Apenas Programa Base"
                          : "Valor Total da Reserva"
                      }`}
                </span>
              </div>
            </div>

            {/* CLÁUSULAS CONTRATUAIS INTEGRAIS (ARTIGOS 1.º AO 8.º) */}
            <div className="space-y-5 text-sm md:text-[15px] text-justify pt-10 md:pt-12">
              <h3 className="font-bold text-lg md:text-xl uppercase tracking-widest border-b-2 border-slate-900 pb-2 mb-6 font-sans">
                {isEn ? "Contractual Clauses" : "Cláusulas Contratuais"}
              </h3>

              <h4 className="font-bold text-slate-900">
                {isEn ? "Article 1 – Commission" : "Artigo 1.º – Comissão"}
              </h4>
              <p>
                {isEn
                  ? `The Partner commits to paying HelloCamp a commission of ${taxaExibida}% (VAT included) on each booking made through the platform or completed via a referral (lead/email/external link) generated by HelloCamp, under the terms defined in this contract and its annexes.`
                  : `O Parceiro compromete-se a pagar à HelloCamp uma comissão de ${taxaExibida}% (IVA incluído) sobre cada reserva efetuada através da plataforma ou concretizada através de encaminhamento (lead/e-mail/link externo) gerado pela HelloCamp, cujos termos e incidência encontram-se definidos no presente contrato e seus anexos.`}
              </p>
              <p>
                {isEn
                  ? "The commission is calculated on the amount actually paid by the client for the booked activity, including additional services contracted through the platform or referred leads."
                  : "A comissão é calculada sobre o valor efetivamente faturado pelo Parceiro ao cliente relativamente à atividade reservada, incluindo serviços adicionais contratados através da plataforma ou através de leads geradas."}
              </p>
              <p>
                {isEn
                  ? "The commission becomes due after the booking is confirmed by the Partner and the respective booking data is transmitted. The Partner must send the client the booking confirmation and ensure the provision of the contracted services."
                  : "A comissão torna-se devida após a confirmação da reserva pelo Parceiro e a transmissão dos respetivos dados de reserva. O Parceiro deverá enviar ao cliente a confirmação da reserva e assegurar a prestação dos serviços contratados."}
              </p>
              <p>
                {isEn
                  ? "If a booking cannot be fulfilled for justified reasons, the Partner must inform HelloCamp as soon as possible. In case of cancellation by the client, the conditions set out in Annex 3 – Booking Cancellation will apply."
                  : "Caso uma reserva não possa ser realizada por motivos devidamente justificados, nomeadamente indisponibilidade da atividade ou não verificação das condições mínimas de realização, o Parceiro deverá informar a HelloCamp com a maior brevidade possível. Em caso de cancelamento por iniciativa do cliente ou desistência, aplicar-se-ão as condições previstas no Anexo 3 – Cancelamento de Reservas."}
              </p>

              <h4 className="font-bold text-slate-900 pt-2">
                {isEn
                  ? "Article 2 – Payment Conditions"
                  : "Artigo 2.º – Condições de Pagamento"}
              </h4>
              <p>
                {isEn
                  ? "Commissions due to HelloCamp will be invoiced monthly or automatically split via Stripe Connect according to the agreed payment model. The Partner commits to settling invoices within the stated deadlines. Agreed amounts include VAT or other applicable taxes."
                  : "As comissões devidas à HelloCamp serão faturadas mensalmente ou deduzidas automaticamente via Stripe Connect de acordo com o modelo de pagamento acordado entre as partes. O Parceiro compromete-se a liquidar eventuais faturas emitidas pela HelloCamp dentro dos prazos nelas indicados. Os valores acordados incluem IVA ou outros impostos legalmente aplicáveis."}
              </p>

              <h4 className="font-bold text-slate-900 pt-2">
                {isEn
                  ? "Article 3 – Partner Obligations"
                  : "Artigo 3.º – Obrigações do Parceiro"}
              </h4>
              <p>
                {isEn
                  ? "The Partner commits to providing HelloCamp with all necessary information to promote activities, including descriptions, prices, availability, photos, and relevant content. The Partner guarantees they hold all necessary rights for the provided content, including copyrights and image rights."
                  : "O Parceiro compromete-se a fornecer à HelloCamp todas as informações necessárias à divulgação das suas atividades, incluindo descrições, preços, disponibilidade, fotografias e demais conteúdos relevantes. O Parceiro garante que possui todos os direitos necessários sobre os conteúdos disponibilizados à HelloCamp, incluindo direitos de autor, direitos de imagem e demais autorizações legalmente exigidas."}
              </p>
              <p>
                {isEn
                  ? "HelloCamp may use the content provided by the Partner for promotion and marketing on the platform and communication channels. Prices advertised on HelloCamp must not exceed prices practiced by the Partner for direct bookings."
                  : "A HelloCamp poderá utilizar os conteúdos fornecidos pelo Parceiro para efeitos de promoção, comercialização e divulgação das atividades na plataforma e nos seus canais de comunicação. Os preços divulgados na plataforma HelloCamp não poderão ser superiores aos preços praticados pelo Parceiro para reservas diretas da mesma atividade."}
              </p>
              <p>
                {isEn
                  ? "The Partner commits to immediately informing HelloCamp of any changes regarding activities, prices, external registration links, or conditions, as well as any changes to their general terms and conditions."
                  : "O Parceiro compromete-se a informar imediatamente a HelloCamp de quaisquer alterações relativas às suas atividades, incluindo preços, disponibilidade, programas, links externos de inscrição, condições de participação ou alterações aos seus termos e condições gerais."}
              </p>

              <h4 className="font-bold text-slate-900 pt-2">
                {isEn
                  ? "Article 4 – Duration and Renewal"
                  : "Artigo 4.º – Duração e Renovação"}
              </h4>
              <p>
                {isEn
                  ? "This contract is effective from the date of signature by both parties until the end of the calendar year. It automatically renews for successive one-year periods unless terminated in writing at least 30 days prior."
                  : "O presente contrato produz efeitos a partir da data da sua assinatura por ambas as partes e mantém-se válido até ao final do respetivo ano civil. O contrato será automaticamente renovado por períodos sucessivos de um ano, salvo denúncia por qualquer das partes comunicada por escrito com uma antecedência mínima de 30 dias relativamente ao termo do período contratual em curso."}
              </p>

              <h4 className="font-bold text-slate-900 pt-2">
                {isEn
                  ? "Article 5 – Severability Clause"
                  : "Artigo 5.º – Cláusula de Separabilidade"}
              </h4>
              <p>
                {isEn
                  ? "The invalidity of any provision of this contract shall not affect the validity of the remaining clauses, which shall remain in full force."
                  : "A eventual invalidade, nulidade ou inaplicabilidade de qualquer disposição do presente contrato não prejudica a validade das restantes cláusulas, que permanecerão plenamente em vigor."}
              </p>

              <h4 className="font-bold text-slate-900 pt-2">
                {isEn
                  ? "Article 6 – Limitation of Liability and Insurance"
                  : "Artigo 6.º – Limitação de Responsabilidade e Seguros"}
              </h4>
              <p>
                {isEn
                  ? "HelloCamp acts exclusively as an intermediary booking platform. HelloCamp assumes no civil, criminal, or contractual liability for any accidents, damages, incidents, or disputes that may occur during the activities, involving participants, monitors, or third parties."
                  : "A HelloCamp atua exclusivamente como plataforma intermediária e motor de busca. A HelloCamp não assume qualquer responsabilidade civil, criminal ou contratual por eventuais acidentes, danos, incidentes ou disputas que ocorram durante a realização das atividades, envolvendo os participantes, monitores ou terceiros."}
              </p>
              <p>
                {isEn
                  ? "The Partner is solely and exclusively responsible for the provision of services and the safety of the participants, guaranteeing that they hold all legally mandatory insurance (including civil liability and personal accident), licenses, and staff criminal record checks required to carry out their activity."
                  : "O Parceiro é o único e exclusivo responsável pela prestação dos serviços e pela segurança dos participantes, garantindo que possui todos os seguros obrigatórios por lei (incluindo responsabilidade civil e acidentes pessoais), licenças, alvarás e verificação de registos criminais de monitores exigidos para o exercício da sua atividade."}
              </p>

              <h4 className="font-bold text-slate-900 pt-2">
                {isEn
                  ? "Article 7 – Digital Signature and Evidence Agreement"
                  : "Artigo 7.º – Validade da Assinatura e Convenção de Prova"}
              </h4>
              <p>
                {isEn
                  ? "The parties expressly acknowledge the validity and binding force of the acceptance of this contract through electronic means (namely by typing the legal representative's name and checking the acceptance box on the web portal)."
                  : "As partes reconhecem expressamente a validade e a força vinculativa da aceitação do presente contrato através de meios eletrónicos (designadamente a aposição do nome do representante legal e seleção da caixa de aceitação no portal web da HelloCamp)."}
              </p>
              <p>
                {isEn
                  ? "Under the freedom of probatory stipulation, the parties agree that the computer records collected by HelloCamp (including IP address, session data, typed name, and timestamp) constitute fully valid and sufficient evidence to attest to the authorship, integrity, and irrevocable acceptance of these clauses. The Partner waives the right to invoke the nullity of the contract based on the absence of a handwritten signature or qualified electronic signature."
                  : "Ao abrigo da liberdade de estipulação probatória, as partes convencionam que os registos informáticos recolhidos pela HelloCamp (incluindo o endereço IP, dados de sessão, nome digitado e timestamp) constituem meio de prova plenamente válido e suficiente para atestar a autoria, a integridade e a aceitação irrevogável das presentes cláusulas operacionais e financeiras, renunciando o Parceiro a invocar a nulidade ou ineficácia do contrato com fundamento na ausência de assinatura autógrafa ou de assinatura eletrónica qualificada."}
              </p>

              {/* NOVO ARTIGO 8.º: PRESTAÇÃO DE CONTAS E AUDITORIA DE RESERVAS FORA DA PLATAFORMA */}
              <div className="bg-amber-50/90 border-2 border-amber-300 p-5 md:p-6 rounded-2xl font-sans mt-6">
                <h4 className="font-black text-amber-950 uppercase tracking-wide text-xs sm:text-sm m-0 mb-2.5 flex items-center gap-2">
                  <span></span>
                  {isEn
                    ? "Article 8 – Accountability, External Booking Validation & Platform Audit"
                    : "Artigo 8.º – Prestação de Contas, Validação de Reservas Externas e Auditoria"}
                </h4>
                <p className="text-xs sm:text-sm text-amber-950 leading-relaxed m-0 mb-3">
                  {isEn
                    ? "1. Whenever a prospective client or participant is referred by HelloCamp to external channels of the Partner (namely via External Link Redirection or Email Inquiry / Upon Request), the Partner is contractually bound by strict good faith to keep the registration and payment status permanently updated and validated in the dedicated section of the Partner Portal ('External Link & Leads' at www.hellocamp.pt), accurately declaring which referred contacts completed payment and the respective amounts."
                    : "1. Sempre que um potencial cliente ou participante seja encaminhado pela HelloCamp para canais externos do Parceiro (nomeadamente através da opção de Link Externo ou Reserva Sob Consulta por E-mail), o Parceiro compromete-se, sob vínculo contratual e dever de boa-fé, a prestar contas e a manter sempre atualizada e validada a informação relativa às inscrições concretizadas na página dedicada do seu Portal de Parceiro ('Link Externo & Leads' em www.hellocamp.pt), indicando com rigor quais os contactos encaminhados que efetuaram o pagamento e os respetivos valores."}
                </p>
                <p className="text-xs sm:text-sm text-amber-950 leading-relaxed m-0 mb-4">
                  {isEn
                    ? "2. HelloCamp automatically sends satisfaction and attendance confirmation surveys directly to referred parents and participants during or after programs to cross-verify actual attendance and service quality. Deliberate omission of paid registrations or submission of false declarations in the Partner Portal constitutes a material breach of contract, entitling HelloCamp to retroactively invoice all owed commissions, immediately suspend the Partner's account, and initiate appropriate legal proceedings."
                    : "2. A HelloCamp envia automaticamente formulários de satisfação e confirmação de presença aos encarregados de educação e participantes encaminhados pela plataforma durante ou após os programas, de modo a averiguar e cruzar a efetiva participação e qualidade do serviço. A omissão deliberada de inscrições pagas ou a prestação de informações falsas no Portal de Parceiro constitui incumprimento contratual grave, conferindo à HelloCamp o direito de faturar retroativamente todas as comissões devidas, suspender imediatamente a conta do Parceiro e instaurar os competentes processos judiciais."}
                </p>
                <Link
                  href={`/${lang}/admin/link-externo`}
                  className="inline-flex items-center gap-2 bg-amber-900 hover:bg-amber-950 text-white text-[11px] font-black uppercase tracking-widest px-4 py-2.5 rounded-xl no-underline transition-colors shadow-sm"
                >
                  {" "}
                  {isEn
                    ? "Open Partner Validation Page (External Link & Leads) →"
                    : "Abrir Página de Validação (Link Externo & Leads) →"}
                </Link>
              </div>
            </div>

            <div className="h-px bg-slate-200 w-full my-8 md:my-10" />

            {/* ANEXOS 1, 2, 3 E 4 COMPLETOS */}
            <div className="space-y-8 font-sans text-xs sm:text-sm text-slate-800">
              {/* ANEXO 1 */}
              <div className="bg-slate-50 p-5 md:p-6 rounded-2xl border border-slate-200">
                <h3 className="font-black text-base sm:text-lg mb-3 text-slate-900 uppercase border-l-4 border-[#EBA914] pl-3">
                  {isEn
                    ? "Annex 1 – Booking Procedure & Integration"
                    : "Anexo 1 – Procedimento de Reserva e Operação"}
                </h3>
                <div className="space-y-3">
                  <label
                    className={`flex items-start gap-4 cursor-pointer p-4 rounded-xl border transition-colors ${
                      form.modalidadeReserva === "direta"
                        ? "bg-white border-slate-900 shadow-sm"
                        : "border-transparent hover:bg-slate-100"
                    }`}
                  >
                    <input
                      type="radio"
                      name="anexo1"
                      disabled={!modoEdicao}
                      value="direta"
                      checked={form.modalidadeReserva === "direta"}
                      onChange={(e) =>
                        setForm({ ...form, modalidadeReserva: e.target.value })
                      }
                      className="mt-1 w-4 h-4 accent-slate-900 shrink-0"
                    />
                    <div>
                      <strong className="block text-slate-900 mb-1">
                        {isEn
                          ? "Direct Booking with Automatic Payment (Recommended)"
                          : "Reserva Direta no Checkout (Recomendado)"}
                      </strong>
                      <span className="text-slate-600 leading-relaxed block">
                        {isEn
                          ? "Bookings made through HelloCamp will be registered directly in the Partner's dashboard. HelloCamp is entitled to the agreed commission on each completed booking."
                          : "As reservas efetuadas através da plataforma HelloCamp serão registadas diretamente no painel do Parceiro. Nesta modalidade, a HelloCamp terá direito à comissão acordada sobre cada reserva concluída. O formulário de reserva recolhe todas as informações médicas e logísticas necessárias para a correta gestão das inscrições."}
                      </span>
                    </div>
                  </label>

                  <label
                    className={`flex items-start gap-4 cursor-pointer p-4 rounded-xl border transition-colors ${
                      form.modalidadeReserva === "email"
                        ? "bg-white border-slate-900 shadow-sm"
                        : "border-transparent hover:bg-slate-100"
                    }`}
                  >
                    <input
                      type="radio"
                      name="anexo1"
                      disabled={!modoEdicao}
                      value="email"
                      checked={form.modalidadeReserva === "email"}
                      onChange={(e) =>
                        setForm({ ...form, modalidadeReserva: e.target.value })
                      }
                      className="mt-1 w-4 h-4 accent-slate-900 shrink-0"
                    />
                    <div>
                      <strong className="block text-slate-900 mb-1">
                        {isEn
                          ? "Email Communication (Booking Upon Request)"
                          : "Comunicação por E-mail (Reserva Sob Consulta)"}
                      </strong>
                      <span className="text-slate-600 leading-relaxed block">
                        {isEn
                          ? "HelloCamp will send the Partner an email with all necessary booking details. The Partner has 2 business days to reject a booking. Without a response, it is considered accepted, and the Partner must keep payment status validated in the 'External Link & Leads' page of the Partner Portal (subject to Article 8)."
                          : "A HelloCamp enviará ao Parceiro, por correio eletrónico, todas as informações necessárias para a gestão da reserva, incluindo os dados do participante e do encarregado de educação. O Parceiro dispõe de 2 (dois) dias úteis para comunicar à HelloCamp a rejeição de uma reserva por motivo devidamente justificado. Na ausência de resposta dentro deste prazo, a reserva considerar-se-á aceite, devendo o Parceiro manter o estado de pagamento atualizado e validado na página 'Link Externo & Leads' do Portal de Parceiro (nos termos do Artigo 8.º)."}
                      </span>
                    </div>
                  </label>

                  <label
                    className={`flex items-start gap-4 cursor-pointer p-4 rounded-xl border transition-colors ${
                      form.modalidadeReserva === "link_externo"
                        ? "bg-white border-slate-900 shadow-sm"
                        : "border-transparent hover:bg-slate-100"
                    }`}
                  >
                    <input
                      type="radio"
                      name="anexo1"
                      disabled={!modoEdicao}
                      value="link_externo"
                      checked={form.modalidadeReserva === "link_externo"}
                      onChange={(e) =>
                        setForm({ ...form, modalidadeReserva: e.target.value })
                      }
                      className="mt-1 w-4 h-4 accent-slate-900 shrink-0"
                    />
                    <div className="w-full">
                      <strong className="block text-slate-900 mb-1">
                        {isEn
                          ? "External Form or Link (e.g., Google Forms / Official Website)"
                          : "Formulário ou Link Externo (ex: Google Forms / Site Oficial)"}
                      </strong>
                      <span className="text-slate-600 leading-relaxed block mb-3">
                        {isEn
                          ? "Traffic generated by HelloCamp is redirected to the external link below. Before redirecting, HelloCamp logs the lead (Name, Email, Phone, and Program) in the Partner Portal. Under Article 8, the Partner is contractually bound to keep payment confirmation permanently updated and validated on the 'External Link & Leads' page of their Partner Portal, subject to cross-verification via HelloCamp satisfaction surveys sent to parents/participants and legal action in case of false declarations."
                          : "O tráfego gerado pela HelloCamp é redirecionado para o link externo definido abaixo. Antes de reencaminhar o cliente, a HelloCamp regista a intenção de reserva (Lead: Nome, Email, Telefone e Programa) no painel do Parceiro. Nos termos do Artigo 8.º, o Parceiro obriga-se a prestar contas e a manter sempre validada e atualizada na página 'Link Externo & Leads' do Portal de Parceiro a confirmação de pagamento de cada cliente encaminhado, estando sujeito a auditoria através dos formulários de satisfação enviados pela HelloCamp aos pais/participantes e às respetivas consequências judiciais em caso de falsas declarações."}
                      </span>

                      <div className="mb-3">
                        <Link
                          href={`/${lang}/admin/link-externo`}
                          className="inline-flex items-center gap-1.5 text-[11px] font-black text-[#0E3A68] bg-blue-50 hover:bg-blue-100 border border-blue-200 px-3 py-1.5 rounded-lg no-underline transition-colors"
                        >
                          {" "}
                          {isEn
                            ? "Manage External Links & Confirm Payments in Portal →"
                            : "Gerir Links Externos e Confirmar Pagamentos no Portal →"}
                        </Link>
                      </div>

                      {form.modalidadeReserva === "link_externo" && (
                        <input
                          type="url"
                          disabled={!modoEdicao}
                          placeholder="https://..."
                          className="w-full border border-slate-300 rounded-lg p-3 text-xs font-bold outline-none bg-white"
                          value={form.linkExternoReserva}
                          onChange={(e) =>
                            setForm({
                              ...form,
                              linkExternoReserva: e.target.value,
                            })
                          }
                        />
                      )}
                    </div>
                  </label>
                </div>
              </div>

              {/* ANEXOS 2 E 3 */}
              {form.modalidadeReserva !== "link_externo" && (
                <>
                  <div className="bg-blue-50/70 p-5 md:p-6 rounded-2xl border border-blue-100">
                    <h3 className="font-black text-base sm:text-lg mb-3 text-blue-950 uppercase border-l-4 border-blue-600 pl-3">
                      {isEn
                        ? "Annex 2 – Payment and Commission Split"
                        : "Anexo 2 – Pagamento e Comissão (Stripe Connect)"}
                    </h3>
                    <div className="space-y-3">
                      <label
                        className={`flex items-start gap-4 cursor-pointer p-4 rounded-xl border transition-colors ${
                          form.tipoPagamento === "100_total"
                            ? "bg-white border-blue-600 shadow-sm"
                            : "border-transparent"
                        }`}
                      >
                        <input
                          type="radio"
                          name="anexo2"
                          disabled={!modoEdicao}
                          value="100_total"
                          checked={form.tipoPagamento === "100_total"}
                          onChange={(e) =>
                            setForm({ ...form, tipoPagamento: e.target.value })
                          }
                          className="mt-1 w-4 h-4 accent-blue-600 shrink-0"
                        />
                        <div>
                          <strong className="block text-blue-950 mb-1">
                            {isEn
                              ? "100% Paid at Booking (Immediate Payment)"
                              : "100% Pago no Ato da Reserva (Pagamento Imediato)"}
                          </strong>
                          <span className="text-blue-800 leading-relaxed block">
                            {isEn
                              ? "The client pays the full program amount immediately to secure the spot."
                              : "O cliente liquida a totalidade do valor do programa no checkout para assegurar a vaga de imediato."}
                          </span>
                        </div>
                      </label>

                      <label
                        className={`flex items-start gap-4 cursor-pointer p-4 rounded-xl border transition-colors ${
                          form.tipoPagamento === "50_sinal"
                            ? "bg-white border-blue-600 shadow-sm"
                            : "border-transparent"
                        }`}
                      >
                        <input
                          type="radio"
                          name="anexo2"
                          disabled={!modoEdicao}
                          value="50_sinal"
                          checked={form.tipoPagamento === "50_sinal"}
                          onChange={(e) =>
                            setForm({ ...form, tipoPagamento: e.target.value })
                          }
                          className="mt-1 w-4 h-4 accent-blue-600 shrink-0"
                        />
                        <div>
                          <strong className="block text-blue-950 mb-1">
                            {isEn
                              ? "50% Deposit Now + 50% One Week Before"
                              : "Sinal de 50% Agora + 50% 1 Semana Antes"}
                          </strong>
                          <span className="text-blue-800 leading-relaxed block">
                            {isEn
                              ? "The client pays a 50% deposit upon booking and settles the remaining 50% up to 7 days before start."
                              : "O encarregado de educação paga 50% no ato da inscrição e liquida os restantes 50% até 7 dias antes do início do programa."}
                          </span>
                        </div>
                      </label>
<label
                        className={`flex items-start gap-4 cursor-pointer p-4 rounded-xl border transition-colors ${
                          form.tipoPagamento === "sinal_30"
                            ? "bg-white border-blue-600 shadow-sm"
                            : "border-transparent"
                        }`}
                      >
                        <input
                          type="radio"
                          name="anexo2"
                          disabled={!modoEdicao}
                          value="sinal_30"
                          checked={form.tipoPagamento === "sinal_30"}
                          onChange={(e) =>
                            setForm({ ...form, tipoPagamento: e.target.value })
                          }
                          className="mt-1 w-4 h-4 accent-blue-600 shrink-0"
                        />
                        <div>
                          <strong className="block text-blue-950 mb-1">
                            {isEn
                              ? "30% Deposit Now + 70% One Week Before"
                              : "Sinal de 30% Agora + 70% 1 Semana Antes"}
                          </strong>
                          <span className="text-blue-800 leading-relaxed block">
                            {isEn
                              ? "The client pays a 30% deposit upon booking and settles the remaining 70% up to 7 days before start."
                              : "O encarregado de educação paga 30% no ato da inscrição e liquida os restantes 70% até 7 dias antes do início do programa."}
                          </span>
                        </div>
                      </label>
                    </div>
                  </div>

                  <div className="bg-amber-50/70 p-5 md:p-6 rounded-2xl border border-amber-200">
                    <h3 className="font-black text-base sm:text-lg mb-3 text-amber-950 uppercase border-l-4 border-amber-500 pl-3">
                      {isEn
                        ? "Annex 3 – Cancellation and Refund Policy"
                        : "Anexo 3 – Política de Cancelamento e Reembolso"}
                    </h3>
                    <div className="space-y-3">
                      {[
                        "Flexível (Reembolso a 100% até 7 dias antes)",
                        "Moderada (Reembolso a 50% até 15 dias antes)",
                        "Estrita (Sem reembolso após reserva)",
                      ].map((pol) => (
                        <label
                          key={pol}
                          className={`flex items-start gap-4 cursor-pointer p-4 rounded-xl border transition-colors ${
                            form.politicaCancelamento === pol
                              ? "bg-white border-amber-500 shadow-sm"
                              : "border-transparent"
                          }`}
                        >
                          <input
                            type="radio"
                            name="anexo3"
                            disabled={!modoEdicao}
                            value={pol}
                            checked={form.politicaCancelamento === pol}
                            onChange={(e) =>
                              setForm({
                                ...form,
                                politicaCancelamento: e.target.value,
                              })
                            }
                            className="mt-1 w-4 h-4 accent-amber-600 shrink-0"
                          />
                          <strong className="block text-amber-950">{pol}</strong>
                        </label>
                      ))}
                    </div>
                  </div>
                </>
              )}

              {/* ANEXO 4 */}
              <div className="bg-slate-50 p-5 md:p-6 rounded-2xl border border-slate-200">
                <h3 className="font-black text-base sm:text-lg mb-3 text-slate-900 uppercase border-l-4 border-slate-400 pl-3">
                  {isEn
                    ? "Annex 4 – Extraordinary Agreements"
                    : "Anexo 4 – Acordos Extraordinários"}
                </h3>
                <textarea
                  disabled={!modoEdicao}
                  rows={3}
                  value={form.acordosComplementares}
                  onChange={(e) =>
                    setForm({ ...form, acordosComplementares: e.target.value })
                  }
                  className="w-full border border-slate-300 p-3.5 rounded-xl bg-white outline-none text-xs sm:text-sm font-medium"
                  placeholder={
                    isEn
                      ? "Insert pre-agreed exception clauses, or leave blank."
                      : "Insira eventuais cláusulas de exceção pré-acordadas, ou deixe em branco."
                  }
                />
              </div>
            </div>

            {/* ZONA DE ASSINATURAS FINAIS */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-10 mt-12 pt-10 border-t-2 border-slate-900 font-sans">
              <div>
                <h4 className="font-black mb-4 uppercase tracking-wider text-[#0E3A68] text-xs">
                  {isEn
                    ? "For the First Party (HelloCamp)"
                    : "Pela Primeira Outorgante (HelloCamp)"}
                </h4>
                <p className="font-serif text-xl italic text-slate-800 mb-2">
                  Administração HelloCamp Portugal
                </p>
                <p className="text-xs text-slate-500 font-bold border-t border-slate-200 pt-3">
                  {isEn
                    ? "Role: Executive Board & B2B Partnerships"
                    : "Cargo: Direção Executiva & Parcerias B2B"}
                </p>
                <p className="text-xs text-slate-500 font-bold">
                  {isEn ? "Date:" : "Data:"}{" "}
                  {new Date(
                    form.dataSubmissao || new Date().toISOString()
                  ).toLocaleDateString(isEn ? "en-GB" : "pt-PT")}
                </p>
              </div>

              <div>
                <h4 className="font-black mb-4 uppercase tracking-wider text-[#167524] text-xs">
                  {isEn
                    ? "For the Second Party (The Partner)"
                    : "Pela Segunda Outorgante (O Parceiro)"}
                </h4>
                <div className="space-y-4">
                  <div className="flex flex-col">
                    <label className="text-[10px] font-black uppercase tracking-widest text-slate-500 mb-1">
                      {isEn
                        ? "Digital Signature Name *"
                        : "Nome da Assinatura Digital *"}
                    </label>
                    <input
                      required
                      disabled={!modoEdicao}
                      type="text"
                      className="border-b-2 border-slate-900 bg-transparent outline-none py-1.5 text-lg font-serif italic font-bold text-slate-900"
                      value={form.assinaturaNome}
                      onChange={(e) =>
                        setForm({ ...form, assinaturaNome: e.target.value })
                      }
                      placeholder={
                        isEn ? "Signatory's full name" : "O seu nome completo"
                      }
                    />
                  </div>
                  <div className="flex flex-col">
                    <label className="text-[10px] font-black uppercase tracking-widest text-slate-500 mb-1">
                      {isEn ? "Legal Role / Position *" : "Cargo Legal *"}
                    </label>
                    <input
                      required
                      disabled={!modoEdicao}
                      type="text"
                      className="border-b border-slate-300 bg-transparent outline-none py-1.5 text-sm font-bold text-slate-800"
                      value={form.assinaturaCargo}
                      onChange={(e) =>
                        setForm({ ...form, assinaturaCargo: e.target.value })
                      }
                    />
                  </div>
                  <p className="text-[11px] text-slate-500 font-bold pt-1">
                    {isEn ? "Timestamp:" : "Data/Hora:"}{" "}
                    {new Date(
                      form.dataSubmissao || new Date().toISOString()
                    ).toLocaleString(isEn ? "en-GB" : "pt-PT")}{" "}
                    • IP: {form.ipAssinatura}
                  </p>
                </div>

                <div className="mt-5 bg-emerald-50 p-4 border border-emerald-200 rounded-xl">
                  <label className="flex items-start gap-3 cursor-pointer">
                    <input
                      type="checkbox"
                      required
                      disabled={!modoEdicao}
                      checked={form.concordaTermos}
                      onChange={(e) =>
                        setForm({ ...form, concordaTermos: e.target.checked })
                      }
                      className="mt-1 w-5 h-5 accent-[#167524] shrink-0"
                    />
                    <span className="text-xs text-slate-800 font-bold leading-relaxed">
                      {isEn
                        ? "I declare that I have read and accepted the Global Agreement terms, Article 7, and Article 8 (Accountability & Audit)."
                        : "Declaro ter lido e aceite os termos do Contrato Global, a convenção de prova do Artigo 7.º e as obrigações de prestação de contas e auditoria do Artigo 8.º."}
                    </span>
                  </label>
                </div>
              </div>
            </div>

            {modoEdicao && (
              <div className="mt-10 pt-6 border-t border-slate-200 flex justify-end font-sans">
                <button
                  type="submit"
                  disabled={saving}
                  className="w-full md:w-auto bg-[#167524] hover:bg-[#115a1b] text-white font-black uppercase tracking-widest text-xs px-8 py-4 rounded-xl cursor-pointer border-0 shadow-lg transition-colors"
                >
                  {saving
                    ? isEn
                      ? "Saving & Generating PDF..."
                      : "A Guardar e Gerar PDF..."
                    : isEn
                    ? "Save & Sign Global Contract"
                    : "Guardar e Assinar Contrato Global"}
                </button>
              </div>
            )}
          </form>
        )}
      </div>
    </div>
  );
}