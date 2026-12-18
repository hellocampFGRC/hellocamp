"use client";

import React, { useState, use } from "react";
import { supabase } from "@/lib/supabase";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { ArrowLeft, Eye, EyeOff, Tent } from "lucide-react";

export default function LoginMonitorPage({
  params,
}: {
  params: Promise<{ lang: string }>;
}) {
  const { lang } = use(params);
  const isEn = lang === "en";
  const t = (pt: string, en: string) => (isEn ? en : pt);
  const router = useRouter();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [mostrarPassword, setMostrarPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    const emailLimpo = email.trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(emailLimpo)) {
      setErrorMsg(t("Introduz um e-mail válido.", "Enter a valid email address."));
      return;
    }
    if (!password) {
      setErrorMsg(t("Introduz a tua palavra-passe.", "Enter your password."));
      return;
    }
    setLoading(true);
    setErrorMsg("");
    try {
      const { data, error } = await supabase.auth.signInWithPassword({
        email: emailLimpo,
        password,
      });
      if (error || !data.user) {
        throw new Error(
          t("E-mail ou palavra-passe incorretos.", "Incorrect email or password.")
        );
      }
      router.push(`/${lang}/monitores/portal/perfil`);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : t("Não foi possível entrar. Tenta novamente.", "Could not sign in. Please try again."));
      setLoading(false);
    }
  };

  const inputClass =
    "w-full rounded-xl border border-slate-300 bg-white px-3.5 py-3 text-sm text-slate-900 placeholder:text-slate-400 outline-none transition focus:border-blue-600 focus:ring-2 focus:ring-blue-100";
  const labelClass = "mb-1.5 block text-sm font-semibold text-slate-700";

  return (
    <main className="flex min-h-[calc(100vh-80px)] flex-col bg-slate-50 font-sans">
      <div className="mx-auto w-full max-w-md px-4 pt-6">
        <Link
          href={`/${lang}/monitores`}
          className="inline-flex items-center gap-1.5 text-sm font-semibold text-slate-600 no-underline hover:text-blue-700"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          {t("Bolsa de Monitores", "Monitor Pool")}
        </Link>
      </div>

      <div className="flex flex-1 items-start justify-center px-4 pb-16 pt-8 sm:items-center sm:pt-4">
        <div className="w-full max-w-md">
          <div className="mb-6 text-center">
            <span className="inline-flex h-12 w-12 items-center justify-center rounded-2xl bg-blue-600 text-white">
              <Tent className="h-6 w-6" aria-hidden="true" />
            </span>
            <h1 className="mt-4 text-2xl font-bold tracking-tight text-slate-900 md:text-3xl">
              {t("Portal do Monitor", "Monitor Portal")}
            </h1>
            <p className="mt-1.5 text-sm text-slate-600">
              {t(
                "Entra para gerir o teu perfil, disponibilidade e propostas.",
                "Sign in to manage your profile, availability and offers."
              )}
            </p>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm md:p-8">
            {errorMsg && (
              <div
                role="alert"
                className="mb-5 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-medium text-red-700"
              >
                {errorMsg}
              </div>
            )}
            <form onSubmit={handleLogin} className="space-y-5" noValidate>
              <div>
                <label htmlFor="email" className={labelClass}>
                  {t("E-mail", "Email")}
                </label>
                <input
                  id="email"
                  type="email"
                  autoComplete="email"
                  required
                  className={inputClass}
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="nome@email.com"
                />
              </div>
              <div>
                <div className="mb-1.5 flex items-center justify-between">
                  <label htmlFor="password" className="text-sm font-semibold text-slate-700">
                    {t("Palavra-passe", "Password")}
                  </label>
                  <Link
                    href={`/${lang}/recuperar-password`}
                    className="text-sm font-medium text-blue-700 no-underline hover:underline"
                  >
                    {t("Recuperar palavra-passe", "Forgot password?")}
                  </Link>
                </div>
                <div className="relative">
                  <input
                    id="password"
                    type={mostrarPassword ? "text" : "password"}
                    autoComplete="current-password"
                    required
                    className={`${inputClass} pr-11`}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="••••••••"
                  />
                  <button
                    type="button"
                    onClick={() => setMostrarPassword((v) => !v)}
                    aria-label={
                      mostrarPassword
                        ? t("Ocultar palavra-passe", "Hide password")
                        : t("Mostrar palavra-passe", "Show password")
                    }
                    className="absolute right-2 top-1/2 -translate-y-1/2 rounded-lg p-2 text-slate-500 hover:bg-slate-100 hover:text-slate-800"
                  >
                    {mostrarPassword ? (
                      <EyeOff className="h-4 w-4" aria-hidden="true" />
                    ) : (
                      <Eye className="h-4 w-4" aria-hidden="true" />
                    )}
                  </button>
                </div>
              </div>
              <button
                type="submit"
                disabled={loading}
                className="w-full rounded-xl bg-blue-600 py-3.5 text-sm font-semibold text-white transition-colors hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-60"
              >
                {loading ? t("A entrar…", "Signing in…") : t("Entrar no portal", "Sign in")}
              </button>
            </form>
          </div>

          <p className="mt-6 text-center text-sm text-slate-600">
            {t("Queres trabalhar em campos de férias?", "Want to work in holiday camps?")}{" "}
            <Link
              href={`/${lang}/monitores/registo`}
              className="font-semibold text-blue-700 no-underline hover:underline"
            >
              {t("Cria o teu perfil gratuito", "Create your free profile")}
            </Link>
          </p>
          <p className="mt-3 text-center text-xs text-slate-500">
            {t("Ao entrar, aceitas os", "By signing in, you accept the")}{" "}
            <Link href={`/${lang}/monitores/termos`} className="underline hover:text-slate-700">
              {t("Termos e Condições", "Terms and Conditions")}
            </Link>
            .
          </p>
        </div>
      </div>
    </main>
  );
}
