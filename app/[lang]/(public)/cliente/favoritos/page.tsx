"use client";

import React, { useCallback, useEffect, useState, use } from "react";
import { supabase } from "@/lib/supabase";
import Link from "next/link";
import BotaoFavorito from "../../components/BotaoFavorito";
import {
  AlertCircle,
  ArrowRight,
  Check,
  Heart,
  Loader2,
  MapPin,
  RefreshCw,
  Share2,
  Users,
} from "lucide-react";

const btnPrimary =
  "inline-flex h-11 items-center justify-center gap-2 rounded-lg bg-[#2563EB] px-5 text-sm font-semibold text-white no-underline transition-colors hover:bg-blue-700 cursor-pointer";

export default function FavoritosCliente({
  params,
}: {
  params: Promise<{ lang: string }>;
}) {
  const { lang } = use(params);
  const isEn = lang === "en";

  const [wishlists, setWishlists] = useState<any[]>([]);
  const [listaAtivaId, setListaAtivaId] = useState<string>("todas");
  const [camposFavoritos, setCamposFavoritos] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [erro, setErro] = useState("");
  const [copiedToken, setCopiedToken] = useState<string | null>(null);
  const [erroPartilha, setErroPartilha] = useState("");

  const carregarFavoritos = useCallback(async () => {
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

    // wishlists(id, user_id, nome, token_partilha, is_publica) — sem created_at no schema.
    const { data: wishData, error: wishError } = await supabase
      .from("wishlists")
      .select("id, nome, token_partilha, is_publica")
      .eq("user_id", session.user.id);

    if (wishError) {
      setErro(isEn ? "We could not load your wishlists. Please try again." : "Não foi possível carregar os favoritos. Tente novamente.");
      setLoading(false);
      return;
    }

    const listas = (wishData || []).sort((a, b) => (a.nome || "").localeCompare(b.nome || ""));
    setWishlists(listas);

    if (listas.length === 0) {
      setCamposFavoritos([]);
      setLoading(false);
      return;
    }

    const { data: relacoes, error: relError } = await supabase
      .from("wishlist_campos")
      .select("wishlist_id, campo_id")
      .in("wishlist_id", listas.map((l) => l.id));

    if (relError) {
      setErro(isEn ? "We could not load your saved camps. Please try again." : "Não foi possível carregar os campos guardados. Tente novamente.");
      setLoading(false);
      return;
    }
    if (!relacoes || relacoes.length === 0) {
      setCamposFavoritos([]);
      setLoading(false);
      return;
    }

    const camposIds = Array.from(new Set(relacoes.map((r) => r.campo_id).filter(Boolean)));
    const { data: camposData, error: camposError } = await supabase
      .from("campos")
      .select("*")
      .in("id", camposIds);

    if (camposError) {
      setErro(isEn ? "We could not load your saved camps. Please try again." : "Não foi possível carregar os campos guardados. Tente novamente.");
      setLoading(false);
      return;
    }

    const camposComListas = (camposData || []).map((c) => {
      let precoMin = Number(c.preco) || 0;
      if (!precoMin && Array.isArray(c.pacotes) && c.pacotes.length > 0) {
        const precos = c.pacotes.flatMap((p: any) =>
          Array.isArray(p.variantes)
            ? p.variantes.map((v: any) => Number(v.preco) || 0).filter((v: number) => v > 0)
            : []
        );
        if (precos.length > 0) precoMin = Math.min(...precos);
      }
      return {
        ...c,
        precoCalc: precoMin,
        listasIds: relacoes.filter((r) => r.campo_id === c.id).map((r) => r.wishlist_id),
      };
    });

    setCamposFavoritos(camposComListas);
    setLoading(false);
  }, [isEn]);

  useEffect(() => {
    carregarFavoritos();
  }, [carregarFavoritos]);

  const partilharLista = async (token: string) => {
    setErroPartilha("");
    const url = `${window.location.origin}/${lang}/lista/${token}`;
    try {
      if (navigator.share) {
        await navigator.share({ url });
        return;
      }
      await navigator.clipboard.writeText(url);
      setCopiedToken(token);
      setTimeout(() => setCopiedToken(null), 2500);
    } catch (err: any) {
      if (err?.name === "AbortError") return;
      setErroPartilha(
        isEn ? "Could not copy the link. Copy it manually: " + url : "Não foi possível copiar o link. Copie manualmente: " + url
      );
    }
  };

  const camposExibidos =
    listaAtivaId === "todas"
      ? camposFavoritos
      : camposFavoritos.filter((c) => c.listasIds?.includes(listaAtivaId));
  const listaSelecionada = wishlists.find((w) => w.id === listaAtivaId);
  const contarNaLista = (id: string) => camposFavoritos.filter((c) => c.listasIds?.includes(id)).length;

  return (
    <div className="mx-auto max-w-[1200px] font-sans">
      <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="m-0 text-2xl font-bold tracking-tight text-slate-900 md:text-3xl">
            {isEn ? "My Favourites" : "Os Meus Favoritos"}
          </h1>
          <p className="mb-0 mt-1.5 text-sm text-slate-500">
            {isEn
              ? "Camps saved to compare, book later or share with family."
              : "Campos guardados para comparar, reservar depois ou partilhar em família."}
          </p>
        </div>
        {listaSelecionada?.token_partilha && (
          <button type="button" onClick={() => partilharLista(listaSelecionada.token_partilha)} className={`${btnPrimary} w-full sm:w-auto`}>
            {copiedToken === listaSelecionada.token_partilha ? (
              <Check className="h-4 w-4" aria-hidden="true" />
            ) : (
              <Share2 className="h-4 w-4" aria-hidden="true" />
            )}
            {copiedToken === listaSelecionada.token_partilha
              ? isEn ? "Link copied" : "Link copiado"
              : isEn ? "Share this list" : "Partilhar esta lista"}
          </button>
        )}
      </div>

      {erroPartilha && (
        <p role="alert" className="mb-4 break-all rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm font-medium text-amber-900">
          {erroPartilha}
        </p>
      )}

      {loading ? (
        <div role="status" className="flex items-center justify-center gap-2.5 rounded-xl border border-slate-200 bg-white py-16 text-sm font-medium text-slate-500">
          <Loader2 className="h-5 w-5 animate-spin text-[#2563EB]" aria-hidden="true" />
          {isEn ? "Loading favourites…" : "A carregar favoritos…"}
        </div>
      ) : erro ? (
        <div role="alert" className="rounded-xl border border-red-200 bg-red-50 px-5 py-8 text-center">
          <AlertCircle className="mx-auto mb-3 h-6 w-6 text-red-600" aria-hidden="true" />
          <p className="mb-5 text-sm font-medium text-red-800">{erro}</p>
          <button type="button" onClick={carregarFavoritos} className={btnPrimary}>
            <RefreshCw className="h-4 w-4" aria-hidden="true" />
            {isEn ? "Try again" : "Tentar novamente"}
          </button>
        </div>
      ) : (
        <>
          {wishlists.length > 0 && (
            <div className="mb-6 flex gap-2 overflow-x-auto pb-1" role="tablist" aria-label={isEn ? "Wishlists" : "Listas de favoritos"}>
              {[{ id: "todas", nome: isEn ? "All saved" : "Todos os guardados" }, ...wishlists].map((w) => {
                const ativa = listaAtivaId === w.id;
                const total = w.id === "todas" ? camposFavoritos.length : contarNaLista(w.id);
                return (
                  <button
                    key={w.id}
                    type="button"
                    role="tab"
                    aria-selected={ativa}
                    onClick={() => setListaAtivaId(w.id)}
                    className={`inline-flex h-10 shrink-0 items-center gap-2 whitespace-nowrap rounded-lg px-4 text-sm font-semibold transition-colors cursor-pointer ${
                      ativa
                        ? "bg-[#2563EB] text-white"
                        : "border border-slate-200 bg-white text-slate-600 hover:bg-slate-50 hover:text-slate-900"
                    }`}
                  >
                    {w.nome}
                    <span className={`rounded-full px-2 py-0.5 text-xs font-bold ${ativa ? "bg-white/20 text-white" : "bg-slate-100 text-slate-600"}`}>
                      {total}
                    </span>
                  </button>
                );
              })}
            </div>
          )}

          {camposExibidos.length === 0 ? (
            <div className="rounded-xl border border-dashed border-slate-300 bg-white px-6 py-14 text-center">
              <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-blue-50 text-[#2563EB]">
                <Heart className="h-6 w-6" aria-hidden="true" />
              </div>
              <h2 className="m-0 text-base font-bold text-slate-900">
                {listaAtivaId === "todas"
                  ? isEn ? "No favourites yet" : "Ainda não tem favoritos"
                  : isEn ? "This list is empty" : "Esta lista está vazia"}
              </h2>
              <p className="mx-auto mb-6 mt-1.5 max-w-md text-sm text-slate-500">
                {isEn
                  ? "Tap the heart on any camp to save it here and compare options calmly."
                  : "Toque no coração de qualquer campo para o guardar aqui e comparar opções com calma."}
              </p>
              <Link href={`/${lang}/pesquisa`} className={btnPrimary}>
                {isEn ? "Explore camps" : "Explorar campos"}
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {camposExibidos.map((campo) => {
                const nomeVisivel = isEn && campo.nome_en ? campo.nome_en : campo.nome;
                const localVisivel = isEn && campo.local_en ? campo.local_en : campo.Distrito || campo.local;
                return (
                  <article
                    key={campo.id}
                    className="group relative flex flex-col overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm transition-colors hover:border-[#2563EB]/50"
                  >
                    <div className="absolute right-3 top-3 z-10 rounded-full bg-white/95 shadow-sm">
                      <BotaoFavorito campoId={campo.id} />
                    </div>
                    <Link href={`/${lang}/campo/${campo.id}`} className="flex flex-1 flex-col text-inherit no-underline">
                      <div className="h-44 w-full overflow-hidden bg-slate-100">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={campo.imagem || "/og-image.jpg"}
                          alt={nomeVisivel || ""}
                          loading="lazy"
                          className="h-full w-full object-cover"
                        />
                      </div>
                      <div className="flex flex-1 flex-col p-5">
                        {campo.categoria && (
                          <span className="self-start rounded-md bg-blue-50 px-2.5 py-1 text-xs font-semibold text-blue-700">
                            {campo.categoria}
                          </span>
                        )}
                        <h2 className="mb-1.5 mt-2.5 line-clamp-2 text-base font-bold leading-snug text-slate-900">
                          {nomeVisivel}
                        </h2>
                        {localVisivel && (
                          <p className="m-0 flex items-center gap-1.5 text-sm text-slate-500">
                            <MapPin className="h-4 w-4 shrink-0 text-slate-400" aria-hidden="true" />
                            {localVisivel}
                          </p>
                        )}
                        <div className="min-h-4 flex-1" />
                        <div className="flex items-end justify-between gap-3 border-t border-slate-100 pt-4">
                          {campo.idade ? (
                            <span className="inline-flex items-center gap-1.5 rounded-md bg-slate-100 px-2.5 py-1 text-xs font-semibold text-slate-700">
                              <Users className="h-3.5 w-3.5" aria-hidden="true" />
                              {campo.idade}
                            </span>
                          ) : (
                            <span />
                          )}
                          <span className="text-right">
                            {campo.precoCalc > 0 ? (
                              <>
                                <span className="block text-xs text-slate-500">{isEn ? "from" : "desde"}</span>
                                <span className="text-lg font-bold text-slate-900">{campo.precoCalc}€</span>
                              </>
                            ) : (
                              <span className="text-sm font-semibold text-slate-600">
                                {isEn ? "Price on request" : "Sob consulta"}
                              </span>
                            )}
                          </span>
                        </div>
                        <span className="mt-3 inline-flex items-center gap-1.5 text-sm font-semibold text-[#2563EB]">
                          {isEn ? "View camp and book" : "Ver campo e reservar"}
                          <ArrowRight className="h-4 w-4" aria-hidden="true" />
                        </span>
                      </div>
                    </Link>
                  </article>
                );
              })}
            </div>
          )}
        </>
      )}
    </div>
  );
}
