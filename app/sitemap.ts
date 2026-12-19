import { MetadataRoute } from "next";
import {
  combinacoesIndexaveis,
  distritosIndexaveis,
  hubsIndexaveis,
  paisesIndexaveis,
  slugifySeo,
  TEMPORADAS_SEO,
} from "@/lib/seoProgramatico";

// NOTA: "@/lib/supabase" lança em import se faltarem as envs
// NEXT_PUBLIC_SUPABASE_*, por isso é importado dinamicamente dentro de
// try/catch em sitemap() — sem envs/DB, degrada para as rotas estáticas
// em vez de partir o build.
//
// Regra de inclusão (análise 2026-12-18 §5): só URLs com valor real.
// Combinações categoria×localização, distritos e países só entram com
// >= 2 campos reais dessa categoria/local (lib/seoProgramatico, a mesma
// regra que põe noindex nas páginas sem oferta). Parceiros com UUID no
// URL ficam fora (páginas finas, sem slug) até terem slug próprio.

export const revalidate = 3600; // Atualiza o sitemap automaticamente a cada 1 hora

const BASE_URL = "https://www.hellocamp.pt";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  // Dados dinâmicos são best-effort: sem envs Supabase, com a DB em baixo
  // ou com uma query a falhar, o sitemap sai só com as rotas estáticas +
  // temporadas, em vez de rebentar o build/request.
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  let campos: any[] = [];
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  let iniciativas: any[] = [];
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  let blogPosts: any[] = [];

  try {
    const { supabase } = await import("@/lib/supabase");
    // Timeout curto: sem DB acessível (CI/build), degrada para estáticas
    // em vez de bloquear a geração do sitemap.
    const comTimeout = <T,>(p: PromiseLike<T>) =>
      Promise.race([
        Promise.resolve(p),
        new Promise<never>((_, reject) =>
          setTimeout(() => reject(new Error("sitemap timeout")), 8000)
        ),
      ]);
    const resultados = await Promise.allSettled([
      comTimeout(
        supabase
          .from("campos")
          .select(
            'id, slug, slug_en, nome, nome_en, created_at, categoria, categoria_en, "Distrito", local, local_en, pais, pais_en, idade, idade_min, descricao, pacotes, calendario_funcionamento'
          )
          .eq("ativo", true)
      ),
      comTimeout(
        supabase
          .from("institucional_iniciativas")
          .select("id, slug, distrito, concelho, created_at")
          .eq("is_active", true)
      ),
      comTimeout(
        supabase
          .from("blog_posts")
          .select("slug, created_at")
          .eq("publicado", true)
      ),
    ]);

    const dados = resultados.map((r) =>
      r.status === "fulfilled" && !r.value.error ? r.value.data ?? [] : []
    );
    [campos, iniciativas, blogPosts] = dados;
  } catch {
    // Sem Supabase: mantém arrays vazios e segue para as rotas estáticas.
  }

  const langs = ["pt", "en"] as const;
  const urlMap = new Map<string, MetadataRoute.Sitemap[number]>();

  const addUrl = (entry: MetadataRoute.Sitemap[number]) => {
    if (!urlMap.has(entry.url)) {
      urlMap.set(entry.url, entry);
    }
  };
  const addAmbasLinguas = (
    path: string,
    changeFrequency: MetadataRoute.Sitemap[number]["changeFrequency"],
    priority: number,
    lastModified?: Date
  ) => {
    for (const lang of langs) {
      addUrl({
        url: `${BASE_URL}/${lang}${path}`,
        ...(lastModified ? { lastModified } : {}),
        changeFrequency,
        priority,
      });
    }
  };

  // 1. Páginas estáticas principais + legais + parceiro/destaque.
  // Sem lastModified: não há data real de alteração destas páginas e
  // "agora" em todas é um sinal inútil para o Google.
  const rotasEstaticas = [
    { path: "", freq: "daily" as const, prio: 1.0 },
    { path: "/pesquisa", freq: "daily" as const, prio: 0.95 },
    { path: "/institucional", freq: "daily" as const, prio: 0.9 },
    { path: "/mapa", freq: "weekly" as const, prio: 0.85 },
    { path: "/blog", freq: "weekly" as const, prio: 0.8 },
    { path: "/parceiro", freq: "monthly" as const, prio: 0.8 },
    { path: "/parceiro/destaque", freq: "monthly" as const, prio: 0.8 },
    { path: "/monitores", freq: "weekly" as const, prio: 0.75 },
    { path: "/guia-pais", freq: "monthly" as const, prio: 0.75 },
    { path: "/seguranca", freq: "monthly" as const, prio: 0.75 },
    { path: "/sobre", freq: "monthly" as const, prio: 0.7 },
    { path: "/termos", freq: "yearly" as const, prio: 0.3 },
    { path: "/privacidade", freq: "yearly" as const, prio: 0.3 },
    { path: "/cookies", freq: "yearly" as const, prio: 0.3 },
    { path: "/monitores/termos", freq: "yearly" as const, prio: 0.3 },
  ];
  for (const rota of rotasEstaticas) {
    addAmbasLinguas(rota.path, rota.freq, rota.prio);
  }

  // 2. Temporadas e hubs de categoria com campos reais.
  for (const temp of TEMPORADAS_SEO) {
    addAmbasLinguas(`/${temp}`, "weekly", 0.9);
  }
  for (const hub of hubsIndexaveis(campos)) {
    addAmbasLinguas(`/${hub}`, "weekly", 0.85);
  }

  // 3. Páginas individuais de cada campo ativo (slugs PT/EN).
  for (const campo of campos) {
    const lastMod = campo.created_at ? new Date(campo.created_at) : undefined;
    const slugPt = campo.slug || slugifySeo(campo.nome) || campo.id;
    const slugEn =
      campo.slug_en || slugifySeo(campo.nome_en || campo.nome) || campo.id;
    addUrl({
      url: `${BASE_URL}/pt/campo/${slugPt}`,
      ...(lastMod ? { lastModified: lastMod } : {}),
      changeFrequency: "weekly",
      priority: 0.95,
    });
    addUrl({
      url: `${BASE_URL}/en/campo/${slugEn}`,
      ...(lastMod ? { lastModified: lastMod } : {}),
      changeFrequency: "weekly",
      priority: 0.9,
    });
  }

  // 4. Autarquias: iniciativas ativas + distrito institucional com oferta.
  const distritosInst = new Set<string>();
  for (const item of iniciativas) {
    const slugFinal = item.slug || item.id;
    const lastMod = item.created_at ? new Date(item.created_at) : undefined;
    if (item.distrito) distritosInst.add(slugifySeo(item.distrito));
    addAmbasLinguas(`/institucional/${slugFinal}`, "weekly", 0.85, lastMod);
  }
  for (const distSlug of distritosInst) {
    if (distSlug) {
      addAmbasLinguas(`/institucional/distrito/${distSlug}`, "weekly", 0.8);
    }
  }

  // 5. Blog publicado.
  for (const post of blogPosts) {
    if (!post.slug) continue;
    const lastMod = post.created_at ? new Date(post.created_at) : undefined;
    addAmbasLinguas(`/blog/${post.slug}`, "monthly", 0.7, lastMod);
  }

  // 6. Intenção local/país: uma URL por intenção, slug minúsculo,
  // só com >= 2 campos reais (a página correspondente faz noindex
  // abaixo desse limiar).
  for (const distrito of distritosIndexaveis(campos)) {
    addAmbasLinguas(`/distrito/${distrito}`, "weekly", 0.85);
  }
  for (const pais of paisesIndexaveis(campos)) {
    addAmbasLinguas(`/pesquisa/pais/${pais}`, "weekly", 0.85);
  }

  // 7. Programáticas categoria×localização só com oferta real (>= 2).
  for (const combo of combinacoesIndexaveis(campos)) {
    const lastMod = combo.ultimoCampoEm
      ? new Date(combo.ultimoCampoEm)
      : undefined;
    addAmbasLinguas(
      `/${combo.categoria}/${combo.localizacao}`,
      "weekly",
      combo.categoria === "campos-de-ferias" ? 0.85 : 0.75,
      lastMod
    );
  }

  return Array.from(urlMap.values());
}
