# SEO — Keywords Fase 3 (HelloCamp)

> Investigação qualitativa feita em 2026-12-18 com `browser.search` (PT e EN).
> **Sem volumes de pesquisa inventados:** não foram usados dados de Keyword Planner/Ahrefs/SEMrush.
> A priorização abaixo resulta da linguagem repetida nas páginas que já rankeiam/aparecem
> (títulos, H2, FAQs, filtros por idade/preço/local) e da intenção óbvia da query.
> Validar depois com Google Search Console (queries reais) + uma ferramenta de volumes,
> antes de criar páginas novas em massa.

## 1. O que a pesquisa mostra (síntese)

1. **Em PT, “campos de férias” é o termo-mãe; “colónias de férias” e “ATL de férias/verão”
   são sinónimos vivos**, sobretudo em organizadores e agregadores. As páginas que aparecem
   misturam os três termos no mesmo texto — a HelloCamp deve fazer o mesmo (título com
   “campos de férias”, corpo com “colónias de férias”/“ATL” como variantes naturais),
   em vez de criar páginas duplicadas por sinónimo.
2. **Quase toda a query transacional traz um modificador**: época (verão/Natal/Páscoa),
   local (Lisboa, Porto, Cascais, Caparica…), idade (ex.: 6–12, 7–14), tema
   (surf, natureza, línguas/inglês, ciência, desporto) ou formato (com dormida/sem dormida,
   dia inteiro/meio-dia, gratuito/municipal). É esse modificador que deve gerar a página.
3. **Preço, idades, datas, horário, refeições, seguro e rácio monitor:crianças** são os
   campos que os resultados expõem de forma consistente (incl. FAQs “quanto custa?”,
   “para que idades?”, “o que está incluído?”). São também os critérios de comparação —
   devem estar no título/description quando couberem e, sobretudo, estruturados na página.
4. **Natal/Páscoa/Carnaval são mercado real, não só verão**: há oferta privada e municipal
   (ciência, artes, culinária, desporto) em blocos curtos de 3–6 dias, muitas vezes
   “sem dormida”. A linguagem muda para “atividades/férias de Natal para crianças”,
   “o que fazer nas férias” e “programas de férias escolares”.
5. **Municipal/gratuito é um cluster próprio**: “campos de férias gratuitos”,
   “programas municipais de férias”, “Missão Férias”, câmara municipal + cidade.
   Intenção transacional forte e concorrência diferente (autarquias, não privados).
   A HelloCamp já tem oferta institucional — merece página e copy próprios.
6. **Em EN, “summer camp(s) in Portugal” e “holiday camp(s)” dividem a procura**:
   “summer camp” domina para verão/residencial/internacional; “holiday camp” aparece
   para day camps e pausas escolares (Christmas/Easter holiday camp), muito usado por
   famílias expatriadas no Reino Unido/UE. Usar os dois: “summer camps” no verão,
   “holiday camps” nas outras épocas e como variante no corpo.
7. **EN traz modificadores de confiança/língua**: “English-speaking”, “bilingual”,
   “ages 6–12”, “near Lisbon/Porto”, “surf camp for kids”, “residential vs day camp”.
   Para pais estrangeiros, a língua dos monitores é um filtro de compra, não um detalhe.
8. **Informacional concentra-se em 4 ansiedades**: escolher/comparar, segurança
   (monitores, seguro, registo/licença), primeira vez/saudades/preparação e
   “quanto custa / o que está incluído”. É exatamente o plano de blog da Fase 3
   (5 rascunhos em `supabase/seed_blog_rascunhos_fase3.sql`).

## 2. Clusters por intenção

### 2.1 Transacional — PT (comprar/inscrever)

