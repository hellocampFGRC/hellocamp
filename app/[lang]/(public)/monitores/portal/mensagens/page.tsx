"use client";

import React, { useCallback, useEffect, useRef, useState, use } from "react";
import { supabase, authHeaders } from "@/lib/supabase";
import { useRouter } from "next/navigation";
import Link from "next/link";
import {
  ArrowLeft,
  ArrowRight,
  Building,
  Check,
  Inbox,
  Info,
  MessageSquare,
  Send,
} from "lucide-react";

type Mensagem = {
  id?: string;
  parceiro_id: string;
  monitor_id: string;
  remetente: string;
  mensagem: string;
  lida?: boolean;
  criado_at: string;
};

type Conversa = {
  parceiro_id: string;
  parceiro_nome: string;
  parceiro_email: string;
  parceiro_logo: string;
  mensagens: Mensagem[];
  ultima_mensagem: string;
  ultima_data: string;
  lida: boolean;
};

export default function MonitorMensagensRecrutamentoPage({
  params,
}: {
  params: Promise<{ lang: string }>;
}) {
  const { lang } = use(params);
  const isEn = lang === "en";
  const t = (pt: string, en: string) => (isEn ? en : pt);
  const router = useRouter();

  const [loading, setLoading] = useState(true);
  const [erro, setErro] = useState("");
  const [monitorId, setMonitorId] = useState("");
  const [monitorNome, setMonitorNome] = useState("");
  const [conversas, setConversas] = useState<Conversa[]>([]);
  const [conversaAtiva, setConversaAtiva] = useState<Conversa | null>(null);
  const [mostrarChatMobile, setMostrarChatMobile] = useState(false);
  const [textoResposta, setTextoResposta] = useState("");
  const [sending, setSending] = useState(false);
  const [erroEnvio, setErroEnvio] = useState("");
  const fimMensagensRef = useRef<HTMLDivElement>(null);

  const marcarComoLidas = useCallback(async (pId: string, uid: string) => {
    if (!uid) return;
    await supabase
      .from("mensagens_recrutamento")
      .update({ lida: true })
      .eq("monitor_id", uid)
      .eq("parceiro_id", pId)
      .eq("remetente", "parceiro");
  }, []);

  const carregar = useCallback(async () => {
    setLoading(true);
    setErro("");
    try {
      const {
        data: { session },
      } = await supabase.auth.getSession();
      if (!session) {
        router.push(`/${lang}/monitores/login`);
        return;
      }
      const mId = session.user.id;
      setMonitorId(mId);

      const [{ data: profile }, { data: msgData, error: msgError }] =
        await Promise.all([
          supabase
            .from("monitores")
            .select("nome_completo, fotografia_url")
            .eq("id", mId)
            .maybeSingle(),
          supabase
            .from("mensagens_recrutamento")
            .select(
              "*, perfis:parceiro_id(id, empresa_nome, nome_empresa, nome, email, logotipo_url)"
            )
            .eq("monitor_id", mId)
            .order("criado_at", { ascending: true }),
        ]);
      if (msgError) throw msgError;
      setMonitorNome(profile?.nome_completo || "");

      const threadsMap: Record<string, Conversa> = {};
      (msgData || []).forEach((msg: Mensagem & { perfis?: Record<string, string> | null }) => {
        const pId = msg.parceiro_id;
        if (!threadsMap[pId]) {
          threadsMap[pId] = {
            parceiro_id: pId,
            parceiro_nome:
              msg.perfis?.empresa_nome ||
              msg.perfis?.nome_empresa ||
              msg.perfis?.nome ||
              t("Organizador de campo", "Camp organiser"),
            parceiro_email: msg.perfis?.email || "",
            parceiro_logo: msg.perfis?.logotipo_url || "",
            mensagens: [],
            ultima_mensagem: "",
            ultima_data: "",
            lida: true,
          };
        }
        threadsMap[pId].mensagens.push(msg);
        threadsMap[pId].ultima_mensagem = msg.mensagem;
        threadsMap[pId].ultima_data = msg.criado_at;
        if (msg.remetente === "parceiro" && !msg.lida) {
          threadsMap[pId].lida = false;
        }
      });

      // Conversas mais recentes primeiro
      const lista = Object.values(threadsMap).sort((a, b) =>
        b.ultima_data.localeCompare(a.ultima_data)
      );
      setConversas(lista);
      setConversaAtiva((atual) => {
        if (atual && threadsMap[atual.parceiro_id]) {
          return threadsMap[atual.parceiro_id];
        }
        return lista[0] || null;
      });
    } catch {
      setErro(
        t(
          "Não foi possível carregar as tuas propostas. Verifica a ligação e tenta novamente.",
          "We could not load your offers. Check your connection and try again."
        )
      );
    } finally {
      setLoading(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lang, router]);

  useEffect(() => {
    // Carregamento inicial das conversas ao montar
    // eslint-disable-next-line react-hooks/set-state-in-effect
    carregar();
  }, [carregar]);

  useEffect(() => {
    fimMensagensRef.current?.scrollIntoView({ block: "end" });
  }, [conversaAtiva?.mensagens.length, mostrarChatMobile]);

  const selecionarConversa = (conv: Conversa) => {
    setConversaAtiva({ ...conv, lida: true });
    setMostrarChatMobile(true);
    setErroEnvio("");
    setConversas((prev) =>
      prev.map((c) =>
        c.parceiro_id === conv.parceiro_id ? { ...c, lida: true } : c
      )
    );
    if (!conv.lida) marcarComoLidas(conv.parceiro_id, monitorId);
  };

  const handleEnviarResposta = async (e: React.FormEvent) => {
    e.preventDefault();
    const msgTxt = textoResposta.trim();
    if (!msgTxt || !conversaAtiva || !monitorId || sending) return;
    setSending(true);
    setErroEnvio("");
    try {
      const { data: nova, error } = await supabase
        .from("mensagens_recrutamento")
        .insert([
          {
            parceiro_id: conversaAtiva.parceiro_id,
            monitor_id: monitorId,
            remetente: "monitor",
            mensagem: msgTxt,
            lida: false,
          },
        ])
        .select()
        .single();
      if (error) throw error;

      const atualizada: Conversa = {
        ...conversaAtiva,
        mensagens: [...conversaAtiva.mensagens, nova as Mensagem],
        ultima_mensagem: msgTxt,
        ultima_data: (nova as Mensagem).criado_at || new Date().toISOString(),
        lida: true,
      };
      setConversaAtiva(atualizada);
      setConversas((prev) =>
        prev
          .map((c) => (c.parceiro_id === atualizada.parceiro_id ? atualizada : c))
          .sort((a, b) => b.ultima_data.localeCompare(a.ultima_data))
      );
      setTextoResposta("");

      if (conversaAtiva.parceiro_email) {
        fetch("/api/notificacoes/nova-mensagem-recrutamento", {
          method: "POST",
          headers: { "Content-Type": "application/json", ...(await authHeaders()) },
          body: JSON.stringify({
            destinatarioEmail: conversaAtiva.parceiro_email,
            destinatarioNome: conversaAtiva.parceiro_nome,
            remetenteNome: monitorNome || "Monitor HelloCamp",
            mensagemTexto: msgTxt,
            tipoDestinatario: "parceiro",
            lang,
          }),
        }).catch(() => {});
      }
    } catch {
      setErroEnvio(
        t(
          "A mensagem não foi enviada. Tenta novamente.",
          "Your message was not sent. Please try again."
        )
      );
    } finally {
      setSending(false);
    }
  };

  const formatarData = (iso: string) => {
    if (!iso) return "";
    const data = new Date(iso);
    if (isNaN(data.getTime())) return "";
    const hoje = new Date();
    const mesmoDia = data.toDateString() === hoje.toDateString();
    return data.toLocaleString(isEn ? "en-GB" : "pt-PT", {
      ...(mesmoDia
        ? { hour: "2-digit", minute: "2-digit" }
        : { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" }),
    });
  };

  if (loading) {
    return (
      <div className="mx-auto w-full max-w-5xl px-4 py-10 md:px-8">
        <div className="animate-pulse space-y-4" aria-busy="true">
          <div className="h-8 w-64 rounded-lg bg-slate-200" />
          <div className="h-[480px] rounded-2xl border border-slate-200 bg-white" />
        </div>
        <p className="sr-only">{t("A carregar propostas…", "Loading offers…")}</p>
      </div>
    );
  }

  return (
    <div className="mx-auto w-full max-w-5xl px-4 py-6 md:px-8 md:py-10">
      <header className="mb-6">
        <h1 className="flex items-center gap-2.5 text-2xl font-bold tracking-tight text-slate-900">
          <MessageSquare className="h-6 w-6 text-blue-600" aria-hidden="true" />
          {t("Propostas e mensagens", "Offers and messages")}
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          {t(
            "Convites de organizadores de campos de férias e as tuas respostas, num só sítio.",
            "Invitations from holiday camp organisers and your replies, in one place."
          )}
        </p>
      </header>

      {erro ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center shadow-sm">
          <Info className="mx-auto h-8 w-8 text-amber-500" aria-hidden="true" />
          <p role="alert" className="mx-auto mt-3 max-w-md text-sm text-slate-700">
            {erro}
          </p>
          <button
            type="button"
            onClick={carregar}
            className="mt-5 rounded-xl bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-blue-700"
          >
            {t("Tentar novamente", "Try again")}
          </button>
        </div>
      ) : conversas.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center shadow-sm md:p-12">
          <span className="inline-flex h-14 w-14 items-center justify-center rounded-2xl bg-blue-50 text-blue-600">
            <Inbox className="h-7 w-7" aria-hidden="true" />
          </span>
          <h2 className="mt-4 text-lg font-bold text-slate-900">
            {t("Ainda não recebeste propostas", "No offers yet")}
          </h2>
          <p className="mx-auto mt-2 max-w-md text-sm leading-relaxed text-slate-600">
            {t(
              "Os organizadores encontram-te pelo perfil: mantém foto, certificações, regiões e calendário de disponibilidade atualizados para seres contactado.",
              "Organisers find you through your profile: keep your photo, certifications, regions and availability calendar up to date to get contacted."
            )}
          </p>
          <Link
            href={`/${lang}/monitores/portal/perfil`}
            className="mt-6 inline-flex items-center gap-2 rounded-xl bg-blue-600 px-5 py-3 text-sm font-semibold text-white no-underline hover:bg-blue-700"
          >
            {t("Melhorar o meu perfil", "Improve my profile")}
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Link>
        </div>
      ) : (
        <div className="grid overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm lg:grid-cols-12">
          {/* Lista de conversas */}
          <div
            className={`border-slate-200 lg:col-span-4 lg:block lg:max-h-[640px] lg:overflow-y-auto lg:border-r ${
              mostrarChatMobile ? "hidden" : "block"
            }`}
          >
            {conversas.map((conv) => {
              const isSel = conversaAtiva?.parceiro_id === conv.parceiro_id;
              return (
                <button
                  key={conv.parceiro_id}
                  type="button"
                  onClick={() => selecionarConversa(conv)}
                  aria-current={isSel ? "true" : undefined}
                  className={`flex w-full items-start gap-3 border-b border-slate-100 px-4 py-4 text-left transition-colors ${
                    isSel ? "bg-blue-50" : "bg-white hover:bg-slate-50"
                  }`}
                >
                  <span className="flex h-11 w-11 shrink-0 items-center justify-center overflow-hidden rounded-full bg-green-50 font-bold text-green-700">
                    {conv.parceiro_logo ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={conv.parceiro_logo}
                        alt=""
                        className="h-full w-full object-cover"
                      />
                    ) : (
                      conv.parceiro_nome.charAt(0).toUpperCase()
                    )}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="flex items-center justify-between gap-2">
                      <span
                        className={`truncate text-sm text-slate-900 ${
                          conv.lida ? "font-semibold" : "font-bold"
                        }`}
                      >
                        {conv.parceiro_nome}
                      </span>
                      <span className="shrink-0 text-xs text-slate-400">
                        {formatarData(conv.ultima_data)}
                      </span>
                    </span>
                    <span className="mt-0.5 flex items-center gap-2">
                      <span
                        className={`truncate text-sm ${
                          conv.lida ? "text-slate-500" : "font-medium text-slate-800"
                        }`}
                      >
                        {conv.ultima_mensagem}
                      </span>
                      {!conv.lida && (
                        <span className="shrink-0 rounded-full bg-amber-400 px-2 py-0.5 text-[11px] font-bold text-slate-900">
                          {t("Nova", "New")}
                        </span>
                      )}
                    </span>
                  </span>
                </button>
              );
            })}
          </div>

          {/* Conversa */}
          <div
            className={`flex-col lg:col-span-8 lg:flex ${
              mostrarChatMobile ? "flex" : "hidden"
            }`}
          >
            {!conversaAtiva ? (
              <div className="flex flex-1 flex-col items-center justify-center p-12 text-center">
                <MessageSquare className="h-8 w-8 text-slate-300" aria-hidden="true" />
                <p className="mt-3 text-sm font-medium text-slate-600">
                  {t("Seleciona uma conversa.", "Select a conversation.")}
                </p>
              </div>
            ) : (
              <>
                <div className="flex items-center gap-3 border-b border-slate-200 px-4 py-3.5 md:px-5">
                  <button
                    type="button"
                    onClick={() => setMostrarChatMobile(false)}
                    aria-label={t("Voltar às conversas", "Back to conversations")}
                    className="rounded-lg p-2 text-slate-600 hover:bg-slate-100 lg:hidden"
                  >
                    <ArrowLeft className="h-5 w-5" aria-hidden="true" />
                  </button>
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-full bg-green-50 font-bold text-green-700">
                    {conversaAtiva.parceiro_logo ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={conversaAtiva.parceiro_logo}
                        alt=""
                        className="h-full w-full object-cover"
                      />
                    ) : (
                      conversaAtiva.parceiro_nome.charAt(0).toUpperCase()
                    )}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-bold text-slate-900">
                      {conversaAtiva.parceiro_nome}
                    </p>
                    <p className="flex items-center gap-1 text-xs text-slate-500">
                      <Building className="h-3.5 w-3.5" aria-hidden="true" />
                      {t("Organizador na HelloCamp", "Organiser on HelloCamp")}
                    </p>
                  </div>
                  <Link
                    href={`/${lang}/parceiro/${conversaAtiva.parceiro_id}`}
                    target="_blank"
                    className="shrink-0 rounded-xl border border-slate-300 px-3.5 py-2 text-xs font-semibold text-slate-700 no-underline hover:border-blue-600 hover:text-blue-700"
                  >
                    {t("Ver campos", "View camps")}
                  </Link>
                </div>

                <div className="max-h-[52vh] flex-1 space-y-3 overflow-y-auto bg-slate-50 px-4 py-5 md:px-5 lg:max-h-[440px]">
                  {conversaAtiva.mensagens.map((m, i) => {
                    const souEu = m.remetente === "monitor";
                    return (
                      <div
                        key={m.id || i}
                        className={`max-w-[85%] rounded-2xl px-4 py-3 shadow-sm sm:max-w-[75%] ${
                          souEu
                            ? "ml-auto rounded-br-md bg-blue-600 text-white"
                            : "mr-auto rounded-bl-md border border-slate-200 bg-white text-slate-900"
                        }`}
                      >
                        <p className="whitespace-pre-wrap text-sm leading-relaxed">
                          {m.mensagem}
                        </p>
                        <span
                          className={`mt-1.5 flex items-center gap-1 text-[11px] ${
                            souEu ? "text-blue-100" : "text-slate-400"
                          }`}
                        >
                          {formatarData(m.criado_at)}
                          {souEu && m.lida && (
                            <>
                              <Check className="h-3 w-3" aria-hidden="true" />
                              {t("Lida", "Read")}
                            </>
                          )}
                        </span>
                      </div>
                    );
                  })}
                  <div ref={fimMensagensRef} />
                </div>

                {erroEnvio && (
                  <p
                    role="alert"
                    className="border-t border-red-100 bg-red-50 px-4 py-2.5 text-sm font-medium text-red-700 md:px-5"
                  >
                    {erroEnvio}
                  </p>
                )}
                <form
                  onSubmit={handleEnviarResposta}
                  className="flex items-end gap-2 border-t border-slate-200 bg-white p-3 md:p-4"
                >
                  <label htmlFor="resposta" className="sr-only">
                    {t("A tua resposta", "Your reply")}
                  </label>
                  <textarea
                    id="resposta"
                    rows={1}
                    value={textoResposta}
                    onChange={(e) => setTextoResposta(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" && !e.shiftKey) {
                        e.preventDefault();
                        handleEnviarResposta(e);
                      }
                    }}
                    placeholder={t(
                      "Escreve a tua resposta ao organizador…",
                      "Write your reply to the organiser…"
                    )}
                    className="max-h-32 flex-1 resize-y rounded-xl border border-slate-300 px-3.5 py-3 text-sm text-slate-900 placeholder:text-slate-400 outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-100"
                  />
                  <button
                    type="submit"
                    disabled={sending || !textoResposta.trim()}
                    className="flex shrink-0 items-center gap-2 rounded-xl bg-blue-600 px-4 py-3 text-sm font-semibold text-white transition-colors hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    <Send className="h-4 w-4" aria-hidden="true" />
                    <span className="hidden sm:inline">
                      {sending ? t("A enviar…", "Sending…") : t("Responder", "Reply")}
                    </span>
                  </button>
                </form>
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
