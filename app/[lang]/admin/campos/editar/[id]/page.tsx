"use client";

import SelectCustom from "@/app/_components/SelectCustom";

import React, { useState, useEffect, use } from "react";
import { optimizeImage, optimizeImages } from "@/lib/imageOptimization";
import { supabase } from "@/lib/supabase";
import { useRouter } from "next/navigation";
import Link from "next/link";
import {
  validarBrochura,
  temAssinaturaPdf,
  BROCHURA_MAX_FICHEIROS,
} from "@/lib/brochura";
import FlexibilidadeCampo from "../../../_components/FlexibilidadeCampo";
import {
  FlexibilidadeCampo as Flex,
  calendarioComFlexibilidade,
  flexibilidadeDoCampo,
  tipoPagamentoDeSinal,
} from "@/lib/campoFlexivel";
import { BedDouble, CalendarDays, Camera, Euro, Landmark, Pencil, Target, Trash2 } from "lucide-react";

interface Variante {
  nome: string;
  nome_en?: string;
  preco: number;
  promo_preco?: number | null;
  promo_fim?: string | null;
  promo_nome?: string | null;
  promo_nome_en?: string | null;
  taxa_comissao?: number | null;
}

interface Pacote {
  id: string;
  titulo: string;
  titulo_en?: string;
  tipo: "semana" | "dia";
  quantidade: number;
  variantes: Variante[];
}

interface OpcaoAlojamento {
  id: string;
  nome: string;
  nome_en?: string;
  preco: number;
  tipo: "semana" | "dia" | "fixo";
  taxa_comissao: number;
}

interface Desconto {
  id: string;
  nome: string;
  nome_en?: string;
  percentagem: number;
  acumulavel: boolean;
}

interface PerguntaUI {
  id: string;
  tipo: "texto" | "escolha";
  titulo: string;
  opcoes: string;
}

interface GaleriaItem {
  id: string;
  file?: File;
  previewUrl: string;
  isCapa: boolean;
}

// ============================================================================
// OTIMIZADOR CLIENT-SIDE GRATUITO (FULL HD 1920px • WEBP 86% • ZERO SERVIDOR)
// ============================================================================

const CATEGORIAS = [
  { id: "Desporto", pt: "Desporto", en: "Sports", icon: "" },
  { id: "Aventura & Natureza", pt: "Aventura & Natureza", en: "Adventure & Nature", icon: "" },
  { id: "Tecnologia & Ciência", pt: "Tecnologia & Ciência", en: "Tech & Science", icon: "" },
  { id: "Artes & Criatividade", pt: "Artes & Criatividade", en: "Arts & Creativity", icon: "" },
  { id: "Línguas", pt: "Línguas", en: "Languages", icon: "" },
];

const POLITICAS_CANCELAMENTO = [
  {
    pt: "Flexível (Reembolso a 100% até 7 dias antes)",
    en: "Flexible (100% refund up to 7 days before)",
  },
  {
    pt: "Moderada (Reembolso a 50% até 15 dias antes)",
    en: "Moderate (50% refund up to 15 days before)",
  },
  {
    pt: "Estrita (Sem reembolso após reserva)",
    en: "Strict (No refund after booking)",
  },
];

const DISTRITOS_PT = [
  "Aveiro", "Beja", "Braga", "Bragança", "Castelo Branco", "Coimbra",
  "Évora", "Faro", "Guarda", "Leiria", "Lisboa", "Portalegre",
  "Porto", "Santarém", "Setúbal", "Viana do Castelo", "Vila Real", "Viseu",
  "Ilha da Madeira", "Ilha de São Miguel (Açores)"
];

const PAISES_POR_CONTINENTE = [
  {
    continente_pt: "Europa",
    continente_en: "Europe",
    paises: [
      { pt: "Portugal", en: "Portugal" },
      { pt: "Albânia", en: "Albania" },
      { pt: "Alemanha", en: "Germany" },
      { pt: "Andorra", en: "Andorra" },
      { pt: "Áustria", en: "Austria" },
      { pt: "Bélgica", en: "Belgium" },
      { pt: "Bósnia e Herzegovina", en: "Bosnia and Herzegovina" },
      { pt: "Bulgária", en: "Bulgaria" },
      { pt: "Chipre", en: "Cyprus" },
      { pt: "Croácia", en: "Croatia" },
      { pt: "Dinamarca", en: "Denmark" },
      { pt: "Eslováquia", en: "Slovakia" },
      { pt: "Eslovénia", en: "Slovenia" },
      { pt: "Espanha", en: "Spain" },
      { pt: "Estónia", en: "Estonia" },
      { pt: "Finlândia", en: "Finland" },
      { pt: "França", en: "France" },
      { pt: "Grécia", en: "Greece" },
      { pt: "Hungria", en: "Hungary" },
      { pt: "Irlanda", en: "Ireland" },
      { pt: "Islândia", en: "Iceland" },
      { pt: "Itália", en: "Italy" },
      { pt: "Letónia", en: "Latvia" },
      { pt: "Liechtenstein", en: "Liechtenstein" },
      { pt: "Lituânia", en: "Lithuania" },
      { pt: "Luxemburgo", en: "Luxembourg" },
      { pt: "Macedónia do Norte", en: "North Macedonia" },
      { pt: "Malta", en: "Malta" },
      { pt: "Moldávia", en: "Moldova" },
      { pt: "Mónaco", en: "Monaco" },
      { pt: "Montenegro", en: "Montenegro" },
      { pt: "Noruega", en: "Norway" },
      { pt: "Países Baixos", en: "Netherlands" },
      { pt: "Polónia", en: "Poland" },
      { pt: "Reino Unido", en: "United Kingdom" },
      { pt: "República Checa", en: "Czech Republic" },
      { pt: "Roménia", en: "Romania" },
      { pt: "São Marino", en: "San Marino" },
      { pt: "Sérvia", en: "Serbia" },
      { pt: "Suécia", en: "Sweden" },
      { pt: "Suíça", en: "Switzerland" },
      { pt: "Ucrânia", en: "Ukraine" },
    ],
  },
  {
    continente_pt: "América do Norte",
    continente_en: "North America",
    paises: [{ pt: "Estados Unidos", en: "United States" }],
  },
  {
    continente_pt: "América do Sul",
    continente_en: "South America",
    paises: [
      { pt: "Argentina", en: "Argentina" },
      { pt: "Bolívia", en: "Bolivia" },
      { pt: "Brasil", en: "Brazil" },
      { pt: "Chile", en: "Chile" },
      { pt: "Colômbia", en: "Colombia" },
      { pt: "Equador", en: "Ecuador" },
      { pt: "Guiana", en: "Guyana" },
      { pt: "Paraguai", en: "Paraguay" },
      { pt: "Peru", en: "Peru" },
      { pt: "Suriname", en: "Suriname" },
      { pt: "Uruguai", en: "Uruguay" },
      { pt: "Venezuela", en: "Venezuela" },
    ],
  },
  {
    continente_pt: "África",
    continente_en: "Africa",
    paises: [
      { pt: "África do Sul", en: "South Africa" },
      { pt: "Marrocos", en: "Morocco" },
    ],
  },
];

const PAISES = PAISES_POR_CONTINENTE.flatMap((grupo) => grupo.paises);

const DIAS_SEMANA = [
  { id: 1, pt: "Seg", en: "Mon" },
  { id: 2, pt: "Ter", en: "Tue" },
  { id: 3, pt: "Qua", en: "Wed" },
  { id: 4, pt: "Qui", en: "Thu" },
  { id: 5, pt: "Sex", en: "Fri" },
  { id: 6, pt: "Sáb", en: "Sat" },
  { id: 0, pt: "Dom", en: "Sun" },
];

