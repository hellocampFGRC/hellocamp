"use client";

import SelectCustom, { InputSugestoes } from "@/app/_components/SelectCustom";
import { BrandBar, PORTAL_PHOTOS } from "@/app/_components/PortalVisuals";

import React, { useEffect, useMemo, useState, use } from "react";
import { optimizeImage, AVATAR_MAX_SIDE } from "@/lib/imageOptimization";
import { completudeMonitor } from "@/lib/monitorMatching";
import { supabase } from "@/lib/supabase";
import { useRouter } from "next/navigation";
import Link from "next/link";
import jsPDF from "jspdf";
import {
  Award,
  BadgeCheck,
  Briefcase,
  CalendarDays,
  Camera,
  Check,
  ChevronLeft,
  ChevronRight,
  ClipboardList,
  Download,
  Euro,
  FileText,
  Globe,
  Info,
  Languages,
  MapPin,
  MessageSquare,
  ShieldCheck,
  Sparkles,
  Upload,
  Users,
  Wallet,
} from "lucide-react";

const DISTRITOS_PT = [
  "Aveiro", "Beja", "Braga", "Bragança", "Castelo Branco", "Coimbra",
  "Évora", "Faro", "Guarda", "Leiria", "Lisboa", "Portalegre", "Porto",
  "Santarém", "Setúbal", "Viana do Castelo", "Vila Real", "Viseu",
  "Ilha da Madeira", "Ilha dos Açores",
];

const TITULOS_SUGERIDOS = [
  "Monitor(a) de Campos de Férias",
  "Coordenador(a) Pedagógico(a) (IPDJ)",
  "Instrutor(a) Desportivo / Surf / Náutica",
  "Monitor(a) de Oficinas / Artes / Ciência",
  "Professor(a) de Línguas",
  "Monitor(a) de Apoio NEE (Necessidades Especiais)",
  "Socorrista / Nadador Salvador / Enfermagem",
  "Monitor(a) Estagiário / 1.ª Experiência",
];

const EPOCAS_OPCOES = ["Verão", "Páscoa", "Carnaval", "Natal", "Fins de Semana"];

const LINGUAS_OPCOES = [
  "Português", "Inglês", "Espanhol", "Francês", "Alemão", "Italiano",
  "Neerlandês", "Mandarim",
];

const PAISES_OPCOES = [
  "Portugal", "Espanha", "França", "Alemanha", "Áustria", "Suíça",
  "Reino Unido", "Irlanda", "Itália", "Países Baixos", "Bélgica",
  "Estados Unidos", "Canadá", "Brasil", "Angola", "Moçambique",
];

const IDADES_OPCOES = ["3–5 anos", "6–9 anos", "10–12 anos", "13–15 anos", "16–18 anos"];

const MODALIDADES_OPCOES = [
  "Diurno (externato)",
  "Residencial (com dormida)",
  "Fins de semana e eventos",
];

const LISTA_CERTIFICADOS = [
  { id: "IPDJ", pt: "Monitor de Campos de Férias (IPDJ)", en: "Camp Monitor (IPDJ)" },
  { id: "Coordenador_IPDJ", pt: "Coordenador de Campos de Férias (IPDJ)", en: "Camp Coordinator (IPDJ)" },
  { id: "Socorrismo", pt: "Primeiros Socorros / Suporte Básico de Vida", en: "First Aid / Basic Life Support" },
  { id: "Nadador", pt: "Nadador Salvador Certificado", en: "Certified Lifeguard" },
  { id: "Professor", pt: "Licenciatura em Educação / Desporto", en: "Education / Sports Degree" },
  { id: "Surf_Nautica", pt: "Treinador de Surf / Desportos Náuticos", en: "Surf / Watersports Coach" },
  { id: "Animacao", pt: "Técnico de Animação Sociocultural", en: "Sociocultural Animation" },
  { id: "Linguas", pt: "Fluência em Línguas Estrangeiras (C1/C2)", en: "Foreign Languages Fluency" },
  { id: "Artes", pt: "Artes Plásticas / Música / Teatro / Dança", en: "Arts / Music / Theater" },
  { id: "NEE", pt: "Necessidades Educativas Especiais (NEE)", en: "Special Needs Experience" },
  { id: "Carta_Conducao", pt: "Carta de Condução (Categoria B)", en: "Driver's License (Cat B)" },
  { id: "Registo_Criminal", pt: "Registo Criminal Limpo (Contacto c/ Menores)", en: "Clean Criminal Record" },
];

function listaDe(valor: unknown): string[] {
  if (Array.isArray(valor)) return valor.map(String).filter(Boolean);
  if (typeof valor === "string" && valor.trim()) {
    return valor.split(/[,;]/).map((v) => v.trim()).filter(Boolean);
  }
  return [];
}

function idadeDe(dataNascimento: string): number | null {
  if (!dataNascimento) return null;
  const nasc = new Date(`${dataNascimento}T00:00:00`);
  if (isNaN(nasc.getTime())) return null;
  const hoje = new Date();
  let idade = hoje.getFullYear() - nasc.getFullYear();
  const m = hoje.getMonth() - nasc.getMonth();
  if (m < 0 || (m === 0 && hoje.getDate() < nasc.getDate())) idade--;
  return idade;
}

/** ISO local (aaaa-mm-dd) sem o desvio de fuso do toISOString(). */
function isoLocal(ano: number, mes: number, dia: number): string {
  return `${ano}-${String(mes + 1).padStart(2, "0")}-${String(dia).padStart(2, "0")}`;
}

function mensagemDeErro(error: unknown): string {
  if (error instanceof Error) return error.message;
  const e = error as { message?: string } | null;
  return e?.message || "";
}

function erroColunaInexistente(error: unknown): boolean {
  const e = error as { code?: string; message?: string } | null;
  const msg = `${e?.code || ""} ${e?.message || ""}`.toLowerCase();
  return (
    msg.includes("pgrst204") ||
    msg.includes("42703") ||
    msg.includes("schema cache") ||
    (msg.includes("column") && msg.includes("does not exist")) ||
    msg.includes("could not find")
  );
}

/**
 * Perfis antigos guardam cargo/modalidade/línguas empacotados em
 * `outras_competencias` (formato do registo). Extrai esses dados para os
 * campos novos quando as colunas da migration ainda não existem/vêm vazias,
 * sem perder carta de condução / t-shirt.
 */