| Cluster | Keywords (variantes naturais) | Página-alvo |
|---|---|---|
| Genérico PT | campos de férias Portugal · colónias de férias · campos de férias para crianças · inscrições campos de férias | `/pt` e `/pt/pesquisa` |
| Verão | campos de férias verão · colónias de férias verão 2027 · atividades de verão crianças · ATL verão | `/pt/verao` |
| Natal | campos de férias Natal · atividades crianças férias de Natal · colónias de férias Natal · o que fazer nas férias de Natal com crianças | `/pt/natal` |
| Páscoa/Carnaval | campos de férias Páscoa · atividades férias da Páscoa crianças · campo de férias Carnaval | `/pt/pascoa` (+ Carnaval dentro de `/pt/pesquisa` até haver massa crítica) |
| Local | campos de férias Lisboa · campos de férias Porto · campos de férias Cascais / Oeiras / Braga / Coimbra / Algarve | `/pt/distrito/[nome]` e `/pt/[categoria]/[localizacao]` |
| Tema | campo de férias surf · campo de férias natureza · campo de férias línguas/inglês · campo de férias desporto/futebol · campo de férias ciência/robótica · campo de férias artes/teatro | `/pt/surf`, `/pt/aventura`, `/pt/linguas`, `/pt/desporto`, `/pt/artes` (+ local: `/pt/surf/lisboa`) |
| Formato | campo de férias com dormida · colónia de férias residencial · campo de férias sem dormida / day camp · campo de férias meio-dia · prolongamento de horário | `/pt/pesquisa` com filtros indexáveis só se houver oferta suficiente |
| Idade | campos de férias 4–6 anos · 6–12 anos · adolescentes 13–17 · campo de férias primeira vez | `/pt/pesquisa` + blog (não criar página por idade sem inventário) |
| Preço/grátis | campos de férias baratos · campos de férias gratuitos · programas municipais férias crianças · quanto custa um campo de férias | `/pt/institucional` (municipal/grátis) + blog de comparação |
| Perto de mim | campos de férias perto de mim · atividades crianças perto de mim nas férias | `/pt/mapa` + páginas de distrito |

### 2.2 Transacional — EN

| Cluster | Keywords | Página-alvo |
|---|---|---|
| Genérico EN | summer camps in Portugal · holiday camps Portugal · kids summer camp Portugal | `/en` e `/en/pesquisa` |
| Época | Christmas holiday camp Portugal · Easter holiday camp · summer holiday activities for kids | `/en/natal`, `/en/pascoa`, `/en/verao` |
| Local | summer camps Lisbon · holiday camps Porto · kids camps Cascais / Algarve | `/en/distrito/[nome]`, `/en/[categoria]/[localizacao]` |
| Tema/língua | surf camp for kids Portugal · English-speaking summer camp · bilingual holiday camp · nature camp kids · language camp Portugal | `/en/surf`, `/en/linguas`, `/en/aventura` |
| Formato | residential summer camp Portugal · day camp Lisbon · overnight camp kids | `/en/pesquisa` (filtros) |
| Comparação internacional | summer camp Portugal vs Germany/UK · English camp Europe prices | Blog (artigo e) → `/en/pesquisa` |

### 2.3 Informacional — PT + EN (blog/guia)

| Cluster | Keywords/perguntas | Página-alvo |
|---|---|---|
| Escolher/comparar | como escolher campo de férias · campo de férias vs ATL vs colónia · o que verificar antes de inscrever | Blog (b, c) + `/pt/guia-pais` |
| Segurança | campo de férias seguro · rácio monitores crianças · seguro campo de férias · registo IPDJ campo de férias | Blog (b) + `/pt/seguranca` |
| Primeira vez | preparar criança primeiro campo de férias · saudades campo de férias · o que levar campo de férias · packing list summer camp | Blog (a) |
| Preço | quanto custa campo de férias por semana · o que está incluído no preço · campo de férias com almoço incluído | Blog (c) + páginas de época |
| Épocas | campo de férias verão ou Natal · atividades Páscoa vs verão · férias escolares o que fazer | Blog (d) → `/pt/verao`, `/pt/natal` |
| Internacional | campo de férias no estrangeiro línguas preços · summer camp abroad checklist | Blog (e) |
| EN informacional | how to choose a summer camp · is summer camp safe · first time at camp homesick | Mesmos registos, versão EN |

## 3. Mapeamento keyword → página (regras)

- **1 intenção = 1 URL.** Sinónimos (campo/colónia/ATL; summer/holiday camp) vivem na
  mesma página; não criar `/pt/colonias-de-ferias` a competir com `/pt/verao`.
- **Homepage** fica com o genérico de marca+categoria (“campos de férias em Portugal” /
  “summer & holiday camps in Portugal”) e distribui para épocas/categorias/distritos.
- **Páginas de época** (`verao`, `natal`, `pascoa`) ficam com época+ano quando houver
  oferta datada; atualizar o ano no título só quando o inventário dessa época existir.
- **Categoria e categoria+localização** só indexáveis com inventário real e texto próprio
  (≥ alguns campos ativos); combinações vazias devem ficar fora do sitemap/noindex —
  caso contrário repetem o soft-404 corrigido na Fase 1.
- **Distrito** captura “campos de férias [cidade/distrito]”; categoria+localização captura
  a cauda longa (“surf lisboa”, “linguas porto”). Não duplicar o mesmo H1 nos dois.