export default function EditarCampoParceiro({
  params,
}: {
  params: Promise<{ lang: string; id: string }>;
}) {
  const { lang, id } = use(params);
  const isEn = lang === "en";
  const router = useRouter();

  const [loading, setLoading] = useState(true);
  const [modoAutarquia, setModoAutarquia] = useState(false);
  const [isNovoAutarquia, setIsNovoAutarquia] = useState(false);

  const [step, setStep] = useState(1);
  const [flex, setFlex] = useState<Flex>({
    turnos: [], opcoes_transporte: [],
    logistica: { residencial: {}, externato: {} }, sinal_percentagem: 100,
  });
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [statusText, setStatusText] = useState("");
  const [uploadingCapaAutarquia, setUploadingCapaAutarquia] = useState(false);
  const [organizador, setOrganizador] = useState<any>(null);

  // Estado Exclusivo para Editor de Autarquias (public.institucional_iniciativas)
  const [autarquiaForm, setAutarquiaForm] = useState({
    titulo: "",
    entidade_organizadora: "",
    distrito: "Lisboa",
    concelho: "",
    preco_base: 0,
    idade_min_global: 6,
    idade_max_global: 16,
    data_inicio_global: "",
    data_fim_global: "",
    datas_encontradas: "",
    link_inscricao_extraido: "",
    link_oficial: "",
    email_contato: "",
    telefone_contato: "",
    imagem_capa_url: "",
    logotipo_url: "",
    descricao_html: "",
    is_active: true,
  });

  const [perfilParceiro, setPerfilParceiro] = useState<{
    taxa_comissao: number;
    base_comissao: string;
    modalidade_reserva: string;
  }>({
    taxa_comissao: 12,
    base_comissao: "total",
    modalidade_reserva: "direta",
  });

  // Localização e Línguas (Modo Campo Privado)
  const [pais, setPais] = useState("Portugal");
  const [linguas, setLinguas] = useState({
    pt: true,
    en: false,
    es: false,
    fr: false,
    de: false,
  });
  const [mapPreview, setMapPreview] = useState<{ lat: number; lon: number } | null>(null);
  const [addressSuggestions, setAddressSuggestions] = useState<any[]>([]);

  const [isCatDropdownOpen, setIsCatDropdownOpen] = useState(false);
  const [isPolDropdownOpen, setIsPolDropdownOpen] = useState(false);

  const [galeria, setGaleria] = useState<GaleriaItem[]>([]);
  const [documentosExistentes, setDocumentosExistentes] = useState<
    { nome: string; url: string }[]
  >([]);
  const [documentos, setDocumentos] = useState<File[]>([]);
  const [novoDiaFechado, setNovoDiaFechado] = useState("");

  const [formData, setFormData] = useState({
    nome: "",
    categoria: "Desporto",
    Distrito: "Lisboa",
    local: "",
    idade_min: 6,
    idade_max: 16,
    vagas_totais: 30,
    em_breve: false,
    politica_cancelamento: isEn
      ? POLITICAS_CANCELAMENTO[0].en
      : POLITICAS_CANCELAMENTO[0].pt,
    tipo_pagamento: "100_total",
    descricao: "",
    regras_termos: "",
    racio_monitores: "",
    alimentacao: "",
    alojamento: "",
    seguro: "",
    extra_seguro: 0,
    tipo_extra_seguro: "fixo",
    extra_transporte: 0,
    tipo_extra_transporte: "diario",
    taxa_matricula: 0,
    taxa_material: 0,
    status_aprovacao: "Pendente",
    contrato_parceiro_url: null as string | null,
    calendario_funcionamento: {
      data_inicio: "",
      data_fim: "",
      dias_semana: [1, 2, 3, 4, 5] as number[],
      dias_fechados: [] as string[],
    },
    pacotes: [] as Pacote[],
    opcoes_alojamento: [] as OpcaoAlojamento[],
    descontos: [] as Desconto[],
    perguntasUI: [] as PerguntaUI[],
    regras_comissao: {
      modo: "padrao" as "padrao" | "personalizado",
      taxa_programa: 12,
      taxa_alojamento: 10,
      taxa_extras: 0,
    },
  });

  // Modais
  const [isPacoteModalOpen, setIsPacoteModalOpen] = useState(false);
  const [novoPacote, setNovoPacote] = useState<Pacote>({
    id: "",
    titulo: "",
    tipo: "semana",
    quantidade: 1,
    variantes: [
      { nome: isEn ? "Base Price" : "Preço Base", preco: 150, taxa_comissao: null },
    ],
  });

  const [isAlojamentoModalOpen, setIsAlojamentoModalOpen] = useState(false);
  const [novoAlojamento, setNovoAlojamento] = useState<OpcaoAlojamento>({
    id: "",
    nome: "",
    preco: 0,
    tipo: "semana",
    taxa_comissao: 10,
  });

  const [isDescontoModalOpen, setIsDescontoModalOpen] = useState(false);
  const [novoDesconto, setNovoDesconto] = useState<Desconto>({
    id: "",
    nome: "",
    percentagem: 10,
    acumulavel: false,
  });

  // ==========================================
  // CARREGAR DADOS (DETETA AUTARQUIA vs CAMPO)
  // ==========================================
  useEffect(() => {
    const fetchData = async () => {
      const {
        data: { session },
      } = await supabase.auth.getSession();

      if (!session) {
        router.push(`/${lang}/login`);
        return;
      }

      const urlParams =
        typeof window !== "undefined"
          ? new URLSearchParams(window.location.search)
          : null;
      const tipoParam = urlParams?.get("tipo");

      const { data: meuPerfil } = await supabase
        .from("perfis")
        .select("*")
        .eq("id", session.user.id)
        .maybeSingle();

      // 1. CRIAÇÃO DE NOVO PROGRAMA MUNICIPAL
      if (id === "novo" && (tipoParam === "autarquia" || meuPerfil?.role === "autarquia")) {
        setModoAutarquia(true);
        setIsNovoAutarquia(true);
        setAutarquiaForm((prev) => ({
          ...prev,
          entidade_organizadora:
            meuPerfil?.empresa_nome ||
            meuPerfil?.nome_empresa ||
            meuPerfil?.nome ||
            "",
          link_oficial: meuPerfil?.website || "",
          link_inscricao_extraido: meuPerfil?.link_externo_reserva || "",
          email_contato: meuPerfil?.email_publico || meuPerfil?.email || "",
          telefone_contato:
            meuPerfil?.telefone_publico || meuPerfil?.telefone || "",
          logotipo_url: meuPerfil?.logotipo_url || "",
        }));
        setLoading(false);
        return;
      }

      // 2. VERIFICAR SE É UMA INICIATIVA DE AUTARQUIA EXISTENTE
      if (tipoParam === "autarquia" || meuPerfil?.role === "autarquia") {
        const { data: instData } = await supabase
          .from("institucional_iniciativas")
          .select("*")
          .eq("id", id)
          .maybeSingle();

        if (instData && instData.organizador_id && instData.organizador_id !== session.user.id && !meuPerfil?.is_superadmin) {
          alert(isEn ? "This program belongs to another organisation." : "Este programa pertence a outra organização.");
          router.push(`/${lang}/admin/campos`);
          return;
        }
        if (instData) {
          setModoAutarquia(true);
          setIsNovoAutarquia(false);
          setAutarquiaForm({
            titulo: instData.titulo || "",
            entidade_organizadora: instData.entidade_organizadora || "",
            distrito: instData.distrito || "Lisboa",
            concelho: instData.concelho || "",
            preco_base:
              instData.preco_base !== null && instData.preco_base !== undefined
                ? Number(instData.preco_base)
                : 0,
            idade_min_global: Number(instData.idade_min_global) || 6,
            idade_max_global: Number(instData.idade_max_global) || 16,
            data_inicio_global: instData.data_inicio_global || "",
            data_fim_global: instData.data_fim_global || "",
            datas_encontradas: instData.datas_encontradas || "",
            link_inscricao_extraido: instData.link_inscricao_extraido || "",
            link_oficial: instData.link_oficial || "",
            email_contato: instData.email_contato || "",
            telefone_contato: instData.telefone_contato || "",
            imagem_capa_url: instData.imagem_capa_url || "",
            logotipo_url: instData.logotipo_url || "",
            descricao_html: instData.descricao_html || "",
            is_active: instData.is_active !== false,
          });
          setLoading(false);
          return;
        }
      }

      // 3. MODO CAMPO PRIVADO NORMAL (public.campos)
      const { data, error } = await supabase
        .from("campos")
        .select("*")
        .eq("id", id)
        .maybeSingle();

      if (error || !data) {
        const { data: instFallback } = await supabase
          .from("institucional_iniciativas")
          .select("*")
          .eq("id", id)
          .maybeSingle();

        if (instFallback) {
          setModoAutarquia(true);
          setIsNovoAutarquia(false);
          setAutarquiaForm({
            titulo: instFallback.titulo || "",
            entidade_organizadora: instFallback.entidade_organizadora || "",
            distrito: instFallback.distrito || "Lisboa",
            concelho: instFallback.concelho || "",
            preco_base:
              instFallback.preco_base !== null &&
              instFallback.preco_base !== undefined
                ? Number(instFallback.preco_base)
                : 0,
            idade_min_global: Number(instFallback.idade_min_global) || 6,
            idade_max_global: Number(instFallback.idade_max_global) || 16,
            data_inicio_global: instFallback.data_inicio_global || "",
            data_fim_global: instFallback.data_fim_global || "",
            datas_encontradas: instFallback.datas_encontradas || "",
            link_inscricao_extraido: instFallback.link_inscricao_extraido || "",
            link_oficial: instFallback.link_oficial || "",
            email_contato: instFallback.email_contato || "",
            telefone_contato: instFallback.telefone_contato || "",
            imagem_capa_url: instFallback.imagem_capa_url || "",
            logotipo_url: instFallback.logotipo_url || "",
            descricao_html: instFallback.descricao_html || "",
            is_active: instFallback.is_active !== false,
          });
          setLoading(false);
          return;
        }

        alert(
          (isEn ? "Error loading camp: " : "Erro ao carregar campo: ") +
            (error?.message || (isEn ? "Not found" : "Não encontrado"))
        );
        router.push(`/${lang}/admin/campos`);
        return;
      }

      if (data.organizador_id && data.organizador_id !== session.user.id && !meuPerfil?.is_superadmin) {
        alert(isEn ? "This camp belongs to another partner." : "Este campo pertence a outro parceiro.");
        router.push(`/${lang}/admin/campos`);
        return;
      }
      if (data.organizador_id) {
        const { data: orgData } = await supabase
          .from("perfis")
          .select("*")
          .eq("id", data.organizador_id)
          .single();

        if (orgData) {
          setOrganizador(orgData);
          setPerfilParceiro({
            taxa_comissao: Number(orgData.taxa_comissao) ?? 12,
            base_comissao: orgData.base_comissao || "total",
            modalidade_reserva:
              orgData.modalidade_reserva ||
              orgData.contrato_dados?.modalidadeReserva ||
              data.modalidade_reserva ||
              "direta",
          });
        }
      }

      const paisRaw = data.pais || data.pais_en || "Portugal";
      const paisMatch = PAISES.find(
        (p) =>
          p.pt.toLowerCase() === paisRaw.toLowerCase() ||
          p.en.toLowerCase() === paisRaw.toLowerCase()
      );
      setPais(paisMatch ? paisMatch.pt : paisRaw);

      if (data.latitude && data.longitude) {
        setMapPreview({
          lat: Number(data.latitude),
          lon: Number(data.longitude),
        });
      }

      const strLing = `${data.linguas_faladas || ""} ${
        data.linguas_faladas_en || ""
      }`.toLowerCase();
      setLinguas({
        pt: strLing.includes("portugu"),
        en: strLing.includes("ingl") || strLing.includes("engl"),
        es: strLing.includes("espanh") || strLing.includes("span"),
        fr: strLing.includes("franc") || strLing.includes("fren"),
        de: strLing.includes("alem") || strLing.includes("germ"),
      });

      const fotosIniciais: GaleriaItem[] = [];
      const urlsVistas = new Set<string>();

      if (data.imagem) {
        fotosIniciais.push({
          id: "img_capa_principal",
          previewUrl: data.imagem,
          isCapa: true,
        });
        urlsVistas.add(data.imagem);
      }

      if (Array.isArray(data.galeria)) {
        data.galeria.forEach((url: string, idx: number) => {
          if (url && !urlsVistas.has(url)) {
            fotosIniciais.push({
              id: `img_gal_${idx}`,
              previewUrl: url,
              isCapa: fotosIniciais.length === 0,
            });
            urlsVistas.add(url);
          }
        });
      }
      setGaleria(fotosIniciais);

      if (Array.isArray(data.programas_pdf)) {
        setDocumentosExistentes(data.programas_pdf);
      }

      const fontePerguntas =
        isEn &&
        Array.isArray(data.perguntas_customizadas_en) &&
        data.perguntas_customizadas_en.length > 0
          ? data.perguntas_customizadas_en
          : data.perguntas_customizadas;

      const perguntasReconstruidas: PerguntaUI[] = [];
      if (Array.isArray(fontePerguntas)) {
        fontePerguntas.forEach((raw: string, i: number) => {
          if (raw.startsWith("ESCOLHA|")) {
            const partes = raw.split("|");
            perguntasReconstruidas.push({
              id: `perg_exist_${i}`,
              tipo: "escolha",
              titulo: partes[1] || "",
              opcoes: partes[2] || "",
            });
          } else if (raw.startsWith("TEXTO|")) {
            perguntasReconstruidas.push({
              id: `perg_exist_${i}`,
              tipo: "texto",
              titulo: raw.replace("TEXTO|", ""),
              opcoes: "",
            });
          } else {
            perguntasReconstruidas.push({
              id: `perg_exist_${i}`,
              tipo: "texto",
              titulo: raw,
              opcoes: "",
            });
          }
        });
      }

      let politicaVisivel = isEn
        ? data.politica_cancelamento_en || data.politica_cancelamento || POLITICAS_CANCELAMENTO[0].en
        : data.politica_cancelamento || POLITICAS_CANCELAMENTO[0].pt;

      const polMatch = POLITICAS_CANCELAMENTO.find(
        (p) =>
          p.pt.toLowerCase() === String(data.politica_cancelamento || "").toLowerCase() ||
          p.en.toLowerCase() === String(data.politica_cancelamento_en || "").toLowerCase()
      );
      if (polMatch) {
        politicaVisivel = isEn ? polMatch.en : polMatch.pt;
      }

      const pacotesCarregados: Pacote[] = Array.isArray(data.pacotes)
        ? data.pacotes.map((pac: Pacote) => ({
            ...pac,
            titulo: isEn ? pac.titulo_en || pac.titulo : pac.titulo,
            variantes: Array.isArray(pac.variantes)
              ? pac.variantes.map((v: Variante) => ({
                  ...v,
                  nome: isEn ? v.nome_en || v.nome : v.nome,
                }))
              : [],
          }))
        : [];

      const alojamentosCarregados: OpcaoAlojamento[] = Array.isArray(
        data.opcoes_alojamento
      )
        ? data.opcoes_alojamento.map((aloj: OpcaoAlojamento) => ({
            ...aloj,
            nome: isEn ? aloj.nome_en || aloj.nome : aloj.nome,
          }))
        : [];

      const descontosCarregados: Desconto[] = Array.isArray(data.descontos)
        ? data.descontos.map((desc: Desconto) => ({
            ...desc,
            nome: isEn ? desc.nome_en || desc.nome : desc.nome,
          }))
        : [];

      setFormData({
        nome: isEn ? data.nome_en || data.nome || "" : data.nome || "",
        categoria: data.categoria || "Desporto",
        Distrito: data.Distrito || "Lisboa",
        local: isEn ? data.local_en || data.local || "" : data.local || "",
        idade_min: Number(data.idade_min) || 6,
        idade_max: Number(data.idade_max) || 16,
        vagas_totais: Number(data.vagas_totais) || 30,
        em_breve: Boolean(data.em_breve),
        politica_cancelamento: politicaVisivel,
        tipo_pagamento: data.tipo_pagamento || "100_total",
        descricao: isEn
          ? data.descricao_en || data.descricao || ""
          : data.descricao || "",
        regras_termos: isEn
          ? data.regras_termos_en || data.regras_termos || ""
          : data.regras_termos || "",
        racio_monitores: isEn
          ? data.racio_monitores_en || data.racio_monitores || ""
          : data.racio_monitores || "",
        alimentacao: isEn
          ? data.alimentacao_en || data.alimentacao || ""
          : data.alimentacao || "",
        alojamento: isEn
          ? data.alojamento_en || data.alojamento || ""
          : data.alojamento || "",
        seguro: isEn
          ? data.seguro_en || data.seguro || ""
          : data.seguro || "",
        extra_seguro: Number(data.extra_seguro) || 0,
        tipo_extra_seguro: data.tipo_extra_seguro || "fixo",
        extra_transporte: Number(data.extra_transporte) || 0,
        tipo_extra_transporte: data.tipo_extra_transporte || "diario",
        taxa_matricula: Number(data.taxa_matricula) || 0,
        taxa_material: Number(data.taxa_material) || 0,
        status_aprovacao: data.status_aprovacao || "Pendente",
        contrato_parceiro_url: data.contrato_parceiro_url || null,
        calendario_funcionamento: {
          data_inicio: data.calendario_funcionamento?.data_inicio || "",
          data_fim: data.calendario_funcionamento?.data_fim || "",
          dias_semana: Array.isArray(data.calendario_funcionamento?.dias_semana)
            ? data.calendario_funcionamento.dias_semana
            : [1, 2, 3, 4, 5],
          dias_fechados: Array.isArray(
            data.calendario_funcionamento?.dias_fechados
          )
            ? data.calendario_funcionamento.dias_fechados
            : [],
        },
        pacotes: pacotesCarregados,
        opcoes_alojamento: alojamentosCarregados,
        descontos: descontosCarregados,
        perguntasUI: perguntasReconstruidas,
        regras_comissao: data.regras_comissao || {
          modo: "padrao",
          taxa_programa: Number(data.taxa_comissao) ?? 12,
          taxa_alojamento: 10,
          taxa_extras: 0,
        },
      });
      setFlex(flexibilidadeDoCampo(data));
      setLoading(false);
    };

    fetchData();
  }, [id, lang, isEn, router]);

  // ==========================================
  // HANDLERS DO EDITOR DE AUTARQUIAS
  // ==========================================
  const handleUploadCapaAutarquia = async (
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingCapaAutarquia(true);
    try {
      const {
        data: { session },
      } = await supabase.auth.getSession();
      const uid = session?.user?.id || "autarquia";

      const fileOtimizado = await optimizeImage(file);
      const cleanName = fileOtimizado.name.replace(/[^a-zA-Z0-9._-]/g, "_");
      const fileName = `autarquia_${uid}_${Date.now()}_${cleanName}`;

      const { error: uploadErr } = await supabase.storage
        .from("campos-imagens")
        .upload(fileName, fileOtimizado, {
          upsert: true,
          cacheControl: "31536000",
          contentType: fileOtimizado.type || "image/webp",
        });
      if (uploadErr) throw uploadErr;

      const {
        data: { publicUrl },
      } = supabase.storage.from("campos-imagens").getPublicUrl(fileName);

      setAutarquiaForm((prev) => ({ ...prev, imagem_capa_url: publicUrl }));
    } catch (err: any) {
      alert("Erro ao carregar imagem: " + err.message);
    } finally {
      setUploadingCapaAutarquia(false);
    }
  };

  const handleGravarAutarquia = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();

    if (!autarquiaForm.titulo.trim() || !autarquiaForm.entidade_organizadora.trim()) {
      alert(
        isEn
          ? "Please fill in the program title and organization name."
          : "Preencha o título do programa e o nome da entidade organizadora."
      );
      return;
    }

    if (!autarquiaForm.link_inscricao_extraido.trim()) {
      alert(
        isEn
          ? "Municipal programs require an external registration link."
          : "Os programas de autarquias requerem sempre um link externo de inscrição."
      );
      return;
    }

    setSaving(true);
    try {
      const {
        data: { session },
      } = await supabase.auth.getSession();
      if (!session) throw new Error("Sessão expirada");

      const precoSanitizado = Math.max(0, Number(autarquiaForm.preco_base) || 0);

      const payload = {
        organizador_id: session.user.id,
        titulo: autarquiaForm.titulo.trim(),
        entidade_organizadora: autarquiaForm.entidade_organizadora.trim(),
        distrito: autarquiaForm.distrito || "Lisboa",
        concelho: autarquiaForm.concelho.trim() || null,
        preco_base: precoSanitizado,
        idade_min_global: Number(autarquiaForm.idade_min_global) || 6,
        idade_max_global: Number(autarquiaForm.idade_max_global) || 16,
        data_inicio_global: autarquiaForm.data_inicio_global || null,
        data_fim_global: autarquiaForm.data_fim_global || null,
        datas_encontradas: autarquiaForm.datas_encontradas.trim() || null,
        link_inscricao_extraido: autarquiaForm.link_inscricao_extraido.trim(),
        link_oficial: autarquiaForm.link_oficial.trim() || null,
        email_contato: autarquiaForm.email_contato.trim() || null,
        telefone_contato: autarquiaForm.telefone_contato.trim() || null,
        imagem_capa_url: autarquiaForm.imagem_capa_url.trim() || null,
        logotipo_url: autarquiaForm.logotipo_url.trim() || null,
        descricao_html: autarquiaForm.descricao_html || "",
        is_active: autarquiaForm.is_active,
      };

      if (isNovoAutarquia) {
        const { error } = await supabase
          .from("institucional_iniciativas")
          .insert([payload]);
        if (error) throw error;
      } else {
        const { organizador_id: _owner, ...updatePayload } = payload;
        const { error } = await supabase
          .from("institucional_iniciativas")
          .update(updatePayload)
          .eq("id", id)
          .eq("organizador_id", session.user.id);
        if (error) throw error;
      }

      alert(
        isEn
          ? "Municipal program saved successfully!"
          : "Programa municipal guardado com sucesso!"
      );
      router.push(`/${lang}/admin/campos`);
    } catch (err: any) {
      alert("Erro ao guardar programa municipal: " + err.message);
    } finally {
      setSaving(false);
    }
  };

  const handleApagarAutarquia = async () => {
    const confirmacao = window.confirm(
      isEn
        ? "Are you sure you want to permanently delete this municipal program?"
        : "Tem a certeza que pretende eliminar este programa municipal? Esta ação é irreversível."
    );
    if (!confirmacao) return;

    setDeleting(true);
    try {
      const { error } = await supabase
        .from("institucional_iniciativas")
        .delete()
        .eq("id", id);
      if (error) throw error;
      router.push(`/${lang}/admin/campos`);
    } catch (err: any) {
      alert(err.message);
      setDeleting(false);
    }
  };

  // ==========================================
  // HANDLERS DO MODO CAMPO PRIVADO
  // ==========================================
  const buscarNoMapaManual = async () => {
    if (!formData.local.trim()) return;
    try {
      const paisConsulta = isEn
        ? PAISES.find((p) => p.pt === pais)?.en || pais
        : pais;
      const query = `${formData.local}, ${
        pais === "Portugal" && formData.Distrito ? formData.Distrito + ", " : ""
      }${paisConsulta}`;
      const res = await fetch(
        `https://nominatim.openstreetmap.org/search?format=json&q=${encodeURIComponent(query)}&limit=4`
      );
      const data = await res.json();
      if (Array.isArray(data) && data.length > 0) {
        setAddressSuggestions(data);
        setMapPreview({
          lat: parseFloat(data[0].lat),
          lon: parseFloat(data[0].lon),
        });
      }
    } catch (e) {
      console.error("Geocoding error:", e);
    }
  };

  const handleLinguasChange = (key: keyof typeof linguas) => {
    setLinguas((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const getLinguasString = (target: "pt" | "en") => {
    const mapNomes: Record<string, { pt: string; en: string }> = {
      pt: { pt: "Português", en: "Portuguese" },
      en: { pt: "Inglês", en: "English" },
      es: { pt: "Espanhol", en: "Spanish" },
      fr: { pt: "Francês", en: "French" },
      de: { pt: "Alemão", en: "German" },
    };
    const ativas = Object.entries(linguas)
      .filter(([_, val]) => val)
      .map(([k]) => mapNomes[k][target]);
    return ativas.length > 0
      ? ativas.join(", ")
      : target === "en"
      ? "English"
      : "Português";
  };

  const getCatName = (catId: string) => {
    const found = CATEGORIAS.find((c) => c.id === catId);
    if (!found) return catId;
    return `${found.icon} ${isEn ? found.en : found.pt}`;
  };

  const handleSelectCategoria = (catId: string) => {
    setFormData((prev) => ({ ...prev, categoria: catId }));
    setIsCatDropdownOpen(false);
  };

  const formatAlojamentoTipo = (tipo: "semana" | "dia" | "fixo") => {
    if (isEn) {
      if (tipo === "semana") return "week";
      if (tipo === "dia") return "day";
      return "fixed";
    }
    if (tipo === "semana") return "semana";
    if (tipo === "dia") return "dia";
    return "fixo";
  };

  const toggleDiaSemana = (diaId: number) => {
    setFormData((prev) => {
      const atual = prev.calendario_funcionamento.dias_semana;
      const novos = atual.includes(diaId)
        ? atual.filter((d) => d !== diaId)
        : [...atual, diaId];
      return {
        ...prev,
        calendario_funcionamento: {
          ...prev.calendario_funcionamento,
          dias_semana: novos,
        },
      };
    });
  };

  const adicionarDiaFechado = () => {
    if (!novoDiaFechado) return;
    if (!formData.calendario_funcionamento.dias_fechados.includes(novoDiaFechado)) {
      setFormData((prev) => ({
        ...prev,
        calendario_funcionamento: {
          ...prev.calendario_funcionamento,
          dias_fechados: [
            ...prev.calendario_funcionamento.dias_fechados,
            novoDiaFechado,
          ],
        },
      }));
    }
    setNovoDiaFechado("");
  };

  const removerDiaFechado = (dia: string) => {
    setFormData((prev) => ({
      ...prev,
      calendario_funcionamento: {
        ...prev.calendario_funcionamento,
        dias_fechados: prev.calendario_funcionamento.dias_fechados.filter(
          (d) => d !== dia
        ),
      },
    }));
  };

  const adicionarVariante = () => {
    setNovoPacote((prev) => ({
      ...prev,
      variantes: [
        ...prev.variantes,
        { nome: "", preco: 0, taxa_comissao: null },
      ],
    }));
  };

  const atualizarVariante = (
    idx: number,
    campo: keyof Variante,
    valor: any
  ) => {
    setNovoPacote((prev) => {
      const novas = [...prev.variantes];
      novas[idx] = { ...novas[idx], [campo]: valor };
      return { ...prev, variantes: novas };
    });
  };

  const removerVariante = (idx: number) => {
    setNovoPacote((prev) => ({
      ...prev,
      variantes: prev.variantes.filter((_, i) => i !== idx),
    }));
  };

  const guardarPacote = () => {
    if (!novoPacote.titulo.trim()) {
      alert(
        isEn
          ? "Please enter a package name."
          : "Indique um nome para o pacote de preços."
      );
      return;
    }
    const variantesLimpas = novoPacote.variantes.filter(
      (v) => v.nome.trim() !== "" && Number(v.preco) >= 0
    );
    if (variantesLimpas.length === 0) {
      alert(
        isEn
          ? "Add at least one valid price option."
          : "Adicione pelo menos uma opção de preço válida."
      );
      return;
    }

    const pacoteFinal: Pacote = {
      ...novoPacote,
      id: novoPacote.id || `pac_${Date.now()}`,
      variantes: variantesLimpas,
    };

    setFormData((prev) => {
      const existe = prev.pacotes.some((p) => p.id === pacoteFinal.id);
      return {
        ...prev,
        pacotes: existe
          ? prev.pacotes.map((p) => (p.id === pacoteFinal.id ? pacoteFinal : p))
          : [...prev.pacotes, pacoteFinal],
      };
    });

    setNovoPacote({
      id: "",
      titulo: "",
      tipo: "semana",
      quantidade: 1,
      variantes: [
        { nome: isEn ? "Base Price" : "Preço Base", preco: 150, taxa_comissao: null },
      ],
    });
    setIsPacoteModalOpen(false);
  };

  const eliminarPacote = (idPac: string) => {
    setFormData((prev) => ({
      ...prev,
      pacotes: prev.pacotes.filter((p) => p.id !== idPac),
    }));
  };

  const guardarAlojamento = () => {
    if (!novoAlojamento.nome.trim()) return;
    const itemFinal: OpcaoAlojamento = {
      ...novoAlojamento,
      id: novoAlojamento.id || `aloj_${Date.now()}`,
    };
    setFormData((prev) => {
      const existe = prev.opcoes_alojamento.some((a) => a.id === itemFinal.id);
      return {
        ...prev,
        opcoes_alojamento: existe
          ? prev.opcoes_alojamento.map((a) =>
              a.id === itemFinal.id ? itemFinal : a
            )
          : [...prev.opcoes_alojamento, itemFinal],
      };
    });
    setIsAlojamentoModalOpen(false);
  };

  const eliminarAlojamento = (idAloj: string) => {
    setFormData((prev) => ({
      ...prev,
      opcoes_alojamento: prev.opcoes_alojamento.filter((a) => a.id !== idAloj),
    }));
  };

  const guardarDesconto = () => {
    if (!novoDesconto.nome.trim()) return;
    const itemFinal: Desconto = {
      ...novoDesconto,
      id: novoDesconto.id || `desc_${Date.now()}`,
    };
    setFormData((prev) => ({
      ...prev,
      descontos: [...prev.descontos, itemFinal],
    }));
    setNovoDesconto({ id: "", nome: "", percentagem: 10, acumulavel: false });
    setIsDescontoModalOpen(false);
  };

  const eliminarDesconto = (idDesc: string) => {
    setFormData((prev) => ({
      ...prev,
      descontos: prev.descontos.filter((d) => d.id !== idDesc),
    }));
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    if (!e.target.files) return;
    const filesArray = Array.from(e.target.files);
    e.target.value = "";
    // Sem limite de tamanho por fotografia: otimiza/comprime no browser
    // (em sequência, para não esgotar memória com ficheiros grandes).
    const { files: otimizados, errors } = await optimizeImages(filesArray, {
      isEn,
    });
    if (errors.length) {
      alert(errors.map((erro) => erro.message).join("\n"));
    }
    if (!otimizados.length) return;

    setGaleria((prev) => {
      const novosItens: GaleriaItem[] = otimizados.map((file, idx) => ({
        id: `img_${Date.now()}_${idx}`,
        file,
        previewUrl: URL.createObjectURL(file),
        isCapa: prev.length === 0 && idx === 0,
      }));
      return [...prev, ...novosItens];
    });
  };

  const setComoCapa = (idImg: string) => {
    setGaleria((prev) =>
      prev.map((img) => ({ ...img, isCapa: img.id === idImg }))
    );
  };

  const removerImagem = (idImg: string) => {
    setGaleria((prev) => {
      const filtrada = prev.filter((img) => img.id !== idImg);
      if (filtrada.length > 0 && !filtrada.some((i) => i.isCapa)) {
        filtrada[0].isCapa = true;
      }
      return filtrada;
    });
  };

  const handleDocSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    if (!e.target.files) return;
    const selecionados = Array.from(e.target.files);
    e.target.value = "";
    const validos: File[] = [];
    for (const ficheiro of selecionados) {
      const erro = validarBrochura(ficheiro, isEn);
      if (erro) {
        alert(erro);
        continue;
      }
      if (!(await temAssinaturaPdf(ficheiro))) {
        alert(
          isEn
            ? `"${ficheiro.name}" is not a valid PDF file.`
            : `"${ficheiro.name}" não é um ficheiro PDF válido.`
        );
        continue;
      }
      validos.push(ficheiro);
    }
    if (documentosExistentes.length + documentos.length + validos.length > BROCHURA_MAX_FICHEIROS) {
      alert(
        isEn
          ? `Maximum ${BROCHURA_MAX_FICHEIROS} brochure PDFs per camp.`
          : `Máximo de ${BROCHURA_MAX_FICHEIROS} brochuras PDF por campo.`
      );
      return;
    }
    setDocumentos((prev) => [...prev, ...validos]);
  };

  const removeDocExistente = (idx: number) => {
    setDocumentosExistentes((prev) => prev.filter((_, i) => i !== idx));
  };

  const removeNovoDoc = (idx: number) => {
    setDocumentos((prev) => prev.filter((_, i) => i !== idx));
  };

  const adicionarPergunta = (tipo: "texto" | "escolha") => {
    setFormData((prev) => ({
      ...prev,
      perguntasUI: [
        ...prev.perguntasUI,
        { id: `perg_${Date.now()}`, tipo, titulo: "", opcoes: "" },
      ],
    }));
  };

  const atualizarPergunta = (
    idPerg: string,
    campo: keyof PerguntaUI,
    valor: string
  ) => {
    setFormData((prev) => ({
      ...prev,
      perguntasUI: prev.perguntasUI.map((p) =>
        p.id === idPerg ? { ...p, [campo]: valor } : p
      ),
    }));
  };

  const removerPergunta = (idPerg: string) => {
    setFormData((prev) => ({
      ...prev,
      perguntasUI: prev.perguntasUI.filter((p) => p.id !== idPerg),
    }));
  };

  const handleApagarCampo = async () => {
    const confirmacao = window.confirm(
      isEn
        ? "ATTENTION: Are you sure you want to permanently delete this camp? This action cannot be undone."
        : "ATENÇÃO: Tem a certeza absoluta que pretende eliminar este campo? Esta ação é irreversível."
    );
    if (!confirmacao) return;

    setDeleting(true);
    try {
      const { data: { session } } = await supabase.auth.getSession();
      const { error } = await supabase.from("campos").delete().eq("id", id).eq("organizador_id", organizador?.id || session?.user.id);
      if (error) throw error;
      router.push(`/${lang}/admin/campos`);
    } catch (err: any) {
      alert(err.message);
      setDeleting(false);
    }
  };

  const traduzirTexto = async (texto: string, pair: "pt|en" | "en|pt") => {
    if (!texto || !texto.trim()) return "";
    try {
      const res = await fetch(
        `https://api.mymemory.translated.net/get?q=${encodeURIComponent(
          texto.substring(0, 480)
        )}&langpair=${pair}`
      );
      const data = await res.json();
      return data?.responseData?.translatedText || texto;
    } catch {
      return texto;
    }
  };

  const gerarParBilingue = async (textoAtual: string) => {
    if (!textoAtual || !textoAtual.trim()) {
      return { pt: "", en: "" };
    }
    if (isEn) {
      const pt = await traduzirTexto(textoAtual, "en|pt");
      return { pt, en: textoAtual };
    } else {
      const en = await traduzirTexto(textoAtual, "pt|en");
      return { pt: textoAtual, en };
    }
  };

  const handleGravarCampo = async () => {
    if (!formData.nome.trim() || !formData.local.trim() || !formData.descricao.trim()) {
      alert(
        isEn
          ? "Please fill in the name, location, and description."
          : "Preencha o nome, localização e descrição do programa."
      );
      return;
    }
    // Se NÃO estiver em modo "Em Breve / Pré-Lançamento", exige pelo menos 1 pacote de preços
    if (!formData.em_breve && formData.pacotes.length === 0) {
      alert(
        isEn
          ? "Create at least 1 pricing package in Step 2 (or enable 'Coming Soon / Preview Mode')."
          : "Crie pelo menos 1 pacote de preços no Passo 2 (ou ative o modo 'Inscrições em Breve / Pré-Visualização')."
      );
      return;
    }
    if (galeria.length === 0) {
      alert(
        isEn
          ? "Keep at least 1 photo in your gallery."
          : "Mantenha pelo menos 1 fotografia no campo."
      );
      return;
    }

    setSaving(true);
    setStatusText(
      isEn
        ? "Optimizing & uploading Full HD WebP photos..."
        : "A otimizar (WebP Full HD) e enviar fotografias..."
    );

    try {
      const {
        data: { session },
      } = await supabase.auth.getSession();
      if (!session) throw new Error(isEn ? "Session expired" : "Sessão expirada");

      const uploadedUrls: string[] = [];
      let capaUrl = "";

      for (let idx = 0; idx < galeria.length; idx++) {
        const img = galeria[idx];
        let finalUrl = img.previewUrl;
        if (img.file) {
          setStatusText(
            isEn
              ? `Uploading photo ${idx + 1} of ${galeria.length}...`
              : `A enviar foto ${idx + 1} de ${galeria.length}...`
          );
          const fileOtimizado = await optimizeImage(img.file);
          const cleanName = fileOtimizado.name.replace(/[^a-zA-Z0-9._-]/g, "_");
          const fileName = `${session.user.id}_${Date.now()}_${idx}_${cleanName}`;
          const { error: uploadError } = await supabase.storage
            .from("campos-imagens")
            .upload(fileName, fileOtimizado, {
              cacheControl: "31536000",
              contentType: fileOtimizado.type || "image/webp",
            });
          if (uploadError)
            throw new Error(
              `${isEn ? "Error uploading photo: " : "Erro ao enviar foto: "}${
                uploadError.message
              }`
            );
          const {
            data: { publicUrl },
          } = supabase.storage.from("campos-imagens").getPublicUrl(fileName);
          finalUrl = publicUrl;
        }

        if (img.isCapa) {
          capaUrl = finalUrl;
        } else {
          uploadedUrls.push(finalUrl);
        }
      }
      if (!capaUrl && uploadedUrls.length > 0) {
        capaUrl = uploadedUrls.shift()!;
      }

      const novosDocsUploaded: { nome: string; url: string }[] = [];
      for (const doc of documentos) {
        const cleanDocName = doc.name.replace(/[^a-zA-Z0-9._-]/g, "_");
        const fileName = `${session.user.id}_${Date.now()}_${cleanDocName}`;
        const { error: docErr } = await supabase.storage
          .from("campos-documentos")
          .upload(fileName, doc, {
            cacheControl: "31536000",
            contentType: "application/pdf",
          });
        if (docErr)
          throw new Error(
            `${isEn ? "Error uploading PDF: " : "Erro ao carregar PDF: "}${
              docErr.message
            }`
          );
        const {
          data: { publicUrl },
        } = supabase.storage.from("campos-documentos").getPublicUrl(fileName);
        novosDocsUploaded.push({ nome: doc.name, url: publicUrl });
      }
      const programasDocsFinais = [...documentosExistentes, ...novosDocsUploaded];

      let coordsFinais = mapPreview;
      if (!coordsFinais && formData.local.trim()) {
        try {
          const q = `${formData.local}, ${pais}`;
          const r = await fetch(
            `https://nominatim.openstreetmap.org/search?format=json&q=${encodeURIComponent(q)}&limit=1`
          );
          const d = await r.json();
          if (Array.isArray(d) && d.length > 0) {
            coordsFinais = { lat: parseFloat(d[0].lat), lon: parseFloat(d[0].lon) };
          }
        } catch {}
      }

      setStatusText(
        isEn ? "Syncing translations..." : "A sincronizar traduções..."
      );

      const paisEn = PAISES.find((p) => p.pt === pais)?.en || pais;
      const categoriaObj = CATEGORIAS.find((c) => c.id === formData.categoria);
      const categoriaEn = categoriaObj ? categoriaObj.en : formData.categoria;

      const linguasPt = getLinguasString("pt");
      const linguasEn = getLinguasString("en");

      const polPadrao = POLITICAS_CANCELAMENTO.find(
        (p) =>
          p.pt === formData.politica_cancelamento ||
          p.en === formData.politica_cancelamento
      );
      const politicaPar = polPadrao
        ? { pt: polPadrao.pt, en: polPadrao.en }
        : await gerarParBilingue(formData.politica_cancelamento);

      const [
        nomePar,
        localPar,
        descricaoPar,
        alimentacaoPar,
        alojamentoPar,
        seguroPar,
        regrasPar,
        racioPar,
      ] = await Promise.all([
        gerarParBilingue(formData.nome),
        gerarParBilingue(formData.local),
        gerarParBilingue(formData.descricao),
        gerarParBilingue(formData.alimentacao),
        gerarParBilingue(formData.alojamento),
        gerarParBilingue(formData.seguro),
        gerarParBilingue(formData.regras_termos),
        gerarParBilingue(formData.racio_monitores),
      ]);

      const perguntasLimpas = formData.perguntasUI.filter(
        (p) => p.titulo.trim() !== ""
      );
      const perguntasFormatadasPT: string[] = [];
      const perguntasFormatadasEN: string[] = [];

      for (const p of perguntasLimpas) {
        const tituloPar = await gerarParBilingue(p.titulo.trim());
        if (p.tipo === "escolha") {
          const opcoesArray = p.opcoes
            .split(",")
            .map((o) => o.trim())
            .filter(Boolean);
          const opcoesPares = await Promise.all(
            opcoesArray.map((o) => gerarParBilingue(o))
          );
          perguntasFormatadasPT.push(
            `ESCOLHA|${tituloPar.pt}|${opcoesPares.map((x) => x.pt).join(", ")}`
          );
          perguntasFormatadasEN.push(
            `ESCOLHA|${tituloPar.en}|${opcoesPares.map((x) => x.en).join(", ")}`
          );
        } else {
          perguntasFormatadasPT.push(`TEXTO|${tituloPar.pt}`);
          perguntasFormatadasEN.push(`TEXTO|${tituloPar.en}`);
        }
      }

      const pacotesFormatados = await Promise.all(
        formData.pacotes.map(async (pac) => {
          const tituloPar = await gerarParBilingue(pac.titulo);
          const variantesFormatadas = await Promise.all(
            pac.variantes.map(async (varis) => {
              const varPar = await gerarParBilingue(varis.nome);
              return { ...varis, nome: varPar.pt, nome_en: varPar.en };
            })
          );
          return {
            ...pac,
            titulo: tituloPar.pt,
            titulo_en: tituloPar.en,
            variantes: variantesFormatadas,
          };
        })
      );

      const alojamentosFormatados = await Promise.all(
        formData.opcoes_alojamento.map(async (aloj) => {
          const nomeParAloj = await gerarParBilingue(aloj.nome);
          return { ...aloj, nome: nomeParAloj.pt, nome_en: nomeParAloj.en };
        })
      );

      const descontosFormatados = await Promise.all(
        formData.descontos.map(async (desc) => {
          const nomeParDesc = await gerarParBilingue(desc.nome);
          return { ...desc, nome: nomeParDesc.pt, nome_en: nomeParDesc.en };
        })
      );

      const todosPrecos = pacotesFormatados
        .flatMap((p) => p.variantes.map((v) => Math.max(0, Number(v.preco) || 0)));
      const precoMinimo = todosPrecos.length > 0 ? Math.min(...todosPrecos) : 0;

      const isPersonalizado =
        formData.regras_comissao.modo === "personalizado";
      const taxaComissaoCampo = isPersonalizado
        ? formData.regras_comissao.taxa_programa
        : perfilParceiro.taxa_comissao;
      const baseComissaoCampo = isPersonalizado
        ? formData.regras_comissao.taxa_extras > 0
          ? "total"
          : "apenas_programa"
        : perfilParceiro.base_comissao;

      // Editar nunca concede aprovação nova: só preserva a já existente.
      const statusFinal =
        formData.status_aprovacao === "Aprovado" ? "Aprovado" : "Pendente de Revisão";

      setStatusText(isEn ? "Saving changes..." : "A guardar alterações...");

      const { error } = await supabase
        .from("campos")
        .update({
          nome: nomePar.pt,
          nome_en: nomePar.en,
          pais,
          pais_en: paisEn,
          Distrito: pais === "Portugal" ? formData.Distrito : null,
          Distrito_en: pais === "Portugal" ? formData.Distrito : null,
          local: localPar.pt,
          local_en: localPar.en,
          latitude: coordsFinais ? coordsFinais.lat : null,
          longitude: coordsFinais ? coordsFinais.lon : null,
          linguas_faladas: linguasPt,
          linguas_faladas_en: linguasEn,
          idade_min: formData.idade_min,
          idade_max: formData.idade_max,
          idade: `${formData.idade_min} aos ${formData.idade_max} anos`,
          idade_en: `${formData.idade_min} to ${formData.idade_max} years`,
          preco: precoMinimo,
          vagas_totais: formData.vagas_totais,
          em_breve: formData.em_breve,
          categoria: formData.categoria,
          categoria_en: categoriaEn,
          politica_cancelamento: politicaPar.pt,
          politica_cancelamento_en: politicaPar.en,
          tipo_pagamento: tipoPagamentoDeSinal(flex.sinal_percentagem),
          descricao: descricaoPar.pt,
          descricao_en: descricaoPar.en,
          regras_termos: regrasPar.pt,
          regras_termos_en: regrasPar.en,
          imagem: capaUrl,
          galeria: uploadedUrls,
          programas_pdf: programasDocsFinais,
          perguntas_customizadas: perguntasFormatadasPT,
          perguntas_customizadas_en: perguntasFormatadasEN,
          calendario_funcionamento: calendarioComFlexibilidade(formData.calendario_funcionamento, flex),
          pacotes: pacotesFormatados,
          opcoes_alojamento: alojamentosFormatados,
          regras_comissao: formData.regras_comissao,
          taxa_comissao: taxaComissaoCampo,
          base_comissao: baseComissaoCampo,
          modalidade_reserva: perfilParceiro.modalidade_reserva,
          descontos: descontosFormatados,
          status_aprovacao: statusFinal,
          racio_monitores: racioPar.pt,
          racio_monitores_en: racioPar.en,
          alimentacao: alimentacaoPar.pt,
          alimentacao_en: alimentacaoPar.en,
          alojamento: alojamentoPar.pt,
          alojamento_en: alojamentoPar.en,
          seguro: seguroPar.pt,
          seguro_en: seguroPar.en,
          extra_seguro: formData.extra_seguro,
          tipo_extra_seguro: formData.tipo_extra_seguro,
          extra_transporte: formData.extra_transporte,
          tipo_extra_transporte: formData.tipo_extra_transporte,
          taxa_matricula: formData.taxa_matricula,
          taxa_material: formData.taxa_material,
        })
        .eq("id", id)
        .eq("organizador_id", organizador?.id || session.user.id);

      if (error) throw error;

      alert(
        isEn
          ? "Camp updated successfully!"
          : "Alterações guardadas e publicadas com sucesso!"
      );
      router.push(`/${lang}/admin/campos`);
    } catch (err: any) {
      alert(
        (isEn ? "Error updating camp: " : "Erro ao atualizar campo: ") +
          err.message
      );
    } finally {
      setSaving(false);
      setStatusText("");
    }
  };

  if (loading) {
    return (
      <div className="p-12 text-center text-slate-400 font-bold text-sm uppercase tracking-widest animate-pulse">
        {isEn ? "Loading program data..." : "A carregar dados do programa..."}
      </div>
    );
  }

  // ==========================================================================
  // RENDERIZAÇÃO MODO AUTARQUIA (public.institucional_iniciativas)
  // ==========================================================================
  if (modoAutarquia) {
    const isGratuito = Number(autarquiaForm.preco_base) <= 0;

    return (
      <div className="max-w-4xl mx-auto font-sans pb-20 text-[#0F172A]">
        <div className="mb-8">
          <div className="flex flex-wrap items-center justify-between gap-4 mb-4">
            <Link
              href={`/${lang}/admin/campos`}
              className="inline-flex items-center gap-2 text-xs font-black uppercase tracking-widest text-slate-400 hover:text-slate-800 no-underline"
            >
              &larr; {isEn ? "Back to Programs" : "Voltar aos Programas"}
            </Link>

            <div className="flex items-center gap-3">
              {!isNovoAutarquia && (
                <button
                  type="button"
                  onClick={handleApagarAutarquia}
                  disabled={deleting || saving}
                  className="bg-red-50 hover:bg-red-100 text-red-600 border border-red-200 font-black uppercase tracking-widest text-[11px] px-4 py-2.5 rounded-xl cursor-pointer transition-colors"
                >
                   {deleting ? "..." : isEn ? "Delete" : "Eliminar"}
                </button>
              )}
              <button
                type="button"
                onClick={() => handleGravarAutarquia()}
                disabled={saving}
                className="bg-[#16A34A] hover:bg-green-700 text-white font-black uppercase tracking-widest text-xs px-6 py-2.5 rounded-xl shadow-md cursor-pointer transition-colors border-0"
              >
                {saving
                  ? isEn
                    ? "Saving..."
                    : "A Guardar..."
                  : isEn
                  ? "✓ Save Municipal Program"
                  : "✓ Guardar Programa"}
              </button>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 mb-2">
            <span className="bg-[#0F172A] text-white text-[10px] font-black uppercase tracking-widest px-2.5 py-1 rounded-md">
               {isEn ? "Municipal Initiative" : "Programa de Autarquia"}
            </span>
            <span className="bg-[#2563EB] text-white text-[10px] font-black uppercase tracking-widest px-2.5 py-1 rounded-md">
               {isEn ? "Always External Link" : "Sempre Link Externo"}
            </span>
          </div>

          <h1 className="text-2xl md:text-3xl font-black text-slate-900 m-0 tracking-tight">
            {isNovoAutarquia
              ? isEn
                ? "New Municipal Program"
                : "Novo Programa Municipal"
              : autarquiaForm.titulo || "Editar Programa Municipal"}
          </h1>
        </div>

        <form
          onSubmit={handleGravarAutarquia}
          className="bg-white rounded-3xl border border-slate-200 shadow-sm p-6 md:p-10 space-y-8"
        >
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="md:col-span-2">
              <label className="block text-[11px] font-black text-slate-400 uppercase tracking-widest mb-2">
                {isEn ? "Program Title *" : "Título do Programa *"}
              </label>
              <input
                type="text"
                required
                value={autarquiaForm.titulo}
                onChange={(e) =>
                  setAutarquiaForm({ ...autarquiaForm, titulo: e.target.value })
                }
                placeholder="Ex: Cascais em Férias – Programas de Verão 2027"
                className="w-full p-4 bg-slate-50 border border-slate-200 rounded-xl font-bold text-slate-800 outline-none focus:border-[#2563EB] focus:bg-white"
              />
            </div>

            <div className="md:col-span-2">
              <label className="block text-[11px] font-black text-slate-400 uppercase tracking-widest mb-2">
                {isEn ? "Organizing Entity *" : "Entidade Organizadora *"}
              </label>
              <input
                type="text"
                required
                value={autarquiaForm.entidade_organizadora}
                onChange={(e) =>
                  setAutarquiaForm({
                    ...autarquiaForm,
                    entidade_organizadora: e.target.value,
                  })
                }
                placeholder="Ex: Câmara Municipal de Cascais / Cascais Ambiente"
                className="w-full p-4 bg-slate-50 border border-slate-200 rounded-xl font-bold text-slate-800 outline-none focus:border-[#2563EB] focus:bg-white"
              />
            </div>

            <div>
              <label className="block text-[11px] font-black text-slate-400 uppercase tracking-widest mb-2">
                {isEn ? "District *" : "Distrito *"}
              </label>
              <SelectCustom
                value={autarquiaForm.distrito}
                onChange={(v) =>
                  setAutarquiaForm({
                    ...autarquiaForm,
                    distrito: v,
                  })
                }
                className="w-full p-4 bg-slate-50 border border-slate-200 rounded-xl font-bold text-slate-800 outline-none"
                options={DISTRITOS_PT.map((d) => ({ value: d, label: d }))}
              />
            </div>

            <div>
              <label className="block text-[11px] font-black text-slate-400 uppercase tracking-widest mb-2">
                {isEn ? "Municipality / Concelho *" : "Concelho *"}
              </label>
              <input
                type="text"
                required
                value={autarquiaForm.concelho}
                onChange={(e) =>
                  setAutarquiaForm({
                    ...autarquiaForm,
                    concelho: e.target.value,
                  })
                }
                placeholder="Ex: Cascais"
                className="w-full p-4 bg-slate-50 border border-slate-200 rounded-xl font-bold text-slate-800 outline-none focus:border-[#2563EB] focus:bg-white"
              />
            </div>
          </div>

          <div className="pt-6 border-t border-slate-100 grid grid-cols-1 md:grid-cols-3 gap-6">
            <div className="bg-emerald-50/60 border border-emerald-200 p-4 rounded-2xl">
              <div className="flex items-center justify-between mb-2">
                <label className="block text-[10px] font-black text-emerald-900 uppercase tracking-widest">
                  {isEn ? "Base Cost (€)" : "Custo Base (€)"}
                </label>
                <button
                  type="button"
                  onClick={() =>
                    setAutarquiaForm({ ...autarquiaForm, preco_base: 0 })
                  }
                  className="text-[10px] font-black uppercase tracking-wider bg-[#16A34A] text-white px-2.5 py-1 rounded-md border-0 cursor-pointer"
                >
                  {isEn ? "Set Free (0€)" : "Gratuito (0€)"}
                </button>
              </div>
              <input
                type="number"
                min="0"
                step="0.01"
                value={autarquiaForm.preco_base}
                onChange={(e) =>
                  setAutarquiaForm({
                    ...autarquiaForm,
                    preco_base: Math.max(0, Number(e.target.value)),
                  })
                }
                className="w-full p-3 bg-white border border-emerald-300 rounded-xl font-black text-lg text-[#16A34A] outline-none"
              />
              <p className="text-[11px] font-bold text-emerald-800 mt-2 mb-0">
                {isGratuito
                  ? isEn
                    ? "✓ Displayed as Free (0€)"
                    : "✓ Será apresentado como Gratuito (0€)"
                  : isEn
                  ? `Displayed as: From ${autarquiaForm.preco_base}€`
                  : `Apresentado como: Desde ${autarquiaForm.preco_base}€`}
              </p>
            </div>

            <div>
              <label className="block text-[11px] font-black text-slate-400 uppercase tracking-widest mb-2">
                {isEn ? "Minimum Age" : "Idade Mínima"}
              </label>
              <input
                type="number"
                min="3"
                max="25"
                value={autarquiaForm.idade_min_global}
                onChange={(e) =>
                  setAutarquiaForm({
                    ...autarquiaForm,
                    idade_min_global: Number(e.target.value),
                  })
                }
                className="w-full p-4 bg-slate-50 border border-slate-200 rounded-xl font-black text-center text-slate-800 outline-none"
              />
            </div>

            <div>
              <label className="block text-[11px] font-black text-slate-400 uppercase tracking-widest mb-2">
                {isEn ? "Maximum Age" : "Idade Máxima"}
              </label>
              <input
                type="number"
                min="3"
                max="25"
                value={autarquiaForm.idade_max_global}
                onChange={(e) =>
                  setAutarquiaForm({
                    ...autarquiaForm,
                    idade_max_global: Number(e.target.value),
                  })
                }
                className="w-full p-4 bg-slate-50 border border-slate-200 rounded-xl font-black text-center text-slate-800 outline-none"
              />
            </div>
          </div>

          <div className="pt-6 border-t border-slate-100 space-y-4">
            <h2 className="text-lg font-black text-slate-900 m-0">
               {isEn ? "External Registration & Website" : "Inscrição Externa & Site Oficial"}
            </h2>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div>
                <label className="block text-[11px] font-black text-[#2563EB] uppercase tracking-widest mb-2">
                  {isEn
                    ? "External Registration URL *"
                    : "Link Direto de Inscrição Externa *"}
                </label>
                <input
                  type="url"
                  required
                  value={autarquiaForm.link_inscricao_extraido}
                  onChange={(e) =>
                    setAutarquiaForm({
                      ...autarquiaForm,
                      link_inscricao_extraido: e.target.value,
                    })
                  }
                  placeholder="https://atividadesnatureza.cascais.pt/..."
                  className="w-full p-4 bg-blue-50/40 border border-blue-200 rounded-xl font-bold text-slate-800 outline-none focus:border-[#2563EB]"
                />
              </div>

              <div>
                <label className="block text-[11px] font-black text-slate-400 uppercase tracking-widest mb-2">
                  {isEn ? "Official Program Website" : "Link da Página Oficial"}
                </label>
                <input
                  type="url"
                  value={autarquiaForm.link_oficial}
                  onChange={(e) =>
                    setAutarquiaForm({
                      ...autarquiaForm,
                      link_oficial: e.target.value,
                    })
                  }
                  placeholder="https://www.cascais.pt/projeto/..."
                  className="w-full p-4 bg-slate-50 border border-slate-200 rounded-xl font-bold text-slate-800 outline-none focus:border-[#2563EB]"
                />
              </div>
            </div>
          </div>

          <div className="pt-6 border-t border-slate-100 grid grid-cols-1 md:grid-cols-2 gap-6">
            <div>
              <label className="block text-[11px] font-black text-slate-400 uppercase tracking-widest mb-2">
                {isEn ? "Start Date" : "Data de Início (Ref.)"}
              </label>
              <input
                type="date"
                value={autarquiaForm.data_inicio_global}
                onChange={(e) =>
                  setAutarquiaForm({
                    ...autarquiaForm,
                    data_inicio_global: e.target.value,
                  })
                }
                className="w-full p-3.5 bg-slate-50 border border-slate-200 rounded-xl font-bold text-slate-800"
              />
            </div>

            <div>
              <label className="block text-[11px] font-black text-slate-400 uppercase tracking-widest mb-2">
                {isEn ? "End Date" : "Data de Fim (Ref.)"}
              </label>
              <input
                type="date"
                value={autarquiaForm.data_fim_global}
                onChange={(e) =>
                  setAutarquiaForm({
                    ...autarquiaForm,
                    data_fim_global: e.target.value,
                  })
                }
                className="w-full p-3.5 bg-slate-50 border border-slate-200 rounded-xl font-bold text-slate-800"
              />
            </div>

            <div className="md:col-span-2">
              <label className="block text-[11px] font-black text-slate-400 uppercase tracking-widest mb-2">
                {isEn
                  ? "Schedule / Dates Summary"
                  : "Resumo das Datas / Turnos"}
              </label>
              <input
                type="text"
                value={autarquiaForm.datas_encontradas}
                onChange={(e) =>
                  setAutarquiaForm({
                    ...autarquiaForm,
                    datas_encontradas: e.target.value,
                  })
                }
                placeholder="Ex: Verão 2027 (Junho a Setembro — semanalmente de 2.ª a 6.ª feira)"
                className="w-full p-4 bg-slate-50 border border-slate-200 rounded-xl font-bold text-slate-800 outline-none"
              />
            </div>

            <div>
              <label className="block text-[11px] font-black text-slate-400 uppercase tracking-widest mb-2">
                {isEn ? "Contact Email" : "E-mail de Contacto"}
              </label>
              <input
                type="email"
                value={autarquiaForm.email_contato}
                onChange={(e) =>
                  setAutarquiaForm({
                    ...autarquiaForm,
                    email_contato: e.target.value,
                  })
                }
                className="w-full p-4 bg-slate-50 border border-slate-200 rounded-xl font-bold text-slate-800 outline-none"
              />
            </div>

            <div>
              <label className="block text-[11px] font-black text-slate-400 uppercase tracking-widest mb-2">
                {isEn ? "Contact Phone" : "Telefone de Contacto"}
              </label>
              <input
                type="text"
                value={autarquiaForm.telefone_contato}
                onChange={(e) =>
                  setAutarquiaForm({
                    ...autarquiaForm,
                    telefone_contato: e.target.value,
                  })
                }
                className="w-full p-4 bg-slate-50 border border-slate-200 rounded-xl font-bold text-slate-800 outline-none"
              />
            </div>
          </div>

          <div className="pt-6 border-t border-slate-100 space-y-6">
            <div>
              <label className="block text-[11px] font-black text-slate-400 uppercase tracking-widest mb-2">
                {isEn
                  ? "Program Description (HTML or Text)"
                  : "Descrição Completa e Programas (HTML ou Texto)"}
              </label>
              <textarea
                rows={8}
                value={autarquiaForm.descricao_html}
                onChange={(e) =>
                  setAutarquiaForm({
                    ...autarquiaForm,
                    descricao_html: e.target.value,
                  })
                }
                className="w-full p-4 bg-slate-50 border border-slate-200 rounded-xl text-sm font-medium text-slate-800 outline-none focus:border-[#2563EB] leading-relaxed"
              />
            </div>

            <div className="bg-slate-50 border border-slate-200 rounded-2xl p-5 flex flex-col sm:flex-row items-start sm:items-center gap-5">
              <div className="w-32 h-24 rounded-xl bg-white border border-slate-200 overflow-hidden flex items-center justify-center shrink-0">
                {autarquiaForm.imagem_capa_url ? (
                  <img
                    src={autarquiaForm.imagem_capa_url}
                    alt="Capa"
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <span className="text-2xl"><Landmark className="inline-block h-5 w-5 shrink-0" aria-hidden="true" /></span>
                )}
              </div>
              <div className="flex-1 w-full space-y-2">
                <label className="block text-[11px] font-black text-slate-500 uppercase tracking-widest">
                  {isEn
                    ? "Cover Image (Auto-optimized Full HD WebP)"
                    : "Imagem de Capa (Otimizada automaticamente para WebP Full HD)"}
                </label>
                <div className="flex flex-wrap gap-2">
                  <label className="bg-[#2563EB] hover:bg-blue-700 text-white text-xs font-black uppercase tracking-widest px-4 py-2.5 rounded-xl cursor-pointer">
                    {uploadingCapaAutarquia
                      ? "..."
                      : isEn
                      ? "Upload Image"
                      : "Carregar Foto"}
                    <input
                      type="file"
                      accept="image/*"
                      onChange={handleUploadCapaAutarquia}
                      className="hidden"
                    />
                  </label>
                  <input
                    type="url"
                    value={autarquiaForm.imagem_capa_url}
                    onChange={(e) =>
                      setAutarquiaForm({
                        ...autarquiaForm,
                        imagem_capa_url: e.target.value,
                      })
                    }
                    placeholder="Ou cole o URL direto da imagem..."
                    className="flex-1 min-w-[200px] px-3 py-2 bg-white border border-slate-200 rounded-xl text-xs font-bold"
                  />
                </div>
              </div>
            </div>

            <label className="flex items-center justify-between bg-slate-50 p-5 rounded-2xl border border-slate-200 cursor-pointer">
              <div>
                <span className="block text-sm font-black text-slate-900">
                  {isEn
                    ? "Published on Municipalities Page"
                    : "Publicado na Página de Autarquias"}
                </span>
                <span className="text-xs font-medium text-slate-500">
                  {isEn
                    ? "Turn off to hide this program while updating dates for the next season."
                    : "Desative para ocultar temporariamente enquanto atualiza as datas da próxima edição."}
                </span>
              </div>
              <input
                type="checkbox"
                checked={autarquiaForm.is_active}
                onChange={(e) =>
                  setAutarquiaForm({
                    ...autarquiaForm,
                    is_active: e.target.checked,
                  })
                }
                className="w-6 h-6 accent-[#16A34A]"
              />
            </label>
          </div>

          <div className="pt-6 border-t border-slate-100 flex justify-end gap-3">
            <Link
              href={`/${lang}/admin/campos`}
              className="px-6 py-3.5 font-bold text-slate-600 bg-slate-100 rounded-xl no-underline text-xs uppercase tracking-widest"
            >
              {isEn ? "Cancel" : "Cancelar"}
            </Link>
            <button
              type="submit"
              disabled={saving}
              className="bg-[#16A34A] hover:bg-green-700 text-white font-black px-8 py-3.5 rounded-xl shadow-lg disabled:opacity-50 uppercase tracking-widest text-xs cursor-pointer border-0"
            >
              {saving
                ? isEn
                  ? "Saving..."
                  : "A Guardar..."
                : isEn
                ? "✓ Save Municipal Program"
                : "✓ Guardar Programa"}
            </button>
          </div>
        </form>
      </div>
    );
  }

  // ==========================================================================
  // RENDERIZAÇÃO MODO PARCEIRO PRIVADO (public.campos — 3 PASSOS)
  // ==========================================================================
  const paisParaMapa = isEn
    ? PAISES.find((p) => p.pt === pais)?.en || pais
    : pais;

  const mapIframeUrl = mapPreview
    ? `https://www.openstreetmap.org/export/embed.html?bbox=${
        mapPreview.lon - 0.01
      },${mapPreview.lat - 0.01},${mapPreview.lon + 0.01},${
        mapPreview.lat + 0.01
      }&layer=mapnik&marker=${mapPreview.lat},${mapPreview.lon}`
    : `https://maps.google.com/maps?q=${encodeURIComponent(
        `${formData.local}, ${paisParaMapa}`
      )}&z=14&output=embed`;

  return (
    <div className="max-w-5xl mx-auto font-sans pb-20">
      <div className="mb-8">
        <div className="flex flex-wrap items-center justify-between gap-4 mb-4">
          <Link
            href={`/${lang}/admin/campos`}
            className="inline-flex items-center gap-2 text-xs font-black uppercase tracking-widest text-slate-400 hover:text-slate-800 no-underline"
          >
            &larr; {isEn ? "Back to My Camps" : "Voltar aos Meus Campos"}
          </Link>

          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={handleApagarCampo}
              disabled={deleting || saving}
              className="bg-red-50 hover:bg-red-100 text-red-600 border border-red-200 font-black uppercase tracking-widest text-[11px] px-4 py-2.5 rounded-xl cursor-pointer transition-colors"
            >
               {deleting ? "..." : isEn ? "Delete Camp" : "Eliminar Campo"}
            </button>
            <button
              type="button"
              onClick={handleGravarCampo}
              disabled={saving}
              className="bg-[#167524] hover:bg-[#115a1b] text-white font-black uppercase tracking-widest text-xs px-6 py-2.5 rounded-xl shadow-md cursor-pointer transition-colors"
            >
              {saving
                ? statusText || (isEn ? "Saving..." : "A Guardar...")
                : isEn
                ? "✓ Save Changes"
                : "✓ Guardar Alterações"}
            </button>
          </div>
        </div>

        <h1 className="text-2xl md:text-3xl font-black text-slate-900 m-0 tracking-tight">
          {isEn ? `Edit: ${formData.nome}` : `Editar: ${formData.nome}`}
        </h1>

        <div className="flex items-center gap-3 mt-6">
          {[1, 2, 3].map((num) => (
            <button
              key={num}
              type="button"
              onClick={() => setStep(num)}
              className="flex-1 flex flex-col gap-2 text-left bg-transparent border-0 p-0 cursor-pointer"
            >
              <div
                className={`h-2.5 rounded-full transition-all duration-300 ${
                  step === num
                    ? "bg-[#167524]"
                    : step > num
                    ? "bg-emerald-300"
                    : "bg-slate-200"
                }`}
              />
              <span
                className={`text-[10px] font-black uppercase tracking-widest ${
                  step === num ? "text-[#167524]" : "text-slate-400"
                }`}
              >
                {num === 1
                  ? isEn
                    ? "1. Basic Info & Location"
                    : "1. Dados Básicos e Localização"
                  : num === 2
                  ? isEn
                    ? "2. Dates, Prices & Accommodation"
                    : "2. Datas, Preços e Alojamento"
                  : isEn
                  ? "3. Photos, PDFs & Questions"
                  : "3. Fotos, Brochuras e Inscrição"}
              </span>
            </button>
          ))}
        </div>
      </div>

      {/* CARTÃO DE MODO PRÉ-LANÇAMENTO / INSCRIÇÕES EM BREVE */}
      <div
        className={`mb-6 rounded-2xl border-2 p-5 transition-all ${
          formData.em_breve
            ? "bg-amber-50 border-amber-400"
            : "bg-white border-slate-200"
        }`}
      >
        <label className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 cursor-pointer m-0">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <span className="bg-amber-500 text-white text-[10px] font-black uppercase tracking-widest px-2.5 py-0.5 rounded-md">
                 {isEn ? "Pre-Launch / Coming Soon Mode" : "Modo Pré-Lançamento (Inscrições em Breve)"}
              </span>
              {formData.em_breve && (
                <span className="text-[11px] font-black text-amber-800 uppercase">
                  • {isEn ? "ACTIVE" : "ATIVO"}
                </span>
              )}
            </div>
            <p className="text-sm font-black text-slate-900 m-0">
              {isEn
                ? "Publish camp page online before opening bookings (Dates & Prices TBD)"
                : "Publicar página do campo online antes de abrir inscrições (Datas e Preços por definir)"}
            </p>
            <p className="text-xs text-slate-600 m-0 leading-relaxed">
              {isEn
                ? "Your camp will appear in search and Google so families can view details and save it to favorites, while the booking/external link button stays disabled until you turn this off."
                : "O campo fica visível nas pesquisas e no Google para os pais conhecerem o programa e guardarem nos favoritos, mas o botão de inscrição/link externo fica bloqueado ('Inscrições em Breve') até desativar esta opção."}
            </p>
          </div>
          <input
            type="checkbox"
            checked={formData.em_breve}
            onChange={(e) =>
              setFormData({ ...formData, em_breve: e.target.checked })
            }
            className="w-7 h-7 accent-amber-600 shrink-0 cursor-pointer"
          />
        </label>
      </div>

      <div className="bg-white rounded-3xl border border-slate-200 shadow-sm p-6 md:p-10 mb-8 relative">
        {step === 1 && (
          <div className="space-y-8">
            <h2 className="text-xl font-black text-slate-900 m-0 flex items-center gap-2">
              <span><Target className="inline-block h-5 w-5 shrink-0" aria-hidden="true" /></span>{" "}
              {isEn ? "Program Details" : "Informações do Programa"}
            </h2>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div className="md:col-span-2">
                <label className="block text-[11px] font-black text-slate-400 uppercase tracking-widest mb-2">
                  {isEn ? "Camp Name *" : "Nome do Campo *"}
                </label>
                <input
                  type="text"
                  required
                  value={formData.nome}
                  onChange={(e) =>
                    setFormData({ ...formData, nome: e.target.value })
                  }
                  className="w-full p-4 bg-slate-50 border border-slate-200 rounded-xl font-bold text-slate-800 outline-none focus:border-[#167524] focus:bg-white"
                />
              </div>

              <div className="relative">
                <label className="block text-[11px] font-black text-slate-400 uppercase tracking-widest mb-2">
                  {isEn ? "Category *" : "Categoria Temática *"}
                </label>
                <div
                  onClick={() => setIsCatDropdownOpen(!isCatDropdownOpen)}
                  className="w-full p-4 bg-slate-50 border border-slate-200 rounded-xl font-bold text-slate-800 cursor-pointer flex justify-between items-center"
                >
                  <span>{getCatName(formData.categoria)}</span>
                  <span className="text-[10px] text-slate-400">▼</span>
                </div>
                {isCatDropdownOpen && (
                  <div className="absolute top-[calc(100%+8px)] left-0 w-full bg-white border border-slate-200 rounded-xl shadow-xl z-50 overflow-hidden">
                    {CATEGORIAS.map((cat) => (
                      <div
                        key={cat.id}
                        onClick={() => handleSelectCategoria(cat.id)}
                        className="p-3.5 hover:bg-[#167524]/5 text-sm font-bold text-slate-700 cursor-pointer flex items-center gap-2"
                      >
                        <span className="text-lg">{cat.icon}</span>{" "}
                        {isEn ? cat.en : cat.pt}
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="relative">
                <label className="block text-[11px] font-black text-slate-400 uppercase tracking-widest mb-2">
                  {isEn ? "Cancellation Policy" : "Política de Cancelamento"}
                </label>
                <div
                  onClick={() => setIsPolDropdownOpen(!isPolDropdownOpen)}
                  className="w-full p-4 bg-slate-50 border border-slate-200 rounded-xl font-bold text-slate-800 cursor-pointer flex justify-between items-center"
                >
                  <span className="truncate">
                    {formData.politica_cancelamento}
                  </span>
                  <span className="text-[10px] text-slate-400">▼</span>
                </div>
                {isPolDropdownOpen && (
                  <div className="absolute top-[calc(100%+8px)] left-0 w-full bg-white border border-slate-200 rounded-xl shadow-xl z-50 overflow-hidden">
                    {POLITICAS_CANCELAMENTO.map((pol, i) => {
                      const label = isEn ? pol.en : pol.pt;
                      return (
                        <div
                          key={i}
                          onClick={() => {
                            setFormData({
                              ...formData,
                              politica_cancelamento: label,
                            });
                            setIsPolDropdownOpen(false);
                          }}
                          className="p-3.5 hover:bg-[#167524]/5 text-sm font-bold text-slate-700 cursor-pointer"
                        >
                          {label}
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-[11px] font-black text-slate-400 uppercase tracking-widest mb-2">
                    {isEn ? "Min Age" : "Idade Mín."}
                  </label>
                  <input
                    type="number"
                    min="3"
                    value={formData.idade_min}
                    onChange={(e) =>
                      setFormData({
                        ...formData,
                        idade_min: Number(e.target.value),
                      })
                    }
                    className="w-full p-4 bg-slate-50 border border-slate-200 rounded-xl font-black text-center text-[#167524] outline-none"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-black text-slate-400 uppercase tracking-widest mb-2">
                    {isEn ? "Max Age" : "Idade Máx."}
                  </label>
                  <input
                    type="number"
                    min="3"
                    value={formData.idade_max}
                    onChange={(e) =>
                      setFormData({
                        ...formData,
                        idade_max: Number(e.target.value),
                      })
                    }
                    className="w-full p-4 bg-slate-50 border border-slate-200 rounded-xl font-black text-center text-[#167524] outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-black text-slate-400 uppercase tracking-widest mb-2">
                  {isEn ? "Max Capacity" : "Lotação Máxima"}
                </label>
                <input
                  type="number"
                  value={formData.vagas_totais}
                  onChange={(e) =>
                    setFormData({
                      ...formData,
                      vagas_totais: Number(e.target.value),
                    })
                  }
                  className="w-full p-4 bg-slate-50 border border-slate-200 rounded-xl font-bold text-slate-800 outline-none"
                />
              </div>

              <div className="md:col-span-2">
                <label className="block text-[11px] font-black text-slate-400 uppercase tracking-widest mb-2">
                  {isEn ? "Spoken Languages" : "Línguas Faladas"}
                </label>
                <div className="flex flex-wrap gap-4 bg-slate-50 p-4 rounded-xl border border-slate-200">
                  {[
                    { k: "pt", label: isEn ? "Portuguese" : "Português" },
                    { k: "en", label: isEn ? "English" : "Inglês" },
                    { k: "es", label: isEn ? "Spanish" : "Espanhol" },
                    { k: "fr", label: isEn ? "French" : "Francês" },
                    { k: "de", label: isEn ? "German" : "Alemão" },
                  ].map((item) => (
                    <label
                      key={item.k}
                      className="flex items-center gap-2 text-sm font-bold text-slate-700 cursor-pointer"
                    >
                      <input
                        type="checkbox"
                        checked={linguas[item.k as keyof typeof linguas]}
                        onChange={() =>
                          handleLinguasChange(item.k as keyof typeof linguas)
                        }
                        className="w-4 h-4 accent-[#167524]"
                      />
                      {item.label}
                    </label>
                  ))}
                </div>
              </div>

              <div className="md:col-span-2 border-t border-slate-100 pt-8 mt-2">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mb-4">
                  <div>
                    <label className="block text-[11px] font-black text-slate-400 uppercase tracking-widest mb-2">
                      {isEn
                        ? "Country (by Continent) *"
                        : "País (por Continente) *"}
                    </label>
                    <SelectCustom
                      value={pais}
                      onChange={(v) => {
                        setPais(v);
                        setMapPreview(null);
                      }}
                      className="w-full p-4 bg-slate-50 border border-slate-200 rounded-xl font-bold text-slate-800 outline-none focus:border-[#167524]"
                      options={PAISES_POR_CONTINENTE.flatMap((grupo) =>
                        grupo.paises.map((p) => ({
                          value: p.pt,
                          label: isEn ? p.en : p.pt,
                          group: isEn ? grupo.continente_en : grupo.continente_pt,
                        }))
                      )}
                    />
                  </div>

                  {pais === "Portugal" && (
                    <div>
                      <label className="block text-[11px] font-black text-slate-400 uppercase tracking-widest mb-2">
                        {isEn ? "District *" : "Distrito *"}
                      </label>
                      <SelectCustom
                        value={formData.Distrito}
                        onChange={(v) =>
                          setFormData({ ...formData, Distrito: v })
                        }
                        className="w-full p-4 bg-slate-50 border border-slate-200 rounded-xl font-bold text-slate-800 outline-none"
                        options={DISTRITOS_PT.map((d) => ({ value: d, label: d }))}
                      />
                    </div>
                  )}
                </div>

                <div className="mb-4">
                  <label className="block text-[11px] font-black text-slate-400 uppercase tracking-widest mb-2">
                    {isEn ? "Address / Location *" : "Morada ou Localização *"}
                  </label>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      required
                      value={formData.local}
                      onChange={(e) => {
                        setFormData({ ...formData, local: e.target.value });
                        setMapPreview(null);
                      }}
                      onBlur={buscarNoMapaManual}
                      onKeyDown={(e) => {
                        if (e.key === "Enter") {
                          e.preventDefault();
                          buscarNoMapaManual();
                        }
                      }}
                      className="flex-1 p-4 bg-slate-50 border border-slate-200 rounded-xl font-bold text-slate-800 outline-none focus:border-[#167524]"
                    />
                    <button
                      type="button"
                      onClick={buscarNoMapaManual}
                      className="bg-slate-900 text-white font-black text-xs uppercase tracking-widest px-5 rounded-xl cursor-pointer"
                    >
                      {isEn ? "Locate" : "Localizar"}
                    </button>
                  </div>

                  {addressSuggestions.length > 0 && (
                    <div className="bg-white border border-slate-200 rounded-xl mt-2 shadow-lg overflow-hidden">
                      {addressSuggestions.map((sug, index) => (
                        <div
                          key={index}
                          onClick={() => {
                            setMapPreview({
                              lat: parseFloat(sug.lat),
                              lon: parseFloat(sug.lon),
                            });
                            setAddressSuggestions([]);
                          }}
                          className="p-3 cursor-pointer text-xs text-slate-700 hover:bg-emerald-50 border-b border-slate-100 last:border-0 font-bold"
                        >
                           {sug.display_name}
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                <div className="w-full h-56 bg-slate-100 rounded-2xl border border-slate-200 overflow-hidden">
                  <iframe
                    width="100%"
                    height="100%"
                    style={{ border: 0 }}
                    loading="lazy"
                    allowFullScreen
                    src={mapIframeUrl}
                  />
                </div>
              </div>
            </div>
          </div>
        )}

        {step === 2 && (
          <div className="space-y-10">
            <FlexibilidadeCampo value={flex} onChange={setFlex} isEn={isEn} />
            <div>
              <h2 className="text-xl font-black text-slate-900 mb-4 flex items-center gap-2">
                <span><CalendarDays className="inline-block h-5 w-5 shrink-0" aria-hidden="true" /></span>{" "}
                {isEn
                  ? "1. Operating Calendar"
                  : "1. Calendário de Funcionamento"}
              </h2>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mb-6">
                <div>
                  <label className="block text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1.5">
                    {isEn ? "Opening Date" : "Data de Início"}
                  </label>
                  <input
                    type="date"
                    value={formData.calendario_funcionamento.data_inicio}
                    onChange={(e) =>
                      setFormData({
                        ...formData,
                        calendario_funcionamento: {
                          ...formData.calendario_funcionamento,
                          data_inicio: e.target.value,
                        },
                      })
                    }
                    className="w-full p-3.5 bg-slate-50 border border-slate-200 rounded-xl font-bold text-slate-700"
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1.5">
                    {isEn ? "Closing Date" : "Data de Fim"}
                  </label>
                  <input
                    type="date"
                    value={formData.calendario_funcionamento.data_fim}
                    onChange={(e) =>
                      setFormData({
                        ...formData,
                        calendario_funcionamento: {
                          ...formData.calendario_funcionamento,
                          data_fim: e.target.value,
                        },
                      })
                    }
                    className="w-full p-3.5 bg-slate-50 border border-slate-200 rounded-xl font-bold text-slate-700"
                  />
                </div>
              </div>

              <div className="mb-6">
                <label className="block text-[10px] font-black text-slate-400 uppercase tracking-widest mb-2">
                  {isEn ? "Active Days" : "Dias da Semana Ativos"}
                </label>
                <div className="flex flex-wrap gap-2">
                  {DIAS_SEMANA.map((dia) => {
                    const isActive =
                      formData.calendario_funcionamento.dias_semana.includes(
                        dia.id
                      );
                    return (
                      <button
                        type="button"
                        key={dia.id}
                        onClick={() => toggleDiaSemana(dia.id)}
                        className={`w-12 h-12 rounded-xl text-xs font-black cursor-pointer transition-all ${
                          isActive
                            ? "bg-[#167524] text-white shadow-md"
                            : "bg-slate-50 text-slate-400 border border-slate-200"
                        }`}
                      >
                        {isEn ? dia.en : dia.pt}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="bg-amber-50 border border-amber-200 p-4 rounded-xl">
                <label className="block text-[10px] font-black text-amber-800 uppercase tracking-widest mb-2">
                  {isEn
                    ? "Closed Days (Exceptions / Sold Out)"
                    : "Dias de Encerramento (Exceções / Esgotado)"}
                </label>
                <div className="flex gap-2 mb-3">
                  <input
                    type="date"
                    value={novoDiaFechado}
                    onChange={(e) => setNovoDiaFechado(e.target.value)}
                    className="flex-1 p-3 bg-white border border-amber-300 rounded-lg text-sm"
                  />
                  <button
                    type="button"
                    onClick={adicionarDiaFechado}
                    className="bg-amber-600 text-white font-bold px-4 rounded-lg text-xs cursor-pointer"
                  >
                    {isEn ? "Block Date" : "Bloquear Data"}
                  </button>
                </div>
                {formData.calendario_funcionamento.dias_fechados?.length > 0 && (
                  <div className="flex flex-wrap gap-2">
                    {formData.calendario_funcionamento.dias_fechados.map(
                      (dia) => (
                        <div
                          key={dia}
                          className="flex items-center gap-2 bg-white border border-amber-300 text-amber-900 px-3 py-1.5 rounded-lg text-xs font-bold"
                        >
                          <span className="line-through">
                            {new Date(dia).toLocaleDateString(
                              isEn ? "en-GB" : "pt-PT"
                            )}
                          </span>
                          <button
                            type="button"
                            onClick={() => removerDiaFechado(dia)}
                            className="text-red-500 font-black cursor-pointer"
                          >
                            ×
                          </button>
                        </div>
                      )
                    )}
                  </div>
                )}
              </div>
            </div>

            <div className="pt-8 border-t border-slate-100">
              <div className="flex justify-between items-start mb-6 gap-4">
                <div>
                  <h2 className="text-xl font-black text-slate-900 mb-1 flex items-center gap-2">
                    <span><Euro className="inline-block h-5 w-5 shrink-0" aria-hidden="true" /></span>{" "}
                    {isEn
                      ? "2. Pricing & Packages"
                      : "2. Pacotes e Tabela de Preços"}
                    {!formData.em_breve && " *"}
                  </h2>
                  <p className="text-xs text-slate-500 m-0">
                    {formData.em_breve
                      ? isEn
                        ? "Optional while 'Coming Soon / Preview Mode' is enabled."
                        : "Opcional enquanto o modo 'Inscrições em Breve' estiver ativo."
                      : isEn
                      ? "Manage your registration packages and pricing options (0€ allowed for free)."
                      : "Gira os seus pacotes de inscrição e opções de preço (pode definir 0€ para gratuito)."}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setNovoPacote({
                      id: "",
                      titulo: "",
                      tipo: "semana",
                      quantidade: 1,
                      variantes: [
                        {
                          nome: isEn ? "Base Price" : "Preço Base",
                          preco: 150,
                          taxa_comissao: null,
                        },
                      ],
                    });
                    setIsPacoteModalOpen(true);
                  }}
                  className="bg-[#167524] text-white font-bold text-xs px-5 py-3 rounded-xl shadow-sm cursor-pointer"
                >
                  + {isEn ? "Add Pricing Package" : "Adicionar Preço / Pacote"}
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {formData.pacotes.map((pacote, idx) => (
                  <div
                    key={idx}
                    className="bg-white border-2 border-slate-100 rounded-2xl p-5 relative shadow-sm"
                  >
                    <div className="absolute top-4 right-4 flex gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          setNovoPacote(pacote);
                          setIsPacoteModalOpen(true);
                        }}
                        className="w-8 h-8 rounded-full bg-slate-100 text-slate-600 flex items-center justify-center text-xs hover:bg-[#167524] hover:text-white cursor-pointer"
                      ><Pencil className="inline-block h-5 w-5 shrink-0" aria-hidden="true" /></button>
                      <button
                        type="button"
                        onClick={() => eliminarPacote(pacote.id)}
                        className="w-8 h-8 rounded-full bg-red-50 text-red-600 flex items-center justify-center text-xs cursor-pointer"
                      ><Trash2 className="inline-block h-5 w-5 shrink-0" aria-hidden="true" /></button>
                    </div>
                    <div className="inline-block px-2 py-1 bg-slate-100 text-slate-500 text-[9px] font-black uppercase tracking-widest rounded mb-2">
                      {pacote.tipo === "semana"
                        ? isEn
                          ? `${pacote.quantidade} Week(s)`
                          : `${pacote.quantidade} Semana(s)`
                        : isEn
                        ? `${pacote.quantidade} Day(s)`
                        : `${pacote.quantidade} Dia(s)`}
                    </div>
                    <h3 className="text-base font-black text-slate-900 mb-3 pr-16">
                      {pacote.titulo}
                    </h3>
                    <div className="space-y-1.5">
                      {pacote.variantes.map((v: Variante, i: number) => (
                        <div
                          key={i}
                          className="flex justify-between items-center bg-slate-50 px-3 py-2 rounded-lg border border-slate-100"
                        >
                          <span className="text-[11px] font-bold text-slate-600">
                            {v.nome}
                          </span>
                          <span className="text-sm font-black text-[#167524]">
                            {Number(v.preco) === 0
                              ? isEn
                                ? "Free (0€)"
                                : "Gratuito (0€)"
                              : `${v.preco}€`}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="pt-8 border-t border-slate-100">
              <div className="flex justify-between items-start mb-6 gap-4">
                <div>
                  <h2 className="text-xl font-black text-slate-900 mb-1 flex items-center gap-2">
                    <span><BedDouble className="inline-block h-5 w-5 shrink-0" aria-hidden="true" /></span>{" "}
                    {isEn
                      ? "3. Accommodation Options (Checkout Extras)"
                      : "3. Opções de Alojamento (Extras no Checkout)"}
                  </h2>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setNovoAlojamento({
                      id: "",
                      nome: "",
                      preco: 0,
                      tipo: "semana",
                      taxa_comissao: formData.regras_comissao.taxa_alojamento,
                    });
                    setIsAlojamentoModalOpen(true);
                  }}
                  className="bg-[#0E3A68] text-white font-bold text-xs px-5 py-3 rounded-xl cursor-pointer"
                >
                  + {isEn ? "Add Accommodation" : "Adicionar Alojamento"}
                </button>
              </div>

              {formData.opcoes_alojamento.length > 0 && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {formData.opcoes_alojamento.map((aloj) => (
                    <div
                      key={aloj.id}
                      className="flex items-center justify-between bg-slate-50 border border-slate-200 p-4 rounded-2xl"
                    >
                      <div>
                        <p className="text-xs font-black text-slate-900 m-0">
                          {aloj.nome}
                        </p>
                        <span className="text-xs font-black text-[#167524]">
                          {aloj.preco}€ / {formatAlojamentoTipo(aloj.tipo)}
                        </span>
                      </div>
                      <div className="flex gap-1.5">
                        <button
                          type="button"
                          onClick={() => {
                            setNovoAlojamento(aloj);
                            setIsAlojamentoModalOpen(true);
                          }}
                          className="w-8 h-8 rounded-full bg-white border border-slate-200 text-xs cursor-pointer"
                        ><Pencil className="inline-block h-5 w-5 shrink-0" aria-hidden="true" /></button>
                        <button
                          type="button"
                          onClick={() => eliminarAlojamento(aloj.id)}
                          className="w-8 h-8 rounded-full bg-red-50 text-red-500 font-bold cursor-pointer"
                        >
                          ×
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="pt-8 border-t border-slate-100 grid grid-cols-1 sm:grid-cols-2 gap-6">
              <div className="bg-slate-50 p-5 rounded-2xl border border-slate-200">
                <label className="block text-[10px] font-black text-slate-400 uppercase tracking-widest mb-2">
                  {isEn
                    ? "Optional Insurance Price (€)"
                    : "Preço Seguro Opcional (€)"}
                </label>
                <input
                  type="number"
                  min="0"
                  value={formData.extra_seguro}
                  onChange={(e) =>
                    setFormData({
                      ...formData,
                      extra_seguro: Number(e.target.value),
                    })
                  }
                  className="w-full p-3.5 bg-white border border-slate-200 rounded-xl font-bold mb-3"
                />
                <SelectCustom
                  value={formData.tipo_extra_seguro}
                  onChange={(v) =>
                    setFormData({
                      ...formData,
                      tipo_extra_seguro: v,
                    })
                  }
                  className="w-full p-3.5 bg-white border border-slate-200 rounded-xl font-bold text-sm"
                  options={[
                    { value: "fixo", label: isEn ? "One-time Fixed Fee" : "Taxa Fixa Única" },
                    { value: "diario", label: isEn ? "Per Week / Day" : "Por Semana / Dia" },
                  ]}
                />
              </div>

              <div className="bg-slate-50 p-5 rounded-2xl border border-slate-200">
                <label className="block text-[10px] font-black text-slate-400 uppercase tracking-widest mb-2">
                  {isEn
                    ? "Transport / Transfer Price (€)"
                    : "Preço Transporte / Transfer (€)"}
                </label>
                <input
                  type="number"
                  min="0"
                  value={formData.extra_transporte}
                  onChange={(e) =>
                    setFormData({
                      ...formData,
                      extra_transporte: Number(e.target.value),
                    })
                  }
                  className="w-full p-3.5 bg-white border border-slate-200 rounded-xl font-bold mb-3"
                />
                <SelectCustom
                  value={formData.tipo_extra_transporte}
                  onChange={(v) =>
                    setFormData({
                      ...formData,
                      tipo_extra_transporte: v,
                    })
                  }
                  className="w-full p-3.5 bg-white border border-slate-200 rounded-xl font-bold text-sm"
                  options={[
                    { value: "diario", label: isEn ? "Per Week / Day" : "Por Semana / Dia" },
                    { value: "fixo", label: isEn ? "Fixed Round-Trip Fee" : "Taxa Fixa Ida/Volta" },
                  ]}
                />
              </div>
            </div>

            <div className="pt-8 border-t border-slate-100">
              <div className="flex justify-between items-center mb-4">
                <h3 className="text-lg font-black text-slate-900 m-0">
                   {isEn ? "Discount Rules" : "Regras de Desconto"}
                </h3>
                <button
                  type="button"
                  onClick={() => setIsDescontoModalOpen(true)}
                  className="bg-[#167524]/10 text-[#167524] font-bold text-xs px-4 py-2 rounded-xl cursor-pointer"
                >
                  + {isEn ? "Add Discount" : "Novo Desconto"}
                </button>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {formData.descontos.map((desc) => (
                  <div
                    key={desc.id}
                    className="flex items-center justify-between bg-slate-50 border border-slate-200 p-4 rounded-2xl"
                  >
                    <div>
                      <p className="text-sm font-black text-slate-800 m-0">
                        {desc.nome}
                      </p>
                      <p className="text-[10px] font-bold text-slate-500 uppercase m-0 mt-1">
                        {desc.percentagem}% •{" "}
                        {desc.acumulavel
                          ? isEn
                            ? "Stackable"
                            : "Acumulável"
                          : isEn
                          ? "Single"
                          : "Único"}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => eliminarDesconto(desc.id)}
                      className="text-red-500 font-black cursor-pointer"
                    >
                      ×
                    </button>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {step === 3 && (
          <div className="space-y-10">
            <div>
              <h2 className="text-xl font-black text-slate-900 mb-6 flex items-center gap-2">
                <span><Camera className="inline-block h-5 w-5 shrink-0" aria-hidden="true" /></span>{" "}
                {isEn
                  ? "1. Description, Logistics & Media"
                  : "1. Apresentação Editorial, Fotografias e PDFs"}
              </h2>

              <label className="block text-[11px] font-black text-slate-400 uppercase tracking-widest mb-2">
                {isEn ? "Full Description *" : "Descrição Completa *"}
              </label>
              <textarea
                rows={5}
                value={formData.descricao}
                onChange={(e) =>
                  setFormData({ ...formData, descricao: e.target.value })
                }
                className="w-full p-4 bg-slate-50 border border-slate-200 rounded-xl text-sm outline-none focus:border-[#167524] resize-none leading-relaxed"
              />

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 bg-slate-50 p-5 rounded-2xl border border-slate-200 mt-6">
                <div>
                  <label className="block text-[11px] font-black text-slate-500 uppercase tracking-widest mb-1.5">
                    {isEn ? "Staff-to-Camper Ratio" : "Rácio de Monitores"}
                  </label>
                  <input
                    type="text"
                    value={formData.racio_monitores}
                    onChange={(e) =>
                      setFormData({
                        ...formData,
                        racio_monitores: e.target.value,
                      })
                    }
                    className="w-full p-3.5 bg-white border border-slate-200 rounded-xl font-bold text-sm"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-black text-slate-500 uppercase tracking-widest mb-1.5">
                    {isEn ? "Meals & Nutrition" : "Alimentação"}
                  </label>
                  <input
                    type="text"
                    value={formData.alimentacao}
                    onChange={(e) =>
                      setFormData({ ...formData, alimentacao: e.target.value })
                    }
                    className="w-full p-3.5 bg-white border border-slate-200 rounded-xl font-bold text-sm"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-black text-slate-500 uppercase tracking-widest mb-1.5">
                    {isEn ? "Accommodation" : "Alojamento"}
                  </label>
                  <input
                    type="text"
                    value={formData.alojamento}
                    onChange={(e) =>
                      setFormData({ ...formData, alojamento: e.target.value })
                    }
                    className="w-full p-3.5 bg-white border border-slate-200 rounded-xl font-bold text-sm"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-black text-slate-500 uppercase tracking-widest mb-1.5">
                    {isEn ? "Insurance" : "Seguros"}
                  </label>
                  <input
                    type="text"
                    value={formData.seguro}
                    onChange={(e) =>
                      setFormData({ ...formData, seguro: e.target.value })
                    }
                    className="w-full p-3.5 bg-white border border-slate-200 rounded-xl font-bold text-sm"
                  />
                </div>
              </div>

              <div className="mt-6">
                <label className="block text-[11px] font-black text-slate-400 uppercase tracking-widest mb-2">
                  {isEn
                    ? "Specific Rules & Terms"
                    : "Regras e Termos Específicos"}
                </label>
                <textarea
                  rows={3}
                  value={formData.regras_termos}
                  onChange={(e) =>
                    setFormData({ ...formData, regras_termos: e.target.value })
                  }
                  className="w-full p-4 bg-slate-50 border border-slate-200 rounded-xl text-sm outline-none focus:border-[#167524]"
                />
              </div>

              <div className="bg-slate-50 border border-slate-200 rounded-2xl p-6 mt-6">
                <div className="flex flex-wrap justify-between items-center gap-3 mb-4">
                  <div>
                    <label className="block text-xs font-black text-slate-800 uppercase tracking-widest m-0">
                      {isEn ? "Photo Gallery *" : "Galeria de Fotografias *"}
                    </label>
                    <p className="text-[11px] text-slate-500 m-0 mt-1">
                      {isEn
                        ? "Auto-optimized to Full HD WebP (high sharpness, fast loading). Hover to set Cover (⭐)."
                        : "Otimizadas automaticamente para WebP Full HD (alta nitidez e carregamento rápido). Clique para definir Capa (⭐)."}
                    </p>
                  </div>
                  <label className="bg-[#167524] text-white text-xs font-bold px-4 py-2.5 rounded-xl cursor-pointer">
                    + {isEn ? "Add Photos" : "Adicionar Fotos"}
                    <input
                      type="file"
                      multiple
                      accept="image/*"
                      onChange={handleFileUpload}
                      className="hidden"
                    />
                  </label>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
                  {galeria.map((img) => (
                    <div
                      key={img.id}
                      className={`relative rounded-xl overflow-hidden aspect-square border-4 group ${
                        img.isCapa
                          ? "border-[#167524] shadow-lg"
                          : "border-transparent"
                      }`}
                    >
                      <img
                        src={img.previewUrl}
                        alt="Camp"
                        className="w-full h-full object-cover"
                      />
                      <div className="absolute inset-0 bg-slate-900/50 opacity-0 group-hover:opacity-100 transition-opacity flex flex-col items-center justify-center gap-2">
                        {!img.isCapa && (
                          <button
                            type="button"
                            onClick={() => setComoCapa(img.id)}
                            className="bg-white text-slate-900 text-[10px] font-black px-3 py-1.5 rounded-lg cursor-pointer"
                          >
                            {isEn ? "Set as Cover ⭐" : "Definir Capa ⭐"}
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => removerImagem(img.id)}
                          className="bg-red-500 text-white text-[10px] font-black px-3 py-1.5 rounded-lg cursor-pointer"
                        >
                          {isEn ? "Delete " : "Apagar "}
                        </button>
                      </div>
                      {img.isCapa && (
                        <div className="absolute top-2 left-2 bg-[#167524] text-white text-[9px] font-black uppercase tracking-widest px-2 py-1 rounded-md">
                          {isEn ? "Cover ⭐" : "Capa ⭐"}
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              </div>

              <div className="bg-slate-50 border border-slate-200 rounded-2xl p-6 mt-6">
                <div className="flex justify-between items-center mb-4">
                  <div>
                    <label className="block text-xs font-black text-slate-800 uppercase tracking-widest m-0">
                      {" "}
                      {isEn
                        ? "Program Brochure / Itinerary (PDF)"
                        : "Brochuras e Programa Detalhado (PDF)"}
                    </label>
                    <p className="text-[11px] text-slate-500 m-0 mt-1">
                      {isEn
                        ? "Available for parents to download on the camp page."
                        : "Disponíveis para os pais descarregarem na página do seu campo."}
                    </p>
                  </div>
                  <label className="bg-white border border-slate-300 text-slate-800 text-xs font-black px-4 py-2.5 rounded-xl cursor-pointer hover:bg-slate-100">
                    + {isEn ? "Attach PDF" : "Anexar PDF"}
                    <input
                      type="file"
                      accept=".pdf,application/pdf"
                      multiple
                      onChange={handleDocSelect}
                      className="hidden"
                    />
                  </label>
                </div>

                <div className="space-y-2">
                  {documentosExistentes.map((doc, idx) => (
                    <div
                      key={`exist-${idx}`}
                      className="flex justify-between items-center bg-white px-4 py-3 rounded-xl border border-slate-200"
                    >
                      <a
                        href={doc.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-xs font-bold text-[#0E3A68] hover:underline truncate"
                      >
                         {doc.nome}
                      </a>
                      <button
                        type="button"
                        onClick={() => removeDocExistente(idx)}
                        className="text-red-500 font-black cursor-pointer ml-3"
                      >
                        ×
                      </button>
                    </div>
                  ))}
                  {documentos.map((doc, idx) => (
                    <div
                      key={`new-${idx}`}
                      className="flex justify-between items-center bg-emerald-50 px-4 py-3 rounded-xl border border-emerald-200"
                    >
                      <span className="text-xs font-bold text-emerald-900 truncate">
                         {doc.name} {isEn ? "(New)" : "(Novo)"}
                      </span>
                      <button
                        type="button"
                        onClick={() => removeNovoDoc(idx)}
                        className="text-red-500 font-black cursor-pointer ml-3"
                      >
                        ×
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            <div className="pt-8 border-t border-slate-100">
              <div className="flex justify-between items-center mb-6 gap-4 flex-wrap">
                <div>
                  <h2 className="text-xl font-black text-slate-900 m-0">
                    {" "}
                    {isEn
                      ? "2. Registration Questions"
                      : "2. Opções e Perguntas de Inscrição"}
                  </h2>
                </div>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => adicionarPergunta("texto")}
                    className="text-[10px] font-black uppercase tracking-widest text-[#167524] bg-[#167524]/10 px-3 py-2.5 rounded-xl cursor-pointer"
                  >
                    + {isEn ? "Open Question" : "Pergunta Aberta"}
                  </button>
                  <button
                    type="button"
                    onClick={() => adicionarPergunta("escolha")}
                    className="text-[10px] font-black uppercase tracking-widest text-white bg-[#167524] px-3 py-2.5 rounded-xl cursor-pointer"
                  >
                    + {isEn ? "Multiple Choice" : "Opção Múltipla"}
                  </button>
                </div>
              </div>

              <div className="space-y-4">
                {formData.perguntasUI.map((p) => (
                  <div
                    key={p.id}
                    className={`p-5 rounded-2xl border relative ${
                      p.tipo === "escolha"
                        ? "bg-emerald-50/30 border-emerald-200"
                        : "bg-white border-slate-200"
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => removerPergunta(p.id)}
                      className="absolute top-4 right-4 w-8 h-8 rounded-full bg-red-50 text-red-500 font-bold cursor-pointer"
                    >
                      ×
                    </button>
                    <div className="pr-10 mb-3">
                      <input
                        type="text"
                        value={p.titulo}
                        onChange={(e) =>
                          atualizarPergunta(p.id, "titulo", e.target.value)
                        }
                        placeholder={
                          isEn
                            ? "Question or option title..."
                            : "Título da pergunta ou opção..."
                        }
                        className="w-full p-3 bg-white border border-slate-200 rounded-xl text-sm font-bold"
                      />
                    </div>
                    {p.tipo === "escolha" && (
                      <input
                        type="text"
                        value={p.opcoes}
                        onChange={(e) =>
                          atualizarPergunta(p.id, "opcoes", e.target.value)
                        }
                        placeholder={
                          isEn
                            ? "Comma-separated options..."
                            : "Opções separadas por vírgula..."
                        }
                        className="w-full p-3 bg-white border border-emerald-200 rounded-xl text-sm font-bold"
                      />
                    )}
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}
      </div>

      <div className="flex justify-between items-center px-2">
        {step > 1 ? (
          <button
            type="button"
            onClick={() => setStep((s) => s - 1)}
            className="px-6 py-3 font-bold text-slate-600 bg-white rounded-xl border border-slate-200 cursor-pointer"
          >
            &larr; {isEn ? "Previous Step" : "Passo Anterior"}
          </button>
        ) : (
          <div />
        )}

        <div className="flex gap-3">
          {step < 3 && (
            <button
              type="button"
              onClick={() => setStep((s) => s + 1)}
              className="bg-slate-900 text-white font-bold px-6 py-3.5 rounded-xl text-xs uppercase tracking-widest cursor-pointer"
            >
              {isEn ? "Next Step" : "Próximo Passo"} &rarr;
            </button>
          )}
          <button
            type="button"
            onClick={handleGravarCampo}
            disabled={saving}
            className="bg-[#167524] text-white font-black px-8 py-3.5 rounded-xl shadow-lg hover:bg-[#115a1b] disabled:opacity-50 uppercase tracking-widest text-xs cursor-pointer"
          >
            {saving
              ? statusText || (isEn ? "Saving..." : "A Guardar...")
              : isEn
              ? "✓ Save Changes"
              : "✓ Guardar Alterações"}
          </button>
        </div>
      </div>

      {/* MODAL PACOTES DE PREÇOS */}
      {isPacoteModalOpen && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm">
          <div className="bg-white rounded-3xl w-full max-w-xl shadow-2xl overflow-hidden flex flex-col max-h-[90vh]">
            <div className="p-5 border-b border-slate-100 flex items-center justify-between bg-slate-50">
              <h3 className="font-black text-slate-900 text-lg m-0">
                {novoPacote.id
                  ? isEn
                    ? "Edit Pricing Package"
                    : "Editar Pacote de Preços"
                  : isEn
                  ? "New Pricing Package"
                  : "Novo Pacote de Preços"}
              </h3>
              <button
                type="button"
                onClick={() => setIsPacoteModalOpen(false)}
                className="w-8 h-8 rounded-full bg-slate-200 text-slate-600 font-black cursor-pointer"
              >
                &times;
              </button>
            </div>

            <div className="p-6 overflow-y-auto flex flex-col gap-6">
              <div className="flex bg-slate-100 p-1.5 rounded-xl">
                <button
                  type="button"
                  onClick={() =>
                    setNovoPacote({ ...novoPacote, tipo: "semana" })
                  }
                  className={`flex-1 py-3 rounded-lg text-xs font-black cursor-pointer ${
                    novoPacote.tipo === "semana"
                      ? "bg-white text-[#167524] shadow-sm"
                      : "text-slate-500"
                  }`}
                >
                  {isEn ? "Full Weeks" : "Semanas Completas"}
                </button>
                <button
                  type="button"
                  onClick={() => setNovoPacote({ ...novoPacote, tipo: "dia" })}
                  className={`flex-1 py-3 rounded-lg text-xs font-black cursor-pointer ${
                    novoPacote.tipo === "dia"
                      ? "bg-white text-[#167524] shadow-sm"
                      : "text-slate-500"
                  }`}
                >
                  {isEn
                    ? "Single Days / Day Pack"
                    : "Dias Avulso / Pack de Dias"}
                </button>
              </div>

              <div className="grid grid-cols-3 gap-4">
                <div className="col-span-2">
                  <label className="block text-[10px] font-black text-slate-500 uppercase tracking-widest mb-2">
                    {isEn
                      ? "Package / Registration Name *"
                      : "Nome do Pacote / Inscrição *"}
                  </label>
                  <input
                    type="text"
                    value={novoPacote.titulo}
                    onChange={(e) =>
                      setNovoPacote({ ...novoPacote, titulo: e.target.value })
                    }
                    className="w-full p-3 border border-slate-200 rounded-xl text-sm font-bold bg-slate-50"
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-black text-slate-500 uppercase tracking-widest mb-2">
                    {isEn
                      ? `Duration (${novoPacote.tipo === "semana" ? "Wks" : "Days"})`
                      : `Duração (${novoPacote.tipo === "semana" ? "Sem" : "Dias"})`}
                  </label>
                  <input
                    type="number"
                    min="1"
                    value={novoPacote.quantidade}
                    onChange={(e) =>
                      setNovoPacote({
                        ...novoPacote,
                        quantidade: Number(e.target.value),
                      })
                    }
                    className="w-full p-3 border border-slate-200 rounded-xl text-sm font-black text-[#167524] bg-slate-50 text-center"
                  />
                </div>
              </div>

              <div className="border-t border-slate-200 pt-5">
                <div className="flex justify-between items-center mb-3">
                  <label className="text-sm font-black text-slate-900 m-0">
                    {isEn ? "Pricing Options (€)" : "Opções de Preço (€)"}
                  </label>
                  <button
                    type="button"
                    onClick={adicionarVariante}
                    className="text-[10px] font-black uppercase tracking-widest text-[#167524] bg-[#167524]/10 px-3 py-1.5 rounded-lg cursor-pointer"
                  >
                    + {isEn ? "Add Price Option" : "Adicionar Opção de Preço"}
                  </button>
                </div>

                <div className="flex flex-col gap-3">
                  {novoPacote.variantes.map((v, i) => (
                    <div
                      key={i}
                      className="flex gap-2 items-center bg-white border border-slate-200 p-2 rounded-xl"
                    >
                      <input
                        type="text"
                        placeholder={
                          isEn
                            ? "e.g. Base Price / Free"
                            : "Ex: Preço Base / Gratuito"
                        }
                        value={v.nome}
                        onChange={(e) =>
                          atualizarVariante(i, "nome", e.target.value)
                        }
                        className="flex-1 p-2 text-sm font-bold outline-none bg-transparent"
                      />
                      <div className="w-28 flex items-center bg-slate-50 rounded-lg border border-slate-200 px-3">
                        <input
                          type="number"
                          min="0"
                          value={v.preco}
                          onChange={(e) =>
                            atualizarVariante(
                              i,
                              "preco",
                              Number(e.target.value)
                            )
                          }
                          className="w-full py-2 text-sm font-black text-[#167524] outline-none bg-transparent text-right"
                        />
                        <span className="text-xs font-black text-slate-400 ml-1">
                          €
                        </span>
                      </div>
                      <input type="number" min="0" placeholder={isEn ? "Promo €" : "Promo €"} title={isEn ? "Promotional price (optional)" : "Preço promocional (opcional)"} value={v.promo_preco ?? ""} onChange={(e) => atualizarVariante(i, "promo_preco", e.target.value === "" ? null : Number(e.target.value))} className="w-20 p-2 text-sm font-black text-red-600 bg-red-50 border border-red-200 rounded-lg outline-none text-right" />
                      <input type="date" title={isEn ? "Promotion end date (required for promo to show)" : "Fim da promoção (obrigatório para a promoção aparecer)"} value={v.promo_fim ?? ""} onChange={(e) => atualizarVariante(i, "promo_fim", e.target.value || null)} className="p-2 text-xs font-bold bg-red-50 border border-red-200 rounded-lg outline-none" />
                      <input type="text" placeholder={isEn ? "e.g. Christmas offer" : "Ex: Promoção de Natal"} value={v.promo_nome ?? ""} onChange={(e) => atualizarVariante(i, "promo_nome", e.target.value || null)} className="w-36 p-2 text-xs font-bold bg-red-50 border border-red-200 rounded-lg outline-none" />
                      {novoPacote.variantes.length > 1 && (
                        <button
                          type="button"
                          onClick={() => removerVariante(i)}
                          className="w-8 h-8 rounded-lg text-red-500 cursor-pointer"
                        >
                          ×
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            </div>

            <div className="p-4 border-t border-slate-100 bg-slate-50 flex justify-end gap-3">
              <button
                type="button"
                onClick={() => setIsPacoteModalOpen(false)}
                className="px-5 py-2.5 font-bold text-slate-600 bg-white border border-slate-200 rounded-xl text-sm cursor-pointer"
              >
                {isEn ? "Cancel" : "Cancelar"}
              </button>
              <button
                type="button"
                onClick={guardarPacote}
                className="px-6 py-2.5 font-black text-white bg-[#167524] rounded-xl text-sm cursor-pointer"
              >
                {isEn ? "✓ Save Price" : "✓ Guardar Preço"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL ALOJAMENTO EXTRA */}
      {isAlojamentoModalOpen && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm">
          <div className="bg-white rounded-3xl w-full max-w-md shadow-2xl overflow-hidden flex flex-col">
            <div className="p-5 border-b border-slate-100 flex items-center justify-between bg-slate-50">
              <h3 className="font-black text-slate-900 text-lg m-0">
                {isEn ? "Accommodation Option" : "Opção de Alojamento"}
              </h3>
              <button
                type="button"
                onClick={() => setIsAlojamentoModalOpen(false)}
                className="w-8 h-8 rounded-full bg-white border border-slate-200 font-bold cursor-pointer"
              >
                ×
              </button>
            </div>
            <div className="p-6 flex flex-col gap-4">
              <input
                type="text"
                placeholder={
                  isEn
                    ? "Accommodation option name..."
                    : "Nome da opção de alojamento..."
                }
                value={novoAlojamento.nome}
                onChange={(e) =>
                  setNovoAlojamento({ ...novoAlojamento, nome: e.target.value })
                }
                className="w-full p-3.5 border border-slate-200 rounded-xl text-sm font-bold bg-slate-50"
              />
              <div className="grid grid-cols-2 gap-4">
                <input
                  type="number"
                  min="0"
                  value={novoAlojamento.preco}
                  onChange={(e) =>
                    setNovoAlojamento({
                      ...novoAlojamento,
                      preco: Number(e.target.value),
                    })
                  }
                  className="w-full p-3.5 border border-slate-200 rounded-xl text-sm font-black text-[#167524] bg-slate-50"
                />
                <SelectCustom
                  value={novoAlojamento.tipo}
                  onChange={(v) =>
                    setNovoAlojamento({
                      ...novoAlojamento,
                      tipo: v as "semana" | "dia" | "fixo",
                    })
                  }
                  className="w-full p-3.5 border border-slate-200 rounded-xl text-sm font-bold bg-slate-50"
                  options={[
                    { value: "semana", label: isEn ? "Per Week" : "Por Semana" },
                    { value: "dia", label: isEn ? "Per Night / Day" : "Por Noite / Dia" },
                    { value: "fixo", label: isEn ? "Fixed Fee" : "Valor Fixo" },
                  ]}
                />
              </div>
            </div>
            <div className="px-6 py-4 border-t border-slate-100 bg-slate-50 flex justify-end gap-3">
              <button
                type="button"
                onClick={() => setIsAlojamentoModalOpen(false)}
                className="px-5 py-2.5 rounded-xl font-bold border border-slate-200 bg-white text-sm cursor-pointer"
              >
                {isEn ? "Cancel" : "Cancelar"}
              </button>
              <button
                type="button"
                onClick={guardarAlojamento}
                className="px-6 py-2.5 rounded-xl font-black bg-[#0E3A68] text-white text-sm cursor-pointer"
              >
                {isEn ? "✓ Save" : "✓ Guardar"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL DESCONTOS */}
      {isDescontoModalOpen && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm">
          <div className="bg-white rounded-3xl w-full max-w-sm shadow-2xl overflow-hidden flex flex-col">
            <div className="p-5 border-b border-slate-100 flex items-center justify-between bg-slate-50">
              <h3 className="font-black text-slate-900 text-lg m-0">
                {isEn ? "Discount Rule" : "Regra de Desconto"}
              </h3>
              <button
                type="button"
                onClick={() => setIsDescontoModalOpen(false)}
                className="w-8 h-8 rounded-full bg-white border border-slate-200 font-bold cursor-pointer"
              >
                ×
              </button>
            </div>
            <div className="p-6 flex flex-col gap-4 bg-slate-50">
              <input
                type="text"
                placeholder={
                  isEn ? "e.g. Sibling Discount" : "Ex: Desconto Irmãos"
                }
                value={novoDesconto.nome}
                onChange={(e) =>
                  setNovoDesconto({ ...novoDesconto, nome: e.target.value })
                }
                className="w-full p-3.5 border border-slate-200 rounded-xl text-sm font-bold bg-white"
              />
              <input
                type="number"
                min="1"
                max="100"
                value={novoDesconto.percentagem}
                onChange={(e) =>
                  setNovoDesconto({
                    ...novoDesconto,
                    percentagem: Number(e.target.value),
                  })
                }
                className="w-full p-3.5 border border-slate-200 rounded-xl text-base font-black text-[#167524] bg-white"
              />
              <label className="flex items-center justify-between bg-white p-4 rounded-xl border border-slate-200 cursor-pointer">
                <span className="text-sm font-black text-slate-900">
                  {isEn ? "Stackable?" : "É Acumulável?"}
                </span>
                <input
                  type="checkbox"
                  checked={novoDesconto.acumulavel}
                  onChange={(e) =>
                    setNovoDesconto({
                      ...novoDesconto,
                      acumulavel: e.target.checked,
                    })
                  }
                  className="w-5 h-5 accent-[#167524]"
                />
              </label>
            </div>
            <div className="px-6 py-4 border-t border-slate-100 bg-white flex justify-end gap-3">
              <button
                type="button"
                onClick={() => setIsDescontoModalOpen(false)}
                className="px-5 py-2.5 rounded-xl font-bold border border-slate-200 bg-white text-sm cursor-pointer"
              >
                {isEn ? "Cancel" : "Cancelar"}
              </button>
              <button
                type="button"
                onClick={guardarDesconto}
                className="px-6 py-2.5 rounded-xl font-black bg-[#167524] text-white text-sm cursor-pointer"
              >
                {isEn ? "✓ Save" : "✓ Guardar"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}