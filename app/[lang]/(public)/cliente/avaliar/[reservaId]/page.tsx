"use client";

import React, { useCallback, useEffect, useState, use } from "react";
import { supabase, authHeaders } from "@/lib/supabase";
import Link from "next/link";
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  Loader2,
  RefreshCw,
  ShieldCheck,
  Star,
} from "lucide-react";

const btnPrimary =
  "inline-flex h-11 items-center justify-center gap-2 rounded-lg bg-[#2563EB] px-5 text-sm font-semibold text-white no-underline transition-colors hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-50 cursor-pointer";

function Estrelas({
  valor,
  onChange,
  tamanho = "h-9 w-9",
  rotulo,
  isEn,
}: {
  valor: number;
  onChange: (v: number) => void;
  tamanho?: string;
  rotulo: string;
  isEn: boolean;
}) {
  const [hover, setHover] = useState(0);
  const ativo = hover || valor;
  return (
    <div className="flex gap-1" role="radiogroup" aria-label={rotulo} onMouseLeave={() => setHover(0)}>
      {[1, 2, 3, 4, 5].map((star) => (
        <button
          key={star}
          type="button"
          role="radio"
          aria-checked={valor === star}
          aria-label={`${rotulo}: ${star} ${isEn ? "of 5" : "de 5"}`}
          onClick={() => onChange(valor === star && tamanho !== "h-9 w-9" ? 0 : star)}
          onMouseEnter={() => setHover(star)}
          onFocus={() => setHover(star)}
          onBlur={() => setHover(0)}
          className="rounded-md p-1 transition-transform hover:scale-110 focus-visible:outline-2 focus-visible:outline-[#2563EB] cursor-pointer"
        >
          <Star
            className={`${tamanho} ${star <= ativo ? "fill-amber-400 text-amber-400" : "fill-slate-200 text-slate-200"}`}
            aria-hidden="true"
          />
        </button>
      ))}
    </div>
  );
}

