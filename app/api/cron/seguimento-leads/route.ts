import { NextResponse } from "next/server";
import { Resend } from "resend";
import { getServiceClient } from "@/lib/apiAuth";
import { secretMatches } from "@/lib/secret";
import { SENDERS, wrapEmail, escapeHtml } from "@/lib/email";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

/**
 * Seguimento (Fase 3), CRON_SECRET fail-closed, `?dry=1` sem enviar:
 * 1. Pré-reservas: campo abriu vagas (ativo e já não em_breve) → email.
 * 2. Leads externas: 2 dias após o fim do campo → "como correu?"
 *    (verificação de reserva/comissão).
 * Requer migration Fase 3; sem tabelas/colunas, devolve nota sem erro.
 */
export async function GET(req: Request) {
  const token = (req.headers.get("authorization") || "").replace(/^Bearer\s+/i, "").trim();
  if (!secretMatches(token, process.env.CRON_SECRET)) {
    return NextResponse.json({ error: "Não autorizado." }, { status: 401 });
  }
  const admin = getServiceClient();
  if (!admin) return NextResponse.json({ error: "Configuração em falta." }, { status: 500 });
  const dry = new URL(req.url).searchParams.get("dry") === "1";
  const resend = process.env.RESEND_API_KEY ? new Resend(process.env.RESEND_API_KEY) : null;
  let preReservasNotificadas = 0;
  let posCampoEnviados = 0;

  // 1. Pré-reservas com vagas abertas
  const { data: preReservas } = await admin
    .from("pre_reservas")
    .select("id, campo_id, nome, email, lang")
    .is("notificado_em", null)
    .limit(200)
    .then((r) => r, () => ({ data: null }));
  for (const pr of preReservas || []) {
    const { data: campo } = await admin
      .from("campos")
      .select("id, nome, slug, ativo, em_breve")
      .eq("id", pr.campo_id)
      .maybeSingle();
    if (!campo || campo.ativo !== true || campo.em_breve === true) continue;
    const isEn = pr.lang === "en";
    if (!dry && resend) {
      const { error } = await resend.emails.send({
        from: SENDERS.reservas,
        to: pr.email,
        subject: isEn ? `Places are open: ${campo.nome}` : `Vagas abertas: ${campo.nome}`,
        html: wrapEmail({
          lang: isEn ? "en" : "pt",
          title: isEn ? "Good news — places are open!" : "Boas notícias — vagas abertas!",
          bodyHtml: `<p>${isEn ? "Hello" : "Olá"} <strong>${escapeHtml(pr.nome)}</strong>,</p><p>${isEn ? `Bookings for <strong>${escapeHtml(campo.nome)}</strong> are now open. You asked to be notified first — places are limited.` : `As inscrições para <strong>${escapeHtml(campo.nome)}</strong> já abriram. Pediu para ser avisado primeiro — as vagas são limitadas.`}</p>`,
          cta: {
            href: `https://www.hellocamp.pt/${isEn ? "en" : "pt"}/campo/${campo.slug || campo.id}`,
            label: isEn ? "Book now" : "Reservar agora",
          },
        }),
      });
      if (!error) {
        preReservasNotificadas++;
        await admin.from("pre_reservas").update({ notificado_em: new Date().toISOString() }).eq("id", pr.id);
      }
    } else if (dry) preReservasNotificadas++;
  }

  // 2. Leads externas pós-campo
  const limite = new Date(Date.now() - 2 * 24 * 3_600_000).toISOString().slice(0, 10);
  const { data: leads } = await admin
    .from("leads_externas")
    .select("id, nome_cliente, email_cliente, turno_interesse, data_fim, idioma")
    .is("email_pos_campo_em", null)
    .not("data_fim", "is", null)
    .lte("data_fim", limite)
    .limit(100)
    .then((r) => r, () => ({ data: null }));
  for (const lead of leads || []) {
    if (!lead.email_cliente) continue;
    const isEn = lead.idioma === "en";
    if (!dry && resend) {
      const { error } = await resend.emails.send({
        from: SENDERS.reservas,
        to: lead.email_cliente,
        subject: isEn ? "How was the camp?" : "Como correu o campo?",
        html: wrapEmail({
          lang: isEn ? "en" : "pt",
          title: isEn ? "How was it?" : "Como correu?",
          bodyHtml: `<p>${isEn ? "Hello" : "Olá"} <strong>${escapeHtml(lead.nome_cliente || "")}</strong>,</p><p>${isEn ? "You found this camp through HelloCamp and booked with the organizer. Did everything go well? A quick reply helps us verify bookings and improve." : "Encontrou este campo através da HelloCamp e reservou com o organizador. Correu tudo bem? Uma resposta rápida ajuda-nos a verificar reservas e a melhorar."}</p>`,
          cta: {
            href: `https://www.hellocamp.pt/${isEn ? "en" : "pt"}/pesquisa`,
            label: isEn ? "Discover more camps" : "Descobrir mais campos",
          },
        }),
      });
      if (!error) {
        posCampoEnviados++;
        await admin.from("leads_externas").update({ email_pos_campo_em: new Date().toISOString() }).eq("id", lead.id);
      }
    } else if (dry) posCampoEnviados++;
  }

  return NextResponse.json({ dry, preReservasNotificadas, posCampoEnviados });
}
