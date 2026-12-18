import { NextResponse } from "next/server";
import { Resend } from "resend";
import { getServiceClient } from "@/lib/apiAuth";
import { secretMatches } from "@/lib/secret";
import { SENDERS, wrapEmail, escapeHtml } from "@/lib/email";
import { devePedirAvaliacao } from "@/lib/reviews";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

/**
 * Pedido automático de avaliação 48h após o fim do programa (Fase 3).
 * Protegido por CRON_SECRET (fail-closed). `?dry=1` lista candidatos
 * sem enviar. Máx. 50 emails por execução.
 */
export async function GET(req: Request) {
  const authHeader = req.headers.get("authorization") || "";
  const token = authHeader.toLowerCase().startsWith("bearer ")
    ? authHeader.slice(7).trim()
    : "";
  if (!secretMatches(token, process.env.CRON_SECRET)) {
    return NextResponse.json({ error: "Não autorizado." }, { status: 401 });
  }
  const admin = getServiceClient();
  if (!admin) {
    return NextResponse.json({ error: "Configuração em falta." }, { status: 500 });
  }
  const dry = new URL(req.url).searchParams.get("dry") === "1";
  const agora = new Date();

  // pedido_avaliacao_em existe após a migration Fase 3; sem ela,
  // a janela 48h-14d + verificação de review existente evita duplicados
  // na prática, e a marcação é simplesmente ignorada.
  let reservas: Record<string, unknown>[] = [];
  const comColuna = await admin
    .from("reservas")
    .select("id, campo_id, email_encarregado, nome_encarregado, status, status_pagamento, data_selecionada, pedido_avaliacao_em")
    .is("pedido_avaliacao_em", null)
    .not("data_selecionada", "is", null)
    .limit(500);
  if (!comColuna.error) {
    reservas = comColuna.data || [];
  } else {
    const semColuna = await admin
      .from("reservas")
      .select("id, campo_id, email_encarregado, nome_encarregado, status, status_pagamento, data_selecionada")
      .not("data_selecionada", "is", null)
      .limit(500);
    reservas = semColuna.data || [];
  }

  const candidatos = reservas
    .filter((r) => r.email_encarregado && devePedirAvaliacao(r, agora))
    .slice(0, 50);

  const resend = process.env.RESEND_API_KEY ? new Resend(process.env.RESEND_API_KEY) : null;
  let enviados = 0;
  const detalhes: { reserva: string; campo?: string; enviado: boolean }[] = [];

  for (const reserva of candidatos) {
    const { data: jaAvaliada } = await admin
      .from("reviews")
      .select("id")
      .eq("reserva_id", reserva.id as string)
      .maybeSingle()
      .then((r) => r, () => ({ data: null }));
    if (jaAvaliada) continue;

    const { data: campo } = await admin
      .from("campos")
      .select("nome")
      .eq("id", reserva.campo_id as string)
      .maybeSingle();
    const nomeCampo = campo?.nome || "o programa HelloCamp";
    const url = `https://www.hellocamp.pt/pt/cliente/avaliar/${reserva.id}`;

    if (!dry && resend) {
      const { error } = await resend.emails.send({
        from: SENDERS.reservas,
        to: reserva.email_encarregado as string,
        subject: `Como correu ${nomeCampo}? Avalie em 1 minuto`,
        html: wrapEmail({
          title: "Como correu a experiência?",
          preheader: "A sua avaliação ajuda outras famílias a escolher.",
          bodyHtml: `<p>Olá <strong>${escapeHtml(reserva.nome_encarregado || "")}</strong>,</p>
<p>Esperamos que <strong>${escapeHtml(nomeCampo)}</strong> tenha corrido muito bem. A sua avaliação — só de famílias com reserva confirmada — ajuda outras famílias a decidir e o organizador a melhorar.</p>
<p>Demora menos de um minuto.</p>`,
          cta: { href: url, label: "Avaliar a experiência" },
        }),
      });
      if (!error) {
        enviados++;
        await admin
          .from("reservas")
          .update({ pedido_avaliacao_em: agora.toISOString() })
          .eq("id", reserva.id as string)
          .then(() => undefined, () => undefined);
      }
    }
    detalhes.push({ reserva: String(reserva.id), campo: nomeCampo, enviado: !dry && !!resend });
  }

  return NextResponse.json({ dry, candidatos: candidatos.length, enviados, detalhes });
}
