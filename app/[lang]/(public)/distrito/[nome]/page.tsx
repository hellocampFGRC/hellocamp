import { Metadata } from "next";
import { supabase } from "@/lib/supabase";
import Link from "next/link";
import { ordenarCampos, rotuloCategoria } from "@/lib/campos";
import { ordenarComDestaque } from "@/lib/campoFlexivel";
import BotaoFavorito from "../../components/BotaoFavorito";
import { precoDoCampo, textoIdades, isCampoSoAdultos } from "@/lib/preco";
import PrecoPromo from "../../components/PrecoPromo";
import { getCampoUrl } from "@/lib/campoSlug";
import { unstable_cache } from "next/cache";
import { buildMetadata } from "@/lib/seo";
import { Tent } from "lucide-react";
import { camposReais, slugifySeo, MIN_CAMPOS_INDEXAVEL } from "@/lib/seoProgramatico";

export const dynamic = 'force-dynamic';

const IMAGENS_DISTRITOS: Record<string, string> = {
  "Lisboa": "https://images.unsplash.com/photo-1585208798174-6cedd86e019a?auto=format&fit=crop&q=80&w=1200",
  "Porto": "https://images.unsplash.com/photo-1555881400-74d7acaacd8b?auto=format&fit=crop&q=80&w=1200",
  "Faro": "https://images.unsplash.com/photo-1533556019545-21d7b322a46c?auto=format&fit=crop&q=80&w=1200",
  "Braga": "https://images.unsplash.com/photo-1563806229-37330eb02d33?auto=format&fit=crop&q=80&w=1200",
  "Setúbal": "https://images.unsplash.com/photo-1590500139707-1b0dff17be6c?auto=format&fit=crop&q=80&w=1200",
  "Aveiro": "https://images.unsplash.com/photo-1627392683050-8b63e9f4eb8d?auto=format&fit=crop&q=80&w=1200",
  "Coimbra": "https://images.unsplash.com/photo-1562947230-0eb5343d9229?auto=format&fit=crop&q=80&w=1200",
  "Leiria": "https://images.unsplash.com/photo-1551221156-f56f2f9c572a?auto=format&fit=crop&q=80&w=1200",
};

const IMAGEM_GENERICA = "https://images.unsplash.com/photo-1596464716127-f2a82984de30?auto=format&fit=crop&q=80&w=1200";

const getDistritoCache = unstable_cache(
  async (nomeLimpo: string) => {
    // Aceita nome ("Lisboa", "Castelo Branco") e slug canónico
    // minúsculo ("lisboa", "castelo-branco", "evora" sem acento):
    // compara por slug em JS, o ilike do Postgres é sensível a acentos.
    const { data } = await supabase.from('distritos').select('*');
    const alvo = slugifySeo(nomeLimpo);
    return (
      (data || []).find(
        (d: { nome?: string; nome_en?: string }) => slugifySeo(d.nome) === alvo || slugifySeo(d.nome_en) === alvo
      ) || null
    );
  },
  ['cache-distrito-detalhe'],
  { revalidate: 86400 } // 24h
);

const getCamposNoDistritoCache = unstable_cache(
  async (nomeLimpo: string) => {
    const { data } = await supabase
      .from('campos')
      .select('*')
      .eq('ativo', true)
      .or(`Distrito.ilike.%${nomeLimpo}%,local.ilike.%${nomeLimpo}%`)
      .order('id', { ascending: false });
    return data || [];
  },
  ['cache-campos-distrito'],
  { revalidate: 86400 } // 24h
);

