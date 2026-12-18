import type { Metadata } from "next";

/**
 * Helpers de metadados SEO da HelloCamp.
 *
 * Garantias:
 * - `buildTitle` devolve sempre <= 60 caracteres, já incluindo o sufixo
 *   " | HelloCamp" (sem duplicar a marca se ela já vier no texto).
 * - `buildDescription` devolve sempre <= 160 caracteres.
 * - `alternates` produz canonical próprio + hreflang pt-PT / en-US /
 *   x-default (x-default aponta para a versão PT).
 *
 * Como os layouts definem `title.template: "%s | HelloCamp"`, os títulos
 * construídos aqui devem ser usados com `title: { absolute: ... }`
 * (o `buildMetadata` abaixo já faz isso), senão o Next acrescenta o
 * sufixo uma segunda vez.
 */

export const SITE_URL = "https://www.hellocamp.pt";
export const TITLE_MAX = 60;
export const DESCRIPTION_MAX = 160;
export const TITLE_SUFFIX = " | HelloCamp";
export const DEFAULT_OG_IMAGE = `${SITE_URL}/og-image.jpg`;

export type SeoLang = "pt" | "en";

export function normalizeLang(lang: string | null | undefined): SeoLang {
  return lang === "en" ? "en" : "pt";
}

/** Remove HTML/markdown simples, descodifica entidades básicas e normaliza espaços. */
export function cleanText(
  texto: string | null | undefined
): string {
  if (!texto) return "";
  return texto
    .replace(/<[^>]*>/g, " ")
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&quot;/gi, '"')
    .replace(/&#0?39;|&apos;/gi, "'")
    .replace(/\*\*/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

/**
 * Trunca por palavra (nunca a meio de uma palavra, salvo se a primeira
 * palavra já exceder o limite), removendo pontuação/separadores finais
 * e acrescentando "…" apenas quando houve corte. Resultado <= max.
 */
export function truncate(
  texto: string | null | undefined,
  max: number
): string {
  const limpo = cleanText(texto);
  if (max <= 0) return "";
  if (limpo.length <= max) return limpo;
  if (max === 1) return "…";

  const limite = max - 1; // espaço para o "…"
  let corte = limpo.slice(0, limite);
  const ultimoEspaco = corte.lastIndexOf(" ");
  if (ultimoEspaco > 0) corte = corte.slice(0, ultimoEspaco);
  corte = corte
    .replace(/[\uD800-\uDBFF]$/, "") // não partir pares surrogate (emoji)
    .replace(/[\s|·•\-–—,;:.(]+$/u, "")
    .trimEnd();
  if (!corte) corte = limpo.slice(0, limite).trimEnd();
  return `${corte}…`;
}

/**
 * Título final <= 60 caracteres já com " | HelloCamp".
 * Remove segmentos "HelloCamp" que já existam no texto (prefixo ou
 * sufixo) para nunca duplicar a marca.
 */
export function buildTitle(
  texto: string | null | undefined,
  options?: { max?: number; suffix?: boolean }
): string {
  const max = options?.max ?? TITLE_MAX;
  const comSufixo = options?.suffix ?? true;

  const segmentos = cleanText(texto)
    .split("|")
    .map((s) => s.trim())
    .filter((s) => s && s.toLowerCase() !== "hellocamp");
  let base = segmentos.join(" | ");
  // "HelloCamp — X" / "HelloCamp - X" no início também é marca duplicada.
  base = base.replace(/^hellocamp\s*[—–-]\s*/i, "").trim();
  base = base.replace(/\s*[—–-]\s*hellocamp$/i, "").trim();

  if (!base) return "HelloCamp";
  if (!comSufixo) return truncate(base, max);
  if (base.length + TITLE_SUFFIX.length <= max) return `${base}${TITLE_SUFFIX}`;
  return `${truncate(base, max - TITLE_SUFFIX.length)}${TITLE_SUFFIX}`;
}

/** Descrição final <= 160 caracteres, truncada por palavra. */
export function buildDescription(
  texto: string | null | undefined,
  fallback?: string,
  max: number = DESCRIPTION_MAX
): string {
  const limpo = cleanText(texto);
  return truncate(limpo || cleanText(fallback), max);
}

function normalizePath(path: string): string {
  const semQuery = (path || "").split(/[?#]/)[0];
  const comBarra = semQuery.startsWith("/") ? semQuery : `/${semQuery}`;
  const segmentos = comBarra
    .split("/")
    .filter(Boolean)
    .map((segmento) => {
      try {
        return encodeURIComponent(decodeURIComponent(segmento));
      } catch {
        return encodeURIComponent(segmento);
      }
    });
  return segmentos.length ? `/${segmentos.join("/")}` : "";
}

/** URL absoluta de uma rota: localizedUrl("pt", "/blog") -> .../pt/blog */
export function localizedUrl(lang: string, path: string): string {
  return `${SITE_URL}/${normalizeLang(lang)}${normalizePath(path)}`;
}

/**
 * Canonical + hreflang para uma rota com par PT/EN.
 * `ptPath`/`enPath` são caminhos SEM prefixo de idioma (ex.: "/blog",
 * "/campo/o-meu-campo"); se `enPath` for omitido usa o mesmo caminho.
 * Para a homepage usar "" (ou "/").
 */
export function alternates(
  lang: string,
  ptPath: string,
  enPath: string = ptPath
): NonNullable<Metadata["alternates"]> {
  const pt = localizedUrl("pt", ptPath);
  const en = localizedUrl("en", enPath);
  return {
    canonical: normalizeLang(lang) === "en" ? en : pt,
    languages: {
      "pt-PT": pt,
      "en-US": en,
      "x-default": pt,
    },
  };
}

export interface BuildMetadataOptions {
  lang: string;
  /** Título sem sufixo (o sufixo é acrescentado/truncado aqui). */
  title: string;
  description?: string;
  descriptionFallback?: string;
  /** Caminho PT sem prefixo de idioma (ex.: "/sobre"; "" = homepage). */
  path: string;
  /** Caminho EN se o slug diferir do PT. */
  pathEn?: string;
  /** false -> robots noindex e sem canonical/hreflang. */
  indexable?: boolean;
  /** robots follow (por defeito true, mesmo em páginas noindex). */
  follow?: boolean;
  keywords?: string[];
  ogType?: "website" | "article" | "profile";
  ogImage?: string;
  ogImageAlt?: string;
  ogImageWidth?: number;
  ogImageHeight?: number;
  publishedTime?: string;
}

/**
 * Metadata completa e coerente (title absoluto <=60, description <=160,
 * canonical/hreflang próprios, OG/Twitter com os mesmos textos curtos).
 */
export function buildMetadata(options: BuildMetadataOptions): Metadata {
  const lang = normalizeLang(options.lang);
  const isEn = lang === "en";
  const title = buildTitle(options.title);
  const description = buildDescription(
    options.description,
    options.descriptionFallback ??
      (isEn
        ? "Find and book holiday camps for children and teens in Portugal and abroad on HelloCamp."
        : "Descubra e reserve campos de férias para crianças e jovens em Portugal e no estrangeiro na HelloCamp.")
  );
  const indexable = options.indexable ?? true;
  const url = localizedUrl(lang, isEn ? options.pathEn ?? options.path : options.path);
  const image = options.ogImage || DEFAULT_OG_IMAGE;

  return {
    title: { absolute: title },
    description,
    ...(options.keywords?.length ? { keywords: options.keywords } : {}),
    ...(indexable
      ? { alternates: alternates(lang, options.path, options.pathEn ?? options.path) }
      : {
          // Anula canonical/hreflang herdados dos layouts (ex.: homepage):
          // uma página noindex não deve apontar canonical para outra rota.
          alternates: {
            canonical: null,
            languages: { "pt-PT": null, "en-US": null, "x-default": null },
          },
        }),
    openGraph: {
      title,
      description,
      url,
      siteName: "HelloCamp",
      type: options.ogType ?? "website",
      locale: isEn ? "en_US" : "pt_PT",
      alternateLocale: isEn ? ["pt_PT"] : ["en_US"],
      ...(options.publishedTime ? { publishedTime: options.publishedTime } : {}),
      images: [
        {
          url: image,
          width: options.ogImageWidth ?? 1200,
          height: options.ogImageHeight ?? 630,
          alt: options.ogImageAlt || title,
        },
      ],
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
      images: [image],
    },
    robots: {
      index: indexable,
      follow: options.follow ?? true,
      ...(indexable
        ? {
            googleBot: {
              index: true,
              follow: true,
              "max-image-preview": "large" as const,
              "max-snippet": -1,
              "max-video-preview": -1,
            },
          }
        : {}),
    },
  };
}
