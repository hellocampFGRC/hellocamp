"use client";

import React, { useCallback, useEffect, useState, use } from "react";
import { supabase } from "@/lib/supabase";
import Link from "next/link";
import {
  AlertCircle,
  CheckCircle2,
  Eye,
  EyeOff,
  KeyRound,
  Loader2,
  RefreshCw,
  Save,
  ShieldCheck,
  UserRound,
  type LucideIcon,
} from "lucide-react";

const labelClass = "mb-1.5 block text-sm font-semibold text-slate-700";
const inputClass =
  "h-11 w-full rounded-lg border border-slate-300 bg-white px-3.5 text-sm text-slate-900 outline-none transition-colors placeholder:text-slate-400 focus:border-[#2563EB] focus:ring-2 focus:ring-[#2563EB]/20";
const cardClass = "rounded-xl border border-slate-200 bg-white p-5 shadow-sm md:p-6";
const btnPrimary =
  "inline-flex h-11 items-center justify-center gap-2 rounded-lg bg-[#2563EB] px-5 text-sm font-semibold text-white transition-colors hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-50 cursor-pointer";

type Feedback = { tipo: "sucesso" | "erro"; texto: string } | null;

function Banner({ feedback }: { feedback: Feedback }) {
  if (!feedback) return null;
  const sucesso = feedback.tipo === "sucesso";
  return (
    <div
      role={sucesso ? "status" : "alert"}
      className={`flex items-start gap-2.5 rounded-lg border px-4 py-3 text-sm font-medium ${
        sucesso ? "border-green-200 bg-green-50 text-green-800" : "border-red-200 bg-red-50 text-red-800"
      }`}
    >
      {sucesso ? (
        <CheckCircle2 className="mt-px h-4 w-4 shrink-0 text-[#16A34A]" aria-hidden="true" />
      ) : (
        <AlertCircle className="mt-px h-4 w-4 shrink-0" aria-hidden="true" />
      )}
      {feedback.texto}
    </div>
  );
}

