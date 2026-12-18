"use client";

import React, { useCallback, useEffect, useState, use } from "react";
import { supabase } from "@/lib/supabase";
import Link from "next/link";
import SugestoesMagicas from "../../components/SugestoesMagicas";
import {
  AlertCircle,
  AlertTriangle,
  CheckCircle2,
  ChevronRight,
  Loader2,
  Plus,
  RefreshCw,
  Shirt,
  UserRound,
} from "lucide-react";

const btnPrimary =
  "inline-flex h-11 items-center justify-center gap-2 rounded-lg bg-[#2563EB] px-5 text-sm font-semibold text-white no-underline transition-colors hover:bg-blue-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2563EB] cursor-pointer";

function temRestricao(valor: unknown): boolean {
  if (typeof valor !== "string") return false;
  const v = valor.trim().toLowerCase();
  return v !== "" && v !== "nenhuma" && v !== "nenhum" && v !== "none" && v !== "não" && v !== "nao";
}

export default function ListaCriancasPage({
  params,
}: {
  params: Promise<{ lang: string }>;
}) {
  const { lang } = use(params);
  const isEn = lang === "en";

  const [criancas, setCriancas] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [erro, setErro] = useState("");

  const fetchCriancas = useCallback(async () => {
    setLoading(true);
    setErro("");
    const {
      data: { session },
    } = await supabase.auth.getSession();
    if (!session) {
      setErro(isEn ? "Your session has expired. Please sign in again." : "A sessão expirou. Inicie sessão novamente.");
      setLoading(false);
      return;
    }

    const { data, error } = await supabase
      .from("criancas")
      .select("id, nome, data_nascimento, tamanho_tshirt, alergias, restricoes_alimentares, doencas_cronicas, medicacao_regular")
      .eq("cliente_id", session.user.id)
      .order("created_at", { ascending: true });

    if (error) {
      setErro(isEn ? "We could not load the profiles. Please try again." : "Não foi possível carregar os perfis. Tente novamente.");
      setLoading(false);
      return;
    }
    setCriancas(data || []);
    setLoading(false);
  }, [isEn]);

  useEffect(() => {
    fetchCriancas();
  }, [fetchCriancas]);

  const calcularIdade = (dataNasc: string) => {
    if (!dataNasc) return null;
    const hoje = new Date();
    const nasc = new Date(dataNasc);
    if (isNaN(nasc.getTime())) return null;
    let idade = hoje.getFullYear() - nasc.getFullYear();
    const m = hoje.getMonth() - nasc.getMonth();
    if (m < 0 || (m === 0 && hoje.getDate() < nasc.getDate())) idade--;
    return idade >= 0 ? idade : null;
  };

  return (
    <div className="mx-auto max-w-[1000px] font-sans">
      <div className="mb-8 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="m-0 text-2xl font-bold tracking-tight text-slate-900 md:text-3xl">
            {isEn ? "My Children" : "Os Meus Filhos"}
          </h1>
          <p className="mb-0 mt-1.5 text-sm text-slate-500">
            {isEn
              ? "Health and logistics profiles for faster, safer bookings."
              : "Fichas de saúde e logística para reservas mais rápidas e seguras."}
          </p>
        </div>
        <Link href={`/${lang}/cliente/criancas/novo`} className={`${btnPrimary} w-full sm:w-auto`}>
          <Plus className="h-4 w-4" aria-hidden="true" />
          {isEn ? "Add child" : "Adicionar participante"}
        </Link>
      </div>

      {loading ? (
        <div role="status" className="flex items-center justify-center gap-2.5 rounded-xl border border-slate-200 bg-white py-16 text-sm font-medium text-slate-500">
          <Loader2 className="h-5 w-5 animate-spin text-[#2563EB]" aria-hidden="true" />
          {isEn ? "Loading profiles…" : "A carregar perfis…"}
        </div>
      ) : erro ? (
        <div role="alert" className="rounded-xl border border-red-200 bg-red-50 px-5 py-8 text-center">
          <AlertCircle className="mx-auto mb-3 h-6 w-6 text-red-600" aria-hidden="true" />
          <p className="mb-5 text-sm font-medium text-red-800">{erro}</p>
          <button type="button" onClick={fetchCriancas} className={btnPrimary}>
            <RefreshCw className="h-4 w-4" aria-hidden="true" />
            {isEn ? "Try again" : "Tentar novamente"}
          </button>
        </div>
      ) : criancas.length === 0 ? (
        <div className="rounded-xl border border-dashed border-slate-300 bg-white px-6 py-14 text-center">
          <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-blue-50 text-[#2563EB]">
            <UserRound className="h-6 w-6" aria-hidden="true" />
          </div>
          <h2 className="m-0 text-base font-bold text-slate-900">
            {isEn ? "No child profiles yet" : "Ainda não tem perfis de participantes"}
          </h2>
          <p className="mx-auto mb-6 mt-1.5 max-w-md text-sm text-slate-500">
            {isEn
              ? "Create a profile once and reuse it in every booking — allergies, medication and emergency details included."
              : "Crie a ficha uma vez e reutilize-a em todas as reservas — alergias, medicação e dados de emergência incluídos."}
          </p>
          <Link href={`/${lang}/cliente/criancas/novo`} className={btnPrimary}>
            <Plus className="h-4 w-4" aria-hidden="true" />
            {isEn ? "Create first profile" : "Criar primeiro perfil"}
          </Link>
        </div>
      ) : (
        <>
          <div className="mb-10 grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
            {criancas.map((c) => {
              const idade = calcularIdade(c.data_nascimento);
              const alertas = [c.alergias, c.restricoes_alimentares, c.doencas_cronicas, c.medicacao_regular].filter(temRestricao);
              return (
                <Link
                  key={c.id}
                  href={`/${lang}/cliente/criancas/${c.id}`}
                  className="group flex flex-col rounded-xl border border-slate-200 bg-white p-5 text-inherit no-underline shadow-sm transition-colors hover:border-[#2563EB]/50 focus-visible:outline-2 focus-visible:outline-[#2563EB]"
                >
                  <div className="mb-4 flex items-start justify-between gap-2">
                    <h2 className="m-0 truncate text-lg font-bold leading-snug text-slate-900">{c.nome}</h2>
                    <ChevronRight className="mt-0.5 h-5 w-5 shrink-0 text-slate-300 transition-colors group-hover:text-[#2563EB]" aria-hidden="true" />
                  </div>

                  <div className="mb-5 flex flex-wrap gap-2">
                    {idade !== null ? (
                      <span className="rounded-md bg-slate-100 px-2.5 py-1 text-xs font-semibold text-slate-700">
                        {idade} {isEn ? "years old" : "anos"}
                      </span>
                    ) : (
                      <span className="rounded-md border border-amber-200 bg-amber-50 px-2.5 py-1 text-xs font-semibold text-amber-800">
                        {isEn ? "Date of birth missing" : "Data de nascimento em falta"}
                      </span>
                    )}
                    {c.tamanho_tshirt && (
                      <span className="inline-flex items-center gap-1 rounded-md bg-blue-50 px-2.5 py-1 text-xs font-semibold text-blue-700">
                        <Shirt className="h-3.5 w-3.5" aria-hidden="true" />
                        {c.tamanho_tshirt}
                      </span>
                    )}
                  </div>

                  <div className="mt-auto border-t border-slate-100 pt-4">
                    {alertas.length > 0 ? (
                      <div className="flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 px-3 py-2.5 text-xs font-semibold text-red-800">
                        <AlertTriangle className="mt-px h-4 w-4 shrink-0" aria-hidden="true" />
                        <span className="line-clamp-2">{alertas.join(" · ")}</span>
                      </div>
                    ) : (
                      <div className="flex items-center gap-2 rounded-lg border border-green-200 bg-green-50 px-3 py-2.5 text-xs font-semibold text-green-800">
                        <CheckCircle2 className="h-4 w-4 shrink-0 text-[#16A34A]" aria-hidden="true" />
                        {isEn ? "No health restrictions recorded" : "Sem restrições de saúde registadas"}
                      </div>
                    )}
                    <span className="mt-3 block text-sm font-semibold text-[#2563EB]">
                      {isEn ? "View and edit profile" : "Ver e editar ficha"}
                    </span>
                  </div>
                </Link>
              );
            })}
          </div>

          {criancas[0]?.id && <SugestoesMagicas criancaId={criancas[0].id} lang={lang} />}
        </>
      )}
    </div>
  );
}
