import { MetadataRoute } from "next";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      {
        userAgent: "*",
        allow: "/",
        disallow: [
          "/api/",
          "/*?*preview=admin*",
          "/*/dashboard/",
          "/*/admin/",
          "/*/superadmin/",
          "/*/checkout/",
          "/*/assinatura-contrato/",
          "/*/monitores/portal/",
          "/*/favoritos",
          "/*/login",
          "/*/registo",
          "/*/reset-password",
          "/*/atualizar-password",
          "/*/unsubscribe",
        ],
      },
    ],
    sitemap: "https://www.hellocamp.pt/sitemap.xml",
    host: "https://www.hellocamp.pt",
  };
}