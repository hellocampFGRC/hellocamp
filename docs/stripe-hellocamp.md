# Stripe HelloCamp — contas, Plano Destaque e configuração

## Duas utilizações distintas (não confundir)

| Fluxo | Conta Stripe | Como |
|---|---|---|
| Reservas de campos | Connect do parceiro | `/api/stripe-checkout` usa `transfer_data.destination` = conta do parceiro + `application_fee_amount` (comissão HelloCamp) |
| Plano Destaque (mensalidade) | **Conta plataforma HelloCamp** | `/api/destaque/checkout` cria a subscrição **sem** `stripeAccount`/`transfer_data`/`on_behalf_of`: entra direto na conta de `STRIPE_SECRET_KEY` |

## O que o código já faz (Plano Destaque)

- Checkout de subscrição mensal em PT/EN, preço central (`lib/campoFlexivel`), até 10 campos (limite de metadata Stripe).
- Reutiliza o Customer Stripe do parceiro (`perfis.plano_destaque_stripe_customer`) quando existe.
- Fatura: subscrição gera invoice mensal automática; checkout recolhe morada de faturação (`billing_address_collection: required`) e NIF/VAT (`tax_id_collection`); preço com IVA incluído (`tax_behavior: inclusive`).
- Branding do checkout por código: nome HelloCamp, botão azul `#2563EB`, fundo branco, fonte Inter, logo `https://www.hellocamp.pt/icon.png` (substituível com env `STRIPE_CHECKOUT_LOGO_URL`).
- Portal de cliente: `POST /api/destaque/portal` abre o Billing Portal (faturas, cartão, cancelamento) — botão em `/admin/destaque` quando o plano está ativo.
- Webhook `/api/stripe-webhook`: `checkout.session.completed` ativa; `invoice.paid` e `customer.subscription.updated` (active) estendem até ao fim do período pago; `customer.subscription.deleted`/canceled/unpaid desativa; `past_due` mantém até `destaque_ate` expirar.
- Sem a migration `20261218000004` executada, o pagamento é registado na Stripe mas o destaque não ativa na BD (degrada sem erro).

## Configuração no dashboard Stripe (só o dono da conta)

1. **Webhook**: Developers → Webhooks → endpoint `https://www.hellocamp.pt/api/stripe-webhook`, eventos: `checkout.session.completed`, `checkout.session.async_payment_succeeded`, `invoice.paid`, `customer.subscription.updated`, `customer.subscription.deleted`. Copiar o signing secret para a env `STRIPE_WEBHOOK_SECRET` na Vercel.
2. **Customer Portal**: Settings → Billing → Customer portal → ativar; permitir atualizar método de pagamento, ver faturas e cancelar subscrição (no fim do período). Sem isto, `/api/destaque/portal` responde 503.
3. **Faturas/invoices**: Settings → Billing → Invoices → nome legal, morada, NIF da HelloCamp e logo; ativar envio automático de faturas e recibos por email (Settings → Emails). Isto define o cabeçalho fiscal das invoices — não é configurável por código de checkout.
4. **Branding global**: Settings → Branding → logo, ícone e cores (aplica a invoices, emails e portal; o checkout já recebe branding por código).
5. **Métodos de pagamento**: Settings → Payments → ativar Cartão e, se quiserem débito direto recorrente, SEPA Direct Debit (o código não força métodos; usa os ativos no dashboard). MB WAY não suporta subscrições recorrentes.
6. **Stripe Tax** (opcional): se ativarem cálculo automático de IVA, rever `tax_behavior: inclusive` e registos fiscais antes — não ativar sem aconselhamento contabilístico.
7. **Chaves**: `STRIPE_SECRET_KEY` (conta plataforma) e `STRIPE_WEBHOOK_SECRET` só nas envs da Vercel; nunca no código/chat. Testar primeiro em modo test com as chaves `sk_test_…` num preview.
