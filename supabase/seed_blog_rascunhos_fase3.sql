-- HelloCamp — Fase 3: rascunhos de blog para pais (PT + EN no mesmo registo)
-- NÃO EXECUTAR sem revisão humana. Todos os registos entram com publicado = false.
-- Coluna de audiência: a coluna real na BD é `destinatario` (confirmado no schema PostgREST);
-- o código do blog foi alinhado para ler destinatario/audiencia.
-- Antes de correr: confirmar que os slugs ainda não existem em blog_posts
-- (este ficheiro não usa ON CONFLICT porque não assume constraint única no slug)
-- e adicionar imagem_url de capa a cada artigo antes de publicar.
-- Links internos: PT /pt/pesquisa, /pt/verao, /pt/natal, /pt/blog;
-- EN /en/pesquisa, /en/verao, /en/natal, /en/blog.


INSERT INTO public.blog_posts (slug, titulo, titulo_en, resumo, resumo_en, conteudo, conteudo_en, categoria, categoria_en, destinatario, publicado)
VALUES (
  'preparar-crianca-primeiro-campo-de-ferias',
  'Como preparar a criança para o primeiro campo de férias',
  'How to prepare your child for their first holiday camp',
  'Primeira vez num campo de férias? Preparação emocional, autonomia, mochila e despedida: um guia calmo para pais e crianças.',
  'First time at holiday camp? Emotional preparation, independence, packing and drop-off: a calm guide for parents and children.',
  '<p>O primeiro campo de férias costuma ser mais difícil para os pais do que para a criança. Há entusiasmo, mas também perguntas silenciosas: vai fazer amigos? Vai comer bem? E se tiver saudades? A boa notícia é que a preparação certa transforma a ansiedade em curiosidade — e começa semanas antes do primeiro dia, não na véspera à noite.</p>
<h2>Conversem sobre o que vai acontecer</h2>
<p>Expliquem, com palavras simples e concretas, como será um dia típico: a que horas começa, que atividades estão previstas, onde se almoça, quem são os monitores e quando é a recolha. Mostrem fotografias do local e do programa na página do campo. Se a criança participou na escolha — entre duas ou três opções que os pais já validaram — sente que a decisão também é dela, e isso muda tudo.</p>
<p>Evitem promessas que não controlam, como «vais adorar todos os dias» ou «se não gostares, vens logo embora». Prefiram frases honestas: «pode haver momentos de saudades, e isso é normal; os monitores estão lá para ajudar».</p>
<h2>Treinem autonomia em pequenas doses</h2>
<p>Um campo pede gestos que em casa passam despercebidos. Nas semanas anteriores, pratiquem sem dramatizar:</p>
<ul>
<li>Vestir-se, calçar-se e ir à casa de banho sem ajuda;</li>
<li>Arrumar a mochila, reconhecer as próprias coisas e fechar o fecho;</li>
<li>Pedir ajuda a um adulto que não conhece bem;</li>
<li>Servir-se à mesa, provar comida nova e dizer se tem alguma alergia;</li>
<li>Dormir fora de casa uma noite, se o campo for com dormida.</li>
</ul>
<p>Não é um exame: é familiaridade. Cada gesto treinado é um momento de stress a menos no primeiro dia.</p>
<h2>Preparem a mochila juntos</h2>
<p>Façam a mochila a dois, seguindo a lista do organizador. Identifiquem garrafa, chapéu, protetor solar, toalha e roupa com o nome — nos campos, tudo se mistura. Levem uma muda completa, um saco para roupa molhada e, se o campo permitir, um objeto pequeno de conforto. Objetos de valor e ecrãs ficam em casa: além de se perderem, competem com os amigos novos.</p>
<p>Confirmem também o prático: horário de entrada e saída, quem pode recolher a criança, medicação e alergias registadas na ficha, e o contacto de emergência atualizado.</p>
<h2>O primeiro dia: despedida curta e confiante</h2>
<p>Cheguem com tempo, sem pressas nem dramas. Apresentem a criança ao monitor pelo nome, digam uma frase concreta sobre o reencontro — «venho buscar-te às 17h30, depois do lanche» — e saiam. Despedidas longas e repetidas alimentam a ansiedade; a maioria das crianças integra-se poucos minutos depois de os pais saírem, sobretudo quando a atividade começa.</p>
<p>À tarde, perguntem pelo melhor momento do dia antes de perguntarem «correu bem?». E deem dois ou três dias de adaptação antes de concluir que o campo «não é para ela». Se ao fim de uma semana houver choro persistente ou queixas físicas só nas manhãs de campo, falem com o organizador: ajustar o grupo ou o ritmo resolve muitas vezes o que parece um problema maior.</p>
<p>Ainda a escolher? Comparem opções por idade, local e época na <a href="/pt/pesquisa">pesquisa de campos da HelloCamp</a>, vejam os programas de <a href="/pt/verao">verão</a> e de <a href="/pt/natal">Natal</a> e leiam mais guias no <a href="/pt/blog">blog para pais</a>.</p>',
  '<p>A first holiday camp is usually harder for parents than for the child. There is excitement, but also quiet questions: will they make friends? Will they eat well? What if they feel homesick? The good news is that the right preparation turns anxiety into curiosity — and it starts weeks before day one, not the night before.</p>
<h2>Talk about what will happen</h2>
<p>Explain, in simple and concrete words, what a typical day looks like: when it starts, which activities are planned, where lunch happens, who the counsellors are and when pick-up is. Show photos of the place and the programme on the camp page. If your child helped choose — between two or three options you had already approved — they feel the decision is theirs too, and that changes everything.</p>
<p>Avoid promises you cannot control, such as "you will love every minute" or "if you do not like it, you can come straight home". Prefer honest phrases: "you might feel homesick at times, and that is normal; the counsellors are there to help".</p>
<h2>Practise independence in small doses</h2>
<p>Camp asks for gestures that go unnoticed at home. In the weeks before, practise without drama:</p>
<ul>
<li>Getting dressed, putting on shoes and using the toilet unaided;</li>
<li>Packing a backpack, recognising their own things and closing the zip;</li>
<li>Asking an unfamiliar adult for help;</li>
<li>Serving themselves at the table, tasting new food and mentioning allergies;</li>
<li>Sleeping away from home for one night, if the camp is residential.</li>
</ul>
<p>This is not an exam: it is familiarity. Every practised gesture is one less stressful moment on the first day.</p>
<h2>Pack the bag together</h2>
<p>Pack together, following the organiser''s list. Label the water bottle, hat, sunscreen, towel and clothes — at camp, everything gets mixed up. Include a full change of clothes, a bag for wet items and, if the camp allows it, one small comfort object. Valuables and screens stay at home: they get lost, and they compete with new friends.</p>
<p>Also confirm the practical side: drop-off and pick-up times, who may collect your child, medication and allergies on the health form, and an up-to-date emergency contact.</p>
<h2>Day one: a short, confident goodbye</h2>
<p>Arrive with time to spare, without rushing or drama. Introduce your child to the counsellor by name, say one concrete sentence about the reunion — "I will pick you up at 5.30 pm, after snack time" — and leave. Long, repeated goodbyes feed anxiety; most children settle a few minutes after parents leave, especially once activities begin.</p>
<p>In the afternoon, ask about the best moment of the day before asking "was it okay?". And allow two or three days of adjustment before deciding camp "is not for them". If after a week there is persistent crying or physical complaints only on camp mornings, talk to the organiser: changing group or pace often solves what looks like a bigger problem.</p>
<p>Still choosing? Compare options by age, place and season in the <a href="/en/pesquisa">HelloCamp camp search</a>, see <a href="/en/verao">summer</a> and <a href="/en/natal">Christmas</a> programmes, and read more guides on the <a href="/en/blog">parents'' blog</a>.</p>',
  'Preparação',
  'Preparation',
  'pais',
  false
);

