-- Fase 3 — Reviews verificadas (PREPARADA, NÃO EXECUTADA)
-- Executar manualmente no Supabase SQL Editor após aprovação.
-- O código degrada sem estas colunas, mas a garantia forte
-- (uma review por reserva) só existe depois desta migration.

alter table public.reviews
  add column if not exists reserva_id uuid references public.reservas(id),
  add column if not exists verificada boolean not null default false,
  add column if not exists seguranca smallint check (seguranca between 1 and 5),
  add column if not exists monitores smallint check (monitores between 1 and 5),
  add column if not exists atividades smallint check (atividades between 1 and 5),
  add column if not exists comunicacao smallint check (comunicacao between 1 and 5);

create unique index if not exists reviews_reserva_id_unico
  on public.reviews (reserva_id)
  where reserva_id is not null;

alter table public.reservas
  add column if not exists pedido_avaliacao_em timestamptz;

-- Reviews só são criadas server-side (service_role, /api/reviews).
-- Rever políticas RLS existentes antes de ativar: anon/authenticated
-- não devem ter INSERT direto em reviews nem UPDATE em campos.rating_*.