export default function AvaliarExperienciaPage({
  params,
}: {
  params: Promise<{ lang: string; reservaId: string }>;
}) {
  const { lang, reservaId } = use(params);
  const isEn = lang === "en";

  const [loading, setLoading] = useState(true);
  const [erro, setErro] = useState("");
  const [reserva, setReserva] = useState<any>(null);
  const [rating, setRating] = useState(0);
  const [subNotas, setSubNotas] = useState<Record<string, number>>({});
  const [comentario, setComentario] = useState("");
  const [submetendo, setSubmetendo] = useState(false);
  const [erroEnvio, setErroEnvio] = useState("");
  const [sucesso, setSucesso] = useState(false);

  const carregarReserva = useCallback(async () => {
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

    // Só reservas do próprio utilizador.
    const { data: resData, error } = await supabase
      .from("reservas")
      .select("id, campo_id, crianca_id, cliente_id")
      .eq("id", reservaId)
      .eq("cliente_id", session.user.id)
      .maybeSingle();

    if (error) {
      setErro(isEn ? "We could not load this booking. Please try again." : "Não foi possível carregar esta reserva. Tente novamente.");
      setLoading(false);
      return;
    }
    if (!resData) {
      setErro(isEn ? "Booking not found." : "Reserva não encontrada.");
      setLoading(false);
      return;
    }

    const [{ data: campoData }, { data: criancaData }] = await Promise.all([
      supabase.from("campos").select("id, nome, nome_en").eq("id", resData.campo_id).maybeSingle(),
      resData.crianca_id
        ? supabase.from("criancas").select("nome").eq("id", resData.crianca_id).eq("cliente_id", session.user.id).maybeSingle()
        : Promise.resolve({ data: null }),
    ]);

    setReserva({
      ...resData,
      campos: campoData || { id: resData.campo_id, nome: "HelloCamp" },
      criancas: criancaData || { nome: isEn ? "Participant" : "Participante" },
    });
    setLoading(false);
  }, [reservaId, isEn]);

  useEffect(() => {
    carregarReserva();
  }, [carregarReserva]);

  const submeterAvaliacao = async (e: React.FormEvent) => {
    e.preventDefault();
    if (rating === 0 || !reserva || submetendo) return;
    setSubmetendo(true);
    setErroEnvio("");
    try {
      // Review verificada: validação server-side (reserva confirmada,
      // terminada, do próprio utilizador, uma por reserva).
      const res = await fetch("/api/reviews", {
        method: "POST",
        headers: { "Content-Type": "application/json", ...(await authHeaders()) },
        body: JSON.stringify({
          reservaId: reserva.id,
          rating,
          comentario: comentario.trim(),
          subNotas,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data.error || (isEn ? "Could not publish the review." : "Não foi possível publicar a avaliação."));
      }
      setSucesso(true);
    } catch (err: any) {
      setErroEnvio(err?.message || (isEn ? "Could not publish the review. Please try again." : "Não foi possível publicar a avaliação. Tente novamente."));
    } finally {
      setSubmetendo(false);
    }
  };

  if (loading) {
    return (
      <div role="status" className="flex items-center justify-center gap-2.5 rounded-xl border border-slate-200 bg-white py-16 text-sm font-medium text-slate-500">
        <Loader2 className="h-5 w-5 animate-spin text-[#2563EB]" aria-hidden="true" />
        {isEn ? "Loading booking…" : "A carregar a reserva…"}
      </div>
    );
  }

  if (erro) {
    return (
      <div className="mx-auto max-w-xl font-sans">
        <div role="alert" className="rounded-xl border border-red-200 bg-red-50 px-5 py-8 text-center">
          <AlertCircle className="mx-auto mb-3 h-6 w-6 text-red-600" aria-hidden="true" />
          <p className="mb-5 text-sm font-medium text-red-800">{erro}</p>
          <div className="flex flex-wrap justify-center gap-2.5">
            <button type="button" onClick={carregarReserva} className={btnPrimary}>
              <RefreshCw className="h-4 w-4" aria-hidden="true" />
              {isEn ? "Try again" : "Tentar novamente"}
            </button>
            <Link
              href={`/${lang}/cliente/dashboard`}
              className="inline-flex h-11 items-center gap-2 rounded-lg border border-slate-300 bg-white px-5 text-sm font-semibold text-slate-700 no-underline hover:bg-slate-50"
            >
              <ArrowLeft className="h-4 w-4" aria-hidden="true" />
              {isEn ? "My bookings" : "As minhas reservas"}
            </Link>
          </div>
        </div>
      </div>
    );
  }

  if (sucesso) {
    return (
      <main className="mx-auto max-w-md font-sans">
        <div className="rounded-xl border border-slate-200 bg-white px-6 py-12 text-center shadow-sm">
          <div className="mx-auto mb-5 flex h-14 w-14 items-center justify-center rounded-full bg-green-50 text-[#16A34A]">
            <CheckCircle2 className="h-7 w-7" aria-hidden="true" />
          </div>
          <h1 className="m-0 text-2xl font-bold tracking-tight text-slate-900">
            {isEn ? "Thank you!" : "Muito obrigado!"}
          </h1>
          <p className="mb-8 mt-2 text-sm leading-relaxed text-slate-500">
            {isEn
              ? "Your review is published and helps other families choose the right camp."
              : "A sua avaliação foi publicada e vai ajudar outras famílias a escolher o campo ideal."}
          </p>
          <Link href={`/${lang}/cliente/dashboard`} className={`${btnPrimary} w-full`}>
            {isEn ? "Back to my bookings" : "Voltar às minhas reservas"}
          </Link>
        </div>
      </main>
    );
  }

  const nomeCampo = isEn && reserva.campos?.nome_en ? reserva.campos.nome_en : reserva.campos?.nome;
  const rotulosRating = isEn
    ? ["", "Poor", "Fair", "Good", "Very good", "Excellent"]
    : ["", "Fraco", "Razoável", "Bom", "Muito bom", "Excelente"];

  return (
    <main className="mx-auto max-w-xl font-sans">
      <Link
        href={`/${lang}/cliente/dashboard`}
        className="mb-5 inline-flex h-10 items-center gap-2 rounded-lg border border-slate-200 bg-white px-4 text-sm font-semibold text-slate-700 no-underline hover:bg-slate-50"
      >
        <ArrowLeft className="h-4 w-4" aria-hidden="true" />
        {isEn ? "My bookings" : "As minhas reservas"}
      </Link>

      <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm md:p-8">
        <div className="mb-8 text-center">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-green-50 px-3 py-1 text-xs font-semibold text-green-800">
            <ShieldCheck className="h-3.5 w-3.5 text-[#16A34A]" aria-hidden="true" />
            {isEn ? "Verified booking review" : "Avaliação de reserva verificada"}
          </span>
          <h1 className="mb-1.5 mt-4 text-2xl font-bold tracking-tight text-slate-900">{nomeCampo}</h1>
          <p className="m-0 text-sm text-slate-500">
            {isEn ? "Participant:" : "Participante:"}{" "}
            <span className="font-semibold text-slate-800">{reserva.criancas?.nome}</span>
          </p>
        </div>

        <form onSubmit={submeterAvaliacao} className="flex flex-col gap-5">
          <div className="flex flex-col items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-4 py-5">
            <span className="text-sm font-semibold text-slate-700">
              {isEn ? "Overall rating *" : "Classificação geral *"}
            </span>
            <Estrelas valor={rating} onChange={setRating} rotulo={isEn ? "Overall rating" : "Classificação geral"} isEn={isEn} />
            <span className="min-h-5 text-sm font-medium text-slate-500" aria-live="polite">
              {rating > 0 ? rotulosRating[rating] : isEn ? "Tap a star to rate" : "Toque numa estrela para avaliar"}
            </span>
          </div>

          <div className="rounded-xl border border-slate-200 bg-slate-50 px-4 py-5">
            <span className="mb-3 block text-center text-sm font-semibold text-slate-700">
              {isEn ? "In detail (optional)" : "Em detalhe (opcional)"}
            </span>
            <div className="flex flex-col gap-2.5">
              {[
                ["seguranca", isEn ? "Safety & organisation" : "Segurança e organização"],
                ["monitores", isEn ? "Staff / monitors" : "Monitores e equipa"],
                ["atividades", isEn ? "Activities" : "Atividades"],
                ["comunicacao", isEn ? "Communication with parents" : "Comunicação com os pais"],
              ].map(([chave, rotulo]) => (
                <div key={chave} className="flex items-center justify-between gap-3">
                  <span className="text-sm text-slate-600">{rotulo}</span>
                  <Estrelas
                    valor={subNotas[chave] || 0}
                    onChange={(v) => setSubNotas((prev) => ({ ...prev, [chave]: v }))}
                    tamanho="h-6 w-6"
                    rotulo={rotulo}
                    isEn={isEn}
                  />
                </div>
              ))}
            </div>
          </div>

          <div>
            <label htmlFor="comentario" className="mb-1.5 block text-sm font-semibold text-slate-700">
              {isEn ? "Your comment (optional)" : "O seu comentário (opcional)"}
            </label>
            <textarea
              id="comentario"
              value={comentario}
              onChange={(e) => setComentario(e.target.value)}
              maxLength={2000}
              rows={5}
              placeholder={
                isEn
                  ? "How was the experience? What did your child enjoy most?"
                  : "Como correu a experiência? O que é que o seu filho mais gostou?"
              }
              className="w-full resize-none rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 outline-none placeholder:text-slate-400 focus:border-[#2563EB] focus:ring-2 focus:ring-[#2563EB]/20"
            />
            <span className="mt-1 block text-right text-xs text-slate-400">{comentario.length}/2000</span>
          </div>

          {erroEnvio && (
            <div role="alert" className="flex items-start gap-2.5 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm font-medium text-red-800">
              <AlertCircle className="mt-px h-4 w-4 shrink-0" aria-hidden="true" />
              {erroEnvio}
            </div>
          )}

          <button type="submit" disabled={rating === 0 || submetendo} className={`${btnPrimary} w-full`}>
            {submetendo && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
            {submetendo
              ? isEn ? "Publishing…" : "A publicar…"
              : rating === 0
                ? isEn ? "Select a rating to publish" : "Selecione uma classificação para publicar"
                : isEn ? "Publish review" : "Publicar avaliação"}
          </button>
        </form>
      </div>
    </main>
  );
}