export async function generateMetadata({
  params,
}: {
  params: Promise<{ lang: string; nome: string }>;
}): Promise<Metadata> {
  const { lang, nome } = await params;
  const isEn = lang === "en";
  const nomeLimpo = decodeURIComponent(nome).replace(/[%_]/g, "");

  const distrito = await getDistritoCache(nomeLimpo);

  if (!distrito) {
    return buildMetadata({
      lang,
      path: `/distrito/${slugifySeo(nomeLimpo)}`,
      title: isEn ? "District Not Found" : "Distrito não encontrado",
      indexable: false,
      follow: false,
    });
  }

  const nomeDistrito = isEn
    ? distrito.nome_en || distrito.nome
    : distrito.nome;
  // Só indexa com oferta real suficiente no distrito (mesma regra do
  // sitemap); abaixo disso é guia fino e fica noindex.
  const camposDistrito = await getCamposNoDistritoCache(distrito.nome);
  const indexable =
    camposReais(camposDistrito, "campos-de-ferias", slugifySeo(distrito.nome))
      .length >= MIN_CAMPOS_INDEXAVEL;
  // seo_titulo/seo_descricao da BD podem ser longos ou já trazer a marca:
  // buildMetadata trunca para <=60/<=160 e remove "HelloCamp" duplicado.
  return buildMetadata({
    lang,
    // Canonical minúsculo com slug, igual nas duas línguas: é a única
    // URL da intenção "campos neste distrito" (campos-de-ferias/<distrito>
    // canonicaliza para aqui).
    path: `/distrito/${slugifySeo(distrito.nome)}`,
    indexable,
    title:
      (isEn ? distrito.seo_titulo_en : distrito.seo_titulo) ||
      (isEn
        ? `Summer Camps in ${nomeDistrito}`
        : `Campos de Férias em ${nomeDistrito}`),
    description: isEn ? distrito.seo_descricao_en : distrito.seo_descricao,
    descriptionFallback: isEn
      ? `Compare and book holiday camps in ${nomeDistrito}: prices, ages, dates and programs for children and teens on HelloCamp.`
      : `Compare e reserve campos de férias em ${nomeDistrito}: preços, idades, datas e programas para crianças e jovens na HelloCamp.`,
    ogImage:
      distrito.imagem_capa || IMAGENS_DISTRITOS[distrito.nome] || IMAGEM_GENERICA,
  });
}

