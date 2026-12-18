-- Fase 3 (âmbito adicional) — Carrinho, pré-reservas, leads externas
-- PREPARADA, NÃO EXECUTADA. Executar no Supabase SQL Editor após aprovação.
-- O código degrada sem estas tabelas/colunas.

create table if not exists public.carrinhos_abandonados (
  id uuid primary key default gen_random_uuid(),
  email text not null,
  nome text,
  items jsonb not null default '[]'::jsonb,
  total numeric,
  lang text not null default 'pt',
  consentimento boolean not null default false,
  email_2h_em timestamptz,
  email_1d_em timestamptz,
  email_1sem_em timestamptz,
  convertido_em timestamptz,
  created_at timestamptz not null default now()
);
create index if not exists carrinhos_abandonados_email_idx
  on public.carrinhos_abandonados (email, created_at desc);

create table if not exists public.pre_reservas (
  id uuid primary key default gen_random_uuid(),
  campo_id uuid not null references public.campos(id),
  nome text not null,
  email text not null,
  lang text not null default 'pt',
  notificado_em timestamptz,
  created_at timestamptz not null default now(),
  unique (campo_id, email)
);

alter table public.leads_externas
  add column if not exists campo_id uuid references public.campos(id),
  add column if not exists organizador_id uuid,
  add column if not exists data_fim date,
  add column if not exists email_pos_campo_em timestamptz;

-- RLS: ativar e NÃO criar políticas públicas de leitura/escrita.
-- Acesso apenas via service_role nas rotas API.
alter table public.carrinhos_abandonados enable row level security;
alter table public.pre_reservas enable row level security;
