-- Fase campo flexível + Plano Destaque (2026-12-18)
-- NÃO EXECUTADA — executar no SQL Editor do Supabase só com aprovação.
-- O código degrada sem ela: a flexibilidade vive em
-- campos.calendario_funcionamento.flexibilidade (jsonb) e o destaque
-- simplesmente não está ativo para ninguém.

-- Flexibilidade do campo em colunas dedicadas (fonte futura; o código lê
-- coluna OU jsonb, escreve jsonb até esta migration estar aplicada).
alter table public.campos
  add column if not exists turnos jsonb not null default '[]'::jsonb,
  add column if not exists opcoes_transporte jsonb not null default '[]'::jsonb,
  add column if not exists logistica_regimes jsonb not null default '{}'::jsonb,
  add column if not exists sinal_percentagem integer
    check (sinal_percentagem in (30, 50, 100)),
  -- Plano Destaque: período pago por campo
  add column if not exists destaque_ativo boolean not null default false,
  add column if not exists destaque_desde timestamptz,
  add column if not exists destaque_ate timestamptz;

-- Sinal por defeito do parceiro (o campo pode sobrepor)
alter table public.perfis
  add column if not exists sinal_percentagem integer
    check (sinal_percentagem in (30, 50, 100)),
  -- Plano Destaque: subscrição do parceiro
  add column if not exists plano_destaque_estado text
    check (plano_destaque_estado in ('ativo', 'cancelado', 'expirado')),
  add column if not exists plano_destaque_ate timestamptz,
  add column if not exists plano_destaque_stripe_customer text,
  add column if not exists plano_destaque_stripe_subscription text;

create index if not exists campos_destaque_idx
  on public.campos (destaque_ativo, destaque_ate)
  where destaque_ativo = true;

-- Backfill opcional a partir do jsonb já gravado pelo código:
-- update public.campos set
--   turnos = coalesce(calendario_funcionamento->'flexibilidade'->'turnos', '[]'::jsonb),
--   opcoes_transporte = coalesce(calendario_funcionamento->'flexibilidade'->'opcoes_transporte', '[]'::jsonb),
--   logistica_regimes = coalesce(calendario_funcionamento->'flexibilidade'->'logistica', '{}'::jsonb),
--   sinal_percentagem = nullif(calendario_funcionamento->'flexibilidade'->>'sinal_percentagem','')::integer
-- where calendario_funcionamento ? 'flexibilidade';
