"use client";

import React, { useMemo, useState, use } from "react";
import { optimizeImage, AVATAR_MAX_SIDE } from "@/lib/imageOptimization";
import { completudeMonitor } from "@/lib/monitorMatching";
import { supabase } from "@/lib/supabase";
import { useRouter } from "next/navigation";
import Link from "next/link";
import jsPDF from "jspdf";
import {
  ArrowLeft,
  Award,
  CalendarDays,
  Check,
  ChevronLeft,
  ChevronRight,
  Download,
  Eye,
  EyeOff,
  FileText,
  Globe,
  Info,
  Languages,
  ShieldCheck,
  Sparkles,
  Tent,
  Upload,
  UserRound,
} from "lucide-react";

const DISTRITOS_PT = [
  "Aveiro", "Beja", "Braga", "Bragança", "Castelo Branco", "Coimbra",
  "Évora", "Faro", "Guarda", "Leiria", "Lisboa", "Portalegre", "Porto",
  "Santarém", "Setúbal", "Viana do Castelo", "Vila Real", "Viseu",
  "Ilha da Madeira", "Ilha dos Açores",
];

const CARGOS_OPCOES = [
  "Monitor(a) de Campos de Férias",
  "Coordenador(a) Pedagógico(a) (IPDJ)",
  "Instrutor(a) Desportivo / Surf / Náutica",
  "Monitor(a) de Oficinas / Artes / Ciência",
  "Professor(a) de Línguas",
  "Monitor(a) de Apoio NEE (Necessidades Especiais)",
  "Socorrista / Nadador Salvador / Enfermagem",
  "Monitor(a) Estagiário / 1.ª Experiência",
];

const MODALIDADES_OPCOES = [
  "Diurno (externato)",
  "Residencial (com dormida)",
  "Fins de semana e eventos",
];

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

const EPOCAS_OPCOES = [
  { id: "Verão", pt: "Verão (jun–set)", en: "Summer (Jun–Sep)" },
  { id: "Páscoa", pt: "Páscoa", en: "Easter" },
  { id: "Carnaval", pt: "Carnaval", en: "Carnival" },
  { id: "Natal", pt: "Natal", en: "Christmas" },
  { id: "Fins de Semana", pt: "Fins de semana / eventos", en: "Weekends / events" },
];

const LISTA_CERTIFICADOS = [
  { id: "IPDJ", pt: "Monitor de Campos de Férias (IPDJ)", en: "Camp Monitor (IPDJ)" },
  { id: "Coordenador_IPDJ", pt: "Coordenador de Campos de Férias (IPDJ)", en: "Camp Coordinator (IPDJ)" },
  { id: "Socorrismo", pt: "Primeiros Socorros / Suporte Básico de Vida", en: "First Aid / Basic Life Support" },
  { id: "Nadador", pt: "Nadador Salvador Certificado", en: "Certified Lifeguard" },
  { id: "Professor", pt: "Licenciatura em Educação / Desporto", en: "Education / Sports Degree" },
  { id: "Surf_Nautica", pt: "Treinador de Surf / Desportos Náuticos", en: "Surf / Watersports Coach" },
  { id: "Animacao", pt: "Técnico de Animação Sociocultural", en: "Sociocultural Animation" },
  { id: "Linguas", pt: "Certificação em Línguas Estrangeiras (C1/C2)", en: "Foreign Languages (C1/C2)" },
  { id: "Artes", pt: "Artes Plásticas / Música / Teatro / Dança", en: "Arts / Music / Theater / Dance" },
  { id: "NEE", pt: "Experiência com Necessidades Educativas Especiais", en: "Special Needs Experience (SEN)" },
  { id: "Carta_Conducao", pt: "Carta de Condução (Categoria B)", en: "Driver's License (Cat B)" },
  { id: "Registo_Criminal", pt: "Registo Criminal Limpo (Contacto c/ Menores)", en: "Clean Criminal Record (Minors)" },
];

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

