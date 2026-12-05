export function slugifyTexto(texto?: string | null): string {
  if (!texto) return "";
  return texto
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "") // Remove acentos
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")     // Substitui espaços e símbolos por hífen
    .replace(/^-+|-+$/g, "")         // Remove hífens nas pontas
    .slice(0, 90);
}

export function getCampoSlug(campo: any, lang: string = "pt"): string {
  const isEn = lang === "en";
  if (isEn && campo?.slug_en) return campo.slug_en;
  if (!isEn && campo?.slug) return campo.slug;
  if (campo?.slug) return campo.slug;

  const nomeBase = isEn && campo?.nome_en ? campo.nome_en : campo?.nome;
  const gerado = slugifyTexto(nomeBase);
  return gerado || String(campo?.id || "");
}

export function getCampoUrl(campo: any, lang: string = "pt"): string {
  return `/${lang}/campo/${getCampoSlug(campo, lang)}`;
}