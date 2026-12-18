-- Fase 2 — normalização de taxonomias (PREPARADA, NÃO EXECUTADA).
-- Executar manualmente no SQL editor do Supabase após aprovação do dono,
-- idealmente em transação e com backup. Idempotente onde possível.
-- O frontend (lib/campos.ts) já tolera os valores atuais, por isso esta
-- migration pode correr depois do deploy sem urgência.

begin;

-- 1) Categoria canónica: "Linguas" -> "Línguas" (5 campos em 2026-12-18)
update public.campos set categoria = 'Línguas' where categoria = 'Linguas';

-- 2) Distrito em falta usado por 3 campos
insert into public.distritos (nome, nome_en, descricao_curta, descricao_curta_en)
select 'Santarém', 'Santarém', 'Ribatejo e natureza', 'Ribatejo and nature'
where not exists (select 1 from public.distritos where nome = 'Santarém');

-- 3) Países usados nos campos que podem faltar na tabela de referência.
--    Ajustar colunas se o schema de `paises` diferir (confirmar antes).
insert into public.paises (nome, nome_en)
select v.nome, v.nome_en
from (values
  ('Malta', 'Malta'),
  ('Chipre', 'Cyprus'),
  ('África do Sul', 'South Africa'),
  ('Online', 'Online'),
  ('Estados Unidos', 'United States'),
  ('Marrocos', 'Morocco'),
  ('Itália', 'Italy')
) as v(nome, nome_en)
where not exists (select 1 from public.paises p where p.nome = v.nome);

-- 4) idade_max=99: NÃO corrigir em massa — é "sem limite" em surf/línguas
--    e erro noutros. Rever caso a caso (13 campos em 2026-12-18):
-- select id, nome, idade_min, idade_max from public.campos where idade_max >= 90;

-- 5) Seed/teste: arquivar após confirmação (não apagar sem backup)
-- update public.campos set ativo = false, status_aprovacao = 'Arquivado'
-- where nome in ('WOW0007', 'Apresentação HelloCamp');

commit;
