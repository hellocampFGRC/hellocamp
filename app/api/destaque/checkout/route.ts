import { NextResponse } from "next/server";
import Stripe from "stripe";
import { requireUser } from "@/lib/apiAuth";
import { PLANO_DESTAQUE, precoDestaqueMensal } from "@/lib/campoFlexivel";

export const dynamic = "force-dynamic";

/**
 * Plano Destaque: subscrição mensal Stripe (mensalidade opcional além da
 * comissão). Só parceiro autenticado, só campos próprios — validação no
 * servidor, preço da configuração central (lib/campoFlexivel).
 * A ativação acontece no webhook (checkout.session.completed).
 */
export async function POST(req: Request) {
  const auth = await requireUser(req);
  if (!auth.ok) return auth.response;
  const { user, admin, role } = auth.ctx;

  if (role === "autarquia" || role === "cliente") {
    return NextResponse.json(
      { error: "O Plano Destaque é para organizadores parceiros." },
      { status: 403 }
    );
  }

  const stripeKey = process.env.STRIPE_SECRET_KEY;
  if (!stripeKey) {
    return NextResponse.json(
      { error: "Pagamentos indisponíveis de momento." },
      { status: 503 }
    );
  }

  let body: { campoIds?: unknown; lang?: unknown };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Pedido inválido." }, { status: 400 });
  }
  const campoIds = Array.isArray(body.campoIds)
    ? body.campoIds.filter((x): x is string => typeof x === "string").slice(0, 20)
    : [];
  if (!campoIds.length) {
    return NextResponse.json(
      { error: "Escolha pelo menos um campo para destacar." },
      { status: 400 }
    );
  }
  const lang = body.lang === "en" ? "en" : "pt";

  // Campos têm de ser do próprio parceiro.
  const { data: campos, error } = await admin
    .from("campos")
    .select("id")
    .in("id", campoIds)
    .eq("organizador_id", user.id);
  if (error || !campos || campos.length !== campoIds.length) {
    return NextResponse.json(
      { error: "Só pode destacar campos seus." },
      { status: 403 }
    );
  }

  const preco = precoDestaqueMensal(campoIds.length);
  const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || "https://www.hellocamp.pt";
  const stripe = new Stripe(stripeKey);

  const session = await stripe.checkout.sessions.create({
    mode: "subscription",
    customer_email: user.email || undefined,
    line_items: [
      {
        price_data: {
          currency: PLANO_DESTAQUE.moeda,
          recurring: { interval: "month" },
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
          unit_amount: Math.round(preco * 100),
        },
        quantity: 1,
      },
    ],
    success_url: `${siteUrl}/${lang}/admin/destaque?estado=sucesso`,
    cancel_url: `${siteUrl}/${lang}/admin/destaque?estado=cancelado`,
    metadata: {
      tipo: "plano_destaque",
      parceiro_id: user.id,
      campo_ids: JSON.stringify(campoIds),
    },
    subscription_data: {
      metadata: { tipo: "plano_destaque", parceiro_id: user.id },
    },
  });

  return NextResponse.json({ url: session.url, precoMensal: preco });
}
