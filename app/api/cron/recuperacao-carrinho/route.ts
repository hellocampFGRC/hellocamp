import { NextResponse } from "next/server";
import { Resend } from "resend";
import { getServiceClient } from "@/lib/apiAuth";
import { secretMatches } from "@/lib/secret";
import { SENDERS, wrapEmail, escapeHtml } from "@/lib/email";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

/**
 * Recuperação de carrinho abandonado: +2h, +1 dia, +1 semana.
 * CRON_SECRET fail-closed. `?dry=1` lista sem enviar.
 * Requer tabela carrinhos_abandonados (migration Fase 3).
 */
const ETAPAS = [
  { coluna: "email_2h_em", horas: 2, assuntoPt: "O seu carrinho HelloCamp está guardado", assuntoEn: "Your HelloCamp cart is saved" },
  { coluna: "email_1d_em", horas: 24, assuntoPt: "Ainda a pensar nos campos de férias?", assuntoEn: "Still thinking about holiday camps?" },
  { coluna: "email_1sem_em", horas: 24 * 7, assuntoPt: "Último lembrete: vagas limitadas nos campos", assuntoEn: "Last reminder: camp places are limited" },
] as const;

export async function GET(req: Request) {
  const token = (req.headers.get("authorization") || "").replace(/^Bearer\s+/i, "").trim();
  if (!secretMatches(token, process.env.CRON_SECRET)) {
    return NextResponse.json({ error: "Não autorizado." }, { status: 401 });
  }
  const admin = getServiceClient();
  if (!admin) return NextResponse.json({ error: "Configuração em falta." }, { status: 500 });
  const dry = new URL(req.url).searchParams.get("dry") === "1";
  const agora = Date.now();
  const resend = process.env.RESEND_API_KEY ? new Resend(process.env.RESEND_API_KEY) : null;

  const { data: carrinhos, error } = await admin
    .from("carrinhos_abandonados")
    .select("*")
    .eq("consentimento", true)
    .is("convertido_em", null)
    .order("created_at", { ascending: true })
    .limit(200);
  if (error) {
    return NextResponse.json({ dry, enviados: 0, nota: "Tabela por criar (migration Fase 3)." });
  }

  let enviados = 0;
  for (const c of carrinhos || []) {
    const idadeHoras = (agora - new Date(c.created_at).getTime()) / 3_600_000;
    if (idadeHoras > 24 * 14) continue;
    const etapa = ETAPAS.find((e) => idadeHoras >= e.horas && !c[e.coluna]);
    if (!etapa) continue;
    const isEn = c.lang === "en";
    const items = Array.isArray(c.items) ? c.items : [];
    const lista = items
      .map((i: Record<string, unknown>) => `<li><strong>${escapeHtml(i.nome || "Campo")}</strong>${i.precoTotal ? ` — ${escapeHtml(i.precoTotal)}€` : ""}</li>`)
      .join("");
    if (!dry && resend) {
      const { error: sendError } = await resend.emails.send({
        from: SENDERS.reservas,
        to: c.email,
        subject: isEn ? etapa.assuntoEn : etapa.assuntoPt,
        html: wrapEmail({
          lang: isEn ? "en" : "pt",
          title: isEn ? "Your cart is waiting" : "O seu carrinho está à espera",
          bodyHtml: `<p>${isEn ? "You left these camps in your cart. Places are limited and dates fill up fast:" : "Deixou estes campos no carrinho. As vagas são limitadas e as datas esgotam depressa:"}</p><ul style="padding-left:20px;color:#475569;">${lista}</ul>`,
          cta: {
            href: `https://www.hellocamp.pt/${isEn ? "en" : "pt"}/carrinho`,
            label: isEn ? "Finish booking" : "Finalizar reserva",
          },
          marketing: true,
          unsubscribeUrl: `https://www.hellocamp.pt/pt/unsubscribe?email=${encodeURIComponent(c.email)}`,
        }),
      });
      if (!sendError) {
        enviados++;
        await admin
          .from("carrinhos_abandonados")
          .update({ [etapa.coluna]: new Date().toISOString() })
          .eq("id", c.id);
      }
    } else if (dry) {
      enviados++;
    }
    if (enviados >= 50) break;
  }
  return NextResponse.json({ dry, enviados });
}
