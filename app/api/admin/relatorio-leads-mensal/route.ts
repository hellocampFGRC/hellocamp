import { NextResponse } from "next/server";
import { SENDERS } from '@/lib/email';
import { requireRole, secretMatches } from '@/lib/apiAuth';
import { createClient } from "@supabase/supabase-js";

export const dynamic = "force-dynamic";

async function processarEnvioRelatorio(
  supabaseAdmin: any,
  resendKey: string,
  organizadorId: string,
  mesISO: string
) {
  const { data: perfil } = await supabaseAdmin
    .from("perfis")
    .select("*")
    .eq("id", organizadorId)
    .maybeSingle();

  if (!perfil) return { sent: false, reason: "Perfil não encontrado" };

  const { data: reservas } = await supabaseAdmin
    .from("reservas")
    .select("*, campos(nome, taxa_comissao)")
    .eq("organizador_id", organizadorId)
    .gte("created_at", `${mesISO}-01T00:00:00.000Z`)
    .lte("created_at", `${mesISO}-31T23:59:59.999Z`)
    .order("created_at", { ascending: true });

  const leads = (reservas || []).filter(
    (r: any) =>
      r.origem === "link_externo" ||
      String(r.status || "").toLowerCase().includes("lead") ||
      String(r.metodo_pagamento || "").toLowerCase().includes("externo")
  );

  if (leads.length === 0) {
    return { sent: false, reason: "Sem leads neste mês" };
  }

  const empresa =
    perfil.empresa_nome || perfil.nome_empresa || perfil.nome || "Parceiro";
  const emailParceiro = (perfil.email_publico || perfil.email || "").trim();
  const linkPortal = `https://www.hellocamp.pt/pt/admin/link-externo`;

  const totalPagos = leads.filter(
    (l: any) => l.status_lead_externo === "pago_confirmado"
  ).length;
  const totalPendentes = leads.filter(
    (l: any) =>
      !l.status_lead_externo ||
      l.status_lead_externo === "pendente_confirmacao"
  ).length;
  const volumePago = leads
    .filter((l: any) => l.status_lead_externo === "pago_confirmado")
    .reduce(
      (acc: number, l: any) =>
        acc + Number(l.valor_confirmado_parceiro || l.preco_total || 0),
      0
    );

  const linhasTabela = leads
    .map((l: any) => {
      const estadoLabel =
        l.status_lead_externo === "pago_confirmado"
          ? "✅ Pago & Confirmado"
          : l.status_lead_externo === "nao_concretizou"
          ? "❌ Não Concretizou"
          : "⏳ Por Confirmar";
      const val = Number(
        l.valor_confirmado_parceiro || l.preco_total || 0
      ).toFixed(0);
      return `
        <tr>
          <td style="padding: 8px; border-bottom: 1px solid #E2E8F0;">${new Date(
            l.created_at
          ).toLocaleDateString("pt-PT")}</td>
          <td style="padding: 8px; border-bottom: 1px solid #E2E8F0;"><strong>${
            l.nome_crianca || "-"
          }</strong><br/><span style="font-size: 11px; color: #64748B;">${
        l.nome_pai || ""
      } (${l.email_pai || ""})</span></td>
          <td style="padding: 8px; border-bottom: 1px solid #E2E8F0;">${
            l.campos?.nome || "-"
          }</td>
          <td style="padding: 8px; border-bottom: 1px solid #E2E8F0; text-align: right;">${val}€</td>
          <td style="padding: 8px; border-bottom: 1px solid #E2E8F0;">${estadoLabel}</td>
        </tr>
      `;
    })
    .join("");

  const html = `
    <div style="font-family: 'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; max-width: 720px; margin: 0 auto; background: #FFFFFF; border: 1px solid #E2E8F0; border-radius: 8px; overflow: hidden; color: #0F172A;">
      <div style="background: #0F172A; padding: 24px 28px; border-bottom: 4px solid #F59E0B;">
        <span style="display: inline-block; background: #2563EB; color: #FFFFFF; font-size: 10px; font-weight: 900; text-transform: uppercase; letter-spacing: 0.08em; padding: 4px 10px; border-radius: 4px; margin-bottom: 8px;">
          Reconciliação Mensal • Link Externo (${mesISO})
        </span>
        <h1 style="margin: 0; font-size: 20px; font-weight: 900; color: #FFFFFF;">
          ${empresa} — Participantes Encaminhados pela HelloCamp
        </h1>
      </div>

      <div style="padding: 24px 28px; font-size: 13px; line-height: 1.6; color: #1E293B;">
        <p style="margin-top: 0;">
          Apresentamos o resumo mensal de <strong>${mesISO}</strong> com todos os encarregados de educação e participantes que clicaram na página da <strong>${empresa}</strong> na HelloCamp e foram encaminhados para o vosso formulário externo:
        </p>

        <div style="background: #F8FAFC; border: 1px solid #E2E8F0; border-radius: 6px; padding: 14px; margin: 16px 0;">
          <strong>Total Encaminhados:</strong> ${leads.length} &nbsp;|&nbsp;
          <strong>Confirmados/Pagos:</strong> ${totalPagos} (${volumePago.toFixed(
    0
  )}€) &nbsp;|&nbsp;
          <strong>Por Confirmar:</strong> ${totalPendentes}
        </div>

        <table style="width: 100%; border-collapse: collapse; font-size: 12px; margin: 16px 0;">
          <thead>
            <tr style="background: #F1F5F9; text-align: left;">
              <th style="padding: 8px;">Data</th>
              <th style="padding: 8px;">Participante & Encarregado</th>
              <th style="padding: 8px;">Programa</th>
              <th style="padding: 8px; text-align: right;">Valor</th>
              <th style="padding: 8px;">Estado</th>
            </tr>
          </thead>
          <tbody>${linhasTabela}</tbody>
        </table>

        <div style="background: #FFFBEB; border: 1px solid #F59E0B; border-radius: 6px; padding: 14px; margin: 18px 0; font-size: 12px; color: #78350F;">
          <strong>⚖️ Nota Contratual e Auditoria:</strong> Nos termos do Anexo 1 do Contrato Global de Parceria, a entidade encontra-se vinculada a confirmar no portal quais os participantes que efetuaram pagamento. A HelloCamp envia formulários de satisfação e verificação de presença diretamente aos pais e participantes encaminhados para auditar a veracidade das declarações.
        </div>

        <div style="text-align: center; margin-top: 22px;">
          <a href="${linkPortal}" target="_blank" style="display: inline-block; background: #16A34A; color: #FFFFFF; text-decoration: none; font-size: 12px; font-weight: 900; text-transform: uppercase; letter-spacing: 0.06em; padding: 12px 24px; border-radius: 6px;">
            Validar Inscrições no Portal Parceiro →
          </a>
        </div>
      </div>
    </div>
  `;

  const destinatarios = Array.from(
    new Set([emailParceiro, "info@hellocamp.pt"].filter(Boolean))
  );

  await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${resendKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      from: SENDERS.parceiros,
      to: destinatarios,
      subject: `📋 [Reconciliação Mensal ${mesISO}] ${empresa} — ${leads.length} Encaminhados HelloCamp`,
      html,
    }),
  });

  return { sent: true, total: leads.length };
}

