import { NextResponse } from 'next/server';
import { requireRole } from '@/lib/apiAuth';
import Stripe from 'stripe';
import { createClient } from '@supabase/supabase-js';

// Stripe Connect do parceiro.
// action "status": lê o estado real da conta (sem criar nada) — ter
// stripe_account_id NÃO significa onboarding completo nem payouts ativos.
// action "onboard" (default): cria conta Express se preciso e devolve o
// link de onboarding; volta para /{lang}/admin/faturacao.
export async function POST(req: Request) {
  const auth = await requireRole(req, ['organizador', 'autarquia', 'parceiro', 'admin']);
  if (!auth.ok) return auth.response;
  const stripeSecretKey = process.env.STRIPE_SECRET_KEY;
  if (!stripeSecretKey) {
    return NextResponse.json({ error: 'Stripe não configurado no servidor.' }, { status: 500 });
  }
  const supabaseAdmin = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!
  );
  const stripe = new Stripe(stripeSecretKey);

  try {
    const body = await req.json().catch(() => ({}));
    const userId = auth.ctx.isSuperadmin && body.userId ? body.userId : auth.ctx.user.id;
    const lang = body.lang === 'en' ? 'en' : 'pt';
    const siteUrl = (process.env.NEXT_PUBLIC_SITE_URL || 'https://www.hellocamp.pt').replace(/\/$/, '');

    const { data: perfil } = await supabaseAdmin
      .from('perfis')
      .select('stripe_account_id, email')
      .eq('id', userId)
      .maybeSingle();
    if (!perfil) return NextResponse.json({ error: 'Perfil não encontrado.' }, { status: 404 });

    let stripeAccountId: string | null = perfil.stripe_account_id || null;

    if (body.action === 'status') {
      if (!stripeAccountId) {
        return NextResponse.json({ connected: false, detailsSubmitted: false, chargesEnabled: false, payoutsEnabled: false, requirementsDue: [] });
      }
      const account = await stripe.accounts.retrieve(stripeAccountId);
      return NextResponse.json({
        connected: true,
        detailsSubmitted: Boolean(account.details_submitted),
        chargesEnabled: Boolean(account.charges_enabled),
        payoutsEnabled: Boolean(account.payouts_enabled),
        requirementsDue: account.requirements?.currently_due || [],
      });
    }

    if (!stripeAccountId) {
      const account = await stripe.accounts.create({
        type: 'express',
        email: perfil.email || undefined,
        capabilities: {
          card_payments: { requested: true },
          transfers: { requested: true },
        },
      });
      stripeAccountId = account.id;
      const { error } = await supabaseAdmin
        .from('perfis')
        .update({ stripe_account_id: stripeAccountId })
        .eq('id', userId);
      if (error) throw error;
    }

    const accountLink = await stripe.accountLinks.create({
      account: stripeAccountId,
      refresh_url: `${siteUrl}/${lang}/admin/faturacao?stripe=refresh`,
      return_url: `${siteUrl}/${lang}/admin/faturacao?stripe=return`,
      type: 'account_onboarding',
    });
    return NextResponse.json({ url: accountLink.url });
  } catch (err) {
    console.error('stripe-connect:', err instanceof Error ? err.message : err);
    return NextResponse.json({ error: 'Não foi possível contactar a Stripe. Tente novamente.' }, { status: 502 });
  }
}
