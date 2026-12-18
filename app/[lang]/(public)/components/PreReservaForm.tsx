"use client";

import React, { useState } from "react";

/** Pré-reserva: guardar interesse e ser avisado quando as vagas abrirem. */
export default function PreReservaForm({
  campoId,
  lang,
}: {
  campoId: string;
  lang: string;
}) {
  const isEn = lang === "en";
  const [nome, setNome] = useState("");
  const [email, setEmail] = useState("");
  const [estado, setEstado] = useState<"idle" | "enviando" | "ok" | "erro">("idle");
  const [erro, setErro] = useState("");

  const submeter = async (e: React.FormEvent) => {
    e.preventDefault();
    setEstado("enviando");
    setErro("");
    try {
      const res = await fetch("/api/pre-reservas", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ campoId, nome, email, lang }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || "Erro");
      setEstado("ok");
    } catch (err) {
      setEstado("erro");
      setErro(
        err instanceof Error && err.message !== "Erro"
          ? err.message
          : isEn
            ? "Could not save your interest. Please try again."
            : "Não foi possível guardar o interesse. Tente novamente."
      );
    }
  };

  if (estado === "ok") {
    return (
      <p className="text-sm font-black text-emerald-700 bg-emerald-50 border border-emerald-200 rounded-xl p-4 m-0">
        ✓{" "}
        {isEn
          ? "You're on the list! We'll email you as soon as places open."
          : "Está na lista! Avisamos por email assim que as vagas abrirem."}
      </p>
    );
  }

  return (
    <form onSubmit={submeter} className="flex flex-col gap-3">
      <p className="text-sm font-black text-slate-900 m-0">
        {isEn ? "Pre-book: be notified first" : "Pré-reserva: seja avisado primeiro"}
      </p>
      <input
        required
        value={nome}
        onChange={(e) => setNome(e.target.value)}
        placeholder={isEn ? "Your name *" : "O seu nome *"}
        className="w-full p-3.5 bg-white border border-slate-200 rounded-xl text-sm font-bold outline-none focus:border-[#2563EB]"
      />
      <input
        type="email"
        required
        value={email}
        onChange={(e) => setEmail(e.target.value)}
        placeholder="E-mail *"
        className="w-full p-3.5 bg-white border border-slate-200 rounded-xl text-sm font-bold outline-none focus:border-[#2563EB]"
      />
      {estado === "erro" && <p className="text-red-600 font-bold text-sm m-0">{erro}</p>}
      <button
        type="submit"
        disabled={estado === "enviando"}
        className="w-full py-4 bg-[#16A34A] hover:bg-emerald-700 text-white font-black uppercase tracking-widest text-xs rounded-xl border-0 cursor-pointer disabled:opacity-50"
      >
        {estado === "enviando"
          ? "..."
          : isEn
            ? "Notify me when places open"
            : "Avisar-me quando abrir"}
      </button>
    </form>
  );
}
