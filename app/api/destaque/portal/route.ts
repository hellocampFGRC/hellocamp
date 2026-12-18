import { NextResponse } from "next/server";
import Stripe from "stripe";
import { requireUser } from "@/lib/apiAuth";

export const dynamic = "force-dynamic";

/**
 * Portal de cliente Stripe (conta plataforma HelloCamp): o parceiro vê
 * faturas/invoices do Plano Destaque, atualiza cartão e cancela a
 * subscrição. Requer a configuração do Customer Portal no dashboard
 * Stripe (Settings → Billing → Customer portal); sem ela, a Stripe
 * devolve erro e respondemos 503 com mensagem clara.
 */
export async function POST(req: Request) {
  const auth = await requireUser(req);
  if (!auth.ok) return auth.response;
  const { user, admin } = auth.ctx;

  const stripeKey = process.env.STRIPE_SECRET_KEY;
  if (!stripeKey) {
    return NextResponse.json(
      { error: "Pagamentos indisponíveis de momento." },
      { status: 503 }
    );
  }

  let lang = "pt";
  try {
    const body = await req.json();
    if (body?.lang === "en") lang = "en";
  } catch {
    // corpo opcional
  }

  const { data: perfil, error } = await admin
    .from("perfis")
    .select("plano_destaque_stripe_customer")
    .eq("id", user.id)
    .maybeSingle();
  const customerId = perfil?.plano_destaque_stripe_customer;
  if (error || !customerId) {
    return NextResponse.json(
      {
        error:
          lang === "en"
            ? "No Featured Plan subscription found for this account yet."
            : "Ainda não há subscrição do Plano Destaque nesta conta.",
      },
      { status: 404 }
    );
  }

  const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || "https://www.hellocamp.pt";
  const stripe = new Stripe(stripeKey);
  try {
    const session = await stripe.billingPortal.sessions.create({
      customer: customerId,
      return_url: `${siteUrl}/${lang}/admin/destaque`,
      locale: lang === "en" ? "en" : "pt",
    });
    return NextResponse.json({ url: session.url });
  } catch {
    return NextResponse.json(
      {
        error:
          lang === "en"
            ? "Billing portal unavailable. Please contact HelloCamp."
            : "Portal de faturação indisponível. Contacte a HelloCamp.",
      },
      { status: 503 }
    );
  }
}
