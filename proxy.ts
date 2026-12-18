import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";

const locales = ["pt", "en"];
const defaultLocale = "pt";

// Ficheiros servidos na raiz, sem prefixo de idioma: nunca redirecionar
// (robots.txt/sitemap.xml são gerados por app/robots.ts e app/sitemap.ts;
// og-image.jpg vive em public/).
const ROOT_FILES = new Set(["/robots.txt", "/sitemap.xml", "/og-image.jpg"]);

export default function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;

  // 1. REGRA DE OURO: Ignorar imediatamente todas as rotas de API
  // (Stripe, Mailgun, etc.), assets do Next e ficheiros estáticos.
  if (
    pathname.startsWith("/api") ||
    pathname.startsWith("/_next") ||
    ROOT_FILES.has(pathname) ||
    /\.(?:txt|xml)$/i.test(pathname)
  ) {
    return NextResponse.next();
  }

  // 2. Verifica se o URL já tem um idioma (ex: /pt/pesquisa ou /en/sobre)
  const pathnameHasLocale = locales.some(
    (locale) => pathname.startsWith(`/${locale}/`) || pathname === `/${locale}`
  );

  if (pathnameHasLocale) {
    // Expõe o pathname ao root layout (app/layout.tsx) para definir
    // <html lang="pt|en">, já que o layout raiz não recebe params [lang].
    const requestHeaders = new Headers(request.headers);
    requestHeaders.set("x-pathname", pathname);
    return NextResponse.next({ request: { headers: requestHeaders } });
  }

  // 3. Se não tiver (ex: /pesquisa), redireciona permanentemente (308)
  // para o idioma padrão (/pt/pesquisa). 308 preserva método e é o
  // equivalente permanente do 307 que o Next usa por omissão.
  const url = request.nextUrl.clone();
  url.pathname =
    pathname === "/" ? `/${defaultLocale}` : `/${defaultLocale}${pathname}`;
  return NextResponse.redirect(url, 308);
}

// Exclui API, assets do Next e ficheiros estáticos (incl. .txt/.xml, para
// robots.txt e sitemap.xml nunca passarem pelo redirect de locale).
export const config = {
  matcher: [
    '/((?!api|_next|robots\\.txt|sitemap\\.xml|og-image\\.jpg|[^?]*\\.(?:html?|css|js(?!on)|jpe?g|webp|png|gif|svg|ttf|woff2?|ico|csv|docx?|xlsx?|zip|webmanifest|txt|xml)).*)',
  ],
};