export default function RegistoMonitorPage({
  params,
}: {
  params: Promise<{ lang: string }>;
}) {
  const { lang } = use(params);
  const isEn = lang === "en";
  const t = (pt: string, en: string) => (isEn ? en : pt);
  const router = useRouter();

  const [submitting, setSubmitting] = useState(false);
  const [uploading, setUploading] = useState<"" | "foto" | "cv" | "auth">("");
  const [banner, setBanner] = useState<{ tipo: "ok" | "aviso" | "erro"; texto: string } | null>(null);
  const [erros, setErros] = useState<string[]>([]);
  const [mostrarPassword, setMostrarPassword] = useState(false);

  const [authEmail, setAuthEmail] = useState("");
  const [authPassword, setAuthPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");

  const [formData, setFormData] = useState({
    nome_completo: "",
    titulo_profissional: "Monitor(a) de Campos de Férias",
    data_nascimento: "",
    telefone: "",
    distrito_residencia: "Lisboa",
    experiencia_anos: "1",
    raio_km: "",
    valor_esperado_dia: "",
    disponivel: true,
    tamanho_tshirt: "M",
    carta_conducao: "Não",
    outras_competencias: "",
    bio: "",
  });

  const [linguasFaladas, setLinguasFaladas] = useState<string[]>(["Português", "Inglês"]);
  const [certificacoes, setCertificacoes] = useState<string[]>([]);
  const [disponibilidadeEpocas, setDisponibilidadeEpocas] = useState<string[]>(["Verão"]);
  const [areasAtuacao, setAreasAtuacao] = useState<string[]>(["Lisboa"]);
  const [paisesTrabalho, setPaisesTrabalho] = useState<string[]>(["Portugal"]);
  const [idadesPreferidas, setIdadesPreferidas] = useState<string[]>([]);
  const [modalidades, setModalidades] = useState<string[]>([
    "Diurno (externato)",
    "Residencial (com dormida)",
  ]);

  const [fotoUrl, setFotoUrl] = useState("");
  const [cvUrl, setCvUrl] = useState("");
  const [autorizacaoParentalUrl, setAutorizacaoParentalUrl] = useState("");

  const [mesAtual, setMesAtual] = useState<Date>(() => {
    const hoje = new Date();
    return new Date(hoje.getFullYear(), hoje.getMonth(), 1);
  });
  const [calendario, setCalendario] = useState<string[]>([]);
  const [termosAceites, setTermosAceites] = useState(false);

  const opcoesAtuacao = [
    { valor: "Em todo o país (com alojamento)", rotulo: t("Em todo o país (com alojamento)", "Nationwide (with accommodation)") },
    ...DISTRITOS_PT.map((d) => ({ valor: d, rotulo: d })),
  ];

  const idade = idadeDe(formData.data_nascimento);
  const isMenor = idade !== null && idade < 18;
  const foraFaixaEtaria = idade !== null && (idade < 16 || idade > 35);

  const completude = useMemo(
    () =>
      completudeMonitor(
        {
          nome_completo: formData.nome_completo,
          data_nascimento: formData.data_nascimento || null,
          telefone: formData.telefone,
          email: authEmail,
          distrito_residencia: formData.distrito_residencia,
          experiencia_anos: Number(formData.experiencia_anos) || 0,
          certificacoes,
          disponibilidade: disponibilidadeEpocas,
          bio: formData.bio,
          fotografia_url: fotoUrl || null,
          cv_url: cvUrl || null,
          areas_atuacao: areasAtuacao,
          calendario_disponibilidade: calendario,
          autorizacao_pais_url: autorizacaoParentalUrl || null,
          titulo_profissional: formData.titulo_profissional || null,
          paises_trabalho: paisesTrabalho,
          linguas: linguasFaladas,
          idades_preferidas: idadesPreferidas,
          modalidades,
          disponivel: formData.disponivel,
        },
        isEn
      ),
    [
      formData, authEmail, certificacoes, disponibilidadeEpocas, fotoUrl, cvUrl,
      areasAtuacao, calendario, autorizacaoParentalUrl, paisesTrabalho,
      linguasFaladas, idadesPreferidas, modalidades, isEn,
    ]
  );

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
      formData.nome_completo || "________________________________________"
    }, nascido(a) a ${
      formData.data_nascimento || "____/____/______"
    }, residente no distrito de ${
      formData.distrito_residencia
    }, declaro expressamente que autorizo a criacao do seu perfil na Bolsa de Monitores da plataforma HelloCamp (www.hellocamp.pt), bem como a partilha do seu perfil e curriculo com entidades organizadoras de campos de ferias para efeitos de recrutamento ou voluntariado juvenil.\n\nData: ____ / ____ / ${anoAtual}\n\nNome do Encarregado de Educacao: __________________________________________________\n\nNumero de CC / BI: ________________________   Telemovel: ________________________\n\nAssinatura do Encarregado de Educacao:\n\n\n________________________________________________________________________`;
    const lines = doc.splitTextToSize(texto, pageW - 32);
    doc.text(lines, 16, 48);
    doc.save("Minuta_Autorizacao_Parental_HelloCamp.pdf");
  };

  const handleFileUpload = async (
    e: React.ChangeEvent<HTMLInputElement>,
    tipo: "foto" | "cv" | "auth"
  ) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    if (file.size > 10 * 1024 * 1024) {
      setBanner({ tipo: "erro", texto: t("O ficheiro excede 10 MB.", "The file is larger than 10 MB.") });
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
      const fileName = `monitor_${tipo}_${Date.now()}.${ext}`;
      const { error: upErr } = await supabase.storage
        .from(bucket)
        .upload(fileName, fileUp, { upsert: true, contentType: fileUp.type || undefined });
      if (upErr) throw upErr;
      const { data: urlData } = supabase.storage.from(bucket).getPublicUrl(fileName);
      if (urlData?.publicUrl) {
        if (tipo === "foto") setFotoUrl(urlData.publicUrl);
        if (tipo === "cv") setCvUrl(urlData.publicUrl);
        if (tipo === "auth") setAutorizacaoParentalUrl(urlData.publicUrl);
      }
    } catch (err) {
      setBanner({
        tipo: "erro",
        texto: `${t("Erro ao carregar ficheiro", "Upload error")}: ${mensagemDeErro(err)}`,
      });
    } finally {
      setUploading("");
    }
  };

  const toggleItem = (
    list: string[],
    setList: React.Dispatch<React.SetStateAction<string[]>>,
    val: string
  ) => {
    setList(list.includes(val) ? list.filter((i) => i !== val) : [...list, val]);
  };

  const validar = (): string[] => {
    const lista: string[] = [];
    if (!formData.nome_completo.trim())
      lista.push(t("Indica o teu nome completo.", "Enter your full name."));
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(authEmail.trim()))
      lista.push(t("Introduz um e-mail válido.", "Enter a valid email address."));
    if (formData.telefone.replace(/\D/g, "").length < 9)
      lista.push(t("Introduz um telemóvel válido (mín. 9 dígitos).", "Enter a valid mobile number (min. 9 digits)."));
    if (authPassword.length < 6)
      lista.push(t("A palavra-passe deve ter pelo menos 6 caracteres.", "Password must be at least 6 characters."));
    if (authPassword !== confirmPassword)
      lista.push(t("As duas palavras-passe não coincidem.", "The two passwords do not match."));
    if (!formData.data_nascimento)
      lista.push(t("Indica a tua data de nascimento.", "Enter your date of birth."));
    else if (idade === null || idade < 0)
      lista.push(t("A data de nascimento não pode ser no futuro.", "Date of birth cannot be in the future."));
    const exp = Number(formData.experiencia_anos);
    if (isNaN(exp) || exp < 0 || exp > 40)
      lista.push(t("Anos de experiência entre 0 e 40.", "Years of experience between 0 and 40."));
    if (formData.valor_esperado_dia) {
      const valor = Number(formData.valor_esperado_dia.replace(",", "."));
      if (isNaN(valor) || valor < 0)
        lista.push(t("O valor esperado por dia não pode ser negativo.", "Expected day rate cannot be negative."));
    }
    if (formData.raio_km) {
      const raio = Number(formData.raio_km);
      if (isNaN(raio) || raio < 0 || raio > 2000)
        lista.push(t("O raio de deslocação deve estar entre 0 e 2000 km.", "Travel radius must be between 0 and 2000 km."));
    }
    if (areasAtuacao.length === 0)
      lista.push(t("Escolhe pelo menos uma região onde podes trabalhar.", "Choose at least one region where you can work."));
    if (paisesTrabalho.length === 0)
      lista.push(t("Escolhe pelo menos um país onde queres trabalhar.", "Choose at least one country where you want to work."));
    if (!termosAceites)
      lista.push(t("Aceita os Termos e Condições para continuar.", "Accept the Terms and Conditions to continue."));
    return lista;
  };

  const handleSubmeterRegisto = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting) return;
    const problemas = validar();
    setErros(problemas);
    if (problemas.length) {
      setBanner(null);
      window.scrollTo({ top: 0, behavior: "smooth" });
      return;
    }
    setSubmitting(true);
    setBanner(null);
    try {
      const cleanEmail = authEmail.trim().toLowerCase();
      const { data: authData, error: authError } = await supabase.auth.signUp({
        email: cleanEmail,
        password: authPassword,
        options: {
          data: {
            nome_completo: formData.nome_completo.trim(),
            telefone: formData.telefone.trim(),
            role: "monitor",
          },
        },
      });
      if (authError || !authData.user) {
        throw new Error(authError?.message || t("Erro ao criar conta.", "Error creating account."));
      }
      const userId = authData.user.id;

      await supabase.from("perfis").upsert({
        id: userId,
        nome_completo: formData.nome_completo.trim(),
        telefone: formData.telefone.trim(),
        role: "monitor",
        email: cleanEmail,
      });

      const valorDia = formData.valor_esperado_dia
        ? Number(formData.valor_esperado_dia.replace(",", "."))
        : null;
      const outrasBase = [
        formData.outras_competencias.trim() &&
          `Especialidades: ${formData.outras_competencias.trim()}`,
        `Carta Condução: ${formData.carta_conducao}`,
        `T-Shirt: ${formData.tamanho_tshirt}`,
      ]
        .filter(Boolean)
        .join(" | ");

      const payloadBase: Record<string, unknown> = {
        id: userId,
        email: cleanEmail,
        nome_completo: formData.nome_completo.trim(),
        data_nascimento: formData.data_nascimento,
        telefone: formData.telefone.trim(),
        distrito_residencia: formData.distrito_residencia,
        experiencia_anos: Number(formData.experiencia_anos) || 0,
        outras_competencias: outrasBase,
        bio: formData.bio.trim(),
        fotografia_url: fotoUrl || null,
        cv_url: cvUrl || null,
        autorizacao_pais_url: autorizacaoParentalUrl || null,
        certificacoes,
        disponibilidade: disponibilidadeEpocas,
        areas_atuacao: areasAtuacao,
        calendario_disponibilidade: calendario,
      };
      const payloadCompleto: Record<string, unknown> = {
        ...payloadBase,
        titulo_profissional: formData.titulo_profissional.trim() || null,
        paises_trabalho: paisesTrabalho,
        raio_km: formData.raio_km ? Number(formData.raio_km) : null,
        valor_esperado_dia: valorDia,
        linguas: linguasFaladas,
        idades_preferidas: idadesPreferidas,
        modalidades,
        disponivel: formData.disponivel,
      };

      const { error: monitorError } = await supabase
        .from("monitores")
        .upsert([payloadCompleto]);
      if (monitorError) {
        if (erroColunaInexistente(monitorError)) {
          // Migration ainda não aplicada: colunas base + campos novos
          // empacotados em outras_competencias para não se perderem.
          const empacotado = [
            formData.titulo_profissional.trim() &&
              `Título: ${formData.titulo_profissional.trim()}`,
            modalidades.length && `Modalidades: ${modalidades.join(", ")}`,
            linguasFaladas.length && `Línguas: ${linguasFaladas.join(", ")}`,
            paisesTrabalho.length && `Países: ${paisesTrabalho.join(", ")}`,
            idadesPreferidas.length &&
              `Idades preferidas: ${idadesPreferidas.join(", ")}`,
            formData.raio_km && `Raio: ${formData.raio_km} km`,
            valorDia != null && `Valor esperado: ${valorDia} €/dia`,
            `Disponível: ${formData.disponivel ? "Sim" : "Não"}`,
            outrasBase,
          ]
            .filter(Boolean)
            .join(" | ");
          const { error: erroBase } = await supabase
            .from("monitores")
            .upsert([{ ...payloadBase, outras_competencias: empacotado }]);
          if (erroBase) throw erroBase;
        } else if (!authData.session) {
          // Conta criada mas a confirmar e-mail: sem sessão, o perfil pode
          // não ter sido gravado (RLS). Não fingir sucesso total.
          setBanner({
            tipo: "aviso",
            texto: t(
              "Conta criada. Confirma o teu e-mail e entra no portal para completares e guardares o perfil.",
              "Account created. Confirm your email and sign in to the portal to complete and save your profile."
            ),
          });
          setSubmitting(false);
          window.scrollTo({ top: 0, behavior: "smooth" });
          return;
        } else {
          throw monitorError;
        }
      }

      if (!authData.session) {
        setBanner({
          tipo: "aviso",
          texto: t(
            "Perfil criado. Confirma o teu e-mail para entrares no portal.",
            "Profile created. Confirm your email to sign in to the portal."
          ),
        });
        setSubmitting(false);
        window.scrollTo({ top: 0, behavior: "smooth" });
        return;
      }
      router.push(`/${lang}/monitores/portal/perfil`);
    } catch (err) {
      setBanner({
        tipo: "erro",
        texto: `${t("Erro", "Error")}: ${mensagemDeErro(err)}`,
      });
      setSubmitting(false);
      window.scrollTo({ top: 0, behavior: "smooth" });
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

  const seccaoTitulo = (Icon: React.ComponentType<{ className?: string }>, numero: number, titulo: string, descricao?: string) => (
    <div className="mb-5 flex items-start gap-3">
      <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-blue-700">
        <Icon className="h-5 w-5" aria-hidden="true" />
      </span>
      <div>
        <h2 className="text-base font-bold text-slate-900">
          {numero}. {titulo}
        </h2>
        {descricao && <p className="mt-0.5 text-sm text-slate-500">{descricao}</p>}
      </div>
    </div>
  );

  const chips = (
    opcoes: string[],
    selecionados: string[],
    setSelecionados: React.Dispatch<React.SetStateAction<string[]>>
  ) => (
    <div className="flex flex-wrap gap-2">
      {opcoes.map((opcao) => {
        const active = selecionados.includes(opcao);
        return (
          <button key={opcao} type="button" aria-pressed={active}
            onClick={() => toggleItem(selecionados, setSelecionados, opcao)}
            className={chipClass(active)}>
            {active && <Check className="h-3.5 w-3.5" aria-hidden="true" />}
            {opcao}
          </button>
        );
      })}
    </div>
  );

  return (
    <main className="min-h-screen bg-slate-50 font-sans text-slate-900">
      <div className="mx-auto w-full max-w-4xl px-4 py-6 md:px-8 md:py-10">
        <Link
          href={`/${lang}/monitores`}
          className="inline-flex items-center gap-1.5 text-sm font-semibold text-slate-600 no-underline hover:text-blue-700"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          {t("Bolsa de Monitores", "Monitor Pool")}
        </Link>

        <header className="mt-5 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
          <div className="h-16 bg-gradient-to-r from-blue-600 to-green-600" />
          <div className="px-5 pb-5 md:px-6">
            <span className="-mt-8 inline-flex h-16 w-16 items-center justify-center overflow-hidden rounded-full border-4 border-white bg-blue-100 text-blue-700">
              {fotoUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={fotoUrl} alt="" className="h-full w-full object-cover" />
              ) : (
                <Tent className="h-7 w-7" aria-hidden="true" />
              )}
            </span>
            <h1 className="mt-3 text-2xl font-bold tracking-tight">
              {t("Criar perfil de monitor", "Create your monitor profile")}
            </h1>
            <p className="mt-1 max-w-2xl text-sm leading-relaxed text-slate-600">
              {t(
                "Gratuito, para jovens dos 16 aos 35 anos. Completa o perfil para os organizadores de campos de férias te encontrarem e te fazerem propostas.",
                "Free, for ages 16 to 35. Complete your profile so holiday camp organisers can find you and send you offers."
              )}
            </p>
            <div className="mt-4 max-w-md">
              <div className="flex items-center justify-between text-xs font-medium text-slate-500">
                <span className="inline-flex items-center gap-1.5">
                  <Sparkles className="h-3.5 w-3.5 text-amber-500" aria-hidden="true" />
                  {t("Força do perfil", "Profile strength")}
                  {completude.proximoPasso &&
                    ` · ${t("próximo passo", "next step")}: ${completude.proximoPasso}`}
                </span>
                <span className="font-bold text-blue-700">{completude.percentagem}%</span>
              </div>
              <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-slate-100" role="progressbar"
                aria-valuenow={completude.percentagem} aria-valuemin={0} aria-valuemax={100}>
                <div className="h-full rounded-full bg-blue-600 transition-all"
                  style={{ width: `${completude.percentagem}%` }} />
              </div>
            </div>
          </div>
        </header>

        {banner && (
          <div
            role={banner.tipo === "erro" ? "alert" : "status"}
            className={`mt-5 flex items-start gap-2.5 rounded-2xl border px-4 py-3.5 text-sm font-medium ${
              banner.tipo === "ok"
                ? "border-green-200 bg-green-50 text-green-800"
                : banner.tipo === "aviso"
                ? "border-amber-200 bg-amber-50 text-amber-800"
                : "border-red-200 bg-red-50 text-red-700"
            }`}
          >
            <Info className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            <span>
              {banner.texto}{" "}
              {banner.tipo === "aviso" && (
                <Link href={`/${lang}/monitores/login`} className="font-semibold underline">
                  {t("Entrar no portal", "Sign in to the portal")}
                </Link>
              )}
            </span>
          </div>
        )}
        {erros.length > 0 && (
          <div role="alert" className="mt-5 rounded-2xl border border-red-200 bg-red-50 px-4 py-3.5 text-sm text-red-700">
            <p className="font-semibold">{t("Corrige antes de continuar:", "Fix before continuing:")}</p>
            <ul className="mt-1.5 list-disc space-y-1 pl-5">
              {erros.map((erro) => (
                <li key={erro}>{erro}</li>
              ))}
            </ul>
          </div>
        )}

        <form onSubmit={handleSubmeterRegisto} className="mt-6 space-y-6" noValidate>
          {/* 1. CONTA E IDENTIFICAÇÃO */}
          <section className={cardClass}>
            {seccaoTitulo(UserRound, 1, t("Conta e identificação", "Account and identification"))}
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="sm:col-span-2">
                <label htmlFor="nome" className={labelClass}>{t("Nome completo *", "Full name *")}</label>
                <input id="nome" required value={formData.nome_completo} autoComplete="name"
                  onChange={(e) => setFormData({ ...formData, nome_completo: e.target.value })}
                  placeholder={t("Ex.: Diogo Abreu Oliveira", "E.g. Diogo Abreu Oliveira")}
                  className={inputClass} />
              </div>
              <div>
                <label htmlFor="email" className={labelClass}>{t("E-mail de acesso e contacto *", "Login and contact email *")}</label>
                <input id="email" type="email" required value={authEmail} autoComplete="email"
                  onChange={(e) => setAuthEmail(e.target.value)}
                  placeholder="teu.email@exemplo.pt" className={inputClass} />
              </div>
              <div>
                <label htmlFor="telefone" className={labelClass}>{t("Telemóvel / WhatsApp *", "Mobile / WhatsApp *")}</label>
                <input id="telefone" type="tel" required value={formData.telefone} autoComplete="tel"
                  onChange={(e) => setFormData({ ...formData, telefone: e.target.value })}
                  placeholder="+351 910 000 000" className={inputClass} />
              </div>
              <div>
                <label htmlFor="password" className={labelClass}>{t("Palavra-passe (mín. 6 caracteres) *", "Password (min. 6 characters) *")}</label>
                <div className="relative">
                  <input id="password" type={mostrarPassword ? "text" : "password"} required
                    minLength={6} autoComplete="new-password" value={authPassword}
                    onChange={(e) => setAuthPassword(e.target.value)}
                    placeholder="••••••••" className={`${inputClass} pr-11`} />
                  <button type="button" onClick={() => setMostrarPassword((v) => !v)}
                    aria-label={mostrarPassword ? t("Ocultar palavra-passe", "Hide password") : t("Mostrar palavra-passe", "Show password")}
                    className="absolute right-2 top-1/2 -translate-y-1/2 rounded-lg p-2 text-slate-500 hover:bg-slate-100">
                    {mostrarPassword ? <EyeOff className="h-4 w-4" aria-hidden="true" /> : <Eye className="h-4 w-4" aria-hidden="true" />}
                  </button>
                </div>
              </div>
              <div>
                <label htmlFor="confirmar" className={labelClass}>{t("Confirmar palavra-passe *", "Confirm password *")}</label>
                <input id="confirmar" type={mostrarPassword ? "text" : "password"} required
                  minLength={6} autoComplete="new-password" value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="••••••••" className={inputClass} />
              </div>
              <div>
                <label htmlFor="nascimento" className={labelClass}>{t("Data de nascimento *", "Date of birth *")}</label>
                <input id="nascimento" type="date" required max={hojeIso}
                  value={formData.data_nascimento}
                  onChange={(e) => setFormData({ ...formData, data_nascimento: e.target.value })}
                  className={inputClass} />
                {idade !== null && idade >= 0 && (
                  <p className="mt-1.5 text-xs text-slate-500">{idade} {t("anos", "years old")}</p>
                )}
              </div>
              <div>
                <label htmlFor="distrito" className={labelClass}>{t("Distrito de residência *", "District of residence *")}</label>
                <select id="distrito" value={formData.distrito_residencia}
                  onChange={(e) => setFormData({ ...formData, distrito_residencia: e.target.value })}
                  className={inputClass}>
                  {DISTRITOS_PT.map((d) => (
                    <option key={d} value={d}>{d}</option>
                  ))}
                </select>
              </div>
            </div>

            {foraFaixaEtaria && (
              <p role="note" className="mt-4 flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800">
                <Info className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                {t(
                  `A bolsa destina-se a jovens dos 16 aos 35 anos (tens ${idade}). Podes criar o perfil, mas ele pode ser revisto pela equipa HelloCamp.`,
                  `The pool is for ages 16 to 35 (you are ${idade}). You can create your profile, but it may be reviewed by the HelloCamp team.`
                )}
              </p>
            )}

            {isMenor && (
              <div className="mt-4 rounded-xl border border-amber-200 bg-amber-50 p-4">
                <p className="flex items-center gap-2 text-sm font-bold text-amber-900">
                  <ShieldCheck className="h-4 w-4" aria-hidden="true" />
                  {t(`Tens ${idade} anos — autorização parental necessária`, `You are ${idade} — parental authorisation required`)}
                </p>
                <p className="mt-1.5 text-sm text-amber-800">
                  {t(
                    "Descarrega a minuta, pede ao teu encarregado de educação para assinar e anexa o ficheiro. Podes também fazê-lo depois, no portal.",
                    "Download the template, ask your parent/guardian to sign it and attach the file. You can also do this later in the portal."
                  )}
                </p>
                <div className="mt-3 flex flex-wrap gap-2">
                  <button type="button" onClick={gerarMinutaParentalPDF}
                    className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-blue-700">
                    <Download className="h-4 w-4" aria-hidden="true" />
                    {t("Descarregar minuta (PDF)", "Download template (PDF)")}
                  </button>
                  <label className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 hover:border-blue-600 hover:text-blue-700">
                    <Upload className="h-4 w-4" aria-hidden="true" />
                    {uploading === "auth"
                      ? t("A carregar…", "Uploading…")
                      : autorizacaoParentalUrl
                      ? t("Autorização carregada (substituir)", "Authorisation uploaded (replace)")
                      : t("Anexar autorização assinada", "Attach signed authorisation")}
                    <input type="file" accept=".pdf,image/*" className="hidden"
                      disabled={uploading !== ""}
                      onChange={(e) => handleFileUpload(e, "auth")} />
                  </label>
                </div>
              </div>
            )}
          </section>

          {/* 2. PERFIL PROFISSIONAL */}
          <section className={cardClass}>
            {seccaoTitulo(Award, 2, t("Perfil profissional", "Professional profile"),
              t("Título, experiência, línguas e certificações.", "Headline, experience, languages and certifications."))}
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor="titulo" className={labelClass}>{t("Título profissional *", "Professional headline *")}</label>
                <select id="titulo" value={formData.titulo_profissional}
                  onChange={(e) => setFormData({ ...formData, titulo_profissional: e.target.value })}
                  className={inputClass}>
                  {CARGOS_OPCOES.map((cargo) => (
                    <option key={cargo} value={cargo}>{cargo}</option>
                  ))}
                </select>
                <p className="mt-1.5 text-xs text-slate-500">
                  {t("Podes personalizar depois, no portal.", "You can customise it later in the portal.")}
                </p>
              </div>
              <div>
                <label htmlFor="experiencia" className={labelClass}>{t("Anos de experiência com crianças/jovens *", "Years of experience with children/youth *")}</label>
                <input id="experiencia" type="number" min="0" max="40" required
                  value={formData.experiencia_anos}
                  onChange={(e) => setFormData({ ...formData, experiencia_anos: e.target.value })}
                  className={inputClass} />
              </div>
              <div>
                <label htmlFor="valor" className={labelClass}>{t("Valor esperado por dia (€)", "Expected day rate (€)")}</label>
                <input id="valor" type="number" min="0" step="1" inputMode="decimal"
                  value={formData.valor_esperado_dia}
                  onChange={(e) => setFormData({ ...formData, valor_esperado_dia: e.target.value })}
                  placeholder={t("Ex.: 60", "E.g. 60")} className={inputClass} />
              </div>
              <div>
                <label htmlFor="raio" className={labelClass}>{t("Raio de deslocação (km)", "Travel radius (km)")}</label>
                <input id="raio" type="number" min="0" max="2000" inputMode="numeric"
                  value={formData.raio_km}
                  onChange={(e) => setFormData({ ...formData, raio_km: e.target.value })}
                  placeholder={t("Ex.: 50", "E.g. 50")} className={inputClass} />
              </div>
              <div>
                <span className={labelClass}>{t("Carta de condução", "Driving licence")}</span>
                <div className="flex gap-2">
                  {["Sim", "Não"].map((opcao) => (
                    <button key={opcao} type="button" aria-pressed={formData.carta_conducao === opcao}
                      onClick={() => setFormData({ ...formData, carta_conducao: opcao })}
                      className={chipClass(formData.carta_conducao === opcao)}>
                      {opcao}
                    </button>
                  ))}
                </div>
              </div>
              <div>
                <span className={labelClass}>{t("Tamanho de t-shirt (staff)", "T-shirt size (staff)")}</span>
                <div className="flex flex-wrap gap-2">
                  {["XS", "S", "M", "L", "XL"].map((tamanho) => (
                    <button key={tamanho} type="button" aria-pressed={formData.tamanho_tshirt === tamanho}
                      onClick={() => setFormData({ ...formData, tamanho_tshirt: tamanho })}
                      className={chipClass(formData.tamanho_tshirt === tamanho)}>
                      {tamanho}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <p className={`${labelClass} mt-6 flex items-center gap-1.5`}>
              <Languages className="h-4 w-4 text-blue-600" aria-hidden="true" />
              {t("Línguas que falas", "Languages you speak")}
            </p>
            {chips(LINGUAS_OPCOES, linguasFaladas, setLinguasFaladas)}

            <p className={`${labelClass} mt-6`}>{t("Idades que preferes acompanhar", "Age groups you prefer")}</p>
            {chips(IDADES_OPCOES, idadesPreferidas, setIdadesPreferidas)}

            <p className={`${labelClass} mt-6`}>{t("Modalidades preferidas", "Preferred camp types")}</p>
            {chips(MODALIDADES_OPCOES, modalidades, setModalidades)}

            <p className={`${labelClass} mt-6`}>{t("Certificações e requisitos", "Certifications and requirements")}</p>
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

            <div className="mt-6 grid gap-4">
              <div>
                <label htmlFor="competencias" className={labelClass}>
                  {t("Desportos, instrumentos ou outras competências", "Sports, instruments or other skills")}
                </label>
                <input id="competencias" value={formData.outras_competencias}
                  onChange={(e) => setFormData({ ...formData, outras_competencias: e.target.value })}
                  placeholder={t("Ex.: surf, guitarra, escalada, teatro, robótica…", "E.g. surf, guitar, climbing, theatre, robotics…")}
                  className={inputClass} />
              </div>
              <div>
                <label htmlFor="bio" className={labelClass}>{t("Apresentação *", "About you *")}</label>
                <textarea id="bio" required rows={4} value={formData.bio}
                  onChange={(e) => setFormData({ ...formData, bio: e.target.value })}
                  placeholder={t(
                    "Apresenta-te aos diretores de campo: onde já trabalhaste, que idades preferes acompanhar e o que te motiva…",
                    "Introduce yourself to camp directors: where you have worked, which ages you prefer and what motivates you…"
                  )}
                  className={inputClass} />
                <p className="mt-1.5 text-xs text-slate-500">
                  {formData.bio.trim().length} {t("caracteres (recomendado: 40+)", "characters (recommended: 40+)")}
                </p>
              </div>
            </div>

            <div className="mt-6 grid gap-4 sm:grid-cols-2">
              <div className="flex items-center justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50 p-4">
                <div>
                  <p className="text-sm font-semibold text-slate-800">{t("Fotografia de perfil", "Profile photo")}</p>
                  <p className="mt-0.5 text-sm text-slate-500">
                    {fotoUrl ? t("Foto carregada", "Photo uploaded") : t("Recomendada para destaque", "Recommended to stand out")}
                  </p>
                </div>
                <label className="inline-flex shrink-0 cursor-pointer items-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 hover:border-blue-600 hover:text-blue-700">
                  <Upload className="h-4 w-4" aria-hidden="true" />
                  {uploading === "foto" ? t("A carregar…", "Uploading…") : t("Carregar", "Upload")}
                  <input type="file" accept="image/*" className="hidden" disabled={uploading !== ""}
                    onChange={(e) => handleFileUpload(e, "foto")} />
                </label>
              </div>
              <div className="flex items-center justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50 p-4">
                <div>
                  <p className="flex items-center gap-1.5 text-sm font-semibold text-slate-800">
                    <FileText className="h-4 w-4 text-blue-600" aria-hidden="true" />
                    {t("Currículo (PDF)", "CV (PDF)")}
                  </p>
                  <p className="mt-0.5 text-sm text-slate-500">
                    {cvUrl ? t("CV anexado", "CV attached") : t("PDF até 10 MB", "PDF up to 10 MB")}
                  </p>
                </div>
                <label className="inline-flex shrink-0 cursor-pointer items-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 hover:border-blue-600 hover:text-blue-700">
                  <Upload className="h-4 w-4" aria-hidden="true" />
                  {uploading === "cv" ? t("A carregar…", "Uploading…") : t("Anexar", "Attach")}
                  <input type="file" accept=".pdf,application/pdf" className="hidden" disabled={uploading !== ""}
                    onChange={(e) => handleFileUpload(e, "cv")} />
                </label>
              </div>
            </div>
          </section>

          {/* 3. ONDE E QUANDO */}
          <section className={cardClass}>
            {seccaoTitulo(Globe, 3, t("Onde e quando podes trabalhar", "Where and when you can work"),
              t("É por aqui que os organizadores te encontram.", "This is how organisers find you."))}

            <button
              type="button"
              role="switch"
              aria-checked={formData.disponivel}
              onClick={() => setFormData({ ...formData, disponivel: !formData.disponivel })}
              className={`mb-6 inline-flex items-center gap-2.5 rounded-full border px-3.5 py-2 text-sm font-semibold transition-colors ${
                formData.disponivel
                  ? "border-green-200 bg-green-50 text-green-800"
                  : "border-slate-300 bg-white text-slate-600"
              }`}
            >
              <span className={`relative h-5 w-9 rounded-full transition-colors ${formData.disponivel ? "bg-green-600" : "bg-slate-300"}`}>
                <span className={`absolute top-0.5 h-4 w-4 rounded-full bg-white shadow transition-all ${formData.disponivel ? "left-[18px]" : "left-0.5"}`} />
              </span>
              {formData.disponivel
                ? t("Disponível para propostas", "Open to offers")
                : t("Não disponível de momento", "Not available right now")}
            </button>

            <p className={labelClass}>{t("Países onde queres trabalhar *", "Countries where you want to work *")}</p>
            {chips(PAISES_OPCOES, paisesTrabalho, setPaisesTrabalho)}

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

            <p className={`${labelClass} mt-6`}>{t("Épocas disponíveis", "Available seasons")}</p>
            <div className="flex flex-wrap gap-2">
              {EPOCAS_OPCOES.map((epoca) => {
                const active = disponibilidadeEpocas.includes(epoca.id);
                return (
                  <button key={epoca.id} type="button" aria-pressed={active}
                    onClick={() => toggleItem(disponibilidadeEpocas, setDisponibilidadeEpocas, epoca.id)}
                    className={chipClass(active)}>
                    {active && <Check className="h-3.5 w-3.5" aria-hidden="true" />}
                    {isEn ? epoca.en : epoca.pt}
                  </button>
                );
              })}
            </div>

            <div className="mt-6 rounded-xl border border-slate-200 bg-slate-50 p-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <p className="flex items-center gap-2 text-sm font-semibold text-slate-800">
                  <CalendarDays className="h-4 w-4 text-blue-600" aria-hidden="true" />
                  {t("Dias disponíveis", "Available days")} ({calendario.length})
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
                    <button key={iso} type="button" disabled={passado} aria-pressed={isSel} aria-label={iso}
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
                {t("Toca nos dias em que estás livre. Podes ajustar depois, no portal.", "Tap the days you are free. You can adjust later in the portal.")}
              </p>
            </div>
          </section>

          {/* 4. TERMOS E SUBMISSÃO */}
          <section className={cardClass}>
            {seccaoTitulo(ShieldCheck, 4, t("Confirmar e criar perfil", "Confirm and create profile"))}
            <label className="flex cursor-pointer items-start gap-3">
              <input
                type="checkbox"
                checked={termosAceites}
                onChange={(e) => setTermosAceites(e.target.checked)}
                className="mt-0.5 h-5 w-5 shrink-0 accent-blue-600"
              />
              <span className="text-sm leading-relaxed text-slate-700">
                {t(
                  "Declaro que as informações e certificações indicadas são verdadeiras e autorizo a partilha do meu perfil e CV exclusivamente com organizadores de campos de férias com conta de parceiro na HelloCamp, de acordo com os",
                  "I declare that the information and certifications provided are true and I authorise sharing my profile and CV exclusively with holiday camp organisers with a HelloCamp partner account, in accordance with the"
                )}{" "}
                <Link href={`/${lang}/monitores/termos`} target="_blank"
                  className="font-semibold text-blue-700 underline">
                  {t("Termos da Bolsa de Monitores", "Monitor Pool Terms")}
                </Link>
                .
              </span>
            </label>
            <button
              type="submit"
              disabled={submitting}
              className="mt-5 w-full rounded-xl bg-blue-600 py-4 text-sm font-semibold text-white transition-colors hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {submitting
                ? t("A criar o teu perfil…", "Creating your profile…")
                : t("Criar perfil e entrar no portal", "Create profile and enter the portal")}
            </button>
            <p className="mt-4 text-center text-sm text-slate-600">
              {t("Já tens perfil?", "Already have a profile?")}{" "}
              <Link href={`/${lang}/monitores/login`} className="font-semibold text-blue-700 no-underline hover:underline">
                {t("Entrar", "Sign in")}
              </Link>
            </p>
          </section>
        </form>
      </div>
    </main>
  );
}
