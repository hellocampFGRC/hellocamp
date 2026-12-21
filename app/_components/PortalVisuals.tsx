import React from "react";
import Link from "next/link";

/**
 * Identidade visual dos portais (parceiro, pais, monitores, superadmin).
 *
 * Regra: base limpa e profissional (branco/slate), cor da marca só como
 * acento com critério — barra de marca, eyebrow, topo dos cartões, chips de
 * ícone e CTA principal — e fotografia real nos cabeçalhos de dashboard e
 * nos estados vazios. Sem emojis, sem fundos coloridos a ocupar o ecrã.
 *
 * As fotos são as mesmas já usadas no site público (Unsplash), para não
 * introduzir imagens novas sem verificação.
 */
export const PORTAL_PHOTOS = {
  /** Crianças em atividades ao ar livre (hero da homepage). */
  campo: "https://images.unsplash.com/photo-1596464716127-f2a82984de30?auto=format&fit=crop&q=80&w=1200",
  /** Grupo de crianças (capas institucionais/blog). */
  grupo: "https://images.unsplash.com/photo-1540479859555-17af45c78602?auto=format&fit=crop&q=80&w=1200",
  /** Capa do artigo B2B de crescimento de campos. */
  parceiro: "https://images.unsplash.com/photo-1526676037777-05a232554f77?auto=format&fit=crop&q=80&w=1200",
  /** Capa do artigo de recrutamento de monitores. */
  monitores: "https://images.unsplash.com/photo-1517486808906-6ca8b3f04846?auto=format&fit=crop&q=80&w=1200",
  /** Praia (Setúbal/Caparica na homepage). */
  praia: "https://images.unsplash.com/photo-1507525428034-b723cf961d3e?auto=format&fit=crop&q=80&w=1200",
  /** Aprendizagem (categoria Online na homepage). */
  aprendizagem: "https://images.unsplash.com/photo-1503676260728-1c00da094a0b?auto=format&fit=crop&q=80&w=1200",
} as const;

export type PortalAccent = "blue" | "amber" | "green" | "coral";

/** Classes literais por acento (Tailwind precisa de as ver no código). */
export const ACCENT: Record<
  PortalAccent,
  { eyebrow: string; chip: string; topBorder: string; cta: string; bar: string }
> = {
  blue: {
    eyebrow: "bg-blue-50 text-blue-800 border-blue-200",
    chip: "bg-blue-50 text-blue-700",
    topBorder: "border-t-4 border-t-blue-600",
    cta: "bg-blue-600 text-white hover:bg-blue-700",
    bar: "bg-blue-600",
  },
  amber: {
    eyebrow: "bg-amber-50 text-amber-800 border-amber-200",
    chip: "bg-amber-50 text-amber-700",
    topBorder: "border-t-4 border-t-amber-500",
    cta: "bg-amber-400 text-slate-900 hover:bg-amber-500",
    bar: "bg-amber-500",
  },
  green: {
    eyebrow: "bg-green-50 text-green-800 border-green-200",
    chip: "bg-green-50 text-green-700",
    topBorder: "border-t-4 border-t-green-600",
    cta: "bg-green-600 text-white hover:bg-green-700",
    bar: "bg-green-600",
  },
  coral: {
    eyebrow: "bg-rose-50 text-rose-800 border-rose-200",
    chip: "bg-rose-50 text-rose-700",
    topBorder: "border-t-4 border-t-rose-500",
    cta: "bg-rose-500 text-white hover:bg-rose-600",
    bar: "bg-rose-500",
  },
};

/** Fio de marca azul/âmbar/verde — o único elemento multicolor das shells. */
export function BrandBar({ className = "" }: { className?: string }) {
  return (
    <div
      aria-hidden="true"
      className={`h-1 bg-gradient-to-r from-blue-600 via-amber-500 to-green-600 ${className}`}
    />
  );
}

