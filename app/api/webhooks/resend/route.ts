import { NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';
import { Webhook } from 'svix';

export const dynamic = 'force-dynamic';

const supabaseAdmin = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!
);

export async function POST(req: Request) {
  try {
    // 1. VERIFICAÇÃO DE ASSINATURA (svix) — fail-closed.
    // Requer RESEND_WEBHOOK_SECRET (whsec_...) do painel da Resend.
    const secret = process.env.RESEND_WEBHOOK_SECRET;
    if (!secret) {
      return NextResponse.json({ error: "Webhook não configurado." }, { status: 401 });
    }
    const rawBody = await req.text();
    let payload: { type?: string; event?: string; data?: { tags?: unknown }; tags?: unknown };
    try {
      payload = new Webhook(secret).verify(rawBody, {
        "svix-id": req.headers.get("svix-id") || "",
        "svix-timestamp": req.headers.get("svix-timestamp") || "",
        "svix-signature": req.headers.get("svix-signature") || "",
      }) as typeof payload;
    } catch {
      return NextResponse.json({ error: "Assinatura inválida." }, { status: 401 });
    }

    // 2. EXTRAIR DADOS (formato Resend: { type, data: { tags } })
    const eventType = String(payload.type || payload.event || "").replace(/^email\./, "");
    const tags = payload.data?.tags || payload.tags;
    const broadcastId = Array.isArray(tags) && tags.length > 0
      ? (typeof tags[0] === "string" ? tags[0] : tags[0]?.value)
      : null;

    if (!broadcastId) {
      return NextResponse.json({ message: "Evento ignorado: Não pertence a uma campanha da HelloCamp." }, { status: 200 });
    }

    // 3. MAPEAR EVENTOS DA BREVO PARA A BASE DE DADOS
    let updateField = '';
    if (eventType === 'delivered') updateField = 'total_entregues';
    else if (eventType === 'opened' || eventType === 'unique_opened') updateField = 'total_abertos';
    else if (eventType === 'click' || eventType === 'clicked') updateField = 'total_cliques';
    else if (eventType === 'bounced' || eventType === 'hardBounced' || eventType === 'softBounced' || eventType === 'spam' || eventType === 'invalid') updateField = 'total_falhas';

    // 4. INCREMENTAR AS ESTATÍSTICAS
    if (updateField) {
      const { data: campanha } = await supabaseAdmin
        .from('email_broadcasts')
        .select(updateField)
        .eq('id', broadcastId)
        .single();

      // Sem erros de TypeScript
      const valorAtual = (campanha as Record<string, any>)?.[updateField] || 0;

      await supabaseAdmin
        .from('email_broadcasts')
        .update({ [updateField]: valorAtual + 1 })
        .eq('id', broadcastId);
    }

    return NextResponse.json({ received: true }, { status: 200 });

  } catch (err: any) {
    console.error("Erro no Webhook da Resend:", err);
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}