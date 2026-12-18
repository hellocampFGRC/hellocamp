-- Portal de Monitores: perfil rico (estilo LinkedIn de campos de férias)
-- NÃO EXECUTADA — executar no SQL Editor do Supabase só com aprovação.
-- O código degrada sem ela: lê com select * e grava só colunas base
-- quando estas ainda não existem.

alter table public.monitores
  add column if not exists titulo_profissional text,
  add column if not exists paises_trabalho jsonb not null default '[]'::jsonb,
  add column if not exists raio_km integer check (raio_km is null or raio_km >= 0),
  add column if not exists valor_esperado_dia numeric
    check (valor_esperado_dia is null or valor_esperado_dia >= 0),
  add column if not exists linguas jsonb not null default '[]'::jsonb,
  add column if not exists idades_preferidas jsonb not null default '[]'::jsonb,
  add column if not exists modalidades jsonb not null default '[]'::jsonb,
  add column if not exists disponivel boolean not null default true;

create index if not exists monitores_disponivel_idx
  on public.monitores (disponivel)
  where disponivel = true;

-- RLS (rever políticas existentes antes de aplicar; não duplicar):
-- - monitor lê/edita apenas a própria linha (id = auth.uid());
-- - parceiro autenticado com contrato aprovado lê perfis da Bolsa
--   (contactos só via ficha/mensagens na aplicação);
-- - público não lê monitores.
-- As políticas atuais não estão versionadas no repo — auditar no
-- dashboard Supabase (Authentication → Policies) antes de alterar.
