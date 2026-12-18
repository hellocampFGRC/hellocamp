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

export default function CarrinhoPage({
  params,
}: {
  params: Promise<{ lang: string }>;
}) {
  const { lang } = use(params);
  const isEn = lang === "en";
  const [items, setItems] = useState<CartItem[]>([]);
  const itemsGuardados = useSyncExternalStore(
    (onChange) => {
      window.addEventListener(CART_EVENT, onChange);
      return () => window.removeEventListener(CART_EVENT, onChange);
    },
    () => lerCarrinho(),
    () => []
  );
  const itemsVisiveis = items.length > 0 ? items : itemsGuardados;
  const [email, setEmail] = useState("");
  const [nome, setNome] = useState("");
  const [consentimento, setConsentimento] = useState(false);
  const [guardado, setGuardado] = useState("");
  const [erro, setErro] = useState("");

  const guardarCarrinho = async (e: React.FormEvent) => {
    e.preventDefault();
    setErro("");
    setGuardado("");
    const res = await fetch("/api/carrinho", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email, nome, consentimento, items: itemsVisiveis, lang }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      setErro(data.error || (isEn ? "Could not save the cart." : "Não foi possível guardar o carrinho."));
      return;
    }
    setGuardado(
      isEn
        ? "Cart saved. We will remind you before places run out."
        : "Carrinho guardado. Avisamos antes de as vagas esgotarem."
    );
  };

  return (
    <main className="min-h-[70vh] bg-[#F8FAFC] font-sans text-[#0F172A] py-12 px-4">
      <div className="max-w-3xl mx-auto">
        <h1 className="text-3xl font-black tracking-tight mb-2">
          {isEn ? "Your cart" : "O seu carrinho"}
        </h1>
        <p className="text-slate-500 font-medium mb-8">
          {isEn
            ? "Review the camps you saved and finish each booking securely."
            : "Reveja os campos guardados e finalize cada reserva em segurança."}
        </p>

        {itemsVisiveis.length === 0 ? (
          <div className="bg-white border border-slate-200 rounded-2xl p-10 text-center">
            <p className="font-bold text-slate-500 mb-6">
              {isEn ? "Your cart is empty." : "O carrinho está vazio."}
            </p>
            <Link
              href={`/${lang}/pesquisa`}
              className="inline-block bg-[#16A34A] hover:bg-emerald-700 text-white text-xs font-black uppercase tracking-widest px-6 py-3.5 rounded-md no-underline"
            >
              {isEn ? "Search camps" : "Procurar campos"}
            </Link>
          </div>
        ) : (
          <>
            <div className="flex flex-col gap-4 mb-8">
              {itemsVisiveis.map((item) => (
                <div
                  key={`${item.campoId}-${item.checkoutParams}`}
                  className="bg-white border border-slate-200 rounded-2xl p-5 flex flex-col sm:flex-row sm:items-center gap-4"
                >
                  {item.imagem && (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={item.imagem} alt="" className="w-full sm:w-28 h-24 object-cover rounded-xl" />
                  )}
                  <div className="flex-1">
                    <p className="font-black m-0">{item.nome}</p>
                    <p className="text-slate-500 font-bold text-sm m-0 mt-1">
                      {item.precoTotal ? `${item.precoTotal}€` : ""}
                    </p>
                  </div>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => setItems(removerDoCarrinho(item.campoId, item.checkoutParams))}
                      className="bg-white border border-slate-200 text-slate-600 text-xs font-black uppercase tracking-widest px-4 py-3 rounded-md cursor-pointer"
                    >
                      {isEn ? "Remove" : "Remover"}
                    </button>
                    <Link
                      href={`/${lang}/checkout/${item.campoId}?${item.checkoutParams}`}
                      className="bg-[#16A34A] hover:bg-emerald-700 text-white text-xs font-black uppercase tracking-widest px-4 py-3 rounded-md no-underline flex items-center"
                    >
                      {isEn ? "Book" : "Reservar"}
                    </Link>
                  </div>
                </div>
              ))}
            </div>

            <div className="bg-white border border-slate-200 rounded-2xl p-6 mb-6 flex items-center justify-between">
              <span className="font-black uppercase tracking-widest text-xs text-slate-500">
                {isEn ? "Estimated total" : "Total estimado"}
              </span>
              <span className="text-2xl font-black">{totalCarrinho(itemsVisiveis)}€</span>
            </div>

            <form onSubmit={guardarCarrinho} className="bg-white border border-slate-200 rounded-2xl p-6 flex flex-col gap-4">
              <h2 className="font-black m-0">
                {isEn ? "Save cart & get reminders" : "Guardar carrinho e receber lembretes"}
              </h2>
              <div className="grid sm:grid-cols-2 gap-4">
                <input
                  value={nome}
                  onChange={(e) => setNome(e.target.value)}
                  placeholder={isEn ? "Your name" : "O seu nome"}
                  className="border border-slate-200 rounded-md px-4 py-3 font-medium outline-none focus:border-[#2563EB]"
                />
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="email@exemplo.pt"
                  className="border border-slate-200 rounded-md px-4 py-3 font-medium outline-none focus:border-[#2563EB]"
                />
              </div>
              <label className="flex items-start gap-2 text-sm text-slate-600 font-medium">
                <input
                  type="checkbox"
                  checked={consentimento}
                  onChange={(e) => setConsentimento(e.target.checked)}
                  className="mt-1"
                />
                {isEn
                  ? "I agree to receive reminders about this cart by email."
                  : "Aceito receber lembretes sobre este carrinho por email."}
              </label>
              {erro && <p className="text-red-600 font-bold text-sm m-0">{erro}</p>}
              {guardado && <p className="text-emerald-600 font-bold text-sm m-0">{guardado}</p>}
              <button
                type="submit"
                className="bg-[#F59E0B] hover:bg-amber-600 text-white text-xs font-black uppercase tracking-widest px-6 py-4 rounded-md border-0 cursor-pointer"
              >
                {isEn ? "Save cart" : "Guardar carrinho"}
              </button>
            </form>
          </>
        )}
      </div>
    </main>
  );
}
