"use client";

import React, { useState, use, useSyncExternalStore } from "react";
import Link from "next/link";
import {
  lerCarrinho,
  removerDoCarrinho,
  totalCarrinho,
  CART_EVENT,
  type CartItem,
} from "@/lib/cart";
import {
  AlertCircle,
  ArrowRight,
  BellRing,
  CalendarDays,
  CheckCircle2,
  Heart,
  Info,
  Loader2,
  Search,
  ShieldCheck,
  ShoppingCart,
  Trash2,
  Users,
  type LucideIcon,
} from "lucide-react";

const btnPrimary =
  "inline-flex h-11 items-center justify-center gap-2 rounded-lg bg-[#2563EB] px-5 text-sm font-semibold text-white no-underline transition-colors hover:bg-blue-700 cursor-pointer";
const btnGreen =
  "inline-flex h-11 items-center justify-center gap-2 rounded-lg bg-[#16A34A] px-5 text-sm font-semibold text-white no-underline transition-colors hover:bg-green-700 cursor-pointer";
const inputClass =
  "h-11 w-full rounded-lg border border-slate-300 bg-white px-3.5 text-sm text-slate-900 outline-none placeholder:text-slate-400 focus:border-[#2563EB] focus:ring-2 focus:ring-[#2563EB]/20";

function detalhesItem(item: CartItem, isEn: boolean) {
  const detalhes: { icon: LucideIcon; texto: string }[] = [];
  try {
    const params = new URLSearchParams(item.checkoutParams || "");
    const turnoRaw = params.get("turno");
    if (turnoRaw) {
      const turno = JSON.parse(turnoRaw);
      if (turno?.nome) detalhes.push({ icon: CalendarDays, texto: String(turno.nome) });
      else if (turno?.data_inicio) {
        const d = new Date(turno.data_inicio);
        if (!isNaN(d.getTime())) {
          detalhes.push({
            icon: CalendarDays,
            texto: `${isEn ? "Starts" : "Início"} ${d.toLocaleDateString(isEn ? "en-GB" : "pt-PT", { day: "numeric", month: "long", year: "numeric" })}`,
          });
        }
      }
    }
    const qtd = Number(params.get("quantidade_criancas"));
    if (qtd > 0) {
      detalhes.push({
        icon: Users,
        texto: qtd === 1 ? (isEn ? "1 child" : "1 criança") : isEn ? `${qtd} children` : `${qtd} crianças`,
      });
    }
  } catch {
    // Parâmetros antigos/ilegíveis: mostrar só nome e preço.
  }
  return detalhes;
}

