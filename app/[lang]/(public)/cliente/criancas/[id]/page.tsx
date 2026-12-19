"use client";

import SelectCustom from "@/app/_components/SelectCustom";

import React, { useCallback, useEffect, useState, use } from "react";
import { supabase } from "@/lib/supabase";
import { useRouter } from "next/navigation";
import Link from "next/link";
import {
  AlertCircle,
  ArrowLeft,
  Backpack,
  Check,
  HeartPulse,
  Loader2,
  Plus,
  RefreshCw,
  Save,
  Trash2,
  UserRound,
  type LucideIcon,
} from "lucide-react";

const CATEGORIAS_INTERESSE = [
  "Desporto",
  "Aventura & Natureza",
  "Tecnologia & Ciência",
  "Artes & Criatividade",
  "Línguas",
];

const DISTRITOS_PT = [
  "Aveiro", "Beja", "Braga", "Bragança", "Castelo Branco", "Coimbra",
  "Évora", "Faro", "Guarda", "Leiria", "Lisboa", "Portalegre",
  "Porto", "Santarém", "Setúbal", "Viana do Castelo", "Vila Real", "Viseu",
];

const labelClass = "mb-1.5 block text-sm font-semibold text-slate-700";
const inputClass =
  "h-11 w-full rounded-lg border border-slate-300 bg-white px-3.5 text-sm text-slate-900 outline-none transition-colors placeholder:text-slate-400 focus:border-[#2563EB] focus:ring-2 focus:ring-[#2563EB]/20";
const textareaClass =
  "w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 outline-none transition-colors placeholder:text-slate-400 focus:border-[#2563EB] focus:ring-2 focus:ring-[#2563EB]/20";
const cardClass = "rounded-xl border border-slate-200 bg-white p-5 shadow-sm md:p-6";
const btnPrimary =
  "inline-flex h-11 items-center justify-center gap-2 rounded-lg bg-[#2563EB] px-5 text-sm font-semibold text-white transition-colors hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-50 cursor-pointer";

type FormData = {
  nome: string;
  data_nascimento: string;
  sexo: string;
  nif: string;
  tipo_sanguineo: string;
  alergias: string;
  restricoes_alimentares: string;
  doencas_cronicas: string;
  medicacao_regular: string;
  limitacoes_fisicas: string;
  sabe_nadar: string;
  sabe_andar_bicicleta: string;
  tamanho_tshirt: string;
  nivel_ingles: string;
  fobias_medos: string;
  perfil_comportamental: string;
  autorizacao_fotografia: string;
  interesses: string[];
  distrito_preferencial: string;
};

const formVazio: FormData = {
  nome: "",
  data_nascimento: "",
  sexo: "Masculino",
  nif: "",
  tipo_sanguineo: "",
  alergias: "",
  restricoes_alimentares: "",
  doencas_cronicas: "",
  medicacao_regular: "",
  limitacoes_fisicas: "",
  sabe_nadar: "",
  sabe_andar_bicicleta: "",
  tamanho_tshirt: "",
  nivel_ingles: "",
  fobias_medos: "",
  perfil_comportamental: "",
  autorizacao_fotografia: "Sim",
  interesses: [],
  distrito_preferencial: "",
};

