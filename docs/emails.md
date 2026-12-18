# Emails HelloCamp — sistema único (Fase 3)

Fonte de verdade: `lib/email.ts` (`SENDERS`, `wrapEmail`, `emailButton`, `escapeHtml`).

## Remetentes (só estes três)

| Chave | Remetente | Uso |
|---|---|---|
| `SENDERS.geral` | HelloCamp \<info@hellocamp.pt\> | Famílias, conta, magic link, reset de password, contacto |
| `SENDERS.parceiros` | HelloCamp Parceiros \<parceiros@hellocamp.pt\> | Organizadores, contratos, relatórios, outreach |
| `SENDERS.reservas` | HelloCamp Reservas \<info@hellocamp.pt\> | Reservas, pagamentos, reembolsos, pedidos de avaliação |

Providers mantidos: Resend (transacional) e Brevo (broadcast/outreach/relatórios).
Não trocar de provider sem decisão explícita.

## Regras

- Tipografia única: Inter com fallbacks seguros (`EMAIL_FONT`).
- Emails novos usam `wrapEmail` (header HelloCamp, rodapé legal, CTA).
- Marketing/outreach: `marketing: true` + `unsubscribeUrl` obrigatórios.
- Conteúdo vindo de utilizadores passa sempre por `escapeHtml`.
- Reset de password: `POST /api/auth/acesso` com `action: "password_reset"`
  (link recovery do Supabase Auth enviado via Resend, resposta genérica).
  O template nativo do Supabase Auth deixa de ser o caminho principal;
  manter o fallback na página de recuperação.
- Nunca enviar emails reais de teste para utilizadores; validar com
  render local de `wrapEmail` e com `?dry=1` nos crons.

## Estado da migração

- Todas as rotas `app/api/**` normalizadas para os três remetentes e
  para a tipografia Inter (antes: ~10 nomes de remetente, 4 tipografias).
- `wrapEmail` aplicado em: boas-vindas (pais/parceiros/alerta interno),
  magic link, reset de password, pedido de avaliação (cron novo).
- Corpos inline antigos (contratos, stripe-webhook, cancelar/reembolso,
  broadcast, outreach) mantêm estrutura própria já com remetente e
  tipografia do sistema; migrar corpo a corpo para `wrapEmail` é
  trabalho incremental, sem mudar comportamento de envio.
