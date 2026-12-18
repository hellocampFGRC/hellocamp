# Fase 2 — Fila de campos pendentes: tabela de decisão

Gerado 2026-12-18 a partir de leitura Supabase (sem escrita na BD). Critérios: preço>0, imagem/galeria, descrição ≥200 chars, calendário presente, organizador associado. Aprovação final é decisão do dono/superadmin (contrato, IBAN/Stripe e verificação não avaliados aqui).

| Campo | Estado | Preço | Local | Decisão | Motivo |
|---|---|---|---|---|---|
| Apresentação HelloCamp | Aprovado (em breve) | 35€ | Lisboa, Portugal | REJEITAR/ARQUIVAR (seed/teste) | nome de teste |
| Ballet Academy East - August Intensive | Pendente de Revisão | 0€ | New York, Estados Unidos | COMPLETAR | preço, descrição curta |
| Ballet Academy East - Junior Summer Course | Pendente de Revisão | 0€ | New York, Estados Unidos | COMPLETAR | preço, descrição curta |
| Ballet Academy East - March Mini Camp | Pendente de Revisão | 0€ | New York, Estados Unidos | COMPLETAR | preço, descrição curta |
| Ballet Academy East - Summer Classes | Pendente de Revisão | 0€ | New York, Estados Unidos | COMPLETAR | preço |
| Ballet Academy East - Summerdance Camp | Pendente de Revisão | 0€ | New York, Estados Unidos | COMPLETAR | preço, descrição curta |
| Calima Surf - Aulas de Surf Privadas (Todos os Níveis - 2h) | Pendente de Revisão | 150€ | Espanha | APROVAR (confirmar organizador/contrato) | completo nos critérios |
| Calima Surf - Campamento Surf & Yoga (Principiante ou Intermédio) | Pendente de Revisão | 550€ | Espanha | APROVAR (confirmar organizador/contrato) | completo nos critérios |
| Calima Surf - Cursos de Surf em Grupo (Iniciação, Crianças 10+ e Jovens) | Pendente de Revisão | 50€ | Espanha | APROVAR (confirmar organizador/contrato) | completo nos critérios |
| Calima Surf - Surf Camp Intensivo (Principiante 4h/dia + Alojamento) | Pendente de Revisão | 240€ | Espanha | APROVAR (confirmar organizador/contrato) | completo nos critérios |
| Calima Surf - Surf Camp Intermédio Experiência Total (2h/dia + Free Surf) | Pendente de Revisão | 290€ | Espanha | APROVAR (confirmar organizador/contrato) | completo nos critérios |
| Calima Surf - Surf Camp Saludable (Principiante 2h/dia + Alojamento) | Pendente de Revisão | 195€ | Espanha | APROVAR (confirmar organizador/contrato) | completo nos critérios |
| Camp Zeke - Family Camp, Retiros Escolares e Eventos de Grupo nas Montanhas Poconos | Pendente de Revisão | 320€ | Pennsylvania, Estados Unidos | COMPLETAR | imagem |
| Camp Zeke - Summer Sleepaway Camp (Desporto, Artes Culinárias Gourmet, Fitness & Lago) | Pendente de Revisão | 2040€ | Pennsylvania, Estados Unidos | COMPLETAR | imagem |
| Campo de Férias KIBER SURF | Pendente de Revisão | 45€ | Porto, Portugal | APROVAR (confirmar organizador/contrato) | completo nos critérios |
| Campos de Férias do Castor - Estadias de Grupos, Escolas e Finalistas 2026 | Pendente de Revisão | 45€ | Santarém, Portugal | APROVAR (confirmar organizador/contrato) | completo nos critérios |
| Campos de Férias do Castor - Festas de Aniversário na Natureza 2026 | Pendente de Revisão | 22€ | Santarém, Portugal | APROVAR (confirmar organizador/contrato) | completo nos critérios |
| Campos de Férias do Castor - Verão 2026 (Aventura & Natureza) | Pendente de Revisão | 295€ | Santarém, Portugal | APROVAR (confirmar organizador/contrato) | completo nos critérios |
| Gota D'Água — Colónia de Férias de Surf (Costa da Caparica) | Pendente | 250€ | Setúbal, Portugal | APROVAR (confirmar organizador/contrato) | completo nos critérios |
| Gota D'Água — Junior Surf Camp Internacional Marrocos 2027 (Tamraght & Taghazout) | Pendente | 829€ | Marrocos | APROVAR (confirmar organizador/contrato) | completo nos critérios |
| Gota D'Água — Junior Surf Camp Internacional Portugal 2027 (Costa da Caparica) | Pendente | 729€ | Setúbal, Portugal | APROVAR (confirmar organizador/contrato) | completo nos critérios |
| Museu das Comunicações - Férias da Páscoa 2026/2027 (Estúdio TV, TikTok & Telecomunicações) | Pendente de Revisão | 3€ | Lisboa, Portugal | APROVAR (confirmar organizador/contrato) | completo nos critérios |
| Museu das Comunicações - Férias de Carnaval 2026/2027 (Oficinas & Visitas-Jogo) | Pendente de Revisão | 3€ | Lisboa, Portugal | APROVAR (confirmar organizador/contrato) | completo nos critérios |
| Museu das Comunicações - Férias de Natal 2026/2027 (Uma Carta para o Pai Natal & 500 Anos dos Correios) | Pendente de Revisão | 3€ | Lisboa, Portugal | APROVAR (confirmar organizador/contrato) | completo nos critérios |
| Museu das Comunicações - Férias de Verão 2026/2027 (A Internet no Fundo do Mar & Cabos Submarinos) | Pendente de Revisão | 3€ | Lisboa, Portugal | APROVAR (confirmar organizador/contrato) | completo nos critérios |
| Quinta da Escola — Campo de Férias de Natal (Serras de Aire e Candeeiros) | Pendente de Revisão | 325€ | Leiria, Portugal | COMPLETAR | imagem |
| Quinta da Escola — Campo de Férias de Verão (Serras de Aire e Candeeiros) | Pendente de Revisão | 0€ | Leiria, Portugal | COMPLETAR | preço, imagem |
| WOW0007 | Pendente de Revisão | 2270€ | Portugal | REJEITAR/ARQUIVAR (seed/teste) | nome de teste |

Resumo: {'REJEITAR/ARQUIVAR': 2, 'COMPLETAR': 9, 'APROVAR': 17} de 28 não ativos (25 ativos aprovados fora desta fila).

## Taxonomias observadas

- Categoria: "Línguas" 17 vs "Linguas" 5 (normalizar para "Línguas"); restantes Surf 10, Desporto 8, Aventura & Natureza 7, Tecnologia & Ciência 4, Artes & Criatividade 2.
- Países nos campos: Portugal 19, Espanha 10, Reino Unido 8, Estados Unidos 7, Malta 3, África do Sul 2, Chipre 1, Marrocos 1, Online 1, Itália 1 — Malta/Chipre/África do Sul/Online/Estados Unidos/Marrocos podem faltar em `paises` (confirmar antes da migration).
- Distrito: Santarém 3 (falta em `distritos`), Lisboa 9, Setúbal 2, Porto 2, Leiria 2; valores estrangeiros (Cambridge, New York, Pennsylvania) e 20 nulos.
- idade_max ≥90 em 13 campos (tratado no frontend como "sem limite"; corrigir para máximo real caso a caso).