function parseOutrasCompetencias(texto: string) {
  const resultado = {
    titulo: "",
    modalidades: [] as string[],
    linguas: [] as string[],
    paises: [] as string[],
    idades: [] as string[],
    raioKm: "",
    valorDia: "",
    disponivel: null as boolean | null,
    extras: [] as string[],
    resto: "",
  };
  if (!texto) return resultado;
  const resto: string[] = [];
  texto.split("|").map((s) => s.trim()).filter(Boolean).forEach((parte) => {
    const [chaveBruta, ...valorPartes] = parte.split(":");
    const chave = chaveBruta.trim().toLowerCase();
    const valor = valorPartes.join(":").trim();
    if (!valor) {
      resto.push(parte);
    } else if (chave === "cargo" || chave === "título" || chave === "titulo") {
      resultado.titulo = valor;
    } else if (chave === "modalidade" || chave === "modalidades") {
      resultado.modalidades = valor
        .split(",")
        .map((v) => v.trim())
        .map((v) =>
          v.startsWith("Ambos")
            ? "Diurno (externato),Residencial (com dormida)"
            : v.startsWith("Apenas Campos Diurnos")
            ? "Diurno (externato)"
            : v.startsWith("Apenas Campos Residenciais")
            ? "Residencial (com dormida)"
            : v
        )
        .join(",")
        .split(",")
        .map((v) => v.trim())
        .filter(Boolean);
    } else if (chave === "línguas" || chave === "linguas") {
      resultado.linguas = listaDe(valor);
    } else if (chave === "países" || chave === "paises") {
      resultado.paises = listaDe(valor);
    } else if (chave === "idades preferidas") {
      resultado.idades = listaDe(valor);
    } else if (chave === "raio") {
      resultado.raioKm = valor.replace(/[^\d]/g, "");
    } else if (chave === "valor esperado") {
      resultado.valorDia = valor.replace(/[^\d.,]/g, "").replace(",", ".");
    } else if (chave === "disponível" || chave === "disponivel") {
      resultado.disponivel = /^s/i.test(valor);
    } else if (chave === "carta condução" || chave === "t-shirt") {
      resultado.extras.push(parte);
    } else if (chave === "especialidades") {
      resto.push(valor);
    } else {
      resto.push(parte);
    }
  });
  resultado.resto = resto.join(" | ");
  return resultado;
}