// Disparo manual a partir do Portal Parceiro ou SuperAdmin
export async function POST(req: Request) {
  try {
    const auth = await requireRole(req, ['organizador', 'autarquia', 'parceiro', 'admin']);
    if (!auth.ok) return auth.response;
    const { organizadorId, mes } = await req.json();
    if (!auth.ctx.isSuperadmin && organizadorId !== auth.ctx.user.id) {
      return NextResponse.json({ error: 'Sem permissão.' }, { status: 403 });
    }
    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!;
    const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY!;
    const resendKey = process.env.RESEND_API_KEY!;

    if (!supabaseUrl || !serviceRoleKey || !resendKey) {
      return NextResponse.json(
        { error: "Configuração Resend/Supabase em falta no servidor." },
        { status: 500 }
      );
    }

    const supabaseAdmin = createClient(supabaseUrl, serviceRoleKey, {
      auth: { autoRefreshToken: false, persistSession: false },
    });

    const mesTarget = mes || new Date().toISOString().slice(0, 7);
    const res = await processarEnvioRelatorio(
      supabaseAdmin,
      resendKey,
      organizadorId,
      mesTarget
    );

    if (!res.sent) {
      return NextResponse.json({ error: res.reason }, { status: 400 });
    }

    return NextResponse.json({ success: true, total: res.total });
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}

// Disparo automático mensal (Vercel Cron) para todos os parceiros com link_externo
export async function GET(req: Request) {
  const authHeader = req.headers.get("authorization") || "";
  const token = authHeader.toLowerCase().startsWith("bearer ") ? authHeader.slice(7) : null;
  if (!secretMatches(token, process.env.CRON_SECRET)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!;
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY!;
  const resendKey = process.env.RESEND_API_KEY!;

  const supabaseAdmin = createClient(supabaseUrl, serviceRoleKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });

  const { data: parceirosExternos } = await supabaseAdmin
    .from("perfis")
    .select("id")
    .eq("role", "organizador")
    .eq("modalidade_reserva", "link_externo");

  const mesAtual = new Date().toISOString().slice(0, 7);
  let enviados = 0;

  for (const p of parceirosExternos || []) {
    const r = await processarEnvioRelatorio(
      supabaseAdmin,
      resendKey,
      p.id,
      mesAtual
    );
    if (r.sent) enviados++;
  }

  return NextResponse.json({ success: true, enviados, mes: mesAtual });
}