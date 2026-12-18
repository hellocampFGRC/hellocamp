import { NextResponse } from "next/server";
import { getServiceClient } from "@/lib/apiAuth";
import { validarEmail, validarNome } from "@/lib/emailValidation";

export const dynamic = "force-dynamic";

/**
 * Pré-reserva / guardar interesse em campo ainda sem vagas abertas.
 * Tabela própria após migration; fallback para leads_externas.
 */
export async function POST(req: Request) {
  let body: Record<string, unknown>;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Pedido inválido." }, { status: 400 });
  }
  const nome = validarNome(body.nome);
  const email = validarEmail(body.email);
  if (!nome.ok) return NextResponse.json({ error: nome.erro }, { status: 400 });
  if (!email.ok) return NextResponse.json({ error: email.erro }, { status: 400 });
  const campoId = typeof body.campoId === "string" ? body.campoId : "";
  if (!campoId) return NextResponse.json({ error: "Campo em falta." }, { status: 400 });

  const admin = getServiceClient();
  if (!admin) return NextResponse.json({ error: "Configuração em falta." }, { status: 500 });

  const { data: campo } = await admin
    .from("campos")
    .select("id, nome, organizador_id")
    .eq("id", campoId)
    .maybeSingle();
  if (!campo) return NextResponse.json({ error: "Campo não encontrado." }, { status: 404 });

  const { error } = await admin.from("pre_reservas").insert([
    {
      campo_id: campo.id,
      nome: nome.nome,
      email: email.email,
      lang: body.lang === "en" ? "en" : "pt",
    },
  ]);
  if (error) {
    // Fallback pré-migration: fica registado como lead com marca clara.
    await admin.from("leads_externas").insert([
      {
        nome_cliente: nome.nome,
        email_cliente: email.email,
        turno_interesse: `PRE-RESERVA: ${campo.nome} (${campo.id})`,
        idioma: body.lang === "en" ? "en" : "pt",
      },
    ]);
  }
  return NextResponse.json({ success: true });
}
