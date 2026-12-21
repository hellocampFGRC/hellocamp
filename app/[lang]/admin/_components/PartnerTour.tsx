"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { BrandBar, PORTAL_PHOTOS } from "@/app/_components/PortalVisuals";

export const TOUR_STORAGE_KEY = "hellocamp-partner-tour-v1";
export const TOUR_OPEN_EVENT = "hellocamp:open-partner-tour";

interface Step { title: string; body: string; href: string; cta: string }

function stepsFor(lang: "pt" | "en", isAutarquia: boolean): Step[] {
  const en = lang === "en";
  const base = `/${lang}/admin`;
  const steps: Step[] = [
    {
      title: en ? "Welcome to your partner portal" : "Bem-vindo ao portal do parceiro",
      body: en
        ? "This short tour shows each area. You can skip it now and reopen it anytime from “Guide” in the menu."
        : "Este tour curto mostra cada área. Pode saltar agora e reabri-lo quando quiser em «Guia» no menu.",
      href: `${base}/dashboard`, cta: en ? "Open dashboard" : "Abrir painel",
    },
    {
      title: en ? "1 · Profile & showcase" : "1 · Perfil e montra pública",
      body: en
        ? "Logo, description and public contacts — this is what families see on your HelloCamp page."
        : "Logótipo, descrição e contactos públicos — é isto que as famílias veem na sua página HelloCamp.",
      href: `${base}/perfil`, cta: en ? "Open profile" : "Abrir perfil",
    },
    {
      title: isAutarquia ? (en ? "2 · Municipal programs" : "2 · Programas municipais") : (en ? "2 · Your camps" : "2 · Os seus campos"),
      body: en
        ? "Create and edit programs: photos, dates, prices and spots. Complete camps sell better and are approved faster."
        : "Crie e edite programas: fotos, datas, preços e vagas. Campos completos vendem melhor e são aprovados mais depressa.",
      href: `${base}/campos`, cta: en ? "Open camps" : "Abrir campos",
    },
  ];
  if (!isAutarquia) {
    steps.push(
      {
        title: en ? "3 · Bookings & participants" : "3 · Inscrições e participantes",
        body: en
          ? "Registrations, participant health files and attendance lists, always up to date."
          : "Inscrições, fichas de saúde dos participantes e listas de presença, sempre atualizadas.",
        href: `${base}/reservas`, cta: en ? "Open bookings" : "Abrir inscrições",
      },
      {
        title: en ? "4 · Finance & Stripe" : "4 · Finanças e Stripe",
        body: en
          ? "Connect Stripe (identity + IBAN, done securely on Stripe) to receive automatic payouts. You can also save your IBAN here."
          : "Ligue o Stripe (identidade + IBAN, feito em segurança no Stripe) para receber pagamentos automáticos. Também pode guardar o IBAN aqui.",
        href: `${base}/faturacao`, cta: en ? "Open finance" : "Abrir finanças",
      },
      {
        title: en ? "5 · Global contract" : "5 · Contrato global",
        body: en
          ? "Read, fill in and sign once. Our team reviews it — after approval your camps can go live."
          : "Leia, preencha e assine uma vez. A nossa equipa revê — após aprovação os campos podem ficar online.",
        href: `${base}/contrato`, cta: en ? "Open contract" : "Abrir contrato",
      }
    );
  }
  steps.push(
    {
      title: en ? "Staff recruitment" : "Recrutamento de monitores",
      body: en
        ? "Browse the national staff pool, save favourites and message monitors."
        : "Explore a Bolsa Nacional de Monitores, guarde favoritos e fale com monitores.",
      href: `${base}/recrutamento`, cta: en ? "Open recruitment" : "Abrir recrutamento",
    },
    {
      title: en ? "Messages" : "Mensagens",
      body: en
        ? "Parents' questions land here. Fast replies turn doubts into bookings."
        : "As dúvidas dos pais chegam aqui. Respostas rápidas transformam dúvidas em inscrições.",
      href: `${base}/inbox`, cta: en ? "Open messages" : "Abrir mensagens",
    },
    {
      title: en ? "You're set" : "Está tudo pronto",
      body: en
        ? "Follow the checklist on the dashboard — it always shows the next step to finish your setup."
        : "Siga a checklist no painel — mostra sempre o próximo passo para concluir a configuração.",
      href: `${base}/dashboard`, cta: en ? "Go to dashboard" : "Ir para o painel",
    }
  );
  return steps;
}