- **Blog** captura perguntas; cada artigo aponta para 1 página transacional principal
  (época/pesquisa) + 1–2 artigos relacionados. Nunca o inverso em massa (página de
  listagem cheia de links para blog dilui a intenção de compra).
- **Institucional/municipal** captura “gratuito/municipal/câmara”; ligar a partir de
  época e distrito (“também há programas municipais gratuitos em…”), sem prometer
  vagas que a HelloCamp não controla.

## 4. Titles e descriptions sugeridos

Limites: title ≤ 60 caracteres (já com ` | HelloCamp`, como em `lib/seo.ts`),
description ≤ 160. Contagens entre parênteses.

| Página | Title (≤60) | Description (≤160) |
|---|---|---|
| `/pt` | `Campos de Férias em Portugal \| HelloCamp` (40) | `Compare campos de férias para crianças em Portugal por idade, local, época e preço. Verão, Natal e Páscoa, com e sem dormida.` (125) |
| `/en` | `Summer & Holiday Camps in Portugal \| HelloCamp` (46) | `Compare summer and holiday camps for kids in Portugal by age, place, season and price. Day and residential camps, all year.` (123) |
| `/pt/verao` | `Campos de Férias de Verão \| HelloCamp` (37) | `Campos e colónias de férias de verão para crianças: surf, natureza, línguas e desporto. Compare idades, locais e preços por semana.` (131) |
| `/en/verao` | `Summer Camps in Portugal \| HelloCamp` (36) | `Summer camps in Portugal for kids and teens: surf, nature, languages and sport. Compare ages, locations and weekly prices.` (122) |
| `/pt/natal` | `Campos de Férias de Natal \| HelloCamp` (37) | `Atividades e campos de férias de Natal para crianças em Portugal. Programas curtos, sem dormida, por idade, local e preço.` (122) |
| `/en/natal` | `Christmas Holiday Camps \| HelloCamp` (35) | `Christmas holiday camps and activities for kids in Portugal. Short day programmes by age, location and price.` (109) |
| `/pt/pascoa` | `Campos de Férias da Páscoa \| HelloCamp` (38) | `Campos de férias da Páscoa para crianças: natureza, ciência, artes e desporto. Compare programas, idades e preços.` (114) |
| `/pt/pesquisa` | `Pesquisar Campos de Férias \| HelloCamp` (38) | `Pesquise e compare campos de férias por distrito, idade, categoria, época e preço — privados e programas municipais.` (116) |
| `/en/pesquisa` | `Search Summer & Holiday Camps \| HelloCamp` (41) | `Search and compare camps in Portugal by district, age, category, season and price — private and municipal programmes.` (117) |
| `/pt/surf` | `Campos de Férias de Surf \| HelloCamp` (36) | `Campos de férias de surf para crianças e jovens em Portugal. Aulas, idades, locais e preços por semana, com e sem dormida.` (122) |
| `/pt/linguas` | `Campos de Férias de Línguas \| HelloCamp` (39) | `Campos de férias de línguas e inglês para crianças: imersão, monitores bilingues, idades, locais e preços.` (106) |
| `/pt/institucional` | `Campos Municipais e Gratuitos \| HelloCamp` (41) | `Programas municipais e gratuitos de férias para crianças, por concelho e época. Veja o que existe perto de si.` (110) |
| `/pt/blog` | `Guias para Pais: Campos de Férias \| HelloCamp` (45) | `Guias práticos para pais: como escolher, segurança, preços, primeira vez e diferenças entre épocas e países.` (108) |
| `/en/blog` | `Parent Guides: Summer Camps \| HelloCamp` (39) | `Practical guides for parents: choosing a camp, safety, prices, first time at camp, seasons and countries compared.` (114) |
| Distrito (ex.) | `Campos de Férias em Lisboa \| HelloCamp` (38) | `Campos de férias em Lisboa para crianças e jovens, por idade, tema e preço. Verão, Natal e Páscoa, perto de si.` (111) |
| Cat.+local (ex.) | `Surf em Lisboa para Crianças \| HelloCamp` (40) | `Campos e aulas de surf em Lisboa para crianças: idades, horários, o que está incluído e preços por semana.` (106) |

Notas: trocar Lisboa/Porto/etc. mantendo ≤60; em EN manter “summer camp” no verão e
“holiday camp” fora dele; não pôr ano no title de páginas perenes (ano só em blog/guias
datados e em páginas de época com inventário desse ano).

## 5. Links internos recomendados

Estrutura em pirâmide (cada nível liga ao seguinte e volta ao anterior com âncora descritiva):

