/**
 * Sistema único de emails HelloCamp (Fase 3).
 *
 * Três remetentes consistentes, uma tipografia (Inter com fallbacks
 * seguros para clientes de email), paleta da marca e rodapé legal.
 * Todos os emails novos passam por `wrapEmail`; as rotas antigas foram
 * normalizadas para estes remetentes e esta tipografia.
 */

export const EMAIL_FONT =
  "'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif";

export const EMAIL_COLORS = {
  ink: "#0F172A",
  muted: "#475569",
  faint: "#94A3B8",
  border: "#E2E8F0",
  bg: "#F8FAFC",
  brand: "#2563EB",
  accent: "#F59E0B",
  green: "#16A34A",
} as const;

/** Os únicos três remetentes da plataforma. */
export const SENDERS = {
  /** Famílias, conta, contacto geral. */
  geral: "HelloCamp <info@hellocamp.pt>",
  /** Organizadores/autarquias/parceiros. */
  parceiros: "HelloCamp Parceiros <parceiros@hellocamp.pt>",
  /** Reservas, pagamentos, reembolsos, avaliações. */
  reservas: "HelloCamp Reservas <info@hellocamp.pt>",
} as const;

export type SenderKey = keyof typeof SENDERS;

export function escapeHtml(value: unknown): string {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

export function emailButton(href: string, label: string): string {
  return `<div style="text-align:center;margin:28px 0;"><a href="${escapeHtml(href)}" style="display:inline-block;background:${EMAIL_COLORS.green};color:#ffffff;font-weight:800;font-size:13px;letter-spacing:0.04em;padding:15px 30px;border-radius:8px;text-decoration:none;">${escapeHtml(label)}</a></div>`;
}

export interface WrapEmailOptions {
  /** Título visível no topo do corpo. */
  title: string;
  /** HTML do corpo (já escapado onde vem de utilizadores). */
  bodyHtml: string;
  lang?: "pt" | "en";
  /** Texto de pré-visualização na caixa de entrada. */
  preheader?: string;
  cta?: { href: string; label: string };
  /** Emails de marketing/outreach levam link de remoção. */
  marketing?: boolean;
  unsubscribeUrl?: string;
}

export function wrapEmail(opts: WrapEmailOptions): string {
  const isEn = opts.lang === "en";
  const c = EMAIL_COLORS;
  const unsubscribe =
    opts.marketing && opts.unsubscribeUrl
      ? `<p style="margin:8px 0 0;"><a href="${escapeHtml(opts.unsubscribeUrl)}" style="color:${c.faint};text-decoration:underline;">${isEn ? "Unsubscribe" : "Cancelar subscrição"}</a></p>`
      : "";
  const preheader = opts.preheader
    ? `<div style="display:none;max-height:0;overflow:hidden;mso-hide:all;">${escapeHtml(opts.preheader)}</div>`
    : "";
  return `<!DOCTYPE html>
<html lang="${isEn ? "en" : "pt"}">
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head>
<body style="margin:0;padding:24px 12px;background:${c.bg};font-family:${EMAIL_FONT};">
${preheader}
<div style="max-width:600px;margin:0 auto;background:#ffffff;border:1px solid ${c.border};border-radius:12px;overflow:hidden;color:${c.ink};">
  <div style="background:${c.brand};padding:24px;text-align:center;border-bottom:4px solid ${c.accent};">
    <span style="font-size:26px;font-weight:900;color:#ffffff;letter-spacing:-0.02em;">Hello</span><span style="font-size:26px;font-weight:900;color:${c.accent};letter-spacing:-0.02em;">Camp</span>
  </div>
  <div style="padding:32px 28px;line-height:1.65;font-size:15px;">
    <h1 style="margin:0 0 16px;font-size:21px;font-weight:900;letter-spacing:-0.01em;color:${c.ink};">${escapeHtml(opts.title)}</h1>
    ${opts.bodyHtml}
    ${opts.cta ? emailButton(opts.cta.href, opts.cta.label) : ""}
  </div>
  <div style="padding:20px 28px;border-top:1px solid ${c.border};font-size:12px;color:${c.faint};line-height:1.6;text-align:center;">
    <p style="margin:0;">${isEn ? "The HelloCamp Team" : "Equipa HelloCamp"} · <a href="mailto:info@hellocamp.pt" style="color:${c.muted};text-decoration:none;">info@hellocamp.pt</a> · <a href="https://www.hellocamp.pt" style="color:${c.muted};text-decoration:none;font-weight:700;">www.hellocamp.pt</a></p>
    <p style="margin:8px 0 0;">${isEn ? "Holiday camps and activities for children and young people." : "Campos de férias e atividades para crianças e jovens."}</p>
    ${unsubscribe}
  </div>
</div>
</body>
</html>`;
}