export default function PartnerTour({ lang, isAutarquia, ready }: { lang: "pt" | "en"; isAutarquia: boolean; ready: boolean }) {
  const en = lang === "en";
  const [open, setOpen] = useState(false);
  const [index, setIndex] = useState(0);
  const closeRef = useRef<HTMLButtonElement>(null);
  const steps = stepsFor(lang, isAutarquia);
  const step = steps[Math.min(index, steps.length - 1)];

  const dismiss = useCallback(() => {
    try { localStorage.setItem(TOUR_STORAGE_KEY, "done"); } catch {}
    setOpen(false);
  }, []);

  useEffect(() => {
    if (!ready) return;
    try {
      // Primeira entrada: abrir o guia (estado inicial vindo de fora do React)
      // eslint-disable-next-line react-hooks/set-state-in-effect
      if (!localStorage.getItem(TOUR_STORAGE_KEY)) { setIndex(0); setOpen(true); }
    } catch {}
  }, [ready]);

  useEffect(() => {
    const onOpen = () => { setIndex(0); setOpen(true); };
    window.addEventListener(TOUR_OPEN_EVENT, onOpen);
    return () => window.removeEventListener(TOUR_OPEN_EVENT, onOpen);
  }, []);

  useEffect(() => {
    if (!open) return;
    closeRef.current?.focus();
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") dismiss(); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, dismiss]);

  if (!open) return null;
  const last = index >= steps.length - 1;

  return (
    <div className="fixed inset-0 z-[100] flex items-end sm:items-center justify-center bg-slate-900/50 p-4" role="presentation" onClick={dismiss}>
      <div
        role="dialog" aria-modal="true" aria-labelledby="partner-tour-title"
        className="w-full max-w-md overflow-hidden rounded-2xl bg-white shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="relative h-32">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={PORTAL_PHOTOS.campo} alt="" aria-hidden="true" loading="lazy" className="absolute inset-0 h-full w-full object-cover" />
          <div aria-hidden="true" className="absolute inset-0 bg-gradient-to-t from-slate-900/45 to-transparent" />
          <span className="absolute bottom-3 left-6 text-lg font-extrabold tracking-tight text-white">
            Hello<span className="text-amber-400">Camp</span>
          </span>
        </div>
        <BrandBar />
        <div className="p-6">
        <div className="flex items-start justify-between gap-4">
          <span className="text-[11px] font-semibold uppercase tracking-widest text-slate-400">
            {en ? "Guide" : "Guia"} · {index + 1}/{steps.length}
          </span>
          <button ref={closeRef} type="button" onClick={dismiss} aria-label={en ? "Close guide" : "Fechar guia"}
            className="rounded-md px-2 py-1 text-sm text-slate-500 hover:bg-slate-100 focus-visible:outline-2 focus-visible:outline-blue-600"></button>
        </div>
        <h2 id="partner-tour-title" className="mt-2 text-xl font-bold text-slate-900">{step.title}</h2>
        <p className="mt-2 text-sm leading-relaxed text-slate-600">{step.body}</p>

        <div className="mt-5 flex gap-1.5" aria-hidden="true">
          {steps.map((_, i) => (
            <span key={i} className={`h-1.5 flex-1 rounded-full ${i <= index ? ["bg-blue-600", "bg-amber-500", "bg-green-600"][i % 3] : "bg-slate-200"}`} />
          ))}
        </div>

        <div className="mt-6 flex flex-wrap items-center gap-2">
          {index > 0 && (
            <button type="button" onClick={() => setIndex(index - 1)}
              className="rounded-lg border border-slate-300 px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-blue-600">
              {en ? "Back" : "Anterior"}
            </button>
          )}
          {!last ? (
            <button type="button" onClick={() => setIndex(index + 1)}
              className="rounded-lg bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-blue-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600">
              {en ? "Next" : "Seguinte"}
            </button>
          ) : (
            <button type="button" onClick={dismiss}
              className="rounded-lg bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-blue-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600">
              {en ? "Start" : "Começar"}
            </button>
          )}
          <Link href={step.href} onClick={dismiss}
            className="ml-auto text-sm font-semibold text-blue-700 hover:underline focus-visible:outline-2 focus-visible:outline-blue-600">
            {step.cta} →
          </Link>
        </div>
        {!last && (
          <button type="button" onClick={dismiss} className="mt-4 text-xs font-medium text-slate-400 hover:text-slate-600">
            {en ? "Skip guide" : "Saltar guia"}
          </button>
        )}
        </div>
      </div>
    </div>
  );
}
