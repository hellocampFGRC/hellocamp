# Supabase — estado e migrations

O schema e as políticas RLS de produção **não estão versionados** neste
repositório (criados diretamente no dashboard). Esta pasta começa esse
versionamento a partir da Fase 0 de segurança (2026-12-18):

- `migrations/20261218000000_fase0_rpc_permissions.sql` — revoga EXECUTE
  público das RPCs sensíveis. **Preparada, não executada**: correr apenas
  com aprovação explícita do responsável, depois das verificações de
  leitura indicadas no próprio ficheiro.

Próximos passos (fases seguintes, não fazer às cegas):

1. Exportar o schema atual (`supabase db dump`) e as políticas RLS para
   uma migration baseline revista.
2. Rever políticas das tabelas com dados de menores (`criancas`,
   `reservas`, `mensagens`) — princípio do menor privilégio.
3. Passar `registar_visualizacao_campo` para chamada server-only com
   service_role e revogar o EXECUTE de `anon`.
