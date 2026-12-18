"use client";

import React, { useCallback, useEffect, useRef, useState, use } from "react";
import { supabase } from "@/lib/supabase";
import Link from "next/link";
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  Loader2,
  MapPin,
  MessageCircle,
  RefreshCw,
  Send,
  Tent,
} from "lucide-react";

const btnPrimary =
  "inline-flex h-11 items-center justify-center gap-2 rounded-lg bg-[#2563EB] px-5 text-sm font-semibold text-white no-underline transition-colors hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-50 cursor-pointer";

export default function MensagensClientePage({
  params,
}: {
  params: Promise<{ lang: string }>;
}) {
  const { lang } = use(params);
  const isEn = lang === "en";

  const [userId, setUserId] = useState<string | null>(null);
  const [nomePai, setNomePai] = useState<string>("Encarregado de Educação");
  const [emailPai, setEmailPai] = useState<string>("");
  const [threads, setThreads] = useState<any[]>([]);
  const [threadAtiva, setThreadAtiva] = useState<any | null>(null);
  const [novaMensagem, setNovaMensagem] = useState("");
  const [loading, setLoading] = useState(true);
  const [erro, setErro] = useState("");
  const [erroEnvio, setErroEnvio] = useState("");
  const [enviando, setEnviando] = useState(false);
  const listaMensagensRef = useRef<HTMLDivElement>(null);
  const threadAtivaKeyRef = useRef<string | null>(null);

  const fetchCaixaDeEntrada = useCallback(async () => {
    const {
      data: { session },
    } = await supabase.auth.getSession();
    if (!session) {
      setErro(isEn ? "Your session has expired. Please sign in again." : "A sessão expirou. Inicie sessão novamente.");
      setLoading(false);
      return;
    }
    const uid = session.user.id;
    setUserId(uid);
    setEmailPai(session.user.email || "");

    const { data: meuPerfil } = await supabase
      .from("perfis")
      .select("nome_completo")
      .eq("id", uid)
      .maybeSingle();
    if (meuPerfil?.nome_completo) setNomePai(meuPerfil.nome_completo);

    const [{ data: reservasData }, { data: msgs, error: msgsError }] = await Promise.all([
      supabase.from("reservas").select("id, campo_id, criancas(nome)").eq("cliente_id", uid),
      supabase
        .from("mensagens")
        .select("id, reserva_id, sender_id, receiver_id, texto, lida, created_at, campo_id, campos(id, nome, nome_en, organizador_id, local, imagem)")
        .or(`sender_id.eq.${uid},receiver_id.eq.${uid}`)
        .order("created_at", { ascending: true }),
    ]);

    if (msgsError || !msgs) {
      setErro(isEn ? "We could not load your messages. Please try again." : "Não foi possível carregar as mensagens. Tente novamente.");
      setLoading(false);
      return;
    }
    setErro("");

    const threadsMap: Record<string, any> = {};
    msgs.forEach((m: any) => {
      const partnerId = m.sender_id === uid ? m.receiver_id : m.sender_id;
      // Sem campo, agrupar por interlocutor (antes todas as conversas
      // "gerais" de organizadores diferentes caíam na mesma thread).
      const key = m.campo_id || `geral-${partnerId}`;
      const campoObj = m.campos || {
        id: m.campo_id || null,
        nome: isEn ? "Camp organizer" : "Organizador HelloCamp",
        organizador_id: partnerId,
        local: null,
      };
      if (!threadsMap[key]) {
        threadsMap[key] = {
          key,
          campo: campoObj,
          partner_id: campoObj.organizador_id || partnerId,
          mensagens: [],
          reservas: m.campo_id ? (reservasData || []).filter((r: any) => r.campo_id === m.campo_id) : [],
          unread: 0,
          lastMsg: null,
        };
      }
      threadsMap[key].mensagens.push(m);
      threadsMap[key].lastMsg = m;
      if (!m.lida && m.receiver_id === uid) threadsMap[key].unread++;
    });

    const threadsArray = Object.values(threadsMap).sort(
      (a: any, b: any) => new Date(b.lastMsg.created_at).getTime() - new Date(a.lastMsg.created_at).getTime()
    );
    setThreads(threadsArray);
    setThreadAtiva((prev: any) => {
      const chave = threadAtivaKeyRef.current || prev?.key;
      if (chave) return threadsMap[chave] || null;
      // No telemóvel mostrar primeiro a lista; no desktop abrir a mais recente.
      const desktop = typeof window !== "undefined" && window.matchMedia("(min-width: 768px)").matches;
      const inicial = desktop ? threadsArray[0] || null : null;
      threadAtivaKeyRef.current = inicial?.key || null;
      return inicial;
    });
    setLoading(false);
  }, [isEn]);

  useEffect(() => {
    fetchCaixaDeEntrada();
    const channel = supabase
      .channel("chat_cliente_geral")
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "mensagens" }, () => fetchCaixaDeEntrada())
      .subscribe();
    return () => {
      supabase.removeChannel(channel);
    };
  }, [fetchCaixaDeEntrada]);

  useEffect(() => {
    const el = listaMensagensRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [threadAtiva?.key, threadAtiva?.mensagens?.length]);

  const abrirConversa = async (thread: any) => {
    threadAtivaKeyRef.current = thread.key;
    setThreadAtiva(thread);
    setErroEnvio("");
    if (thread.unread > 0 && userId) {
      let query = supabase
        .from("mensagens")
        .update({ lida: true })
        .eq("receiver_id", userId)
        .eq("lida", false);
      query = thread.campo.id
        ? query.eq("campo_id", thread.campo.id)
        : query.is("campo_id", null).eq("sender_id", thread.partner_id);
      await query;
      fetchCaixaDeEntrada();
    }
  };

  const fecharConversa = () => {
    threadAtivaKeyRef.current = null;
    setThreadAtiva(null);
  };

  const enviarMensagem = async (e: React.FormEvent) => {
    e.preventDefault();
    const msgTexto = novaMensagem.trim();
    if (!msgTexto || !threadAtiva || !userId || enviando) return;
    setEnviando(true);
    setErroEnvio("");
    setNovaMensagem("");

    const tempId = `temp-${Date.now()}`;
    setThreadAtiva((prev: any) => ({
      ...prev,
      mensagens: [...prev.mensagens, { id: tempId, sender_id: userId, texto: msgTexto, created_at: new Date().toISOString() }],
    }));

    const { error } = await supabase.from("mensagens").insert([
      {
        campo_id: threadAtiva.campo.id || null,
        reserva_id: threadAtiva.reservas?.[0]?.id || null,
        sender_id: userId,
        receiver_id: threadAtiva.partner_id,
        texto: msgTexto,
        lida: false,
      },
    ]);

    if (error) {
      // Desfazer o otimismo e devolver o texto para tentar outra vez.
      setThreadAtiva((prev: any) =>
        prev ? { ...prev, mensagens: prev.mensagens.filter((m: any) => m.id !== tempId) } : prev
      );
      setNovaMensagem(msgTexto);
      setErroEnvio(isEn ? "Message not sent. Please try again." : "A mensagem não foi enviada. Tente novamente.");
      setEnviando(false);
      return;
    }

    // Notificar o organizador por email (melhor esforço).
    if (threadAtiva.partner_id) {
      const { data: orgPerfil } = await supabase
        .from("perfis")
        .select("email")
        .eq("id", threadAtiva.partner_id)
        .maybeSingle();
      if (orgPerfil?.email) {
        fetch("/api/send-contact", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            nome: nomePai,
            emailCliente: emailPai || "info@hellocamp.pt",
            emailCampo: orgPerfil.email,
            nomeCampo: threadAtiva.campo.nome || "HelloCamp",
            mensagem: msgTexto,
          }),
        }).catch(() => {});
      }
    }

    setEnviando(false);
    fetchCaixaDeEntrada();
  };

  const formatarHora = (iso: string) => {
    const d = new Date(iso);
    const hoje = new Date();
    const mesmoDia = d.toDateString() === hoje.toDateString();
    const hora = d.toLocaleTimeString(isEn ? "en-GB" : "pt-PT", { hour: "2-digit", minute: "2-digit" });
    return mesmoDia
      ? hora
      : `${d.toLocaleDateString(isEn ? "en-GB" : "pt-PT", { day: "2-digit", month: "short" })} · ${hora}`;
  };

  if (loading) {
    return (
      <div role="status" className="flex items-center justify-center gap-2.5 rounded-xl border border-slate-200 bg-white py-16 text-sm font-medium text-slate-500">
        <Loader2 className="h-5 w-5 animate-spin text-[#2563EB]" aria-hidden="true" />
        {isEn ? "Loading messages…" : "A carregar mensagens…"}
      </div>
    );
  }

  if (erro) {
    return (
      <div role="alert" className="rounded-xl border border-red-200 bg-red-50 px-5 py-8 text-center">
        <AlertCircle className="mx-auto mb-3 h-6 w-6 text-red-600" aria-hidden="true" />
        <p className="mb-5 text-sm font-medium text-red-800">{erro}</p>
        <button
          type="button"
          onClick={() => {
            setLoading(true);
            fetchCaixaDeEntrada();
          }}
          className={btnPrimary}
        >
          <RefreshCw className="h-4 w-4" aria-hidden="true" />
          {isEn ? "Try again" : "Tentar novamente"}
        </button>
      </div>
    );
  }

  const nomeCampoAtivo =
    threadAtiva && isEn && threadAtiva.campo.nome_en ? threadAtiva.campo.nome_en : threadAtiva?.campo.nome;
  const participantesAtivos: string[] = Array.from(
    new Set((threadAtiva?.reservas || []).map((r: any) => r.criancas?.nome).filter(Boolean))
  );

  return (
    <div className="font-sans">
      <div className="mb-6">
        <h1 className="m-0 text-2xl font-bold tracking-tight text-slate-900 md:text-3xl">
          {isEn ? "Messages" : "Mensagens"}
        </h1>
        <p className="mb-0 mt-1.5 text-sm text-slate-500">
          {isEn
            ? "Talk directly with camp organizers about your bookings."
            : "Fale diretamente com os organizadores sobre as suas reservas."}
        </p>
      </div>

      <div className="flex h-[calc(100vh-260px)] min-h-[480px] overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
        {/* LISTA DE CONVERSAS */}
        <div className={`w-full flex-col border-r border-slate-200 md:w-[320px] md:shrink-0 ${threadAtiva ? "hidden md:flex" : "flex"}`}>
          <div className="flex-1 overflow-y-auto">
            {threads.length === 0 ? (
              <div className="flex h-full flex-col items-center justify-center px-6 py-12 text-center">
                <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-blue-50 text-[#2563EB]">
                  <MessageCircle className="h-6 w-6" aria-hidden="true" />
                </div>
                <h2 className="m-0 text-base font-bold text-slate-900">
                  {isEn ? "No conversations yet" : "Ainda não tem conversas"}
                </h2>
                <p className="mb-6 mt-1.5 text-sm text-slate-500">
                  {isEn
                    ? "Open a camp page and message the organizer — the conversation will appear here."
                    : "Abra a página de um campo e envie mensagem ao organizador — a conversa aparece aqui."}
                </p>
                <Link href={`/${lang}/pesquisa`} className={btnPrimary}>
                  {isEn ? "Explore camps" : "Explorar campos"}
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </Link>
              </div>
            ) : (
              threads.map((t) => {
                const nomeCampo = isEn && t.campo.nome_en ? t.campo.nome_en : t.campo.nome;
                const isActive = threadAtiva?.key === t.key;
                return (
                  <button
                    key={t.key}
                    type="button"
                    onClick={() => abrirConversa(t)}
                    aria-current={isActive ? "true" : undefined}
                    className={`flex w-full items-center gap-3 border-b border-slate-100 px-4 py-3.5 text-left transition-colors cursor-pointer ${
                      isActive ? "bg-blue-50" : "bg-white hover:bg-slate-50"
                    }`}
                  >
                    <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-blue-50 text-[#2563EB]">
                      <Tent className="h-5 w-5" aria-hidden="true" />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="flex items-baseline justify-between gap-2">
                        <span className="truncate text-sm font-bold text-slate-900">{nomeCampo}</span>
                        <span className="shrink-0 text-xs text-slate-400">{formatarHora(t.lastMsg.created_at)}</span>
                      </span>
                      <span className={`mt-0.5 block truncate text-sm ${t.unread > 0 ? "font-semibold text-slate-800" : "text-slate-500"}`}>
                        {t.lastMsg?.sender_id === userId ? (isEn ? "You: " : "Você: ") : ""}
                        {t.lastMsg?.texto}
                      </span>
                    </span>
                    {t.unread > 0 && (
                      <span
                        className="flex h-5 min-w-5 shrink-0 items-center justify-center rounded-full bg-[#2563EB] px-1.5 text-xs font-bold text-white"
                        aria-label={isEn ? `${t.unread} unread` : `${t.unread} por ler`}
                      >
                        {t.unread}
                      </span>
                    )}
                  </button>
                );
              })
            )}
          </div>
        </div>

        {/* CONVERSA */}
        <div className={`min-w-0 flex-1 flex-col bg-slate-50 ${!threadAtiva ? "hidden md:flex" : "flex"}`}>
          {!threadAtiva ? (
            <div className="flex flex-1 flex-col items-center justify-center px-6 text-center">
              <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-slate-100 text-slate-400">
                <MessageCircle className="h-6 w-6" aria-hidden="true" />
              </div>
              <p className="m-0 text-sm font-medium text-slate-500">
                {threads.length === 0
                  ? isEn ? "Your conversations will appear here." : "As suas conversas vão aparecer aqui."
                  : isEn ? "Select a conversation to read and reply." : "Selecione uma conversa para ler e responder."}
              </p>
            </div>
          ) : (
            <>
              <div className="flex items-center gap-3 border-b border-slate-200 bg-white px-4 py-3">
                <button
                  type="button"
                  onClick={fecharConversa}
                  aria-label={isEn ? "Back to conversations" : "Voltar às conversas"}
                  className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600 hover:bg-slate-50 md:hidden cursor-pointer"
                >
                  <ArrowLeft className="h-5 w-5" aria-hidden="true" />
                </button>
                <div className="min-w-0 flex-1">
                  {threadAtiva.campo.id ? (
                    <Link href={`/${lang}/campo/${threadAtiva.campo.id}`} className="block truncate text-base font-bold text-slate-900 no-underline hover:text-[#2563EB]">
                      {nomeCampoAtivo}
                    </Link>
                  ) : (
                    <span className="block truncate text-base font-bold text-slate-900">{nomeCampoAtivo}</span>
                  )}
                  <span className="mt-0.5 flex flex-wrap items-center gap-x-3 gap-y-0.5 text-xs text-slate-500">
                    {threadAtiva.campo.local && (
                      <span className="inline-flex items-center gap-1">
                        <MapPin className="h-3.5 w-3.5" aria-hidden="true" />
                        {threadAtiva.campo.local}
                      </span>
                    )}
                    {participantesAtivos.length > 0 && (
                      <span>
                        {isEn ? "Booking for" : "Reserva de"} {participantesAtivos.join(", ")}
                      </span>
                    )}
                  </span>
                </div>
              </div>

              <div ref={listaMensagensRef} className="flex flex-1 flex-col gap-3 overflow-y-auto px-4 py-4 md:px-6">
                {threadAtiva.mensagens.map((msg: any, i: number) => {
                  const isMine = msg.sender_id === userId;
                  return (
                    <div key={msg.id || i} className={`flex ${isMine ? "justify-end" : "justify-start"}`}>
                      <div
                        className={`max-w-[85%] whitespace-pre-wrap break-words rounded-2xl px-4 py-3 text-sm leading-relaxed shadow-sm md:max-w-[70%] ${
                          isMine
                            ? "rounded-br-md bg-[#2563EB] text-white"
                            : "rounded-bl-md border border-slate-200 bg-white text-slate-800"
                        }`}
                      >
                        {msg.texto}
                        <div className={`mt-1.5 text-right text-[11px] ${isMine ? "text-white/70" : "text-slate-400"}`}>
                          {formatarHora(msg.created_at)}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>

              {erroEnvio && (
                <p role="alert" className="mx-4 mb-2 flex items-center gap-2 rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm font-medium text-red-800 md:mx-6">
                  <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
                  {erroEnvio}
                </p>
              )}

              <form onSubmit={enviarMensagem} className="flex gap-2.5 border-t border-slate-200 bg-white p-3 md:p-4">
                <label htmlFor="nova-mensagem" className="sr-only">
                  {isEn ? "Message to the organizer" : "Mensagem para o organizador"}
                </label>
                <input
                  id="nova-mensagem"
                  type="text"
                  value={novaMensagem}
                  onChange={(e) => setNovaMensagem(e.target.value)}
                  placeholder={isEn ? "Write to the organizer…" : "Escreva para o organizador…"}
                  className="h-11 min-w-0 flex-1 rounded-lg border border-slate-300 bg-white px-3.5 text-sm text-slate-900 outline-none placeholder:text-slate-400 focus:border-[#2563EB] focus:ring-2 focus:ring-[#2563EB]/20"
                />
                <button type="submit" disabled={!novaMensagem.trim() || enviando} className={`${btnPrimary} shrink-0 px-4 sm:px-5`}>
                  {enviando ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : <Send className="h-4 w-4" aria-hidden="true" />}
                  <span className="hidden sm:inline">{isEn ? "Send" : "Enviar"}</span>
                </button>
              </form>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
