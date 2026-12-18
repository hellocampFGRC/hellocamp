// Plano Destaque no Stripe da HelloCamp (conta PLATAFORMA).
// Nunca usar Stripe Connect do parceiro aqui: a mensalidade é receita da
// HelloCamp, por isso a sessão é criada sem `stripeAccount`, sem
// `transfer_data` e sem `on_behalf_of` — o dinheiro entra na conta
// associada a STRIPE_SECRET_KEY. As reservas de campos é que usam
// Connect (transfer_data para o parceiro) em /api/stripe-checkout.

import type Stripe from "stripe";

/** Metadata Stripe: máx. 500 caracteres por valor (UUIDs em JSON). */
export const MAX_CAMPOS_DESTAQUE = 10;

export interface CheckoutDestaqueInput {
  parceiroId: string;
  campoIds: string[];
  lang: "pt" | "en";
  siteUrl: string;
  precoMensal: number;
  moeda: string;
  /** Customer Stripe já existente do parceiro (reutilizar, não duplicar). */
  customerId?: string | null;
  email?: string | null;
  logoUrl?: string | null;
}

export function construirCheckoutDestaque(
  input: CheckoutDestaqueInput
): Stripe.Checkout.SessionCreateParams {
  const { lang, campoIds } = input;
  const siteUrl = input.siteUrl.replace(/\/$/, "");
  const metadata = {
    tipo: "plano_destaque",
    parceiro_id: input.parceiroId,
    campo_ids: JSON.stringify(campoIds),
  };

  return {
    mode: "subscription",
    locale: lang === "en" ? "en" : "pt",
    client_reference_id: input.parceiroId,
    ...(input.customerId
      ? {
          customer: input.customerId,
          customer_update: { address: "auto" as const, name: "auto" as const },
        }
      : { customer_email: input.email || undefined }),
    // Fatura mensal da subscrição com dados completos do parceiro:
    // morada de faturação obrigatória + NIF/VAT recolhido no checkout.
    billing_address_collection: "required",
    tax_id_collection: { enabled: true },
    line_items: [
      {
        price_data: {
          currency: input.moeda,
          recurring: { interval: "month" },
          // Preço anunciado com IVA incluído.
          tax_behavior: "inclusive",
          product_data: {
            name:
              lang === "en"
                ? "HelloCamp Featured Plan"
                : "Plano Destaque HelloCamp",
            description:
              lang === "en"
                ? `Top of search for ${campoIds.length} camp(s) + Instagram marketing. Cancel anytime.`
                : `Topo das pesquisas para ${campoIds.length} campo(s) + marketing no Instagram. Cancele quando quiser.`,
          },
          unit_amount: Math.round(input.precoMensal * 100),
        },
        quantity: 1,
      },
    ],
    branding_settings: {
      display_name: "HelloCamp",
      background_color: "#FFFFFF",
      button_color: "#2563EB",
      border_style: "rounded",
      font_family: "inter",
      logo: {
        type: "url",
        url: input.logoUrl || `${siteUrl}/icon.png`,
      },
    },
    custom_text: {
      submit: {
        message:
          lang === "en"
            ? "Monthly subscription billed by HelloCamp. Invoice sent by email; cancel anytime in the partner portal."
            : "Subscrição mensal faturada pela HelloCamp. Fatura enviada por email; cancele quando quiser no portal do parceiro.",
      },
    },
    success_url: `${siteUrl}/${lang}/admin/destaque?estado=sucesso`,
    cancel_url: `${siteUrl}/${lang}/admin/destaque?estado=cancelado`,
    metadata,
    subscription_data: {
      description:
        lang === "en"
          ? "HelloCamp Featured Plan (monthly)"
          : "Plano Destaque HelloCamp (mensal)",
      metadata,
    },
  };
}

/** Fim do período pago a partir de uma subscrição/invoice Stripe. */
export function fimPeriodoDestaque(
  periodoFimSegundos?: number | null,
  agora = new Date()
): string {
  if (periodoFimSegundos && periodoFimSegundos * 1000 > agora.getTime()) {
    return new Date(periodoFimSegundos * 1000).toISOString();
  }
  return new Date(agora.getTime() + 31 * 24 * 3600 * 1000).toISOString();
}