INSERT INTO public.blog_posts (slug, titulo, titulo_en, resumo, resumo_en, conteudo, conteudo_en, categoria, categoria_en, destinatario, publicado)
VALUES (
  'o-que-verificar-antes-de-inscrever-campo-de-ferias',
  'O que verificar antes de inscrever num campo de férias',
  'What to check before booking a holiday camp',
  'Segurança, monitores, seguro, refeições e cancelamento: a checklist que os pais devem confirmar antes de pagar a inscrição.',
  'Safety, counsellors, insurance, meals and cancellation terms: the checklist parents should confirm before paying for camp.',
  '<p>Um campo de férias vende-se com fotografias de crianças felizes. Mas a decisão dos pais deve assentar noutra coisa: respostas claras a perguntas concretas. Antes de pagar a inscrição, confirmem os pontos abaixo — um organizador sério responde a todos sem hesitar, e respostas vagas sobre segurança são, por si só, um sinal de alerta.</p>
<h2>Quem é o organizador e está registado?</h2>
<p>Identifiquem a entidade responsável, com nome, contacto e morada reais. Em Portugal, os campos de férias com dormida estão sujeitos a registo e a requisitos de organização; perguntem pelo registo aplicável e pela experiência da equipa. Verifiquem também avaliações de outras famílias e há quantos anos o programa funciona — antiguidade não garante qualidade, mas programas novos devem explicar melhor como trabalham.</p>
<h2>Monitores: quantos, quem são, que formação têm?</h2>
<ul>
<li>Rácio monitor:crianças por faixa etária — e se muda em atividades de água, saídas ou à noite;</li>
<li>Idade mínima, formação em animação/socorrismo e verificação de antecedentes da equipa;</li>
<li>Quem acompanha o grupo todo o dia e quem é o contacto dos pais durante o campo;</li>
<li>Em atividades técnicas (surf, escalada, vela), credenciação específica dos instrutores.</li>
</ul>
<p>Um número único e genérico («temos muitos monitores») não chega. Peçam o rácio por idade: crianças pequenas precisam de grupos mais pequenos do que adolescentes.</p>
<h2>Seguro, saúde e emergências</h2>
<p>Confirmem que existe seguro de acidentes pessoais e de responsabilidade civil, o que cobre e o que fica de fora. Perguntem como são geridas alergias, medicação e doenças crónicas: quem regista, quem informa a cozinha, onde fica a medicação. E o plano de emergência: quem tem formação em primeiros socorros, qual o hospital ou centro de saúde de referência e com que rapidez os pais são avisados.</p>
<p>Na água, o rigor deve subir: vigilância dedicada, avaliação do nível de natação e regras claras para piscina, rio ou mar.</p>
<h2>Preço total e condições, por escrito</h2>
<p>O preço anunciado nem sempre é o preço final. Confirmem o que está incluído — refeições, lanches, transporte, material, prolongamento de horário, fotografias — e o que é extra. Leiam as condições de cancelamento e reembolso antes de pagar o sinal, sobretudo em programas com dormida ou no estrangeiro, onde pode ser necessário seguro de viagem próprio.</p>
<h2>Logística do dia a dia</h2>
<p>Horários de entrada e saída, quem pode recolher a criança, política de telemóveis, como e quando os pais recebem notícias e fotografias. Parece detalhe, mas é a logística que determina se o campo encaixa na vida da família — e se a criança chega descansada e a horas.</p>
<p>Com esta checklist na mão, comparem campos lado a lado na <a href="/pt/pesquisa">pesquisa HelloCamp</a>, por época em <a href="/pt/verao">verão</a> e <a href="/pt/natal">Natal</a>, e continuem a ler no <a href="/pt/blog">blog para pais</a>.</p>',
  '<p>A holiday camp is sold with photos of happy children. But a parent''s decision should rest on something else: clear answers to concrete questions. Before paying the booking fee, confirm the points below — a serious organiser answers all of them without hesitating, and vague answers about safety are, by themselves, a warning sign.</p>
<h2>Who is the organiser, and are they registered?</h2>
<p>Identify the responsible organisation, with a real name, contact and address. In Portugal, residential holiday camps are subject to registration and organisational requirements; ask about the applicable registration and the team''s experience. Also check reviews from other families and how long the programme has been running — longevity does not guarantee quality, but new programmes should explain how they work in more detail.</p>
<h2>Counsellors: how many, who are they, what training?</h2>
<ul>
<li>Counsellor-to-child ratio by age group — and whether it changes for water activities, trips or at night;</li>
<li>Minimum age, training in youth work/first aid and background checks for the team;</li>
<li>Who stays with the group all day and who is the parents'' contact during camp;</li>
<li>For technical activities (surfing, climbing, sailing), specific instructor credentials.</li>
</ul>
<p>One generic number ("we have plenty of staff") is not enough. Ask for the ratio by age: younger children need smaller groups than teenagers.</p>
<h2>Insurance, health and emergencies</h2>
<p>Confirm there is personal accident and liability insurance, what it covers and what it excludes. Ask how allergies, medication and chronic conditions are managed: who records them, who informs the kitchen, where medication is kept. And the emergency plan: who is trained in first aid, which hospital or health centre they use and how quickly parents are informed.</p>
<p>Around water, standards should rise: dedicated supervision, swimming-level assessment and clear rules for pool, river or sea.</p>
<h2>Total price and terms, in writing</h2>
<p>The advertised price is not always the final price. Confirm what is included — meals, snacks, transport, equipment, extended hours, photos — and what costs extra. Read cancellation and refund terms before paying the deposit, especially for residential programmes or camps abroad, where your own travel insurance may be needed.</p>
<h2>Everyday logistics</h2>
<p>Drop-off and pick-up times, who may collect your child, the phone policy, and how and when parents receive news and photos. It sounds like detail, but logistics decide whether camp fits family life — and whether your child arrives rested and on time.</p>
<p>With this checklist in hand, compare camps side by side in the <a href="/en/pesquisa">HelloCamp search</a>, by season in <a href="/en/verao">summer</a> and <a href="/en/natal">Christmas</a>, and keep reading on the <a href="/en/blog">parents'' blog</a>.</p>',
  'Segurança',
  'Safety',
  'pais',
  false
);

