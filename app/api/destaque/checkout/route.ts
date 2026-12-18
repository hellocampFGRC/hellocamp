import { NextResponse } from "next/server";
import Stripe from "stripe";
import { requireUser } from "@/lib/apiAuth";
import { PLANO_DESTAQUE, precoDestaqueMensal } from "@/lib/campoFlexivel";
import {
  construirCheckoutDestaque,
  MAX_CAMPOS_DESTAQUE,
} from "@/lib/stripeDestaque";

export const dynamic = "force-dynamic";

/**
 * Plano Destaque: subscrição mensal no Stripe da HelloCamp (conta
 * plataforma — sem Connect/transfer_data: a mensalidade é receita
 * HelloCamp). Só parceiro autenticado, só campos próprios — validação no
 * servidor, preço da configuração central (lib/campoFlexivel).
 * A ativação/renovação acontece no webhook.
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
    ? [...new Set(body.campoIds.filter((x): x is string => typeof x === "string"))]
        .slice(0, MAX_CAMPOS_DESTAQUE)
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

  // Reutilizar o customer Stripe do parceiro se já existir (coluna da
  // migration do Destaque; sem ela, degrada para customer_email).
  let customerId: string | null = null;
  const { data: perfil } = await admin
    .from("perfis")
    .select("plano_destaque_stripe_customer")
    .eq("id", user.id)
    .maybeSingle();
  if (perfil?.plano_destaque_stripe_customer) {
    customerId = perfil.plano_destaque_stripe_customer;
  }

  const session = await stripe.checkout.sessions.create(
    construirCheckoutDestaque({
      parceiroId: user.id,
      campoIds,
      lang,
      siteUrl,
      precoMensal: preco,
      moeda: PLANO_DESTAQUE.moeda,
      customerId,
      email: user.email,
      logoUrl: process.env.STRIPE_CHECKOUT_LOGO_URL || null,
    })
  );

  return NextResponse.json({ url: session.url, precoMensal: preco });
}