export default function FichaCriancaPage({
  params,
}: {
  params: Promise<{ lang: string; id: string }>;
}) {
  const { lang, id } = use(params);
  const router = useRouter();
  const isEn = lang === "en";
  const isModoCriacao = id === "novo";

  const [loading, setLoading] = useState(!isModoCriacao);
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [erroCarregar, setErroCarregar] = useState("");
  const [erroGuardar, setErroGuardar] = useState("");
  const [formData, setFormData] = useState<FormData>(formVazio);

  const set = (campo: keyof FormData, valor: string) =>
    setFormData((prev) => ({ ...prev, [campo]: valor }));

  const carregarCrianca = useCallback(async () => {
    setLoading(true);
    setErroCarregar("");
    const {
      data: { session },
    } = await supabase.auth.getSession();
    if (!session) {
      setErroCarregar(isEn ? "Your session has expired. Please sign in again." : "A sessão expirou. Inicie sessão novamente.");
      setLoading(false);
      return;
    }
    // Só a ficha do próprio utilizador.
    const { data, error } = await supabase
      .from("criancas")
      .select("*")
      .eq("id", id)
      .eq("cliente_id", session.user.id)
      .maybeSingle();

    if (error) {
      setErroCarregar(isEn ? "We could not load this profile. Please try again." : "Não foi possível carregar esta ficha. Tente novamente.");
      setLoading(false);
      return;
    }
    if (!data) {
      setErroCarregar(isEn ? "Profile not found." : "Ficha não encontrada.");
      setLoading(false);
      return;
    }
    setFormData({
      nome: data.nome || "",
      data_nascimento: data.data_nascimento || "",
      sexo: data.sexo || "Masculino",
      nif: data.nif || "",
      tipo_sanguineo: data.tipo_sanguineo || "",
      alergias: data.alergias || "",
      restricoes_alimentares: data.restricoes_alimentares || "",
      doencas_cronicas: data.doencas_cronicas || "",
      medicacao_regular: data.medicacao_regular || "",
      limitacoes_fisicas: data.limitacoes_fisicas || "",
      sabe_nadar: data.sabe_nadar || "",
      sabe_andar_bicicleta: data.sabe_andar_bicicleta || "",
      tamanho_tshirt: data.tamanho_tshirt || "",
      nivel_ingles: data.nivel_ingles || "",
      fobias_medos: data.fobias_medos || "",
      perfil_comportamental: data.perfil_comportamental || "",
      autorizacao_fotografia: data.autorizacao_fotografia || "Sim",
      interesses: Array.isArray(data.interesses) ? data.interesses : [],
      distrito_preferencial: data.distrito_preferencial || "",
    });
    setLoading(false);
  }, [id, isEn]);

  useEffect(() => {
    if (!isModoCriacao) carregarCrianca();
  }, [isModoCriacao, carregarCrianca]);

  const toggleInteresse = (cat: string) =>
    setFormData((prev) => ({
      ...prev,
      interesses: prev.interesses.includes(cat)
        ? prev.interesses.filter((i) => i !== cat)
        : [...prev.interesses, cat],
    }));

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setErroGuardar("");
    try {
      const {
        data: { session },
      } = await supabase.auth.getSession();
      if (!session) throw new Error(isEn ? "Your session has expired. Please sign in again." : "A sessão expirou. Inicie sessão novamente.");

      if (isModoCriacao) {
        const { error } = await supabase
          .from("criancas")
          .insert([{ ...formData, cliente_id: session.user.id }]);
        if (error) throw error;
      } else {
        const { data, error } = await supabase
          .from("criancas")
          .update(formData)
          .eq("id", id)
          .eq("cliente_id", session.user.id)
          .select("id");
        if (error) throw error;
        if (!data || data.length === 0) {
          throw new Error(isEn ? "Profile not found or no permission to edit it." : "Ficha não encontrada ou sem permissão para a editar.");
        }
      }
      router.push(`/${lang}/cliente/criancas`);
    } catch (err: any) {
      setErroGuardar(err?.message || (isEn ? "Could not save. Please try again." : "Não foi possível guardar. Tente novamente."));
      setSaving(false);
    }
  };

  const handleApagar = async () => {
    if (
      !window.confirm(
        isEn
          ? "Delete this child profile? This cannot be undone."
          : "Apagar o perfil deste participante? Esta ação não pode ser anulada."
      )
    )
      return;
    setDeleting(true);
    setErroGuardar("");
    const {
      data: { session },
    } = await supabase.auth.getSession();
    if (!session) {
      setErroGuardar(isEn ? "Your session has expired. Please sign in again." : "A sessão expirou. Inicie sessão novamente.");
      setDeleting(false);
      return;
    }
    const { data, error } = await supabase
      .from("criancas")
      .delete()
      .eq("id", id)
      .eq("cliente_id", session.user.id)
      .select("id");
    if (error || !data || data.length === 0) {
      setErroGuardar(isEn ? "Could not delete the profile. Please try again." : "Não foi possível apagar o perfil. Tente novamente.");
      setDeleting(false);
      return;
    }
    router.push(`/${lang}/cliente/criancas`);
  };

  if (loading) {
    return (
      <div role="status" className="flex items-center justify-center gap-2.5 rounded-xl border border-slate-200 bg-white py-16 text-sm font-medium text-slate-500">
        <Loader2 className="h-5 w-5 animate-spin text-[#2563EB]" aria-hidden="true" />
        {isEn ? "Loading profile…" : "A carregar a ficha…"}
      </div>
    );
  }

  if (erroCarregar) {
    return (
      <div className="mx-auto max-w-3xl font-sans">
        <div role="alert" className="rounded-xl border border-red-200 bg-red-50 px-5 py-8 text-center">
          <AlertCircle className="mx-auto mb-3 h-6 w-6 text-red-600" aria-hidden="true" />
          <p className="mb-5 text-sm font-medium text-red-800">{erroCarregar}</p>
          <div className="flex flex-wrap justify-center gap-2.5">
            <button type="button" onClick={carregarCrianca} className={btnPrimary}>
              <RefreshCw className="h-4 w-4" aria-hidden="true" />
              {isEn ? "Try again" : "Tentar novamente"}
            </button>
            <Link
              href={`/${lang}/cliente/criancas`}
              className="inline-flex h-11 items-center gap-2 rounded-lg border border-slate-300 bg-white px-5 text-sm font-semibold text-slate-700 no-underline hover:bg-slate-50"
            >
              <ArrowLeft className="h-4 w-4" aria-hidden="true" />
              {isEn ? "Back to list" : "Voltar à lista"}
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const hoje = new Date().toISOString().slice(0, 10);

  const seccao = (numero: number, Icon: LucideIcon, cor: string, titulo: string, descricao?: string) => (
    <div className="mb-5 flex items-start gap-3 border-b border-slate-100 pb-4">
      <span className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full ${cor}`}>
        <Icon className="h-5 w-5" aria-hidden="true" />
      </span>
      <div>
        <h2 className="m-0 text-base font-bold text-slate-900">
          {numero}. {titulo}
        </h2>
        {descricao && <p className="mb-0 mt-0.5 text-sm text-slate-500">{descricao}</p>}
      </div>
    </div>
  );

  const campoTexto = (
    campo: keyof FormData,
    rotulo: string,
    placeholder?: string,
    tipo = "text"
  ) => (
    <div>
      <label htmlFor={campo} className={labelClass}>{rotulo}</label>
      <input
        id={campo}
        type={tipo}
        value={formData[campo] as string}
        onChange={(e) => set(campo, e.target.value)}
        placeholder={placeholder}
        className={inputClass}
      />
    </div>
  );

  const campoSelect = (
    campo: keyof FormData,
    rotulo: string,
    opcoes: { val: string; label: string }[]
  ) => (
    <div>
      <label htmlFor={campo} className={labelClass}>{rotulo}</label>
      <SelectCustom
        id={campo}
        value={formData[campo] as string}
        onChange={(v) => set(campo, v)}
        className={`${inputClass} cursor-pointer`}
        options={opcoes.map((op) => ({ value: op.val, label: op.label }))}
      />
    </div>
  );

  const naoRespondido = { val: "", label: isEn ? "Not answered" : "Não respondido" };

  return (
    <div className="mx-auto max-w-3xl font-sans">
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <Link
          href={`/${lang}/cliente/criancas`}
          className="inline-flex h-10 items-center gap-2 rounded-lg border border-slate-200 bg-white px-4 text-sm font-semibold text-slate-700 no-underline hover:bg-slate-50"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          {isEn ? "Back to list" : "Voltar à lista"}
        </Link>
        {!isModoCriacao && (
          <button
            type="button"
            onClick={handleApagar}
            disabled={deleting}
            className="inline-flex h-10 items-center gap-2 rounded-lg border border-red-200 bg-white px-4 text-sm font-semibold text-red-600 transition-colors hover:bg-red-50 disabled:opacity-50 cursor-pointer"
          >
            {deleting ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : <Trash2 className="h-4 w-4" aria-hidden="true" />}
            {isEn ? "Delete profile" : "Apagar perfil"}
          </button>
        )}
      </div>

      <div className="mb-8">
        <h1 className="m-0 text-2xl font-bold tracking-tight text-slate-900 md:text-3xl">
          {isModoCriacao
            ? isEn ? "New participant" : "Novo participante"
            : isEn ? "Participant profile" : "Ficha de participante"}
        </h1>
        <p className="mb-0 mt-1.5 text-sm text-slate-500">
          {isEn
            ? "Keep this up to date for faster bookings and maximum safety at camp."
            : "Mantenha estes dados atualizados para reservas mais rápidas e máxima segurança no campo."}
        </p>
      </div>

      {erroGuardar && (
        <div role="alert" className="mb-5 flex items-start gap-2.5 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm font-medium text-red-800">
          <AlertCircle className="mt-px h-4 w-4 shrink-0" aria-hidden="true" />
          {erroGuardar}
        </div>
      )}

      <form onSubmit={handleSubmit} className="flex flex-col gap-5">
        {/* 1. IDENTIFICAÇÃO */}
        <section className={cardClass}>
          {seccao(1, UserRound, "bg-blue-50 text-[#2563EB]", isEn ? "Basic identification" : "Identificação básica")}
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <div className="md:col-span-2">
              <label htmlFor="nome" className={labelClass}>{isEn ? "Full name *" : "Nome completo *"}</label>
              <input
                id="nome"
                type="text"
                required
                autoComplete="off"
                value={formData.nome}
                onChange={(e) => set("nome", e.target.value)}
                placeholder={isEn ? "Participant's name" : "Nome do participante"}
                className={inputClass}
              />
            </div>
            <div>
              <label htmlFor="data_nascimento" className={labelClass}>{isEn ? "Date of birth *" : "Data de nascimento *"}</label>
              <input
                id="data_nascimento"
                type="date"
                required
                max={hoje}
                value={formData.data_nascimento}
                onChange={(e) => set("data_nascimento", e.target.value)}
                className={inputClass}
              />
            </div>
            {campoSelect("sexo", isEn ? "Gender *" : "Sexo *", [
              { val: "Masculino", label: isEn ? "Male" : "Masculino" },
              { val: "Feminino", label: isEn ? "Female" : "Feminino" },
              { val: "Prefiro não dizer", label: isEn ? "Prefer not to say" : "Prefiro não dizer" },
            ])}
            <div className="md:col-span-2">
              <label htmlFor="nif" className={labelClass}>{isEn ? "Tax ID (NIF)" : "NIF da criança"}</label>
              <input
                id="nif"
                type="text"
                inputMode="numeric"
                value={formData.nif}
                onChange={(e) => set("nif", e.target.value)}
                placeholder={isEn ? "Optional (for invoices)" : "Opcional (para faturas e deduções no IRS)"}
                className={inputClass}
              />
            </div>
          </div>
        </section>

        {/* 2. SAÚDE E SEGURANÇA */}
        <section className={cardClass}>
          {seccao(
            2,
            HeartPulse,
            "bg-red-50 text-red-600",
            isEn ? "Health & safety" : "Saúde e segurança",
            isEn
              ? "Shared only with the camp team responsible for your child."
              : "Partilhado apenas com a equipa do campo responsável pelo seu filho."
          )}
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            {campoSelect("tipo_sanguineo", isEn ? "Blood type" : "Tipo sanguíneo", [
              { val: "", label: isEn ? "Unknown / not declared" : "Desconhecido / não declarado" },
              ...["A+", "A-", "B+", "B-", "AB+", "AB-", "O+", "O-"].map((t) => ({ val: t, label: t })),
            ])}
            <div className="hidden md:block" />
            <div className="md:col-span-2">
              {campoTexto(
                "alergias",
                isEn ? "Allergies" : "Alergias",
                isEn ? "E.g.: peanuts, penicillin, bee stings, none…" : "Ex: amendoins, penicilina, picadas de abelha, nenhuma…"
              )}
            </div>
            <div className="md:col-span-2">
              {campoTexto(
                "restricoes_alimentares",
                isEn ? "Dietary restrictions" : "Restrições alimentares",
                isEn ? "E.g.: lactose intolerant, coeliac, vegetarian, none…" : "Ex: intolerante à lactose, celíaco, vegetariano, nenhuma…"
              )}
            </div>
            <div className="md:col-span-2">
              {campoTexto(
                "doencas_cronicas",
                isEn ? "Chronic diseases or conditions" : "Doenças crónicas ou condições médicas",
                isEn ? "E.g.: asthma, diabetes, none…" : "Ex: asma, diabetes, nenhuma…"
              )}
            </div>
            <div className="md:col-span-2">
              {campoTexto(
                "medicacao_regular",
                isEn ? "Regular medication" : "Medicação regular",
                isEn ? "E.g.: inhaler during sports…" : "Ex: toma anti-histamínico de manhã…"
              )}
            </div>
            <div className="md:col-span-2">
              {campoTexto("limitacoes_fisicas", isEn ? "Physical limitations" : "Limitações físicas")}
            </div>
          </div>
        </section>

        {/* 3. COMPETÊNCIAS, LOGÍSTICA E INTERESSES */}
        <section className={cardClass}>
          {seccao(3, Backpack, "bg-green-50 text-[#16A34A]", isEn ? "Skills, logistics & interests" : "Competências, logística e interesses")}
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            {campoSelect("sabe_nadar", isEn ? "Can they swim?" : "Sabe nadar?", [
              naoRespondido,
              { val: "Sim, perfeitamente", label: isEn ? "Yes, perfectly" : "Sim, perfeitamente" },
              { val: "O básico (com pé)", label: isEn ? "Basics only" : "O básico (precisa de pé)" },
              { val: "Não", label: isEn ? "No" : "Não" },
            ])}
            {campoSelect("sabe_andar_bicicleta", isEn ? "Can they ride a bicycle?" : "Sabe andar de bicicleta?", [
              naoRespondido,
              { val: "Sim", label: isEn ? "Yes" : "Sim" },
              { val: "Sim, mas com rodinhas", label: isEn ? "Yes, with training wheels" : "Sim, mas com rodinhas" },
              { val: "Não", label: isEn ? "No" : "Não" },
            ])}
            {campoSelect("tamanho_tshirt", isEn ? "T-shirt size" : "Tamanho de t-shirt", [
              naoRespondido,
              ...["5-6 Anos", "7-8 Anos", "9-11 Anos", "12-14 Anos"].map((t) => ({ val: t, label: t })),
              { val: "S Adulto", label: "S (Adulto)" },
              { val: "M Adulto", label: "M (Adulto)" },
              { val: "L Adulto", label: "L (Adulto)" },
            ])}
            {campoSelect("nivel_ingles", isEn ? "English level" : "Nível de inglês", [
              naoRespondido,
              { val: "Nenhum", label: isEn ? "None" : "Nenhum" },
              { val: "Básico", label: isEn ? "Basic" : "Básico" },
              { val: "Intermédio", label: isEn ? "Intermediate" : "Intermédio" },
              { val: "Avançado / Fluente", label: isEn ? "Advanced / fluent" : "Avançado / fluente" },
            ])}
            <div className="md:col-span-2">
              {campoTexto(
                "fobias_medos",
                isEn ? "Fears or phobias" : "Medos ou fobias",
                isEn ? "E.g.: afraid of heights, dogs, the dark…" : "Ex: medo de alturas, de cães, do escuro…"
              )}
            </div>
            <div className="md:col-span-2">
              <label htmlFor="perfil_comportamental" className={labelClass}>
                {isEn ? "Anything the team should know?" : "Algo que a equipa deva saber?"}
              </label>
              <textarea
                id="perfil_comportamental"
                rows={3}
                value={formData.perfil_comportamental}
                onChange={(e) => set("perfil_comportamental", e.target.value)}
                placeholder={
                  isEn
                    ? "E.g.: shy at first, needs encouragement at meals…"
                    : "Ex: tímido no início, precisa de incentivo às refeições…"
                }
                className={textareaClass}
              />
            </div>

            <div className="border-t border-slate-100 pt-4 md:col-span-2">
              <span className={labelClass}>
                {isEn ? "Favourite themes (for recommendations)" : "Temas favoritos (para sugestões)"}
              </span>
              <div className="flex flex-wrap gap-2">
                {CATEGORIAS_INTERESSE.map((cat) => {
                  const ativo = formData.interesses.includes(cat);
                  return (
                    <button
                      type="button"
                      key={cat}
                      aria-pressed={ativo}
                      onClick={() => toggleInteresse(cat)}
                      className={`inline-flex h-10 items-center gap-1.5 rounded-lg px-3.5 text-sm font-semibold transition-colors cursor-pointer ${
                        ativo
                          ? "bg-[#2563EB] text-white"
                          : "border border-slate-300 bg-white text-slate-700 hover:bg-slate-50"
                      }`}
                    >
                      {ativo ? <Check className="h-4 w-4" aria-hidden="true" /> : <Plus className="h-4 w-4" aria-hidden="true" />}
                      {cat}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="md:col-span-2">
              {campoSelect("distrito_preferencial", isEn ? "Preferred district" : "Distrito preferencial", [
                { val: "", label: isEn ? "Any district" : "Qualquer distrito" },
                ...DISTRITOS_PT.map((d) => ({ val: d, label: d })),
              ])}
            </div>

            <div className="rounded-lg border border-slate-200 bg-slate-50 p-4 md:col-span-2">
              <label className="flex cursor-pointer items-start gap-3">
                <input
                  type="checkbox"
                  checked={formData.autorizacao_fotografia === "Sim"}
                  onChange={(e) => set("autorizacao_fotografia", e.target.checked ? "Sim" : "Não")}
                  className="mt-0.5 h-5 w-5 shrink-0 accent-[#2563EB] cursor-pointer"
                />
                <span className="text-sm leading-relaxed text-slate-700">
                  {isEn
                    ? "I authorise photos/video for updates to parents and camp communication."
                    : "Autorizo a captação de imagem/vídeo para atualizações aos pais e comunicação do campo."}
                </span>
              </label>
            </div>
          </div>
        </section>

        <div className="sticky bottom-0 -mx-4 border-t border-slate-200 bg-white/95 px-4 py-3 backdrop-blur sm:mx-0 sm:rounded-xl sm:border sm:px-4">
          <div className="flex flex-col-reverse gap-2.5 sm:flex-row sm:justify-end">
            <Link
              href={`/${lang}/cliente/criancas`}
              className="inline-flex h-11 items-center justify-center rounded-lg border border-slate-300 bg-white px-5 text-sm font-semibold text-slate-700 no-underline hover:bg-slate-50"
            >
              {isEn ? "Cancel" : "Cancelar"}
            </Link>
            <button type="submit" disabled={saving} className={`${btnPrimary} sm:min-w-56`}>
              {saving ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : <Save className="h-4 w-4" aria-hidden="true" />}
              {saving
                ? isEn ? "Saving…" : "A guardar…"
                : isModoCriacao
                  ? isEn ? "Create profile" : "Criar ficha"
                  : isEn ? "Save changes" : "Guardar alterações"}
            </button>
          </div>
        </div>
      </form>
    </div>
  );
}