export default function CarrinhoPage({
  params,
}: {
  params: Promise<{ lang: string }>;
}) {
  const { lang } = use(params);
  const isEn = lang === "en";
  const items = useSyncExternalStore(
    (onChange) => {
      window.addEventListener(CART_EVENT, onChange);
      return () => window.removeEventListener(CART_EVENT, onChange);
    },
    () => lerCarrinho(),
    () => [] as CartItem[]
  );
  const [email, setEmail] = useState("");
  const [nome, setNome] = useState("");
  const [consentimento, setConsentimento] = useState(false);
  const [guardado, setGuardado] = useState("");
  const [erro, setErro] = useState("");
  const [guardando, setGuardando] = useState(false);

  const formatoEuro = new Intl.NumberFormat(isEn ? "en-GB" : "pt-PT", {
    style: "currency",
    currency: "EUR",
  });

  const guardarCarrinho = async (e: React.FormEvent) => {
    e.preventDefault();
    if (guardando) return;
    setGuardando(true);
    setErro("");
    setGuardado("");
    try {
      const res = await fetch("/api/carrinho", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, nome, consentimento, items, lang }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setErro(data.error || (isEn ? "Could not save the cart. Please try again." : "Não foi possível guardar o carrinho. Tente novamente."));
        return;
      }
      setGuardado(
        isEn
          ? "Cart saved. We will remind you by email before places run out."
          : "Carrinho guardado. Avisamos por email antes de as vagas esgotarem."
      );
    } catch {
      setErro(isEn ? "Could not save the cart. Please check your connection and try again." : "Não foi possível guardar o carrinho. Verifique a ligação e tente novamente.");
    } finally {
      setGuardando(false);
    }
  };

  const passos = isEn
    ? ["Review your cart", "Book each camp", "Confirmation by email"]
    : ["Reveja o carrinho", "Reserve cada campo", "Confirmação por email"];

  return (
    <main className="min-h-[70vh] bg-slate-50 px-4 py-10 font-sans text-slate-900 md:py-12">
      <div className="mx-auto max-w-3xl">
        <h1 className="m-0 text-2xl font-bold tracking-tight md:text-3xl">
          {isEn ? "Your cart" : "O seu carrinho"}
        </h1>
        <p className="mb-6 mt-1.5 text-sm text-slate-500">
          {isEn
            ? "Camps you started booking. Finish each one when you are ready — places are only secured after booking."
            : "Campos que começou a reservar. Conclua cada um quando estiver pronto — as vagas só ficam garantidas após a reserva."}
        </p>

        {/* PRÓXIMOS PASSOS */}
        <ol className="mb-8 flex list-none flex-col gap-2.5 p-0 sm:flex-row sm:gap-3" aria-label={isEn ? "Next steps" : "Próximos passos"}>
          {passos.map((passo, i) => (
            <li
              key={passo}
              className={`flex flex-1 items-center gap-2.5 rounded-lg border px-3.5 py-2.5 text-sm font-semibold ${
                i === 0 ? "border-[#2563EB]/40 bg-blue-50 text-blue-800" : "border-slate-200 bg-white text-slate-600"
              }`}
              aria-current={i === 0 ? "step" : undefined}
            >
              <span className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-xs font-bold ${i === 0 ? "bg-[#2563EB] text-white" : "bg-slate-100 text-slate-500"}`}>
                {i + 1}
              </span>
              {passo}
            </li>
          ))}
        </ol>

        {items.length === 0 ? (
          <div className="rounded-xl border border-dashed border-slate-300 bg-white px-6 py-14 text-center">
            <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-blue-50 text-[#2563EB]">
              <ShoppingCart className="h-6 w-6" aria-hidden="true" />
            </div>
            <h2 className="m-0 text-base font-bold text-slate-900">
              {isEn ? "Your cart is empty" : "O carrinho está vazio"}
            </h2>
            <p className="mx-auto mb-7 mt-1.5 max-w-md text-sm text-slate-500">
              {isEn
                ? "Find a camp, choose dates and add it here to finish the booking later without losing your choices."
                : "Encontre um campo, escolha as datas e adicione-o aqui para concluir a reserva depois, sem perder as suas escolhas."}
            </p>
            <div className="flex flex-col justify-center gap-2.5 sm:flex-row">
              <Link href={`/${lang}/pesquisa`} className={btnPrimary}>
                <Search className="h-4 w-4" aria-hidden="true" />
                {isEn ? "Search camps" : "Procurar campos"}
              </Link>
              <Link
                href={`/${lang}/cliente/favoritos`}
                className="inline-flex h-11 items-center justify-center gap-2 rounded-lg border border-slate-300 bg-white px-5 text-sm font-semibold text-slate-700 no-underline hover:bg-slate-50"
              >
                <Heart className="h-4 w-4" aria-hidden="true" />
                {isEn ? "See my favourites" : "Ver os meus favoritos"}
              </Link>
            </div>
          </div>
        ) : (
          <>
            <div className="mb-5 flex flex-col gap-3.5">
              {items.map((item) => {
                const detalhes = detalhesItem(item, isEn);
                return (
                  <article
                    key={`${item.campoId}-${item.checkoutParams}`}
                    className="flex flex-col gap-4 rounded-xl border border-slate-200 bg-white p-4 shadow-sm sm:flex-row sm:items-center md:p-5"
                  >
                    {item.imagem && (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={item.imagem} alt="" className="h-28 w-full shrink-0 rounded-lg object-cover sm:h-24 sm:w-32" />
                    )}
                    <div className="min-w-0 flex-1">
                      <Link href={`/${lang}/campo/${item.campoId}`} className="text-base font-bold leading-snug text-slate-900 no-underline hover:text-[#2563EB]">
                        {item.nome}
                      </Link>
                      {detalhes.length > 0 && (
                        <ul className="mb-0 mt-2 flex list-none flex-wrap gap-x-4 gap-y-1 p-0">
                          {detalhes.map((d, i) => (
                            <li key={i} className="flex items-center gap-1.5 text-sm text-slate-500">
                              <d.icon className="h-4 w-4 shrink-0 text-slate-400" aria-hidden="true" />
                              {d.texto}
                            </li>
                          ))}
                        </ul>
                      )}
                      <p className="mb-0 mt-2.5 text-sm text-slate-500">
                        {isEn ? "Total for this camp: " : "Total deste campo: "}
                        <span className="text-base font-bold text-slate-900">
                          {item.precoTotal ? formatoEuro.format(Number(item.precoTotal)) : isEn ? "confirmed at checkout" : "confirmado no checkout"}
                        </span>
                      </p>
                    </div>
                    <div className="flex shrink-0 gap-2.5 sm:flex-col">
                      <Link href={`/${lang}/checkout/${item.campoId}?${item.checkoutParams}`} className={`${btnGreen} flex-1 sm:flex-none`}>
                        {isEn ? "Book this camp" : "Reservar este campo"}
                        <ArrowRight className="h-4 w-4" aria-hidden="true" />
                      </Link>
                      <button
                        type="button"
                        onClick={() => removerDoCarrinho(item.campoId, item.checkoutParams)}
                        className="inline-flex h-11 flex-1 items-center justify-center gap-2 rounded-lg border border-slate-300 bg-white px-4 text-sm font-semibold text-slate-600 transition-colors hover:border-red-200 hover:bg-red-50 hover:text-red-600 sm:flex-none cursor-pointer"
                      >
                        <Trash2 className="h-4 w-4" aria-hidden="true" />
                        {isEn ? "Remove" : "Remover"}
                      </button>
                    </div>
                  </article>
                );
              })}
            </div>

            <div className="mb-5 rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
              <div className="flex items-center justify-between gap-4">
                <span className="text-sm font-semibold text-slate-600">
                  {isEn ? "Estimated total" : "Total estimado"}
                  <span className="block text-xs font-normal text-slate-400">
                    {items.length === 1
                      ? isEn ? "1 camp" : "1 campo"
                      : isEn ? `${items.length} camps, booked separately` : `${items.length} campos, reservados separadamente`}
                  </span>
                </span>
                <span className="text-2xl font-bold text-slate-900">{formatoEuro.format(totalCarrinho(items))}</span>
              </div>
              <p className="mb-0 mt-3.5 flex items-start gap-2 border-t border-slate-100 pt-3.5 text-sm text-slate-500">
                <Info className="mt-px h-4 w-4 shrink-0 text-[#2563EB]" aria-hidden="true" />
                {isEn
                  ? "Each camp is booked and paid separately in its own secure checkout. The final price is confirmed before payment."
                  : "Cada campo é reservado e pago separadamente no seu checkout seguro. O preço final é confirmado antes do pagamento."}
              </p>
              <p className="mb-0 mt-2 flex items-start gap-2 text-sm text-slate-500">
                <ShieldCheck className="mt-px h-4 w-4 shrink-0 text-[#16A34A]" aria-hidden="true" />
                {isEn
                  ? "You receive a confirmation email for every completed booking."
                  : "Recebe um email de confirmação por cada reserva concluída."}
              </p>
            </div>

            <div className="mb-5">
              <Link href={`/${lang}/pesquisa`} className="inline-flex h-10 items-center gap-2 text-sm font-semibold text-[#2563EB] no-underline hover:underline">
                <Search className="h-4 w-4" aria-hidden="true" />
                {isEn ? "Continue searching for camps" : "Continuar a procurar campos"}
              </Link>
            </div>

            <form onSubmit={guardarCarrinho} className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm md:p-6">
              <div className="mb-4 flex items-start gap-3">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-amber-50 text-amber-600">
                  <BellRing className="h-5 w-5" aria-hidden="true" />
                </span>
                <div>
                  <h2 className="m-0 text-base font-bold text-slate-900">
                    {isEn ? "Not ready yet? Save and get reminders" : "Ainda não vai reservar? Guarde e receba lembretes"}
                  </h2>
                  <p className="mb-0 mt-0.5 text-sm text-slate-500">
                    {isEn
                      ? "We email you a reminder so you do not lose these camps."
                      : "Enviamos um lembrete por email para não perder estes campos."}
                  </p>
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label htmlFor="carrinho-nome" className="mb-1.5 block text-sm font-semibold text-slate-700">
                    {isEn ? "Your name" : "O seu nome"}
                  </label>
                  <input
                    id="carrinho-nome"
                    value={nome}
                    onChange={(e) => setNome(e.target.value)}
                    autoComplete="name"
                    placeholder={isEn ? "Your name" : "O seu nome"}
                    className={inputClass}
                  />
                </div>
                <div>
                  <label htmlFor="carrinho-email" className="mb-1.5 block text-sm font-semibold text-slate-700">
                    Email *
                  </label>
                  <input
                    id="carrinho-email"
                    type="email"
                    required
                    autoComplete="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="email@exemplo.pt"
                    className={inputClass}
                  />
                </div>
              </div>

              <label className="mt-4 flex cursor-pointer items-start gap-2.5 text-sm text-slate-600">
                <input
                  type="checkbox"
                  required
                  checked={consentimento}
                  onChange={(e) => setConsentimento(e.target.checked)}
                  className="mt-0.5 h-5 w-5 shrink-0 accent-[#2563EB] cursor-pointer"
                />
                {isEn
                  ? "I agree to receive email reminders about this cart. *"
                  : "Aceito receber lembretes por email sobre este carrinho. *"}
              </label>

              {erro && (
                <p role="alert" className="mb-0 mt-4 flex items-start gap-2.5 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm font-medium text-red-800">
                  <AlertCircle className="mt-px h-4 w-4 shrink-0" aria-hidden="true" />
                  {erro}
                </p>
              )}
              {guardado && (
                <p role="status" className="mb-0 mt-4 flex items-start gap-2.5 rounded-lg border border-green-200 bg-green-50 px-4 py-3 text-sm font-medium text-green-800">
                  <CheckCircle2 className="mt-px h-4 w-4 shrink-0 text-[#16A34A]" aria-hidden="true" />
                  {guardado}
                </p>
              )}

              <button type="submit" disabled={guardando} className={`${btnPrimary} mt-5 w-full sm:w-auto`}>
                {guardando ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : <BellRing className="h-4 w-4" aria-hidden="true" />}
                {guardando ? (isEn ? "Saving…" : "A guardar…") : isEn ? "Save cart & remind me" : "Guardar carrinho e avisar-me"}
              </button>
            </form>
          </>
        )}
      </div>
    </main>
  );
}
