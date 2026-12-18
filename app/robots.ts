import { MetadataRoute } from "next";

// Servido em /robots.txt (convenção do App Router: tem de viver em app/).
// Bloqueia áreas privadas/autenticadas e transacionais em PT e EN
// (o * atravessa / nos padrões do robots.txt); o resto é indexável.
export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      {
        userAgent: "*",
        allow: "/",
        disallow: [
          "/api/",
          "/*?*preview=admin*",
          // Áreas privadas / backoffice
          "/*/admin/",
          "/*/superadmin/",
          "/*/cliente/",
          "/*/dashboard",
          "/*/monitores/portal/",
          "/*/favoritos",
          "/*/lista/",
          // Transacional / contratos
          "/*/checkout/",
          "/*/assinatura-contrato/",
          // Autenticação e gestão de conta
          "/*/login",
          "/*/registo",
          "/*/reset-password",
          "/*/recuperar-password",
          "/*/atualizar-password",
          "/*/unsubscribe",
        ],
      },
    ],
    sitemap: "https://www.hellocamp.pt/sitemap.xml",
    host: "https://www.hellocamp.pt",
  };
}
