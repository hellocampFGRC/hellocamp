import { NextResponse } from "next/server";
import { getServiceClient } from "@/lib/apiAuth";
import { validarEmail, validarNome } from "@/lib/emailValidation";

export const dynamic = "force-dynamic";

/**
 * Regista carrinho para recuperação (+2h/+1d/+1semana via cron).
 * Só com email válido e consentimento explícito do utilizador.
 * Sem a tabela (migration Fase 3 por executar), degrada sem erro
 * para o utilizador — o carrinho local continua a funcionar.
 */
export async function POST(req: Request) {
  let body: Record<string, unknown>;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Pedido inválido." }, { status: 400 });
  }
  const email = validarEmail(body.email);
  if (!email.ok) return NextResponse.json({ error: email.erro }, { status: 400 });
  if (body.consentimento !== true) {
    return NextResponse.json(
      { error: "É necessário consentimento para enviar lembretes." },
      { status: 400 }
    );
  }
  const nome = body.nome ? validarNome(body.nome) : { ok: true, nome: "" };
  const items = Array.isArray(body.items) ? body.items.slice(0, 20) : [];
  if (items.length === 0) {
    return NextResponse.json({ error: "Carrinho vazio." }, { status: 400 });
  }
  const admin = getServiceClient();
  if (!admin) return NextResponse.json({ success: true, registado: false });

  const total = items.reduce(
    (acc: number, i: Record<string, unknown>) => acc + (Number(i.precoTotal) || 0),
    0
  );
  const { error } = await admin.from("carrinhos_abandonados").insert([
    {
      email: email.email,
      nome: nome.nome || null,
      items,
      total,
      lang: body.lang === "en" ? "en" : "pt",
      consentimento: true,
    },
  ]);
  return NextResponse.json({ success: true, registado: !error });
}
