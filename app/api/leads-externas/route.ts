import { NextResponse } from "next/server";
import { getServiceClient } from "@/lib/apiAuth";
import { validarEmail, validarNome } from "@/lib/emailValidation";

export const dynamic = "force-dynamic";

/**
 * Lead de reserva externa (link direto para o organizador).
 * Validação forte server-side, registo ligado ao campo e data de fim
 * para o email pós-campo (verificação de reserva/comissão) via cron.
 * Devolve o URL externo só depois de registar.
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
    .select("id, nome, organizador_id, link_externo_reserva, contrato_dados, calendario_funcionamento")
    .eq("id", campoId)
    .maybeSingle();
  if (!campo) return NextResponse.json({ error: "Campo não encontrado." }, { status: 404 });

  const url =
    campo.link_externo_reserva ||
    (campo.contrato_dados as Record<string, unknown> | null)?.linkExternoReserva ||
    "";
  if (!url || typeof url !== "string" || !/^https:\/\//.test(url)) {
    return NextResponse.json(
      { error: "O organizador ainda não configurou o link externo." },
      { status: 400 }
    );
  }

  const datas = typeof body.datas === "string" ? body.datas.slice(0, 500) : "";
  const turno = typeof body.turno === "string" ? body.turno.slice(0, 300) : "";
  const preco = Number(body.precoTotal) || null;
  const calendario = (campo.calendario_funcionamento || {}) as Record<string, unknown>;
  const dataFim =
    typeof body.dataFim === "string" && /^\d{4}-\d{2}-\d{2}$/.test(body.dataFim)
      ? body.dataFim
      : typeof calendario.data_fim === "string"
        ? calendario.data_fim
        : null;

  const base = {
    nome_cliente: nome.nome,
    email_cliente: email.email,
    telefone_cliente: typeof body.telefone === "string" ? body.telefone.slice(0, 40) : null,
    turno_interesse: `${turno}${datas ? ` | Datas: ${datas}` : ""} | Campo: ${campo.nome} (${campo.id})`,
    preco_estimado: preco,
    idioma: body.lang === "en" ? "en" : "pt",
  };
  // Colunas novas após migration; degrada para o schema atual.
  let { error } = await admin.from("leads_externas").insert([
    { ...base, campo_id: campo.id, organizador_id: campo.organizador_id, data_fim: dataFim },
  ]);
  if (error) {
    ({ error } = await admin.from("leads_externas").insert([base]));
  }
  if (error) {
    return NextResponse.json(
      { error: "Não foi possível registar. Tente novamente." },
      { status: 500 }
    );
  }

  // Reserva espelho para o portal do parceiro, com colunas reais do schema.
  await admin.from("reservas").insert([
    {
      campo_id: campo.id,
      organizador_id: campo.organizador_id,
      nome_encarregado: nome.nome,
      email_encarregado: email.email,
      telefone_encarregado: base.telefone_cliente,
      data_selecionada: datas || dataFim,
      turno_nome: turno || null,
      valor_total: preco,
      origem: "link_externo",
      metodo_pagamento: "Link Externo",
      status: "Lead Externa",
      status_lead_externo: "pendente_confirmacao",
    },
  ]);

  return NextResponse.json({ success: true, url });
}