/**
 * Cabeçalho de dashboard: texto à esquerda, fotografia real à direita
 * (em mobile a foto passa para baixo, em faixa baixa). `compact` para o
 * superadmin, onde a foto é apenas um apontamento lateral.
 */
export function PortalHero({
  eyebrow,
  title,
  subtitle,
  photo,
  accent = "blue",
  compact = false,
  children,
}: {
  eyebrow?: string;
  title: React.ReactNode;
  subtitle?: React.ReactNode;
  photo: string;
  accent?: PortalAccent;
  compact?: boolean;
  children?: React.ReactNode;
}) {
  const a = ACCENT[accent];
  return (
    <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
      <BrandBar />
      <div className={`grid md:grid-cols-[1fr_300px] ${compact ? "md:grid-cols-[1fr_220px]" : ""}`}>
        <div className={compact ? "p-5 md:p-6" : "p-6 md:p-8"}>
          {eyebrow && (
            <span
              className={`mb-3 inline-block rounded-full border px-3 py-1 text-[11px] font-bold uppercase tracking-widest ${a.eyebrow}`}
            >
              {eyebrow}
            </span>
          )}
          <h1
            className={`m-0 font-black tracking-tight text-slate-900 ${
              compact ? "text-2xl" : "text-2xl md:text-4xl"
            }`}
          >
            {title}
          </h1>
          {subtitle && (
            <p className="mb-0 mt-2 max-w-xl text-sm font-medium leading-relaxed text-slate-500">
              {subtitle}
            </p>
          )}
          {children && <div className="mt-5 flex flex-wrap gap-3">{children}</div>}
        </div>
        <div className={`relative ${compact ? "h-28 md:h-auto" : "h-40 md:h-auto"}`}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={photo}
            alt=""
            aria-hidden="true"
            loading="lazy"
            className="absolute inset-0 h-full w-full object-cover"
          />
          <div
            aria-hidden="true"
            className="absolute inset-0 bg-gradient-to-t from-slate-900/25 to-transparent md:bg-gradient-to-r md:from-white/30 md:to-transparent"
          />
        </div>
      </div>
    </section>
  );
}

/**
 * Estado vazio com fotografia real à esquerda (faixa em mobile) e uma única
 * ação clara. Substitui as caixas cinzentas tracejadas com ícone solto.
 */
export function PortalEmptyState({
  title,
  text,
  photo,
  accent = "blue",
  ctaHref,
  ctaLabel,
  children,
}: {
  title: React.ReactNode;
  text: React.ReactNode;
  photo: string;
  accent?: PortalAccent;
  ctaHref?: string;
  ctaLabel?: string;
  children?: React.ReactNode;
}) {
  const a = ACCENT[accent];
  return (
    <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
      <div className="grid sm:grid-cols-[240px_1fr]">
        <div className="relative h-36 sm:h-auto sm:min-h-[220px]">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={photo}
            alt=""
            aria-hidden="true"
            loading="lazy"
            className="absolute inset-0 h-full w-full object-cover"
          />
          <div
            aria-hidden="true"
            className="absolute inset-0 bg-gradient-to-t from-slate-900/25 to-transparent sm:bg-gradient-to-r sm:from-transparent sm:to-white/20"
          />
        </div>
        <div className="flex flex-col items-start justify-center p-6 md:p-8">
          <span aria-hidden="true" className={`mb-4 h-1.5 w-10 rounded-full ${a.bar}`} />
          <h2 className="m-0 text-lg font-bold text-slate-900">{title}</h2>
          <p className="mb-0 mt-1.5 max-w-md text-sm leading-relaxed text-slate-500">{text}</p>
          {ctaHref && ctaLabel && (
            <Link
              href={ctaHref}
              className={`mt-5 inline-flex items-center gap-2 rounded-lg px-5 py-2.5 text-sm font-semibold no-underline transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 ${a.cta}`}
            >
              {ctaLabel}
            </Link>
          )}
          {children}
        </div>
      </div>
    </div>
  );
}