1. **Homepage →** `/pt/verao`, `/pt/natal`, `/pt/pascoa`, categorias principais
   (surf, aventura/natureza, línguas, desporto, artes), distritos com mais oferta,
   `/pt/institucional`, `/pt/blog`, `/pt/guia-pais`. Âncoras = keyword do destino
   (“campos de férias de verão”, não “clique aqui”).
2. **Época →** categorias dessa época, distritos com oferta nessa época, 1 artigo de blog
   da época (ex.: Natal → artigo d), institucional da época. E época → época
   (“também na Páscoa”) só no fim da página.
3. **Categoria →** categoria+localização com inventário, época relevante, blog do tema.
   **Categoria+localização →** distrito, categoria-mãe, campos individuais, pesquisa filtrada.
4. **Distrito →** categorias no distrito, época, institucional do concelho/distrito, mapa.
5. **Campo individual →** categoria, distrito, época, 2–3 campos semelhantes
   (mesma categoria/distrito), artigo de segurança (b) quando fizer sentido.
6. **Blog →** 1 transacional principal + artigos relacionados:
   - (a) primeira vez → `/pt/pesquisa`, (b);
   - (b) segurança/checklist → `/pt/seguranca`, `/pt/pesquisa`, (c);
   - (c) procurar/comparar → `/pt/pesquisa`, `/pt/verao`, `/pt/institucional`;
   - (d) verão vs inverno → `/pt/verao`, `/pt/natal`, `/pt/pascoa`;
   - (e) PT vs DE/UK → `/en/pesquisa`, `/pt/pesquisa`, (c).
   (Equivalentes `/en/...` na versão EN — já incluídos nos rascunhos SQL.)
7. **Guia de pais / segurança →** blog (a–c) e pesquisa; são páginas de confiança que
   devem receber links do footer e dos artigos, não competir com eles nas mesmas queries.
8. Evitar: links sitewide para páginas de categoria+localização vazias; âncoras idênticas
   em excesso; ligar blog→blog em cadeia sem passar por uma página transacional.

## 6. Próximos passos (fora desta tarefa)

- Ligar Search Console e rever queries reais ao fim de 4–6 semanas; só depois decidir
  páginas novas (idade, formato, Carnaval) com base em procura + inventário.
- FAQ estruturada (preço/idades/incluído/seguro) nas páginas de época/categoria,
  reutilizando as perguntas que os resultados já expõem.
- Rever os 5 rascunhos de blog, adicionar imagem de capa e publicar um a um
  (não os 5 no mesmo dia), ligando cada um a partir da página de época/categoria afim.

## Fontes consultadas (amostra, 2026-12-18)

- Guia PT de verão com idades/datas/atividades e aviso de esgotamento rápido:
  https://maesasclaras.pt/vida-familia/campos-de-ferias-verao-2026/
- Campo vs colónia vs ATL (sinónimos e critérios de escolha):
  https://blog.science4you.pt/experienciascientificascience4you/campos-de-ferias-colonias-de-ferias-e-atl-de-verao-como-escolher-a-melhor-opcao-para-as-ferias-escolares/
- Natal municipal/privado, horários alargados e preços acessíveis:
  https://www.escolavirtual.pt/Blogue/Artigos/ferias-de-natal-um-roteiro-para-sair-de-casa.htm
  e https://www.pavconhecimento.pt/educativo/familias/ferias-com-ciencia
- Surf/natureza: idades, rácio de instrutores, seguro, línguas dos monitores:
  https://pumpkin.pt/eventos/campo-de-ferias-surf-cascais/ ·
  https://coloniasdeferias.pt/atividade-ferias/colonia-de-ferias-gaia/
- EN em Portugal (day vs residential, bilingual, preços/semana):
  https://en.coloniasdeferias.pt/holiday-activity/setubal-wilderness-camp-holiday-camp/ ·
  https://primeschool.pt/summer-camp-2026 ·
  https://www.urbanpark.pt/en/campo-ferias.html
- Escolher/segurança (checklists de pais, rácios, seguro, contrato):
  https://summercampsspain.com/blog/how-to-choose-a-summer-camp/ ·
  https://gamma-travel.com/how-to-choose-a-summer-camp-abroad
- Primeira vez/preparação/saudades:
  http://kineticfam.com/blog/summer-camp-first-day-prep-guide/
- DE/UK (línguas, idades, preços de referência de programas residenciais):
  https://www.letsgonative.com/camps ·
  https://www.campadventure.de/en/destinations/germany-lauenburgische-seen ·
  https://interactioncamps.org/en/interaction-germany/