INSERT INTO public.blog_posts (slug, titulo, titulo_en, resumo, resumo_en, conteudo, conteudo_en, categoria, categoria_en, destinatario, publicado)
VALUES (
  'como-procurar-e-comparar-campos-de-ferias',
  'Como procurar e comparar campos de férias sem stress',
  'How to search and compare holiday camps without stress',
  'Idade, local, época, tema e preço total: um método simples para reduzir dezenas de campos a uma shortlist de três.',
  'Age, place, season, theme and total price: a simple method to narrow dozens of camps down to a shortlist of three.',
  '<p>Pesquisar «campos de férias» devolve centenas de resultados e pouca clareza. O problema raramente é falta de oferta: é falta de critérios. Com um método simples — filtrar pelo inegociável, comparar o comparável e decidir com a criança — dezenas de opções reduzem-se a uma shortlist de três em menos de uma hora.</p>
<h2>1. Comecem pelo inegociável</h2>
<p>Antes de olhar para temas e fotografias, fixem quatro filtros:</p>
<ul>
<li><strong>Idade:</strong> a faixa etária do programa deve incluir a criança com margem; estar no limite superior ou inferior muda a experiência;</li>
<li><strong>Datas e época:</strong> semanas concretas de verão, Natal ou Páscoa, compatíveis com as férias da família;</li>
<li><strong>Local e distância:</strong> tempo de viagem aceitável de manhã e à tarde, todos os dias;</li>
<li><strong>Formato:</strong> com ou sem dormida, dia inteiro ou meio-dia, com ou sem prolongamento de horário.</li>
</ul>
<p>Só estes filtros eliminam a maioria dos resultados — e são os que a <a href="/pt/pesquisa">pesquisa HelloCamp</a> permite aplicar de uma vez.</p>
<h2>2. Escolham o tema pela criança, não pela moda</h2>
<p>Surf, natureza, línguas, ciência, artes ou desporto: o melhor tema é o que a criança escolheria outra vez na segunda-feira seguinte. Programas generalistas servem bem quem quer variar; programas temáticos servem quem quer progredir numa atividade. Perguntem também quanto tempo real é dedicado ao tema principal — uma «semana de surf» com uma aula por dia é diferente de duas aulas diárias.</p>
<h2>3. Comparem o preço total, não o preço de capa</h2>
<p>Dois campos a 200€ por semana podem custar valores finais muito diferentes. Somem refeições, transporte, material, prolongamento e extras, e dividam pelo número de dias e horas reais. Um programa municipal ou de associação pode custar uma fração do privado com a mesma qualidade de acompanhamento; um residencial inclui dormida, refeições e equipa noturna, e deve ser comparado com outros residenciais.</p>
<h2>4. Verifiquem confiança antes de pagar</h2>
<p>Na shortlist final, confirmem rácio de monitores, seguro, registo do organizador, condições de cancelamento e avaliações de outras famílias. Se duas opções estiverem empatadas, um telefonema ao organizador costuma desempatar: a qualidade das respostas diz muito sobre a qualidade do campo.</p>
<h2>5. Decidam com a criança e inscrevam cedo</h2>
<p>Mostrem as duas ou três opções finais e deixem a criança escolher. Depois, não adiem: os programas mais procurados — municipais, surf, residenciais pequenos — esgotam semanas ou meses antes, sobretudo no verão. Inscrever cedo também dá tempo para preparar a criança com calma.</p>
<p>Comecem pelos programas de <a href="/pt/verao">verão</a> ou de <a href="/pt/natal">Natal</a>, afinem na <a href="/pt/pesquisa">pesquisa</a> e guardem os guias do <a href="/pt/blog">blog para pais</a> para a fase de decisão.</p>',
  '<p>Searching for "holiday camps" returns hundreds of results and little clarity. The problem is rarely a lack of options: it is a lack of criteria. With a simple method — filter by the non-negotiables, compare like with like, and decide with your child — dozens of options shrink to a shortlist of three in under an hour.</p>
<h2>1. Start with the non-negotiables</h2>
<p>Before looking at themes and photos, fix four filters:</p>
<ul>
<li><strong>Age:</strong> the programme''s age range should include your child comfortably; being at the very top or bottom changes the experience;</li>
<li><strong>Dates and season:</strong> specific weeks in summer, Christmas or Easter that fit family holidays;</li>
<li><strong>Place and distance:</strong> an acceptable journey every morning and afternoon;</li>
<li><strong>Format:</strong> residential or day camp, full or half day, with or without extended hours.</li>
</ul>
<p>These filters alone eliminate most results — and they are exactly what the <a href="/en/pesquisa">HelloCamp search</a> lets you apply at once.</p>
<h2>2. Choose the theme for your child, not for fashion</h2>
<p>Surfing, nature, languages, science, arts or sport: the best theme is the one your child would choose again the following Monday. Generalist programmes suit children who like variety; themed programmes suit those who want to progress in one activity. Also ask how much real time goes to the main theme — a "surf week" with one lesson a day differs from two lessons daily.</p>
<h2>3. Compare the total price, not the headline price</h2>
<p>Two camps at €200 per week can end up costing very different amounts. Add meals, transport, equipment, extended hours and extras, then divide by the real number of days and hours. A municipal or association programme may cost a fraction of a private one with the same quality of supervision; a residential camp includes accommodation, meals and night staff, and should be compared with other residential camps.</p>
<h2>4. Check trust before paying</h2>
<p>On the final shortlist, confirm counsellor ratios, insurance, organiser registration, cancellation terms and reviews from other families. If two options are tied, a phone call to the organiser usually breaks the tie: the quality of the answers says a lot about the quality of the camp.</p>
<h2>5. Decide with your child and book early</h2>
<p>Show the final two or three options and let your child choose. Then do not delay: the most sought-after programmes — municipal, surf, small residential camps — sell out weeks or months ahead, especially in summer. Booking early also leaves time to prepare your child calmly.</p>
<p>Start with <a href="/en/verao">summer</a> or <a href="/en/natal">Christmas</a> programmes, refine in the <a href="/en/pesquisa">search</a>, and keep the guides on the <a href="/en/blog">parents'' blog</a> for the decision stage.</p>',
  'Guias para pais',
  'Parent guides',
  'pais',
  false
);