export default async function PaginaDoDistrito({
  params
}: {
  params: Promise<{ lang: string; nome: string }>
}) {
  const { lang, nome } = await params;
  const isEn = lang === 'en';

  const nomeLimpo = decodeURIComponent(nome).replace(/[%_]/g, '');

  const distrito = await getDistritoCache(nomeLimpo);
  const camposNoDistrito = (
    distrito ? await getCamposNoDistritoCache(distrito.nome) : []
  ).filter((c: any) => !isCampoSoAdultos(c));

  if (!distrito) {
    return (
      <div className="flex flex-col items-center justify-center min-h-screen bg-slate-50 text-center font-sans px-4">
        <div className="w-20 h-20 bg-white rounded-full flex items-center justify-center text-4xl shadow-sm border border-slate-200 mb-6"></div>
        <h1 className="text-3xl font-black text-slate-900 tracking-tight">
          {isEn ? 'District not found' : 'Não foi possível encontrar este distrito'}
        </h1>
        <Link href={`/${lang}`} className="mt-6 bg-[#0E3A68] text-white font-bold px-6 py-3 rounded-xl hover:bg-[#0b2b4d] transition-colors shadow-md">
          &larr; {isEn ? 'Back to home' : 'Voltar à página inicial'}
        </Link>
      </div>
    );
  }

  const nomeDistrito = isEn && distrito.nome_en ? distrito.nome_en : distrito.nome;

  const descDistritoLonga = isEn
    ? (distrito.seo_descricao_en || distrito.descricao_curta_en || `Explore the best summer camps and holiday programs in ${nomeDistrito}.`)
    : (distrito.seo_descricao || distrito.descricao_curta || `Explore os melhores campos de férias e programas extracurriculares em ${nomeDistrito}.`);

  const imagemCapaFinal = distrito.imagem_capa && distrito.imagem_capa.trim() !== ""
    ? distrito.imagem_capa
    : (IMAGENS_DISTRITOS[distrito.nome] || IMAGEM_GENERICA);

  const baseUrl = "https://www.hellocamp.pt";
  const breadcrumbSchema = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    "itemListElement": [
      { "@type": "ListItem", "position": 1, "name": isEn ? "Home" : "Início", "item": `${baseUrl}/${lang}` },
      { "@type": "ListItem", "position": 2, "name": "Portugal", "item": `${baseUrl}/${lang}/pesquisa/pais/portugal` },
      { "@type": "ListItem", "position": 3, "name": nomeDistrito, "item": `${baseUrl}/${lang}/distrito/${encodeURIComponent(nomeLimpo)}` }
    ]
  };

  return (
    <main className="min-h-screen bg-slate-50 text-slate-900 font-sans pb-20">

      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumbSchema) }} />

      {/* HEADER HERO DO DISTRITO */}
      <section className="bg-white border-b border-slate-200 pt-10 pb-12 px-4 md:px-6 shadow-sm relative z-20">
        <div className="max-w-[1100px] mx-auto">

          <nav className="flex items-center gap-2 text-[10px] font-black text-slate-400 mb-6 tracking-widest uppercase">
            <Link href={`/${lang}`} className="hover:text-[#0E3A68] transition-colors">{isEn ? 'Home' : 'Início'}</Link>
            <span>/</span>
            <Link href={`/${lang}/pesquisa/pais/portugal`} className="hover:text-[#0E3A68] transition-colors">Portugal</Link>
            <span>/</span>
            <span className="text-slate-900">{nomeDistrito}</span>
          </nav>

          <div className="flex flex-col md:flex-row gap-8 items-start md:items-center justify-between">
            <div className="max-w-2xl">
              <span className="block text-[10px] font-black text-slate-500 uppercase tracking-widest mb-3 bg-slate-100 w-max px-3 py-1.5 rounded-lg border border-slate-200">
                {isEn ? 'Destination Guide' : 'Guia de Destino'}
              </span>
              <h1 className="text-4xl md:text-5xl font-black text-slate-900 mb-4 tracking-tight capitalize">
                {isEn ? `Camps in ${nomeDistrito}` : `Campos em ${nomeDistrito}`}
              </h1>
              <p className="text-base md:text-lg text-slate-500 leading-relaxed font-medium">
                {descDistritoLonga}
              </p>
            </div>

            <div className="w-full md:w-72 h-48 md:h-72 rounded-[2rem] overflow-hidden flex-shrink-0 shadow-lg relative hidden sm:block bg-slate-200">
              <div
                className="w-full h-full bg-cover bg-center"
                style={{ backgroundImage: `url('${imagemCapaFinal}')` }}
              />
            </div>
          </div>
        </div>
      </section>

      {/* LISTAGEM DE CAMPOS NO DISTRITO */}
      <section className="max-w-[1100px] mx-auto px-4 py-12 md:py-16">
        <div className="mb-8 flex items-center justify-between">
          <div>
            <h2 className="text-2xl md:text-3xl font-black text-slate-900 tracking-tight">
              {isEn ? 'Available Programs' : 'Programas Disponíveis'}
            </h2>
            <p className="mt-2 text-slate-500 text-sm md:text-base font-medium">
              {isEn ? 'Explore the options we selected for' : 'Explore as opções que selecionámos para'}
              <span className="capitalize font-bold text-slate-700"> {nomeDistrito}</span>.
            </p>
          </div>
          <span className="hidden sm:inline-block text-[10px] font-black text-slate-500 uppercase tracking-widest bg-white border border-slate-200 px-4 py-2 rounded-xl shadow-sm">
            {camposNoDistrito.length} {isEn ? 'found' : 'encontrados'}
          </span>
        </div>

        {!camposNoDistrito || camposNoDistrito.length === 0 ? (
          <div className="text-center p-12 bg-white rounded-[2rem] border border-slate-200 shadow-sm max-w-2xl mx-auto flex flex-col items-center gap-4">
             <div className="w-20 h-20 bg-slate-50 rounded-full flex items-center justify-center text-4xl border border-slate-100 mb-2"><Tent className="inline-block h-5 w-5 shrink-0" aria-hidden="true" /></div>
            <p className="text-lg text-slate-500 font-bold">
              {isEn ? 'There are no camps available for this district yet.' : 'Ainda não existem campos disponíveis para este distrito.'}
            </p>
            <Link href={`/${lang}/pesquisa`} className="mt-4 bg-[#0E3A68] text-white font-black uppercase tracking-widest text-[10px] px-6 py-3 rounded-xl hover:bg-[#0b2b4d] transition-colors shadow-lg">
              {isEn ? 'Search all regions' : 'Ver todas as regiões'}
            </Link>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-8">
            {ordenarComDestaque(ordenarCampos(camposNoDistrito)).map((campo: any, index: number) => {
              const campoId = campo.id !== undefined && campo.id !== null ? campo.id : (index + 1);
              const nomeCampo = isEn && campo.nome_en ? campo.nome_en : campo.nome;
              const catCampo = rotuloCategoria(campo, isEn);
              const localCampo = isEn && campo.local_en ? campo.local_en : (campo.Distrito || campo.local);

              const precoInfo = precoDoCampo(campo, isEn);
              const precoVisivel = precoInfo.preco;
              const idadesCampo = textoIdades(campo, isEn);

              const imgUrl = campo.imagem?.startsWith('http') ? campo.imagem : '/og-image.jpg';

              return (
                <div key={campoId} className="group flex flex-col bg-white rounded-[2rem] overflow-hidden border border-slate-200 relative shadow-sm hover:shadow-[0_20px_60px_rgb(0,0,0,0.08)] transition-all duration-300 hover:-translate-y-1">

                  <Link href={getCampoUrl(campo, lang)} className="absolute inset-0 z-10 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[#2563EB] rounded-[2rem]">
                    <span className="sr-only">{isEn ? `View ${nomeCampo}` : `Ver ${nomeCampo}`}</span>
                  </Link>

                  <div className="absolute top-4 right-4 z-20">
                    <BotaoFavorito campoId={campoId} />
                  </div>

                  <div className="relative h-60 w-full overflow-hidden bg-slate-100">
                    <img src={imgUrl} alt={nomeCampo} loading="lazy" className="absolute inset-0 w-full h-full object-cover transition-transform duration-700 group-hover:scale-105" />
                    <div className="absolute top-4 left-4 bg-white/90 backdrop-blur-sm px-3 py-1.5 text-[10px] font-black uppercase tracking-widest text-[#0E3A68] rounded-lg z-0 shadow-sm">
                      {catCampo}
                    </div>
                  </div>

                  <div className="flex flex-col p-6 flex-1 pointer-events-none">
                    <div className="flex items-center gap-1.5 text-[10px] font-black text-slate-400 uppercase tracking-widest mb-3">
                      <svg className="w-3 h-3 text-[#e2a41d]" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3"><path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"></path><circle cx="12" cy="10" r="3"></circle></svg>
                      {localCampo}
                    </div>
                    <h3 className="text-xl font-black text-slate-900 leading-tight mb-2 line-clamp-2">{nomeCampo}</h3>
                    <p className="text-sm text-slate-500 font-medium mb-6">
                      {idadesCampo && <>{isEn ? 'Ages:' : 'Idades:'} <span className="text-slate-900 font-bold">{idadesCampo}</span></>}
                    </p>

                    <div className="mt-auto pt-6 flex items-center justify-between border-t border-slate-100">
                      <div>
                        <p className="text-[10px] font-black uppercase tracking-widest text-slate-400 mb-0.5">{isEn ? 'From' : 'A partir de'}</p>
                        {precoVisivel > 0 ? <PrecoPromo info={precoInfo} isEn={isEn} corPreco="text-[#0E3A68]" /> : <p className="text-2xl font-black text-[#0E3A68] m-0">{isEn ? 'On Request' : 'Sob Consulta'}</p>}
                      </div>
                      <span className="bg-slate-100 text-slate-900 px-5 py-2.5 rounded-xl text-[10px] font-black uppercase tracking-widest transition-colors group-hover:bg-[#0E3A68] group-hover:text-white shadow-sm">
                        {isEn ? 'View Dates' : 'Ver Datas'}
                      </span>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* CROSS-LINKING SEO */}
      <section className="bg-white border-t border-slate-200 py-20 px-4 md:px-6">
         <div className="max-w-[1100px] mx-auto text-center md:text-left">
            <h3 className="text-2xl font-black text-slate-900 mb-8 capitalize">
              {isEn ? `Explore more in ${nomeDistrito}` : `Explore mais em ${nomeDistrito}`}
            </h3>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              <Link href={`/${lang}/pesquisa?distrito=${encodeURIComponent(distrito.nome)}&categoria=desporto`} className="p-6 bg-slate-50 border border-slate-200 rounded-2xl hover:border-slate-900 transition-colors text-base font-black text-slate-800 no-underline flex items-center justify-between group shadow-sm hover:shadow-lg">
                <span className="flex items-center gap-3"> {isEn ? `Sports Camps` : `Campos de Desporto`}</span>
                <span className="text-slate-400 group-hover:text-slate-900 transition-colors">&rarr;</span>
              </Link>
              <Link href={`/${lang}/pesquisa?distrito=${encodeURIComponent(distrito.nome)}&categoria=linguas`} className="p-6 bg-slate-50 border border-slate-200 rounded-2xl hover:border-slate-900 transition-colors text-base font-black text-slate-800 no-underline flex items-center justify-between group shadow-sm hover:shadow-lg">
                <span className="flex items-center gap-3"> {isEn ? `Language Camps` : `Campos de Línguas`}</span>
                <span className="text-slate-400 group-hover:text-slate-900 transition-colors">&rarr;</span>
              </Link>
              <Link href={`/${lang}/pesquisa?distrito=${encodeURIComponent(distrito.nome)}&categoria=aventura`} className="p-6 bg-slate-50 border border-slate-200 rounded-2xl hover:border-slate-900 transition-colors text-base font-black text-slate-800 no-underline flex items-center justify-between group shadow-sm hover:shadow-lg">
                <span className="flex items-center gap-3"> {isEn ? `Adventure Camps` : `Campos de Aventura`}</span>
                <span className="text-slate-400 group-hover:text-slate-900 transition-colors">&rarr;</span>
              </Link>
            </div>
         </div>
      </section>

    </main>
  );
}