export default function PerfilPaiPage({
  params,
}: {
  params: Promise<{ lang: string }>;
}) {
  const { lang } = use(params);
  const isEn = lang === "en";

  const [loading, setLoading] = useState(true);
  const [erroCarregar, setErroCarregar] = useState("");
  const [saving, setSaving] = useState(false);
  const [savingPass, setSavingPass] = useState(false);
  const [feedback, setFeedback] = useState<Feedback>(null);
  const [feedbackPass, setFeedbackPass] = useState<Feedback>(null);
  const [novaPassword, setNovaPassword] = useState("");
  const [confirmarPassword, setConfirmarPassword] = useState("");
  const [mostrarPass, setMostrarPass] = useState(false);
  const [perfilExiste, setPerfilExiste] = useState(false);

  const [perfil, setPerfil] = useState({
    id: "",
    nome_completo: "",
    email: "",
    telefone: "",
    nif: "",
    contacto_emergencia: "",
    pessoas_autorizadas_recolha: "",
  });

  const carregarPerfil = useCallback(async () => {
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

    const { data, error } = await supabase
      .from("perfis")
      .select("id, nome_completo, email, telefone, nif, contacto_emergencia, pessoas_autorizadas_recolha")
      .eq("id", session.user.id)
      .maybeSingle();

    if (error) {
      setErroCarregar(isEn ? "We could not load your profile. Please try again." : "Não foi possível carregar o perfil. Tente novamente.");
      setLoading(false);
      return;
    }

    setPerfilExiste(Boolean(data));
    setPerfil({
      id: session.user.id,
      nome_completo: data?.nome_completo || session.user.user_metadata?.nome_completo || "",
      email: data?.email || session.user.email || "",
      telefone: data?.telefone || session.user.user_metadata?.telefone || "",
      nif: data?.nif || "",
      contacto_emergencia: data?.contacto_emergencia || "",
      pessoas_autorizadas_recolha: data?.pessoas_autorizadas_recolha || "",
    });
    setLoading(false);
  }, [isEn]);

  useEffect(() => {
    carregarPerfil();
  }, [carregarPerfil]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!perfil.id) return;
    setSaving(true);
    setFeedback(null);
    try {
      const dados = {
        email: perfil.email,
        nome_completo: perfil.nome_completo.trim(),
        telefone: perfil.telefone.trim(),
        nif: perfil.nif.trim(),
        contacto_emergencia: perfil.contacto_emergencia.trim(),
        pessoas_autorizadas_recolha: perfil.pessoas_autorizadas_recolha.trim(),
      };
      // Nunca forçar role="cliente" num perfil existente: um organizador/
      // parceiro/monitor que abra esta página seria rebaixado.
      const { error } = perfilExiste
        ? await supabase.from("perfis").update(dados).eq("id", perfil.id)
        : await supabase.from("perfis").insert([{ id: perfil.id, ...dados, role: "cliente" }]);
      if (error) throw error;
      setPerfilExiste(true);
      setFeedback({
        tipo: "sucesso",
        texto: isEn ? "Profile and security details saved." : "Dados pessoais e de segurança guardados.",
      });
    } catch (err: any) {
      setFeedback({
        tipo: "erro",
        texto: err?.message || (isEn ? "Could not save. Please try again." : "Não foi possível guardar. Tente novamente."),
      });
    } finally {
      setSaving(false);
    }
  };

  const handleUpdatePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedbackPass(null);
    if (novaPassword.length < 6) {
      setFeedbackPass({
        tipo: "erro",
        texto: isEn ? "Password must be at least 6 characters long." : "A palavra-passe deve ter pelo menos 6 caracteres.",
      });
      return;
    }
    if (novaPassword !== confirmarPassword) {
      setFeedbackPass({
        tipo: "erro",
        texto: isEn ? "Passwords do not match." : "As palavras-passe não coincidem.",
      });
      return;
    }
    setSavingPass(true);
    try {
      const { error } = await supabase.auth.updateUser({ password: novaPassword });
      if (error) throw error;
      setNovaPassword("");
      setConfirmarPassword("");
      setFeedbackPass({ tipo: "sucesso", texto: isEn ? "Password updated." : "Palavra-passe atualizada." });
    } catch (err: any) {
      setFeedbackPass({
        tipo: "erro",
        texto: err?.message || (isEn ? "Could not update the password." : "Não foi possível atualizar a palavra-passe."),
      });
    } finally {
      setSavingPass(false);
    }
  };

  if (loading) {
    return (
      <div role="status" className="flex items-center justify-center gap-2.5 rounded-xl border border-slate-200 bg-white py-16 text-sm font-medium text-slate-500">
        <Loader2 className="h-5 w-5 animate-spin text-[#2563EB]" aria-hidden="true" />
        {isEn ? "Loading profile…" : "A carregar perfil…"}
      </div>
    );
  }

  if (erroCarregar) {
    return (
      <div role="alert" className="mx-auto max-w-3xl rounded-xl border border-red-200 bg-red-50 px-5 py-8 text-center font-sans">
        <AlertCircle className="mx-auto mb-3 h-6 w-6 text-red-600" aria-hidden="true" />
        <p className="mb-5 text-sm font-medium text-red-800">{erroCarregar}</p>
        <div className="flex flex-wrap justify-center gap-2.5">
          <button type="button" onClick={carregarPerfil} className={btnPrimary}>
            <RefreshCw className="h-4 w-4" aria-hidden="true" />
            {isEn ? "Try again" : "Tentar novamente"}
          </button>
          <Link
            href={`/${lang}/login`}
            className="inline-flex h-11 items-center rounded-lg border border-slate-300 bg-white px-5 text-sm font-semibold text-slate-700 no-underline hover:bg-slate-50"
          >
            {isEn ? "Sign in" : "Iniciar sessão"}
          </Link>
        </div>
      </div>
    );
  }

  const cabecalho = (Icon: LucideIcon, cor: string, titulo: string, descricao?: string) => (
    <div className="mb-5 flex items-start gap-3 border-b border-slate-100 pb-4">
      <span className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full ${cor}`}>
        <Icon className="h-5 w-5" aria-hidden="true" />
      </span>
      <div>
        <h2 className="m-0 text-base font-bold text-slate-900">{titulo}</h2>
        {descricao && <p className="mb-0 mt-0.5 text-sm text-slate-500">{descricao}</p>}
      </div>
    </div>
  );

  const campoPass = (
    id: string,
    rotulo: string,
    valor: string,
    onChange: (v: string) => void,
    placeholder: string
  ) => (
    <div>
      <label htmlFor={id} className={labelClass}>{rotulo}</label>
      <div className="relative">
        <input
          id={id}
          type={mostrarPass ? "text" : "password"}
          required
          minLength={6}
          autoComplete="new-password"
          value={valor}
          onChange={(e) => onChange(e.target.value)}
          placeholder={placeholder}
          className={`${inputClass} pr-11`}
        />
        <button
          type="button"
          onClick={() => setMostrarPass((v) => !v)}
          aria-label={mostrarPass ? (isEn ? "Hide password" : "Ocultar palavra-passe") : isEn ? "Show password" : "Mostrar palavra-passe"}
          className="absolute right-1 top-1/2 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-md text-slate-400 hover:bg-slate-100 hover:text-slate-600 cursor-pointer"
        >
          {mostrarPass ? <EyeOff className="h-4 w-4" aria-hidden="true" /> : <Eye className="h-4 w-4" aria-hidden="true" />}
        </button>
      </div>
    </div>
  );

  return (
    <main className="mx-auto max-w-3xl font-sans">
      <div className="mb-8">
        <h1 className="m-0 text-2xl font-bold tracking-tight text-slate-900 md:text-3xl">
          {isEn ? "Profile & Security" : "Perfil e Segurança"}
        </h1>
        <p className="mb-0 mt-1.5 text-sm text-slate-500">
          {isEn
            ? "Your contact details, emergency contact and who may pick up your children."
            : "Os seus contactos, contacto de emergência e quem pode recolher os seus filhos."}
        </p>
      </div>

      <form onSubmit={handleSave} className="flex flex-col gap-5">
        <section className={cardClass}>
          {cabecalho(UserRound, "bg-blue-50 text-[#2563EB]", isEn ? "Personal details" : "Os seus dados")}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <label htmlFor="nome_completo" className={labelClass}>{isEn ? "Full name *" : "Nome completo *"}</label>
              <input
                id="nome_completo"
                type="text"
                required
                autoComplete="name"
                value={perfil.nome_completo}
                onChange={(e) => setPerfil({ ...perfil, nome_completo: e.target.value })}
                className={inputClass}
              />
            </div>
            <div className="sm:col-span-2">
              <label htmlFor="email" className={labelClass}>{isEn ? "Email (sign-in)" : "Email (acesso e notificações)"}</label>
              <input
                id="email"
                type="email"
                autoComplete="email"
                value={perfil.email}
                disabled
                className="h-11 w-full cursor-not-allowed rounded-lg border border-slate-200 bg-slate-50 px-3.5 text-sm text-slate-500 outline-none"
              />
              <p className="mb-0 mt-1.5 text-xs text-slate-400">
                {isEn ? "This is your sign-in email and cannot be changed here." : "É o email de acesso à conta e não pode ser alterado aqui."}
              </p>
            </div>
            <div>
              <label htmlFor="telefone" className={labelClass}>{isEn ? "Phone *" : "Telefone / telemóvel *"}</label>
              <input
                id="telefone"
                type="tel"
                required
                autoComplete="tel"
                value={perfil.telefone}
                onChange={(e) => setPerfil({ ...perfil, telefone: e.target.value })}
                className={inputClass}
              />
            </div>
            <div>
              <label htmlFor="nif" className={labelClass}>{isEn ? "Tax ID (billing)" : "NIF (faturação)"}</label>
              <input
                id="nif"
                type="text"
                inputMode="numeric"
                value={perfil.nif}
                onChange={(e) => setPerfil({ ...perfil, nif: e.target.value })}
                placeholder={isEn ? "For invoice issuance" : "Para emissão de faturas"}
                className={inputClass}
              />
            </div>
          </div>
        </section>

        <section className={cardClass}>
          {cabecalho(
            ShieldCheck,
            "bg-amber-50 text-amber-600",
            isEn ? "Security & pick-up" : "Segurança e recolha",
            isEn ? "Used by camp teams only when needed." : "Usado pelas equipas dos campos apenas quando necessário."
          )}
          <div className="flex flex-col gap-5">
            <div>
              <label htmlFor="contacto_emergencia" className={labelClass}>
                {isEn ? "Emergency contact (name & phone) *" : "Contacto de emergência alternativo *"}
              </label>
              <p className="mb-2 mt-0 text-sm text-slate-500">
                {isEn ? "Who should the camp call if they cannot reach you?" : "A quem deve o campo ligar se não conseguir contactá-lo?"}
              </p>
              <input
                id="contacto_emergencia"
                type="text"
                required
                value={perfil.contacto_emergencia}
                onChange={(e) => setPerfil({ ...perfil, contacto_emergencia: e.target.value })}
                placeholder={isEn ? "E.g.: Grandma Mary – 912 345 678" : "Ex: Avó Maria – 912 345 678"}
                className={inputClass}
              />
            </div>
            <div className="border-t border-slate-100 pt-5">
              <label htmlFor="pessoas_autorizadas" className={labelClass}>
                {isEn ? "Authorised pick-up persons *" : "Pessoas autorizadas na recolha *"}
              </label>
              <p className="mb-2 mt-0 text-sm leading-relaxed text-slate-500">
                {isEn
                  ? "List names and ID numbers. Camps may ask for identification and refuse hand-over to anyone not listed."
                  : "Liste nomes e números de Cartão de Cidadão. Os campos podem pedir identificação e recusar a entrega a quem não estiver nesta lista."}
              </p>
              <textarea
                id="pessoas_autorizadas"
                rows={4}
                required
                value={perfil.pessoas_autorizadas_recolha}
                onChange={(e) => setPerfil({ ...perfil, pessoas_autorizadas_recolha: e.target.value })}
                placeholder={
                  isEn
                    ? "E.g.: John Doe (father) – ID 12345678"
                    : "Ex: João Silva (pai) – CC 12345678; Avó Margarida – CC 87654321"
                }
                className="w-full resize-none rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 outline-none placeholder:text-slate-400 focus:border-[#2563EB] focus:ring-2 focus:ring-[#2563EB]/20"
              />
            </div>
          </div>
        </section>

        <Banner feedback={feedback} />
        <div className="flex justify-end">
          <button type="submit" disabled={saving} className={`${btnPrimary} w-full sm:w-auto sm:min-w-56`}>
            {saving ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : <Save className="h-4 w-4" aria-hidden="true" />}
            {saving ? (isEn ? "Saving…" : "A guardar…") : isEn ? "Save profile" : "Guardar alterações"}
          </button>
        </div>
      </form>

      <form onSubmit={handleUpdatePassword} className={`${cardClass} mt-5`}>
        {cabecalho(KeyRound, "bg-slate-100 text-slate-600", isEn ? "Change password" : "Alterar palavra-passe")}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          {campoPass("nova_password", isEn ? "New password" : "Nova palavra-passe", novaPassword, setNovaPassword, isEn ? "At least 6 characters" : "Mínimo 6 caracteres")}
          {campoPass("confirmar_password", isEn ? "Confirm password" : "Confirmar palavra-passe", confirmarPassword, setConfirmarPassword, isEn ? "Repeat the password" : "Repita a palavra-passe")}
        </div>
        <div className="mt-5 flex flex-col gap-4">
          <Banner feedback={feedbackPass} />
          <div className="flex justify-end">
            <button
              type="submit"
              disabled={savingPass || !novaPassword}
              className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-lg border border-slate-300 bg-white px-5 text-sm font-semibold text-slate-700 transition-colors hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50 sm:w-auto cursor-pointer"
            >
              {savingPass && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
              {savingPass ? (isEn ? "Updating…" : "A atualizar…") : isEn ? "Update password" : "Atualizar palavra-passe"}
            </button>
          </div>
        </div>
      </form>
    </main>
  );
}