INSERT INTO public.blog_posts (slug, titulo, titulo_en, resumo, resumo_en, conteudo, conteudo_en, categoria, categoria_en, destinatario, publicado)
VALUES (
  'campo-de-ferias-verao-vs-natal-pascoa',
  'Verão vs Natal e Páscoa: que campo de férias escolher?',
  'Summer vs Christmas and Easter: which camp to choose?',
  'Duração, temas, preços e logística mudam com a época. Compare verão, Natal e Páscoa e escolha o campo certo para cada pausa.',
  'Duration, themes, prices and logistics change with the season. Compare summer, Christmas and Easter camps for each break.',
  '<p>Quando se fala em campos de férias, pensa-se no verão. Mas as pausas de Natal e Páscoa têm hoje oferta própria — e, para muitas famílias, são a melhor porta de entrada. As diferenças não são só de calendário: mudam a duração, os temas, os preços e até o tipo de criança que melhor aproveita cada época.</p>
<h2>Verão: tempo longo, oferta máxima</h2>
<p>O verão é a época dos programas de uma ou mais semanas, dos residenciais com dormida e dos temas ao ar livre: surf, natureza, aventura, línguas com imersão. Há mais escolha em todo o país e mais vagas, mas também mais procura — os programas municipais e os residenciais pequenos esgotam cedo. É a época ideal para progressão numa atividade, para a primeira experiência com dormida e para quem precisa de cobertura de várias semanas de férias escolares.</p>
<p>Em contrapartida, exige planeamento: inscrições com meses de antecedência, gestão de calor, sol e hidratação, e orçamento maior, porque são mais dias.</p>
<h2>Natal: blocos curtos, temas de interior</h2>
<p>No Natal, os programas duram tipicamente três a seis dias, quase sempre sem dormida, com temas de ciência, artes, culinária, teatro e desporto em pavilhão. São pensados para a realidade das famílias: pais a trabalhar, crianças com energia, dias curtos e frios. O custo total é menor, a logística é simples e a experiência serve de «teste» perfeito para quem nunca foi a um campo — poucos dias, perto de casa, regresso todas as noites.</p>
<h2>Páscoa: o meio-termo esquecido</h2>
<p>A Páscoa fica entre os dois mundos: uma a duas semanas, tempo já ameno para natureza e atividades ao ar livre, procura menor do que no verão e preços muitas vezes mais suaves. Para crianças que querem experimentar um tema novo sem o compromisso de um mês de verão, é frequentemente a melhor relação entre experiência e esforço.</p>
<h2>Como decidir, na prática</h2>
<ul>
<li><strong>Primeira vez ou criança pequena:</strong> Natal ou Páscoa, poucos dias, sem dormida;</li>
<li><strong>Progressão num tema (surf, línguas, desporto):</strong> verão, uma semana ou mais;</li>
<li><strong>Cobertura das férias dos pais:</strong> verão para semanas seguidas; Natal/Páscoa para os dias úteis da pausa;</li>
<li><strong>Orçamento apertado:</strong> programas municipais e de associações em qualquer época, e blocos curtos de Natal;</li>
<li><strong>Autonomia e dormida:</strong> residencial de verão, depois de uma experiência curta bem-sucedida.</li>
</ul>
<p>Não há época «melhor»: há a época certa para a idade, o objetivo e o calendário de cada família. Muitas crianças fazem o percurso completo — Natal perto de casa aos seis anos, Páscoa temática aos oito, residencial de verão aos dez.</p>
<p>Explorem os programas de <a href="/pt/verao">verão</a> e de <a href="/pt/natal">Natal</a>, comparem tudo na <a href="/pt/pesquisa">pesquisa HelloCamp</a> e leiam mais no <a href="/pt/blog">blog para pais</a>.</p>',
  '<p>When people talk about holiday camps, they think of summer. But the Christmas and Easter breaks now have their own offer — and, for many families, they are the best way in. The differences are not just about the calendar: duration, themes, prices and even the kind of child who gets most from each season all change.</p>
<h2>Summer: long days, maximum choice</h2>
<p>Summer is the season of one-week-plus programmes, residential camps and outdoor themes: surfing, nature, adventure, language immersion. There is more choice across the country and more places, but also more demand — municipal programmes and small residential camps sell out early. It is the ideal season for progressing in an activity, for a first overnight experience and for families who need cover for several weeks of school holidays.</p>
<p>In return, it demands planning: booking months ahead, managing heat, sun and hydration, and a bigger budget, because there are more days.</p>
<h2>Christmas: short blocks, indoor themes</h2>
<p>At Christmas, programmes typically last three to six days, almost always without overnight stays, with science, arts, cooking, theatre and indoor sport themes. They are designed for family reality: parents working, children full of energy, short cold days. The total cost is lower, logistics are simple and the experience is a perfect "trial" for a first camp — a few days, close to home, back every night.</p>
<h2>Easter: the forgotten middle ground</h2>
<p>Easter sits between the two worlds: one to two weeks, weather already mild enough for nature and outdoor activities, lower demand than summer and often gentler prices. For children who want to try a new theme without committing to a month of summer, it is often the best balance of experience and effort.</p>
<h2>How to decide, in practice</h2>
<ul>
<li><strong>First time or a young child:</strong> Christmas or Easter, a few days, no overnight stay;</li>
<li><strong>Progressing in a theme (surf, languages, sport):</strong> summer, one week or more;</li>
<li><strong>Covering parents'' working days:</strong> summer for consecutive weeks; Christmas/Easter for the weekdays of the break;</li>
<li><strong>Tight budget:</strong> municipal and association programmes in any season, and short Christmas blocks;</li>
<li><strong>Independence and sleeping away:</strong> a summer residential camp, after a successful short experience.</li>
</ul>
<p>There is no "best" season: there is the right season for each child''s age, goal and family calendar. Many children follow the full path — Christmas near home at six, a themed Easter camp at eight, a summer residential at ten.</p>
<p>Explore <a href="/en/verao">summer</a> and <a href="/en/natal">Christmas</a> programmes, compare everything in the <a href="/en/pesquisa">HelloCamp search</a>, and read more on the <a href="/en/blog">parents'' blog</a>.</p>',
  'Épocas',
  'Seasons',
  'pais',
  false
);

