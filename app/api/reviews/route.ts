import { NextResponse } from "next/server";
import { requireUser } from "@/lib/apiAuth";
import {
  avaliarElegibilidade,
  validarRating,
  validarSubNotas,
  mediaReviews,
} from "@/lib/reviews";

export const dynamic = "force-dynamic";

/**
 * Criação de review verificada (Fase 3).
 * Só o dono de uma reserva confirmada/paga e terminada pode avaliar,
 * uma vez por reserva. Tudo validado server-side com service_role —
 * o cliente nunca escreve diretamente em `reviews`/`campos`.
 */
export async function POST(req: Request) {
  const auth = await requireUser(req);
  if (!auth.ok) return auth.response;
  const { user, admin } = auth.ctx;

  let body: Record<string, unknown>;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Pedido inválido." }, { status: 400 });
  }

  const reservaId = typeof body.reservaId === "string" ? body.reservaId : "";
  const rating = validarRating(body.rating);
  const comentario =
    typeof body.comentario === "string" ? body.comentario.trim().slice(0, 2000) : "";
  const subNotas = validarSubNotas(
    (body.subNotas as Record<string, unknown>) || null
  );
  if (!reservaId || rating === null) {
    return NextResponse.json(
      { error: "Indique a reserva e uma classificação de 1 a 5." },
      { status: 400 }
    );
  }

  const { data: reserva } = await admin
    .from("reservas")
    .select("id, campo_id, cliente_id, email_encarregado, nome_encarregado, status, status_pagamento, data_selecionada")
    .eq("id", reservaId)
    .maybeSingle();
  if (!reserva) {
    return NextResponse.json({ error: "Reserva não encontrada." }, { status: 404 });
  }

  const dono =
    reserva.cliente_id === user.id ||
    (user.email &&
      reserva.email_encarregado &&
      reserva.email_encarregado.toLowerCase() === user.email.toLowerCase());
  if (!dono) {
    return NextResponse.json(
      { error: "Só quem fez a reserva pode avaliá-la." },
      { status: 403 }
    );
  }

  const elegibilidade = avaliarElegibilidade(reserva);
  if (!elegibilidade.elegivel) {
    const mensagens: Record<string, string> = {
      cancelada: "Reservas canceladas ou reembolsadas não podem ser avaliadas.",
      nao_confirmada: "Só reservas confirmadas podem ser avaliadas.",
      nao_terminada: "Poderá avaliar depois de o programa terminar.",
      sem_data: "Não foi possível confirmar a data desta reserva.",
    };
    return NextResponse.json(
      { error: mensagens[elegibilidade.motivo || ""] || "Reserva não elegível." },
      { status: 403 }
    );
  }

  // Uma review por reserva (reserva_id após migration; fallback user+campo).
  const { data: existente } = await admin
    .from("reviews")
    .select("id")
    .eq("reserva_id", reserva.id)
    .maybeSingle()
    .then((r) => r, () => ({ data: null }));
  const { data: existenteFallback } = existente
    ? { data: existente }
    : await admin
        .from("reviews")
        .select("id")
        .eq("campo_id", reserva.campo_id)
        .eq("user_id", user.id)
        .maybeSingle();
  if (existenteFallback) {
    return NextResponse.json(
      { error: "Esta reserva já foi avaliada." },
      { status: 409 }
    );
  }

  const nomePai = reserva.nome_encarregado || "Encarregado de Educação";
  const base = {
    campo_id: reserva.campo_id,
    user_id: user.id,
    nome_pai: nomePai,
    rating,
    comentario,
  };
  // Tenta schema completo (migration Fase 3); degrada sem partir se a
  // migration ainda não tiver sido executada em produção.
  const tentativas: Record<string, unknown>[] = [
    { ...base, reserva_id: reserva.id, verificada: true, ...subNotas },
    { ...base, reserva_id: reserva.id },
    base,
  ];
  let inserida = false;
  let ultimoErro = "";
  for (const payload of tentativas) {
    const { error } = await admin.from("reviews").insert([payload]);
    if (!error) {
      inserida = true;
      break;
    }
    ultimoErro = error.message;
    if (!/column|schema cache/i.test(error.message)) break;
  }
  if (!inserida) {
    return NextResponse.json(
      { error: `Não foi possível publicar a avaliação. ${ultimoErro}` },
      { status: 500 }
    );
  }

  // Recalcular média/total do campo server-side.
  const { data: todas } = await admin
    .from("reviews")
    .select("rating")
    .eq("campo_id", reserva.campo_id);
  const { media, total } = mediaReviews((todas || []).map((r) => Number(r.rating)));
  await admin
    .from("campos")
    .update({ rating_score: media, total_reviews: total })
    .eq("id", reserva.campo_id);

  return NextResponse.json({ success: true, media, total });
}