export default function PortalMonitorPerfilPage({
  params,
}: {
  params: Promise<{ lang: string }>;
}) {
  const { lang } = use(params);
  const isEn = lang === "en";
  const t = (pt: string, en: string) => (isEn ? en : pt);
  const router = useRouter();

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [monitorId, setMonitorId] = useState("");
  const [unreadCount, setUnreadCount] = useState(0);
  const [banner, setBanner] = useState<{ tipo: "ok" | "aviso" | "erro"; texto: string } | null>(null);
  const [erros, setErros] = useState<string[]>([]);
  const [extrasLegados, setExtrasLegados] = useState<string[]>([]);

  const [uploading, setUploading] = useState<"" | "foto" | "cv" | "auth">("");

  const [form, setForm] = useState({
    nome_completo: "",
    titulo_profissional: "",
    email: "",
    telefone: "",
    data_nascimento: "",
    distrito_residencia: "Lisboa",
    experiencia_anos: "1",
    raio_km: "",
    valor_esperado_dia: "",
    disponivel: true,
    bio: "",
    outras_competencias: "",
    fotografia_url: "",
    cv_url: "",
    autorizacao_pais_url: "",
  });

  const [certificacoes, setCertificacoes] = useState<string[]>([]);
  const [disponibilidadeEpocas, setDisponibilidadeEpocas] = useState<string[]>([]);
  const [areasAtuacao, setAreasAtuacao] = useState<string[]>([]);
  const [paisesTrabalho, setPaisesTrabalho] = useState<string[]>(["Portugal"]);
  const [linguas, setLinguas] = useState<string[]>([]);
  const [idadesPreferidas, setIdadesPreferidas] = useState<string[]>([]);
  const [modalidades, setModalidades] = useState<string[]>([]);
  const [calendario, setCalendario] = useState<string[]>([]);
  const [mesAtual, setMesAtual] = useState<Date>(() => {
    const hoje = new Date();
    return new Date(hoje.getFullYear(), hoje.getMonth(), 1);
  });

  // Valor canónico em PT (compatível com dados antigos); só o rótulo muda com o idioma
  const opcoesAtuacao = [
    { valor: "Em todo o país (com alojamento)", rotulo: t("Em todo o país (com alojamento)", "Nationwide (with accommodation)") },
    ...DISTRITOS_PT.map((d) => ({ valor: d, rotulo: d })),
  ];

  useEffect(() => {
    const carregarPerfil = async () => {
      setLoading(true);
      const {
        data: { session },
      } = await supabase.auth.getSession();
      if (!session) {
        router.push(`/${lang}/monitores/login`);
        return;
      }
      const uid = session.user.id;
      setMonitorId(uid);

      const [{ data: monData, error: monError }, { count }] = await Promise.all([
        supabase.from("monitores").select("*").eq("id", uid).maybeSingle(),
        supabase
          .from("mensagens_recrutamento")
          .select("*", { count: "exact", head: true })
          .eq("monitor_id", uid)
          .eq("remetente", "parceiro")
          .eq("lida", false),
      ]);
      setUnreadCount(count || 0);

      if (monError) {
        setBanner({
          tipo: "erro",
          texto: t(
            "Não foi possível carregar o teu perfil. Atualiza a página ou tenta mais tarde.",
            "We could not load your profile. Refresh the page or try again later."
          ),
        });
      }

      if (monData) {
        const legado = parseOutrasCompetencias(monData.outras_competencias || "");
        setExtrasLegados(legado.extras);
        setForm({
          nome_completo: monData.nome_completo || "",
          titulo_profissional: monData.titulo_profissional || legado.titulo || "",
          email: monData.email || session.user.email || "",
          telefone: monData.telefone || "",
          data_nascimento: monData.data_nascimento || "",
          distrito_residencia: monData.distrito_residencia || "Lisboa",
          experiencia_anos: String(monData.experiencia_anos ?? 1),
          raio_km:
            monData.raio_km != null ? String(monData.raio_km) : legado.raioKm,
          valor_esperado_dia:
            monData.valor_esperado_dia != null
              ? String(monData.valor_esperado_dia)
              : legado.valorDia,
          disponivel:
            typeof monData.disponivel === "boolean"
              ? monData.disponivel
              : legado.disponivel ?? true,
          bio: monData.bio || "",
          outras_competencias: legado.resto,
          fotografia_url: monData.fotografia_url || "",
          cv_url: monData.cv_url || "",
          autorizacao_pais_url: monData.autorizacao_pais_url || "",
        });
        setCertificacoes(listaDe(monData.certificacoes));
        setDisponibilidadeEpocas(listaDe(monData.disponibilidade));
        setAreasAtuacao(
          listaDe(monData.areas_atuacao).map((a) =>
            a.startsWith("Em todo o país") || a.startsWith("Nationwide")
              ? "Em todo o país (com alojamento)"
              : a
          )
        );
        const paises = listaDe(monData.paises_trabalho);
        setPaisesTrabalho(paises.length ? paises : legado.paises.length ? legado.paises : ["Portugal"]);
        setLinguas(listaDe(monData.linguas).length ? listaDe(monData.linguas) : legado.linguas);
        setIdadesPreferidas(
          listaDe(monData.idades_preferidas).length
            ? listaDe(monData.idades_preferidas)
            : legado.idades
        );
        setModalidades(
          listaDe(monData.modalidades).length
            ? listaDe(monData.modalidades)
            : legado.modalidades
        );
        setCalendario(listaDe(monData.calendario_disponibilidade));
      } else {
        setForm((prev) => ({
          ...prev,
          email: session.user.email || "",
          nome_completo: session.user.user_metadata?.nome_completo || "",
          telefone: session.user.user_metadata?.telefone || "",
        }));
        setBanner({
          tipo: "aviso",
          texto: t(
            "Ainda não tens perfil na bolsa. Completa os campos abaixo e guarda para ficares visível para os organizadores.",
            "You do not have a pool profile yet. Complete the fields below and save to become visible to organisers."
          ),
        });
      }
      setLoading(false);
    };
    carregarPerfil();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lang, router]);

  const toggleItem = (
    list: string[],
    setList: React.Dispatch<React.SetStateAction<string[]>>,
    val: string
  ) => {
    setList(list.includes(val) ? list.filter((i) => i !== val) : [...list, val]);
  };

  const idade = idadeDe(form.data_nascimento);
  const menorDe18 = idade !== null && idade < 18;
  const foraFaixaEtaria = idade !== null && (idade < 16 || idade > 35);

  const completude = useMemo(
    () =>
      completudeMonitor(
        {
          nome_completo: form.nome_completo,
          data_nascimento: form.data_nascimento || null,
          telefone: form.telefone,
          email: form.email,
          distrito_residencia: form.distrito_residencia,
          experiencia_anos: Number(form.experiencia_anos) || 0,
          certificacoes,
          disponibilidade: disponibilidadeEpocas,
          bio: form.bio,
          fotografia_url: form.fotografia_url || null,
          cv_url: form.cv_url || null,
          areas_atuacao: areasAtuacao,
          calendario_disponibilidade: calendario,
          autorizacao_pais_url: form.autorizacao_pais_url || null,
          titulo_profissional: form.titulo_profissional || null,
          paises_trabalho: paisesTrabalho,
          raio_km: form.raio_km ? Number(form.raio_km) : null,
          valor_esperado_dia: form.valor_esperado_dia
            ? Number(form.valor_esperado_dia)
            : null,
          linguas,
          idades_preferidas: idadesPreferidas,
          modalidades,
          disponivel: form.disponivel,
        },
        isEn
      ),
    [
      form, certificacoes, disponibilidadeEpocas, areasAtuacao, calendario,
      paisesTrabalho, linguas, idadesPreferidas, modalidades, isEn,
    ]
  );

  // Sugestões extra (campos novos) além da completude base da lib
  const sugestoesExtra = [
    !form.titulo_profissional.trim() &&
      t("Adiciona um título profissional", "Add a professional headline"),
    linguas.length === 0 && t("Indica as línguas que falas", "Add the languages you speak"),
    !form.valor_esperado_dia &&
      t("Indica o valor esperado por dia", "Add your expected day rate"),
    idadesPreferidas.length === 0 &&
      t("Escolhe as idades que preferes acompanhar", "Choose preferred age groups"),
    modalidades.length === 0 &&
      t("Escolhe as modalidades preferidas", "Choose preferred camp types"),
  ].filter(Boolean) as string[];

  const ancoraParaFalta = (falta: string): string => {
    const f = falta.toLowerCase();
    if (f.includes("fotografia") || f.includes("photo") || f.includes("cv") || f.includes("autorização") || f.includes("authorisation"))
      return "#documentos";
    if (f.includes("bio") || f.includes("apresentação") || f.includes("about") || f.includes("telefone") || f.includes("phone"))
      return "#sobre";
    if (f.includes("certifica")) return "#certificacoes";
    return "#disponibilidade";
  };

  const handleFileUpload = async (
    e: React.ChangeEvent<HTMLInputElement>,
    tipo: "foto" | "cv" | "auth"
  ) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file || !monitorId) return;

    const maxBytes = 10 * 1024 * 1024;
    if (file.size > maxBytes) {
      setBanner({
        tipo: "erro",
        texto: t("O ficheiro excede 10 MB.", "The file is larger than 10 MB."),
      });
      return;
    }
    if (tipo === "foto" && !file.type.startsWith("image/")) {
      setBanner({ tipo: "erro", texto: t("Escolhe uma imagem para a fotografia.", "Choose an image for your photo.") });
      return;
    }
    if (tipo === "cv" && file.type !== "application/pdf") {
      setBanner({ tipo: "erro", texto: t("O CV tem de ser um PDF.", "Your CV must be a PDF.") });
      return;
    }

    setUploading(tipo);
    setBanner(null);
    try {
      const fileUp =
        tipo === "foto"
          ? await optimizeImage(file, { maxSide: AVATAR_MAX_SIDE })
          : await optimizeImage(file);
      const ext = fileUp.name.split(".").pop();
      const bucket = tipo === "foto" ? "campos-imagens" : "campos-documentos";
      // Nome único por upload para evitar cache da URL pública anterior
      // eslint-disable-next-line react-hooks/purity
      const fileName = `monitor_${monitorId}_${tipo}_${Date.now()}.${ext}`;
      const { error: upErr } = await supabase.storage
        .from(bucket)
        .upload(fileName, fileUp, { upsert: true, contentType: fileUp.type || undefined });
      if (upErr) throw upErr;
      const { data: urlData } = supabase.storage.from(bucket).getPublicUrl(fileName);
      if (urlData?.publicUrl) {
        setForm((prev) => ({
          ...prev,
          ...(tipo === "foto" ? { fotografia_url: urlData.publicUrl } : {}),
          ...(tipo === "cv" ? { cv_url: urlData.publicUrl } : {}),
          ...(tipo === "auth" ? { autorizacao_pais_url: urlData.publicUrl } : {}),
        }));
        setBanner({
          tipo: "ok",
          texto: t(
            "Ficheiro carregado. Não te esqueças de guardar o perfil.",
            "File uploaded. Remember to save your profile."
          ),
        });
      }
    } catch (err) {
      setBanner({
        tipo: "erro",
        texto: `${t("Erro no upload", "Upload error")}: ${mensagemDeErro(err)}`,
      });
    } finally {
      setUploading("");
    }
  };

  const gerarMinutaParentalPDF = () => {
    const doc = new jsPDF({ format: "a4", unit: "mm" });
    const pageW = doc.internal.pageSize.getWidth();
    doc.setFillColor(15, 23, 42);
    doc.rect(0, 0, pageW, 32, "F");
    doc.setFont("helvetica", "bold");
    doc.setFontSize(16);
    doc.setTextColor(255, 255, 255);
    doc.text("HELLOCAMP • DECLARACAO DE AUTORIZACAO PARENTAL", pageW / 2, 18, {
      align: "center",
    });
    doc.setFont("helvetica", "normal");
    doc.setFontSize(10.5);
    doc.setTextColor(30, 41, 59);
    const anoAtual = new Date().getFullYear();
    const texto = `Eu, abaixo assinado(a), na qualidade de Encarregado(a) de Educacao legal do(a) jovem ${
      form.nome_completo || "________________________________________"
    }, nascido(a) a ${
      form.data_nascimento || "____/____/______"
    }, autorizo expressamente a disponibilizacao do seu perfil e curriculo na Bolsa de Monitores da HelloCamp (www.hellocamp.pt) para efeitos de recrutamento em campos de ferias.\n\nData: ____ / ____ / ${anoAtual}\n\nNome do Encarregado de Educacao: __________________________________________________\n\nAssinatura:\n\n________________________________________________________________________`;
    const lines = doc.splitTextToSize(texto, pageW - 32);
    doc.text(lines, 16, 48);
    doc.save("Autorizacao_Parental_HelloCamp.pdf");
  };

  const validar = (): string[] => {
    const lista: string[] = [];
    if (!form.nome_completo.trim())
      lista.push(t("Indica o teu nome completo.", "Enter your full name."));
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(form.email.trim()))
      lista.push(t("Introduz um e-mail válido.", "Enter a valid email address."));
    if (form.telefone.replace(/\D/g, "").length < 9)
      lista.push(
        t("Introduz um telemóvel válido (mín. 9 dígitos).", "Enter a valid mobile number (min. 9 digits).")
      );
    if (!form.data_nascimento) {
      lista.push(t("Indica a tua data de nascimento.", "Enter your date of birth."));
    } else if (idade === null || idade < 0) {
      lista.push(t("A data de nascimento não pode ser no futuro.", "Date of birth cannot be in the future."));
    }
    const exp = Number(form.experiencia_anos);
    if (isNaN(exp) || exp < 0 || exp > 40)
      lista.push(t("Anos de experiência entre 0 e 40.", "Years of experience between 0 and 40."));
    if (form.valor_esperado_dia) {
      const valor = Number(form.valor_esperado_dia.replace(",", "."));
      if (isNaN(valor) || valor < 0)
        lista.push(t("O valor esperado por dia não pode ser negativo.", "Expected day rate cannot be negative."));
    }
    if (form.raio_km) {
      const raio = Number(form.raio_km);
      if (isNaN(raio) || raio < 0 || raio > 2000)
        lista.push(t("O raio de deslocação deve estar entre 0 e 2000 km.", "Travel radius must be between 0 and 2000 km."));
    }
    if (areasAtuacao.length === 0)
      lista.push(t("Escolhe pelo menos uma região onde podes trabalhar.", "Choose at least one region where you can work."));
    if (paisesTrabalho.length === 0)
      lista.push(t("Escolhe pelo menos um país onde queres trabalhar.", "Choose at least one country where you want to work."));
    const hojeIso = isoLocal(new Date().getFullYear(), new Date().getMonth(), new Date().getDate());
    if (calendario.some((d) => !/^\d{4}-\d{2}-\d{2}$/.test(d)))
      lista.push(t("Há datas inválidas no calendário.", "There are invalid dates in the calendar."));
    else if (calendario.length > 0 && calendario.every((d) => d < hojeIso))
      lista.push(
        t(
          "Todas as datas do calendário já passaram — marca dias futuros.",
          "All calendar dates are in the past — mark future days."
        )
      );
    return lista;
  };

  const handleGuardarPerfil = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!monitorId || saving) return;
    const problemas = validar();
    setErros(problemas);
    if (problemas.length) {
      setBanner(null);
      window.scrollTo({ top: 0, behavior: "smooth" });
      return;
    }
    setSaving(true);
    setBanner(null);
    try {
      const valorDia = form.valor_esperado_dia
        ? Number(form.valor_esperado_dia.replace(",", "."))
        : null;
      const outrasBase = [form.outras_competencias.trim(), ...extrasLegados]
        .filter(Boolean)
        .join(" | ");
      const payloadBase: Record<string, unknown> = {
        id: monitorId,
        email: form.email.trim().toLowerCase(),
        nome_completo: form.nome_completo.trim(),
        telefone: form.telefone.trim(),
        data_nascimento: form.data_nascimento || null,
        distrito_residencia: form.distrito_residencia,
        experiencia_anos: Number(form.experiencia_anos) || 0,
        bio: form.bio.trim(),
        outras_competencias: outrasBase,
        fotografia_url: form.fotografia_url || null,
        cv_url: form.cv_url || null,
        autorizacao_pais_url: form.autorizacao_pais_url || null,
        certificacoes,
        disponibilidade: disponibilidadeEpocas,
        areas_atuacao: areasAtuacao,
        calendario_disponibilidade: calendario,
      };
      const payloadCompleto: Record<string, unknown> = {
        ...payloadBase,
        titulo_profissional: form.titulo_profissional.trim() || null,
        paises_trabalho: paisesTrabalho,
        raio_km: form.raio_km ? Number(form.raio_km) : null,
        valor_esperado_dia: valorDia,
        linguas,
        idades_preferidas: idadesPreferidas,
        modalidades,
        disponivel: form.disponivel,
      };

      const { error } = await supabase.from("monitores").upsert([payloadCompleto]);
      if (error) {
        if (!erroColunaInexistente(error)) throw error;
        // Migration ainda não aplicada: grava só colunas base e empacota os
        // campos novos em outras_competencias para não se perderem.
        const empacotado = [
          form.titulo_profissional.trim() && `Título: ${form.titulo_profissional.trim()}`,
          modalidades.length && `Modalidades: ${modalidades.join(", ")}`,
          linguas.length && `Línguas: ${linguas.join(", ")}`,
          paisesTrabalho.length && `Países: ${paisesTrabalho.join(", ")}`,
          idadesPreferidas.length &&
            `Idades preferidas: ${idadesPreferidas.join(", ")}`,
          form.raio_km && `Raio: ${form.raio_km} km`,
          valorDia != null && `Valor esperado: ${valorDia} €/dia`,
          `Disponível: ${form.disponivel ? "Sim" : "Não"}`,
          outrasBase,
        ]
          .filter(Boolean)
          .join(" | ");
        const { error: erroBase } = await supabase
          .from("monitores")
          .upsert([{ ...payloadBase, outras_competencias: empacotado }]);
        if (erroBase) throw erroBase;
        setBanner({
          tipo: "aviso",
          texto: t(
            "Perfil guardado. Nota: os campos novos (título, países, línguas, valor/dia…) ficaram guardados de forma provisória porque a base de dados ainda está a ser atualizada — não precisas de fazer nada.",
            "Profile saved. Note: the new fields (headline, countries, languages, day rate…) were stored provisionally while the database is being updated — no action needed."
          ),
        });
      } else {
        setBanner({
          tipo: "ok",
          texto: t(
            "Perfil atualizado. Os organizadores já veem a versão mais recente.",
            "Profile updated. Organisers now see the latest version."
          ),
        });
      }
      window.scrollTo({ top: 0, behavior: "smooth" });
    } catch (err) {
      setBanner({
        tipo: "erro",
        texto: `${t("Erro ao guardar o perfil", "Error saving profile")}: ${mensagemDeErro(err)}`,
      });
    } finally {
      setSaving(false);
    }
  };

  // Calendário (segunda-feira primeiro, dias passados desativados)
  const ano = mesAtual.getFullYear();
  const mes = mesAtual.getMonth();
  const totalDiasMes = new Date(ano, mes + 1, 0).getDate();
  const offsetSemana = (new Date(ano, mes, 1).getDay() + 6) % 7;
  const hoje = new Date();
  const hojeIso = isoLocal(hoje.getFullYear(), hoje.getMonth(), hoje.getDate());
  const diasDoMes: string[] = [];
  for (let d = 1; d <= totalDiasMes; d++) diasDoMes.push(isoLocal(ano, mes, d));
  const diasFuturosMes = diasDoMes.filter((d) => d >= hojeIso);

  const selecionarMesInteiro = () => {
    const todosSel =
      diasFuturosMes.length > 0 &&
      diasFuturosMes.every((d) => calendario.includes(d));
    setCalendario(
      todosSel
        ? calendario.filter((d) => !diasDoMes.includes(d))
        : Array.from(new Set([...calendario, ...diasFuturosMes]))
    );
  };

  if (loading) {
    return (
      <div className="mx-auto w-full max-w-5xl px-4 py-10 md:px-8">
        <div className="animate-pulse space-y-4" aria-busy="true">
          <div className="h-44 rounded-2xl border border-slate-200 bg-white" />
          <div className="h-64 rounded-2xl border border-slate-200 bg-white" />
        </div>
        <p className="sr-only">{t("A carregar o teu perfil…", "Loading your profile…")}</p>
      </div>
    );
  }

  const cardClass = "rounded-2xl border border-slate-200 bg-white p-5 shadow-sm md:p-6";
  const labelClass = "mb-1.5 block text-sm font-semibold text-slate-700";
  const inputClass =
    "w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 outline-none transition focus:border-blue-600 focus:ring-2 focus:ring-blue-100";
  const chipClass = (active: boolean) =>
    `inline-flex items-center gap-1.5 rounded-full border px-3.5 py-2 text-sm font-medium transition-colors ${
      active
        ? "border-blue-600 bg-blue-600 text-white"
        : "border-slate-300 bg-white text-slate-700 hover:border-blue-400 hover:text-blue-700"
    }`;

  const seccaoTitulo = (Icon: React.ComponentType<{ className?: string }>, titulo: string, descricao?: string) => (
    <div className="mb-5 flex items-start gap-3">
      <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-blue-700">
        <Icon className="h-5 w-5" aria-hidden="true" />
      </span>
      <div>
        <h2 className="text-base font-bold text-slate-900">{titulo}</h2>
        {descricao && <p className="mt-0.5 text-sm text-slate-500">{descricao}</p>}
      </div>
    </div>
  );

  const campoUpload = (
    tipo: "foto" | "cv" | "auth",
    titulo: string,
    url: string,
    accept: string,
    textoBotao: string
  ) => (
    <div className="flex flex-col justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50 p-4">
      <div>
        <p className="flex items-center gap-1.5 text-sm font-semibold text-slate-800">
          {tipo === "foto" ? (
            <Camera className="h-4 w-4 text-blue-600" aria-hidden="true" />
          ) : tipo === "cv" ? (
            <FileText className="h-4 w-4 text-blue-600" aria-hidden="true" />
          ) : (
            <ShieldCheck className="h-4 w-4 text-blue-600" aria-hidden="true" />
          )}
          {titulo}
        </p>
        {url ? (
          <a
            href={url}
            target="_blank"
            rel="noopener noreferrer"
            className="mt-1.5 inline-flex items-center gap-1 text-sm font-medium text-green-700 hover:underline"
          >
            <Check className="h-4 w-4" aria-hidden="true" />
            {t("Ver ficheiro atual", "View current file")}
          </a>
        ) : (
          <p className="mt-1.5 text-sm text-slate-500">{t("Ainda não adicionado", "Not added yet")}</p>
        )}
      </div>
      <label className="inline-flex cursor-pointer items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 transition-colors hover:border-blue-600 hover:text-blue-700">
        <Upload className="h-4 w-4" aria-hidden="true" />
        {uploading === tipo ? t("A carregar…", "Uploading…") : textoBotao}
        <input
          type="file"
          accept={accept}
          disabled={uploading !== ""}
          onChange={(e) => handleFileUpload(e, tipo)}
          className="hidden"
        />
      </label>
    </div>
  );

  return (
    <div className="mx-auto w-full max-w-5xl px-4 py-6 md:px-8 md:py-10">
      {banner && (
        <div
          role={banner.tipo === "erro" ? "alert" : "status"}
          className={`mb-5 flex items-start gap-2.5 rounded-2xl border px-4 py-3.5 text-sm font-medium ${
            banner.tipo === "ok"
              ? "border-green-200 bg-green-50 text-green-800"
              : banner.tipo === "aviso"
              ? "border-amber-200 bg-amber-50 text-amber-800"
              : "border-red-200 bg-red-50 text-red-700"
          }`}
        >
          {banner.tipo === "ok" ? (
            <Check className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          ) : (
            <Info className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          )}
          <span>{banner.texto}</span>
        </div>
      )}
      {erros.length > 0 && (
        <div role="alert" className="mb-5 rounded-2xl border border-red-200 bg-red-50 px-4 py-3.5 text-sm text-red-700">
          <p className="font-semibold">{t("Corrige antes de guardar:", "Fix before saving:")}</p>
          <ul className="mt-1.5 list-disc space-y-1 pl-5">
            {erros.map((erro) => (
              <li key={erro}>{erro}</li>
            ))}
          </ul>
        </div>
      )}

      {/* Cartão de perfil (estilo LinkedIn) */}
      <header className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        <div className="relative h-28 overflow-hidden md:h-32">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={PORTAL_PHOTOS.campo} alt="" aria-hidden="true" loading="lazy" className="absolute inset-0 h-full w-full object-cover" />
          <div aria-hidden="true" className="absolute inset-0 bg-gradient-to-r from-blue-900/40 via-transparent to-green-900/25" />
        </div>
        <BrandBar />
        <div className="px-5 pb-5 md:px-6">
          <div className="-mt-12 flex flex-wrap items-end justify-between gap-4">
            <div className="flex h-24 w-24 items-center justify-center overflow-hidden rounded-full border-4 border-white bg-blue-100 text-3xl font-bold text-blue-700">
              {form.fotografia_url ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={form.fotografia_url} alt={form.nome_completo} className="h-full w-full object-cover" />
              ) : (
                (form.nome_completo || "M").charAt(0).toUpperCase()
              )}
            </div>
            <Link
              href={`/${lang}/monitores/portal/mensagens`}
              className="relative inline-flex items-center gap-2 rounded-xl border border-slate-300 px-4 py-2.5 text-sm font-semibold text-slate-700 no-underline hover:border-blue-600 hover:text-blue-700"
            >
              <MessageSquare className="h-4 w-4" aria-hidden="true" />
              {t("Propostas", "Offers")}
              {unreadCount > 0 && (
                <span className="rounded-full bg-amber-400 px-2 py-0.5 text-[11px] font-bold text-slate-900">
                  {unreadCount}
                </span>
              )}
            </Link>
          </div>
          <h1 className="mt-3 flex flex-wrap items-center gap-2 text-xl font-bold text-slate-900 md:text-2xl">
            {form.nome_completo || t("O teu perfil de monitor", "Your monitor profile")}
            {completude.percentagem === 100 && (
              <BadgeCheck className="h-5 w-5 text-green-600" aria-hidden="true" />
            )}
          </h1>
          {form.titulo_profissional && (
            <p className="mt-0.5 text-sm text-slate-700 md:text-base">{form.titulo_profissional}</p>
          )}
          <p className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-slate-500">
            <span className="inline-flex items-center gap-1">
              <MapPin className="h-4 w-4" aria-hidden="true" />
              {form.distrito_residencia}
              {paisesTrabalho.length > 0 && ` · ${paisesTrabalho.join(", ")}`}
            </span>
            <span>
              {form.experiencia_anos} {t("anos de experiência", "years of experience")}
            </span>
            <span>
              {certificacoes.length} {t("certificações", "certifications")}
            </span>
          </p>
          <div className="mt-4 flex flex-wrap items-center gap-3">
            <button
              type="button"
              role="switch"
              aria-checked={form.disponivel}
              onClick={() => setForm({ ...form, disponivel: !form.disponivel })}
              className={`inline-flex items-center gap-2.5 rounded-full border px-3.5 py-2 text-sm font-semibold transition-colors ${
                form.disponivel
                  ? "border-green-200 bg-green-50 text-green-800"
                  : "border-slate-300 bg-white text-slate-600"
              }`}
            >
              <span
                className={`relative h-5 w-9 rounded-full transition-colors ${
                  form.disponivel ? "bg-green-600" : "bg-slate-300"
                }`}
              >
                <span
                  className={`absolute top-0.5 h-4 w-4 rounded-full bg-white shadow transition-all ${
                    form.disponivel ? "left-[18px]" : "left-0.5"
                  }`}
                />
              </span>
              {form.disponivel
                ? t("Disponível para propostas", "Open to offers")
                : t("Não disponível de momento", "Not available right now")}
            </button>
            {form.valor_esperado_dia && (
              <span className="inline-flex items-center gap-1.5 rounded-full bg-slate-100 px-3.5 py-2 text-sm font-medium text-slate-700">
                <Euro className="h-4 w-4 text-slate-500" aria-hidden="true" />
                {form.valor_esperado_dia}€ / {t("dia", "day")}
              </span>
            )}
          </div>
        </div>
      </header>

      <form onSubmit={handleGuardarPerfil} className="mt-6 grid items-start gap-6 lg:grid-cols-3">
        <div className="space-y-6 lg:col-span-2">
          {/* SOBRE */}
          <section id="sobre" className={`${cardClass} scroll-mt-24`}>
            {seccaoTitulo(
              Briefcase,
              t("Sobre ti", "About you"),
              t("É isto que os organizadores veem primeiro.", "This is what organisers see first.")
            )}
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="sm:col-span-2">
                <label htmlFor="nome" className={labelClass}>{t("Nome completo *", "Full name *")}</label>
                <input id="nome" required value={form.nome_completo}
                  onChange={(e) => setForm({ ...form, nome_completo: e.target.value })}
                  className={inputClass} autoComplete="name" />
              </div>
              <div className="sm:col-span-2">
                <label htmlFor="titulo" className={labelClass}>{t("Título profissional", "Professional headline")}</label>
                <InputSugestoes id="titulo" value={form.titulo_profissional}
                  onChange={(v) => setForm({ ...form, titulo_profissional: v })}
                  sugestoes={TITULOS_SUGERIDOS}
                  placeholder={t("Ex.: Monitor de surf e campos residenciais", "E.g. Surf and residential camp monitor")}
                  className={inputClass} />
              </div>
              <div>
                <label htmlFor="email" className={labelClass}>E-mail *</label>
                <input id="email" type="email" required value={form.email}
                  onChange={(e) => setForm({ ...form, email: e.target.value })}
                  className={inputClass} autoComplete="email" />
              </div>
              <div>
                <label htmlFor="telefone" className={labelClass}>{t("Telemóvel / WhatsApp *", "Mobile / WhatsApp *")}</label>
                <input id="telefone" type="tel" required value={form.telefone}
                  onChange={(e) => setForm({ ...form, telefone: e.target.value })}
                  placeholder="+351 910 000 000" className={inputClass} autoComplete="tel" />
              </div>
              <div>
                <label htmlFor="nascimento" className={labelClass}>{t("Data de nascimento *", "Date of birth *")}</label>
                <input id="nascimento" type="date" required value={form.data_nascimento}
                  max={hojeIso}
                  onChange={(e) => setForm({ ...form, data_nascimento: e.target.value })}
                  className={inputClass} />
                {idade !== null && idade >= 0 && (
                  <p className="mt-1.5 text-xs text-slate-500">
                    {idade} {t("anos", "years old")}
                  </p>
                )}
              </div>
              <div>
                <label htmlFor="distrito" className={labelClass}>{t("Distrito de residência *", "District of residence *")}</label>
                <SelectCustom id="distrito" value={form.distrito_residencia}
                  onChange={(v) => setForm({ ...form, distrito_residencia: v })}
                  className={inputClass}
                  options={DISTRITOS_PT.map((d) => ({ value: d, label: d }))} />
              </div>
              <div>
                <label htmlFor="experiencia" className={labelClass}>{t("Anos de experiência *", "Years of experience *")}</label>
                <input id="experiencia" type="number" min="0" max="40" required
                  value={form.experiencia_anos}
                  onChange={(e) => setForm({ ...form, experiencia_anos: e.target.value })}
                  className={inputClass} />
              </div>
              <div>
                <label htmlFor="valor" className={labelClass}>{t("Valor esperado por dia (€)", "Expected day rate (€)")}</label>
                <input id="valor" type="number" min="0" step="1" inputMode="decimal"
                  value={form.valor_esperado_dia}
                  onChange={(e) => setForm({ ...form, valor_esperado_dia: e.target.value })}
                  placeholder={t("Ex.: 60", "E.g. 60")} className={inputClass} />
                <p className="mt-1.5 text-xs text-slate-500">
                  {t("Referência para os organizadores; o valor final é acordado contigo.", "A reference for organisers; the final rate is agreed with you.")}
                </p>
              </div>
              <div className="sm:col-span-2">
                <label htmlFor="bio" className={labelClass}>{t("Apresentação", "About")}</label>
                <textarea id="bio" rows={4} value={form.bio}
                  onChange={(e) => setForm({ ...form, bio: e.target.value })}
                  placeholder={t(
                    "Em que campos já trabalhaste, que grupos acompanhas melhor e o que te motiva…",
                    "Camps you have worked at, groups you work best with and what motivates you…"
                  )}
                  className={inputClass} />
                <p className="mt-1.5 text-xs text-slate-500">
                  {form.bio.trim().length} {t("caracteres (recomendado: 40+)", "characters (recommended: 40+)")}
                </p>
              </div>
              <div className="sm:col-span-2">
                <label htmlFor="competencias" className={labelClass}>
                  {t("Outras competências", "Other skills")}
                </label>
                <input id="competencias" value={form.outras_competencias}
                  onChange={(e) => setForm({ ...form, outras_competencias: e.target.value })}
                  placeholder={t("Ex.: guitarra, escalada, robótica, carta de condução…", "E.g. guitar, climbing, robotics, driving licence…")}
                  className={inputClass} />
                {extrasLegados.length > 0 && (
                  <p className="mt-1.5 text-xs text-slate-500">
                    {t("Registado no registo:", "From your registration:")} {extrasLegados.join(" · ")}
                  </p>
                )}
              </div>
            </div>
            {foraFaixaEtaria && (
              <p role="note" className="mt-4 flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800">
                <Info className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                {t(
                  `A bolsa destina-se a jovens dos 16 aos 35 anos (tens ${idade}). Podes guardar o perfil, mas ele pode ser revisto pela equipa HelloCamp.`,
                  `The pool is for ages 16 to 35 (you are ${idade}). You can save your profile, but it may be reviewed by the HelloCamp team.`
                )}
              </p>
            )}
            {menorDe18 && !form.autorizacao_pais_url && (
              <p role="note" className="mt-4 flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800">
                <Info className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                {t(
                  "Tens menos de 18 anos: anexa a autorização do encarregado de educação na secção de documentos para completares o perfil.",
                  "You are under 18: attach the parental authorisation in the documents section to complete your profile."
                )}
              </p>
            )}
          </section>

          {/* DOCUMENTOS */}
          <section id="documentos" className={`${cardClass} scroll-mt-24`}>
            {seccaoTitulo(
              FileText,
              t("Fotografia e documentos", "Photo and documents"),
              t("Só organizadores com conta de parceiro veem estes ficheiros.", "Only organisers with a partner account see these files.")
            )}
            <div className="grid gap-4 sm:grid-cols-3">
              {campoUpload("foto", t("Fotografia de rosto", "Profile photo"), form.fotografia_url, "image/*",
                form.fotografia_url ? t("Alterar foto", "Change photo") : t("Adicionar foto", "Add photo"))}
              {campoUpload("cv", t("Currículo (PDF)", "CV (PDF)"), form.cv_url, ".pdf,application/pdf",
                form.cv_url ? t("Substituir CV", "Replace CV") : t("Anexar CV", "Attach CV"))}
              {campoUpload("auth", t("Autorização parental", "Parental authorisation"), form.autorizacao_pais_url, ".pdf,image/*",
                form.autorizacao_pais_url ? t("Substituir", "Replace") : t("Anexar autorização", "Attach authorisation"))}
            </div>
            <button
              type="button"
              onClick={gerarMinutaParentalPDF}
              className="mt-4 inline-flex items-center gap-2 text-sm font-semibold text-blue-700 hover:underline"
            >
              <Download className="h-4 w-4" aria-hidden="true" />
              {t("Descarregar minuta de autorização parental (PDF)", "Download parental authorisation template (PDF)")}
            </button>
            <p className="mt-1 text-xs text-slate-500">
              {t("Necessária se tiveres 16 ou 17 anos.", "Required if you are 16 or 17.")}
            </p>
          </section>

          {/* LÍNGUAS, IDADES, MODALIDADES */}
          <section className={cardClass}>
            {seccaoTitulo(Languages, t("Línguas e preferências", "Languages and preferences"))}
            <p className={labelClass}>{t("Línguas que falas", "Languages you speak")}</p>
            <div className="flex flex-wrap gap-2">
              {LINGUAS_OPCOES.map((lingua) => {
                const active = linguas.includes(lingua);
                return (
                  <button key={lingua} type="button" aria-pressed={active}
                    onClick={() => toggleItem(linguas, setLinguas, lingua)}
                    className={chipClass(active)}>
                    {active && <Check className="h-3.5 w-3.5" aria-hidden="true" />}
                    {lingua}
                  </button>
                );
              })}
            </div>
            <p className={`${labelClass} mt-6`}>{t("Idades que preferes acompanhar", "Age groups you prefer")}</p>
            <div className="flex flex-wrap gap-2">
              {IDADES_OPCOES.map((faixa) => {
                const active = idadesPreferidas.includes(faixa);
                return (
                  <button key={faixa} type="button" aria-pressed={active}
                    onClick={() => toggleItem(idadesPreferidas, setIdadesPreferidas, faixa)}
                    className={chipClass(active)}>
                    {active && <Check className="h-3.5 w-3.5" aria-hidden="true" />}
                    {faixa}
                  </button>
                );
              })}
            </div>
            <p className={`${labelClass} mt-6`}>{t("Modalidades preferidas", "Preferred camp types")}</p>
            <div className="flex flex-wrap gap-2">
              {MODALIDADES_OPCOES.map((modalidade) => {
                const active = modalidades.includes(modalidade);
                return (
                  <button key={modalidade} type="button" aria-pressed={active}
                    onClick={() => toggleItem(modalidades, setModalidades, modalidade)}
                    className={chipClass(active)}>
                    {active && <Check className="h-3.5 w-3.5" aria-hidden="true" />}
                    {modalidade}
                  </button>
                );
              })}
            </div>
          </section>

          {/* CERTIFICAÇÕES */}
          <section id="certificacoes" className={`${cardClass} scroll-mt-24`}>
            {seccaoTitulo(
              Award,
              t("Certificações", "Certifications"),
              t("Seleciona apenas as que consegues comprovar.", "Only select those you can prove.")
            )}
            <div className="grid gap-2.5 sm:grid-cols-2">
              {LISTA_CERTIFICADOS.map((cert) => {
                const active = certificacoes.includes(cert.id);
                return (
                  <button key={cert.id} type="button" aria-pressed={active}
                    onClick={() => toggleItem(certificacoes, setCertificacoes, cert.id)}
                    className={`flex items-center gap-2.5 rounded-xl border px-3.5 py-3 text-left text-sm font-medium transition-colors ${
                      active
                        ? "border-green-600 bg-green-50 text-green-900"
                        : "border-slate-200 bg-white text-slate-700 hover:border-blue-400"
                    }`}>
                    <span className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-md border ${
                      active ? "border-green-600 bg-green-600 text-white" : "border-slate-300 text-transparent"
                    }`}>
                      <Check className="h-3.5 w-3.5" aria-hidden="true" />
                    </span>
                    {isEn ? cert.en : cert.pt}
                  </button>
                );
              })}
            </div>
          </section>

          {/* ONDE E QUANDO */}
          <section id="disponibilidade" className={`${cardClass} scroll-mt-24`}>
            {seccaoTitulo(
              Globe,
              t("Onde e quando podes trabalhar", "Where and when you can work"),
              t("É por aqui que os organizadores te encontram.", "This is how organisers find you.")
            )}

            <p className={labelClass}>{t("Países onde queres trabalhar *", "Countries where you want to work *")}</p>
            <div className="flex flex-wrap gap-2">
              {PAISES_OPCOES.map((pais) => {
                const active = paisesTrabalho.includes(pais);
                return (
                  <button key={pais} type="button" aria-pressed={active}
                    onClick={() => toggleItem(paisesTrabalho, setPaisesTrabalho, pais)}
                    className={chipClass(active)}>
                    {active && <Check className="h-3.5 w-3.5" aria-hidden="true" />}
                    {pais}
                  </button>
                );
              })}
            </div>

            <p className={`${labelClass} mt-6`}>{t("Regiões em Portugal *", "Regions in Portugal *")}</p>
            <div className="flex flex-wrap gap-2">
              {opcoesAtuacao.map((regiao) => {
                const active = areasAtuacao.includes(regiao.valor);
                return (
                  <button key={regiao.valor} type="button" aria-pressed={active}
                    onClick={() => toggleItem(areasAtuacao, setAreasAtuacao, regiao.valor)}
                    className={chipClass(active)}>
                    {active && <Check className="h-3.5 w-3.5" aria-hidden="true" />}
                    {regiao.rotulo}
                  </button>
                );
              })}
            </div>

            <div className="mt-6 max-w-xs">
              <label htmlFor="raio" className={labelClass}>
                {t("Raio de deslocação a partir de casa (km)", "Travel radius from home (km)")}
              </label>
              <input id="raio" type="number" min="0" max="2000" inputMode="numeric"
                value={form.raio_km}
                onChange={(e) => setForm({ ...form, raio_km: e.target.value })}
                placeholder={t("Ex.: 50", "E.g. 50")} className={inputClass} />
            </div>

            <p className={`${labelClass} mt-6`}>{t("Épocas disponíveis", "Available seasons")}</p>
            <div className="flex flex-wrap gap-2">
              {EPOCAS_OPCOES.map((epoca) => {
                const active = disponibilidadeEpocas.includes(epoca);
                return (
                  <button key={epoca} type="button" aria-pressed={active}
                    onClick={() => toggleItem(disponibilidadeEpocas, setDisponibilidadeEpocas, epoca)}
                    className={chipClass(active)}>
                    {active && <Check className="h-3.5 w-3.5" aria-hidden="true" />}
                    {epoca}
                  </button>
                );
              })}
            </div>

            <div className="mt-6 rounded-xl border border-slate-200 bg-slate-50 p-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <p className="flex items-center gap-2 text-sm font-semibold text-slate-800">
                  <CalendarDays className="h-4 w-4 text-blue-600" aria-hidden="true" />
                  {t("Dias disponíveis", "Available days")} ({calendario.filter((d) => d >= hojeIso).length})
                </p>
                <button type="button" onClick={selecionarMesInteiro}
                  className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:border-blue-600 hover:text-blue-700">
                  {t("Selecionar / limpar mês", "Select / clear month")}
                </button>
              </div>
              <div className="mt-4 flex items-center justify-between">
                <button type="button" aria-label={t("Mês anterior", "Previous month")}
                  onClick={() => setMesAtual(new Date(ano, mes - 1, 1))}
                  className="rounded-lg border border-slate-300 bg-white p-2 text-slate-700 hover:border-blue-600 hover:text-blue-700">
                  <ChevronLeft className="h-4 w-4" aria-hidden="true" />
                </button>
                <span className="text-sm font-bold capitalize text-slate-900">
                  {mesAtual.toLocaleDateString(isEn ? "en-GB" : "pt-PT", { month: "long", year: "numeric" })}
                </span>
                <button type="button" aria-label={t("Mês seguinte", "Next month")}
                  onClick={() => setMesAtual(new Date(ano, mes + 1, 1))}
                  className="rounded-lg border border-slate-300 bg-white p-2 text-slate-700 hover:border-blue-600 hover:text-blue-700">
                  <ChevronRight className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>
              <div className="mt-3 grid grid-cols-7 gap-1.5 text-center text-[11px] font-semibold uppercase text-slate-400">
                {(isEn
                  ? ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"]
                  : ["Seg", "Ter", "Qua", "Qui", "Sex", "Sáb", "Dom"]
                ).map((dia) => (
                  <span key={dia} className="py-1">{dia}</span>
                ))}
                {Array.from({ length: offsetSemana }).map((_, i) => (
                  <span key={`vazio-${i}`} />
                ))}
                {diasDoMes.map((iso) => {
                  const isSel = calendario.includes(iso);
                  const passado = iso < hojeIso;
                  return (
                    <button key={iso} type="button" disabled={passado} aria-pressed={isSel}
                      aria-label={iso}
                      onClick={() => toggleItem(calendario, setCalendario, iso)}
                      className={`rounded-lg py-2.5 text-sm font-semibold transition-colors ${
                        passado
                          ? "cursor-not-allowed text-slate-300"
                          : isSel
                          ? "bg-green-600 text-white"
                          : "border border-slate-200 bg-white text-slate-700 hover:border-blue-400"
                      }`}>
                      {Number(iso.split("-")[2])}
                    </button>
                  );
                })}
              </div>
              <p className="mt-3 text-xs text-slate-500">
                {t("Toca nos dias em que estás livre. Dias passados não podem ser marcados.", "Tap the days you are free. Past days cannot be marked.")}
              </p>
            </div>
          </section>
        </div>

        {/* Coluna lateral: completude + guardar */}
        <aside className="space-y-6 lg:sticky lg:top-6">
          <section className={cardClass} aria-label={t("Força do perfil", "Profile strength")}>
            <div className="flex items-center justify-between">
              <h2 className="flex items-center gap-2 text-base font-bold text-slate-900">
                <Sparkles className="h-5 w-5 text-amber-500" aria-hidden="true" />
                {t("Força do perfil", "Profile strength")}
              </h2>
              <span className={`text-lg font-bold ${completude.percentagem === 100 ? "text-green-700" : "text-blue-700"}`}>
                {completude.percentagem}%
              </span>
            </div>
            <div className="mt-3 h-2.5 overflow-hidden rounded-full bg-slate-100" role="progressbar"
              aria-valuenow={completude.percentagem} aria-valuemin={0} aria-valuemax={100}>
              <div
                className={`h-full rounded-full transition-all ${completude.percentagem === 100 ? "bg-green-600" : "bg-blue-600"}`}
                style={{ width: `${completude.percentagem}%` }}
              />
            </div>
            {completude.proximoPasso ? (
              <>
                <p className="mt-4 text-sm text-slate-600">
                  <span className="font-semibold text-slate-900">{t("Próximo passo:", "Next step:")}</span>{" "}
                  {completude.proximoPasso}
                </p>
                <ul className="mt-3 space-y-2">
                  {completude.faltas.map((falta) => (
                    <li key={falta}>
                      <a href={ancoraParaFalta(falta)}
                        className="flex items-center gap-2 text-sm font-medium text-blue-700 no-underline hover:underline">
                        <ClipboardList className="h-4 w-4 shrink-0" aria-hidden="true" />
                        {falta}
                      </a>
                    </li>
                  ))}
                </ul>
              </>
            ) : (
              <p className="mt-4 flex items-start gap-2 text-sm font-medium text-green-800">
                <BadgeCheck className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                {t("Perfil completo. Mantém a disponibilidade atualizada.", "Profile complete. Keep your availability up to date.")}
              </p>
            )}
            {sugestoesExtra.length > 0 && (
              <div className="mt-5 border-t border-slate-100 pt-4">
                <p className="text-xs font-bold uppercase tracking-wide text-slate-400">
                  {t("Para destacares ainda mais", "To stand out even more")}
                </p>
                <ul className="mt-2 space-y-1.5 text-sm text-slate-600">
                  {sugestoesExtra.map((sugestao) => (
                    <li key={sugestao} className="flex items-start gap-2">
                      <Users className="mt-0.5 h-4 w-4 shrink-0 text-slate-400" aria-hidden="true" />
                      {sugestao}
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </section>

          <section className={cardClass}>
            <p className="flex items-start gap-2 text-sm text-slate-600">
              <Wallet className="mt-0.5 h-4 w-4 shrink-0 text-slate-400" aria-hidden="true" />
              {t(
                "O perfil é gratuito e só é visível para organizadores com conta de parceiro.",
                "Your profile is free and only visible to organisers with a partner account."
              )}
            </p>
            <button
              type="submit"
              disabled={saving}
              className="mt-4 w-full rounded-xl bg-blue-600 py-3.5 text-sm font-semibold text-white transition-colors hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {saving ? t("A guardar…", "Saving…") : t("Guardar perfil", "Save profile")}
            </button>
          </section>
        </aside>

        {/* Guardar fixo em mobile */}
        <div className="fixed inset-x-0 bottom-0 z-30 border-t border-slate-200 bg-white/95 p-3 backdrop-blur lg:hidden">
          <button
            type="submit"
            disabled={saving}
            className="w-full rounded-xl bg-blue-600 py-3.5 text-sm font-semibold text-white disabled:opacity-60"
          >
            {saving ? t("A guardar…", "Saving…") : t("Guardar perfil", "Save profile")}
          </button>
        </div>
        <div className="h-16 lg:hidden" aria-hidden="true" />
      </form>
    </div>
  );
}
