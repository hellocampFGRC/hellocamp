-- Fase 0 (segurança) — permissões EXECUTE das funções RPC expostas via PostgREST.
--
-- ESTADO: preparada em 2026-12-18, NÃO executada. Requer aprovação explícita
-- do responsável antes de correr na base de dados de produção.
--
-- Contexto: em Postgres, CREATE FUNCTION concede EXECUTE a PUBLIC por omissão
-- e o PostgREST expõe funções do schema public a quem tiver EXECUTE (a anon
-- key é pública). Revogar só de anon/authenticated não chega se o grant a
-- PUBLIC continuar — daí incluir public em cada revoke.
--
-- Antes de executar, confirmar grants e dependências (só leitura):
--   select p.proname, p.prosecdef as security_definer, p.proacl,
--          has_function_privilege('anon', p.oid, 'EXECUTE') as anon_exec,
--          has_function_privilege('authenticated', p.oid, 'EXECUTE') as auth_exec
--   from pg_proc p join pg_namespace n on n.oid = p.pronamespace
--   where n.nspname = 'public';
-- E confirmar que SUPABASE_SERVICE_ROLE_KEY está definida em produção
-- (stripe-checkout tem fallback para anon key; sem a env, o checkout parte).

begin;

-- Crítico: definir password/email de qualquer conta. Só server-side
-- (app/api/contratos/assinar, cliente service_role).
revoke execute on function public.admin_set_partner_password(uuid, text, text)
  from public, anon, authenticated;
grant execute on function public.admin_set_partner_password(uuid, text, text)
  to service_role;

-- Alto: criar reservas. Só server-side (app/api/stripe-checkout, service_role).
revoke execute on function public.criar_reserva_segura(jsonb)
  from public, anon, authenticated;
grant execute on function public.criar_reserva_segura(jsonb)
  to service_role;

-- Médio: falsificar estatísticas de broadcasts. Não usada no repo
-- (webhooks atualizam email_broadcasts diretamente com service_role).
revoke execute on function public.increment_broadcast_stat(uuid, text)
  from public, anon, authenticated;
grant execute on function public.increment_broadcast_stat(uuid, text)
  to service_role;

-- Médio: remover leads de terceiros. Não usada no repo.
-- Unsubscribe público deve passar por rota server com token assinado.
revoke execute on function public.remover_lead_email(uuid)
  from public, anon, authenticated;
grant execute on function public.remover_lead_email(uuid)
  to service_role;

-- Baixo: função pura, não usada no repo (slugs gerados em JS).
-- Verificar dependências internas (trigger/default/RLS) via pg_depend antes.
revoke execute on function public.gerar_slug_seo(text)
  from public, anon, authenticated;
grant execute on function public.gerar_slug_seo(text)
  to service_role;

-- Whitelist temporária: registar_visualizacao_campo é chamada do site com
-- anon key (server component sem sessão). Manter só anon até a chamada
-- passar para cliente server-only service_role; depois revogar também anon.
-- Endurecer a função: validar campo ativo + organizador correspondente.
revoke execute on function public.registar_visualizacao_campo(uuid, uuid)
  from public, authenticated;
grant execute on function public.registar_visualizacao_campo(uuid, uuid)
  to anon, service_role;

-- unaccent(text): função da extensão instalada em public. Não revogar sem
-- verificar dependências (policies/views/índices podem usá-la como
-- anon/authenticated). Alternativa: mover a extensão para o schema
-- extensions, também só após verificar referências.

commit;