INSERT INTO public.blog_posts (slug, titulo, titulo_en, resumo, resumo_en, conteudo, conteudo_en, categoria, categoria_en, destinatario, publicado)
VALUES (
  'campos-de-ferias-portugal-vs-alemanha-reino-unido',
  'Campos em Portugal vs Alemanha e Reino Unido',
  'Camps in Portugal vs Germany and the United Kingdom',
  'Línguas, preços, idades e o que muda na prática entre um campo em Portugal, na Alemanha e no Reino Unido — sem mitos.',
  'Languages, prices, ages and what really changes between a camp in Portugal, Germany and the UK — without the myths.',
  '<p>Cada vez mais famílias comparam um campo de férias em Portugal com programas na Alemanha ou no Reino Unido — seja para imersão numa língua, seja porque vivem entre países. A comparação é legítima, mas deve ser feita com os critérios certos: língua real do dia a dia, preço total com viagem, idades aceites e o que cada destino faz melhor.</p>
<h2>Língua: imersão a sério ou só no folheto?</h2>
<p>No Reino Unido, a imersão em inglês é total por defeito: monitores, colegas e rotinas em inglês, muitas vezes em colégios internos com programas académicos ou desportivos. Na Alemanha, há uma oferta forte de campos de inglês e de alemão, frequentemente em albergues da juventude e centros de natureza, com grupos internacionais. Em Portugal, cresce a oferta bilingue — monitores que falam português e inglês e grupos mistos — ideal para uma primeira imersão suave, sem o salto de viver uma semana inteira noutra língua.</p>
<p>Perguntem sempre: em que língua decorrem as atividades, as refeições e os momentos livres? É aí que a imersão acontece ou não.</p>
<h2>Preços: comparem o total, com viagem</h2>
<p>Como ordem de grandeza qualitativa, programas residenciais de línguas no Reino Unido tendem a ser os mais caros por semana, os alemães ficam num patamar intermédio e os portugueses são, em geral, os mais acessíveis — sobretudo fora dos formatos premium. Mas o preço do programa é só parte da conta: somem voos, transferes, seguro de viagem, eventuais vistos ou autorizações e o custo de acompanhar a criança à partida e à chegada. Um campo «barato» longe de casa pode ficar mais caro do que um campo completo em Portugal.</p>
<h2>Idades e autonomia</h2>
<p>Os programas internacionais residenciais concentram-se tipicamente dos 10 aos 17 anos; abaixo disso, a oferta no estrangeiro é escassa e exige mais autonomia da criança. Em Portugal, há programas desde os 3–4 anos sem dormida e residenciais a partir dos 6–7, o que permite uma progressão gradual: primeiro perto de casa, depois uma semana bilingue, só então o estrangeiro.</p>
<h2>O que cada destino faz melhor</h2>
<ul>
<li><strong>Portugal:</strong> mar, surf, natureza e clima; preço acessível; logística simples para famílias portuguesas e expatriadas;</li>
<li><strong>Alemanha:</strong> natureza e floresta, campos de línguas bem estruturados, cultura de albergues da juventude;</li>
<li><strong>Reino Unido:</strong> imersão total em inglês, tradição de colégios internos, programas académicos e desportivos especializados.</li>
</ul>
<p>Não há um vencedor universal: há o objetivo da família. Se é inglês intensivo para um adolescente autónomo, o Reino Unido ou a Alemanha fazem sentido. Se é primeira experiência, surf e natureza, ou imersão gradual com orçamento controlado, Portugal é difícil de bater.</p>
<p>Comparem campos em Portugal e no estrangeiro na <a href="/pt/pesquisa">pesquisa HelloCamp</a>, vejam a época de <a href="/pt/verao">verão</a> e de <a href="/pt/natal">Natal</a> e continuem no <a href="/pt/blog">blog para pais</a>.</p>',
  '<p>More and more families compare a holiday camp in Portugal with programmes in Germany or the United Kingdom — for language immersion, or because they live between countries. The comparison is legitimate, but it should use the right criteria: the real language of everyday life, the total price including travel, accepted ages and what each destination does best.</p>
<h2>Language: real immersion or just the brochure?</h2>
<p>In the United Kingdom, English immersion is total by default: counsellors, fellow campers and routines in English, often at boarding schools with academic or sports programmes. In Germany, there is a strong offer of English and German camps, frequently in youth hostels and nature centres, with international groups. In Portugal, bilingual provision is growing — counsellors who speak Portuguese and English and mixed groups — ideal for a first, gentle immersion without the leap of living a whole week in another language.</p>
<p>Always ask: in which language do activities, meals and free time happen? That is where immersion happens, or does not.</p>
<h2>Prices: compare the total, including travel</h2>
<p>As a qualitative order of magnitude, residential language programmes in the United Kingdom tend to be the most expensive per week, German ones sit in a middle range and Portuguese ones are generally the most accessible — especially outside premium formats. But the programme price is only part of the bill: add flights, transfers, travel insurance, any visas or authorisations and the cost of accompanying your child at departure and arrival. A "cheap" camp far from home can end up costing more than a complete camp in Portugal.</p>
<h2>Ages and independence</h2>
<p>International residential programmes typically concentrate on ages 10 to 17; below that, provision abroad is scarce and demands more independence from the child. In Portugal, there are day programmes from age 3–4 and residential camps from 6–7, allowing gradual progression: first near home, then a bilingual week, only then abroad.</p>
<h2>What each destination does best</h2>
<ul>
<li><strong>Portugal:</strong> sea, surf, nature and climate; accessible prices; simple logistics for Portuguese and expatriate families;</li>
<li><strong>Germany:</strong> nature and forest, well-structured language camps, a youth-hostel culture;</li>
<li><strong>United Kingdom:</strong> total English immersion, boarding-school tradition, specialised academic and sports programmes.</li>
</ul>
<p>There is no universal winner: there is your family''s goal. If it is intensive English for an independent teenager, the UK or Germany make sense. If it is a first experience, surf and nature, or gradual immersion on a controlled budget, Portugal is hard to beat.</p>
<p>Compare camps in Portugal and abroad in the <a href="/en/pesquisa">HelloCamp search</a>, see the <a href="/en/verao">summer</a> and <a href="/en/natal">Christmas</a> seasons, and continue on the <a href="/en/blog">parents'' blog</a>.</p>',
  'Internacional',
  'International',
  'pais',
  false
);
