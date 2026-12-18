import { NextResponse } from 'next/server';
import Stripe from 'stripe';
import { sinalPercentagem, dividirPagamento, tipoPagamentoDeSinal } from '@/lib/campoFlexivel';
import { createClient } from '@supabase/supabase-js';

export const dynamic = 'force-dynamic';

function addDaysIso(iso: string, days: number): string {
  const [y, m, d] = iso.split('-').map(Number);
  const dt = new Date(y, (m || 1) - 1, d || 1, 12, 0, 0);
  dt.setDate(dt.getDate() + days);
  return `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(
    2,
    '0'
  )}-${String(dt.getDate()).padStart(2, '0')}`;
}

function getLisbonMinAllowedIso(horaLimiteVespera?: string | null): string | null {
  if (!horaLimiteVespera || typeof horaLimiteVespera !== 'string') return null;
  const match = horaLimiteVespera.trim().match(/^(\d{1,2}):(\d{2})$/);
  if (!match) return null;
  const cutoffMinutes = parseInt(match[1], 10) * 60 + parseInt(match[2], 10);

  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Europe/Lisbon',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).formatToParts(new Date());

  const get = (type: string) =>
    parts.find((p) => p.type === type)?.value || '00';
  const todayLisbonISO = `${get('year')}-${get('month')}-${get('day')}`;
  const currentMinutes =
    (parseInt(get('hour'), 10) % 24) * 60 + parseInt(get('minute'), 10);

  // Antes das 17:00 -> dia seguinte (+1 dia)
  // A partir das 17:00 (>= 17:00) -> dois dias depois (+2 dias)
  return currentMinutes >= cutoffMinutes
    ? addDaysIso(todayLisbonISO, 2)
    : addDaysIso(todayLisbonISO, 1);
}

export async function POST(req: Request) {
  const stripeSecretKey = process.env.STRIPE_SECRET_KEY;
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!;
  const supabaseKey =
    process.env.SUPABASE_SERVICE_ROLE_KEY ||
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;

  if (!stripeSecretKey || !supabaseUrl || !supabaseKey) {
    return NextResponse.json(
      { error: 'Configurações de servidor em falta.' },
      { status: 500 }
    );
  }

  const stripe = new Stripe(stripeSecretKey);
  const supabaseAdmin = createClient(supabaseUrl, supabaseKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });

  try {
    const body = await req.json();
    const {
      reservasIds,
      totalAmount,
      userEmail,
      lang = 'pt',
      campoNome,
      campoSlug,
      stripeAccountId,
      tipoPagamento,
      campoId,
      isGuest,
      guestData,
      criancas,
      reservaSpecs,
    } = body;

    const siteUrl =
      process.env.NEXT_PUBLIC_SITE_URL || 'https://www.hellocamp.pt';
    const safeLang = lang === 'en' ? 'en' : 'pt';

    let taxaComissao = 0.12;
    let organizadorId = null;

    // 1. Buscar comissão, organizador e regras de calendário do campo
    let idCampoParaConsulta = campoId;
    if (!idCampoParaConsulta && reservasIds && reservasIds.length > 0) {
      const { data: resExistente } = await supabaseAdmin
        .from('reservas')
        .select('campo_id, organizador_id')
        .eq('id', reservasIds[0])
        .single();
      if (resExistente) {
        idCampoParaConsulta = resExistente.campo_id;
        organizadorId = resExistente.organizador_id;
      }
    }

    let horaLimiteVespera: string | null = null;
    let sinalPctServidor = 100;

    if (idCampoParaConsulta) {
      const { data: campoData } = await supabaseAdmin
        .from('campos')
        .select(
          'taxa_comissao, organizador_id, slug, slug_en, calendario_funcionamento, tipo_pagamento, contrato_dados'
        )
        .eq('id', idCampoParaConsulta)
        .single();

      if (campoData) {
        organizadorId = campoData.organizador_id;
        sinalPctServidor = sinalPercentagem(campoData);
        horaLimiteVespera =
          campoData.calendario_funcionamento?.hora_limite_vespera || null;
        if (
          campoData.taxa_comissao !== null &&
          campoData.taxa_comissao !== undefined
        ) {
          taxaComissao = Number(campoData.taxa_comissao) / 100;
        }
      }
    }

    // =========================================================================
    // CASO A: LIQUIDAÇÃO FINAL (2ª TRANCHE OU PAGAMENTO DE EXTRA)
    // =========================================================================
    if (
      tipoPagamento === 'pagamento_final' &&
      Array.isArray(reservasIds) &&
      reservasIds.length > 0
    ) {
      const { data: reservaAtual } = await supabaseAdmin
        .from('reservas')
        .select('valor_total, valor_pago')
        .eq('id', reservasIds[0])
        .single();

      const valorTotalOriginal =
        Number(reservaAtual?.valor_total) || Number(totalAmount);
      const valorCobrarAgora = Number(totalAmount);

      const sessionDataFinal: Stripe.Checkout.SessionCreateParams = {
        customer_email: userEmail,
        customer_creation: 'always',
        line_items: [
          {
            price_data: {
              currency: 'eur',
              product_data: {
                name: `Liquidação Final - ${campoNome || 'HelloCamp'}`,
              },
              unit_amount: Math.round(valorCobrarAgora * 100),
            },
            quantity: 1,
          },
        ],
        mode: 'payment',
        success_url: `${siteUrl}/${safeLang}/cliente/dashboard?pagamento=sucesso`,
        cancel_url: `${siteUrl}/${safeLang}/cliente/dashboard`,
        metadata: {
          reservasIds: JSON.stringify(reservasIds),
          valor_total_original: valorTotalOriginal.toString(),
          pagamento_tipo: 'pagamento_final',
          is_guest: 'false',
        },
      };

      if (stripeAccountId) {
        (sessionDataFinal as any).payment_intent_data = {
          application_fee_amount: Math.round(
            valorCobrarAgora * taxaComissao * 100
          ),
          transfer_data: { destination: stripeAccountId },
        };
      }

      const sessionFinal = await stripe.checkout.sessions.create(
        sessionDataFinal
      );
      return NextResponse.json({ url: sessionFinal.url });
    }

    // =========================================================================
    // VALIDAÇÃO DE CORTE ÀS 17H00 DA VÉSPERA (HORA DE LISBOA)
    // =========================================================================
    const minAllowedIso = getLisbonMinAllowedIso(horaLimiteVespera);
    if (minAllowedIso && reservaSpecs?.extras_escolhidos) {
      const diasSoltos: string[] = Array.isArray(
        reservaSpecs.extras_escolhidos.dias_soltos
      )
        ? reservaSpecs.extras_escolhidos.dias_soltos
        : [];
      const dataInicioCheck: string | null =
        diasSoltos[0] || reservaSpecs.extras_escolhidos.data_inicio || null;

      if (dataInicioCheck && dataInicioCheck < minAllowedIso) {
        return NextResponse.json(
          {
            error:
              safeLang === 'en'
                ? `Bookings for this activity close at ${horaLimiteVespera} (Lisbon time) on the day before. Please choose a date from ${minAllowedIso} onwards.`
                : `As reservas para esta atividade encerram às ${horaLimiteVespera} (hora de Lisboa) da véspera. Por favor, selecione uma data a partir de ${minAllowedIso}.`,
          },
          { status: 400 }
        );
      }
    }

    // =========================================================================
    // CASO B: NOVA RESERVA NO CHECKOUT (sinal configurável 30/50/100, do campo)
    // =========================================================================
    let clienteId = '';
    let criancasProcessadas: any[] = [];
    let resetLink = '';

    if (isGuest && guestData) {
      const emailLimpo = guestData.email.trim().toLowerCase();
      const { data: existingUser } = await supabaseAdmin
        .from('perfis')
        .select('id')
        .ilike('email', emailLimpo)
        .maybeSingle();

      if (existingUser) {
        clienteId = existingUser.id;
      } else {
        const { data: newUser, error: authError } =
          await supabaseAdmin.auth.admin.createUser({
            email: emailLimpo,
            email_confirm: true,
            password: Math.random().toString(36).slice(-10) + 'A1!',
            user_metadata: {
              nome_completo: guestData.nome,
              telefone: guestData.telefone,
              role: 'cliente',
            },
          });

        if (authError)
          throw new Error(
            'Erro ao criar conta de cliente: ' + authError.message
          );
        clienteId = newUser.user.id;

        await supabaseAdmin.from('perfis').upsert({
          id: clienteId,
          email: emailLimpo,
          nome_completo: guestData.nome,
          telefone: guestData.telefone,
          nif: guestData.nif || null,
          contacto_emergencia: guestData.contacto_emergencia || null,
          role: 'cliente',
        });
      }

      const { data: linkData } = await supabaseAdmin.auth.admin.generateLink({
        type: 'recovery',
        email: emailLimpo,
      });
      resetLink = linkData?.properties?.action_link || '';

      for (const c of criancas || []) {
        const { id, isGuestChild, escolhas_multiplas_url, ...childData } = c;
        const payloadCrianca = {
          ...childData,
          nif:
            childData.nif && String(childData.nif).trim() !== ''
              ? String(childData.nif).trim()
              : null,
        };
        const { data: newC, error: cErr } = await supabaseAdmin
          .from('criancas')
          .insert({ cliente_id: clienteId, ...payloadCrianca })
          .select()
          .single();
        if (cErr)
          throw new Error(
            'Erro ao gravar dados do participante: ' + cErr.message
          );
        criancasProcessadas.push({ ...newC, escolhas_multiplas_url });
      }
    } else {
      const { data: userData } = await supabaseAdmin
        .from('perfis')
        .select('id')
        .ilike('email', userEmail.trim())
        .maybeSingle();
      if (!userData) throw new Error('Utilizador autenticado não encontrado.');
      clienteId = userData.id;
      criancasProcessadas = criancas || [];
    }

    const insercoes = criancasProcessadas.map((crianca: any, index: number) => {
      const respTexto = reservaSpecs?.respostas_customizadas
        ? reservaSpecs.respostas_customizadas[index] || {}
        : {};
      const respOpcoes =
        crianca.escolhas_multiplas_url ||
        (reservaSpecs?.opcoes_participantes_url
          ? reservaSpecs.opcoes_participantes_url[index + 1]
          : {}) ||
        {};

      return {
        cliente_id: clienteId,
        crianca_id: crianca.id,
        campo_id: idCampoParaConsulta,
        organizador_id: organizadorId,
        quantidade_criancas: 1,
        valor_total: reservaSpecs.valor_por_reserva,
        turno_nome: reservaSpecs.turno_nome,
        status_pagamento: 'Pendente',
        extras_escolhidos: reservaSpecs.extras_escolhidos,
        respostas_customizadas: { ...respTexto, ...respOpcoes },
      };
    });

    const { data: idsCriados, error: rpcError } = await supabaseAdmin.rpc(
      'criar_reserva_segura',
      {
        p_insercoes: insercoes,
      }
    );

    if (rpcError) {
      if (rpcError.message.includes('ESGOTADO')) {
        throw new Error(
          'Lamentamos, mas as vagas para este turno acabaram de esgotar.'
        );
      }
      throw new Error('Erro ao bloquear vagas na BD: ' + rpcError.message);
    }

    if (idsCriados && idsCriados.length > 0 && guestData) {
      await supabaseAdmin
        .from('reservas')
        .update({
          nome_encarregado: guestData.nome || null,
          email_encarregado: (guestData.email || userEmail || '').trim(),
          telefone_encarregado: guestData.telefone || null,
        })
        .in('id', idsCriados);
    }

    try {
      if (
        idsCriados &&
        idsCriados.length > 0 &&
        idCampoParaConsulta &&
        organizadorId
      ) {
        const msgTexto = `Nova intenção de inscrição iniciada. O cliente paga ${sinalPctServidor}% agora. A aguardar conclusão na Stripe. (Ref Reservas: ${idsCriados.join(', ')})`;
        await supabaseAdmin.from('mensagens').insert([
          {
            campo_id: idCampoParaConsulta,
            sender_id: clienteId,
            receiver_id: organizadorId,
            texto: msgTexto,
            lida: false,
          },
        ]);
      }
    } catch {}

    const isSinal = sinalPctServidor < 100;
    const { agora: valorCobrarAgora } = dividirPagamento(totalAmount, sinalPctServidor);
    const nomeProdutoStripe = isSinal
      ? `Sinal (${sinalPctServidor}%) - ${campoNome}`
      : `Inscrição - ${campoNome}`;

    const slugOuIdCancel = campoSlug || idCampoParaConsulta;

    const sessionData: Stripe.Checkout.SessionCreateParams = {
      customer_email: userEmail,
      customer_creation: 'always',
      line_items: [
        {
          price_data: {
            currency: 'eur',
            product_data: { name: nomeProdutoStripe },
            unit_amount: Math.round(valorCobrarAgora * 100),
          },
          quantity: 1,
        },
      ],
      mode: 'payment',
      success_url: `${siteUrl}/${safeLang}/sucesso?session_id={CHECKOUT_SESSION_ID}`,
      cancel_url: `${siteUrl}/${safeLang}/campo/${slugOuIdCancel}`,
      metadata: {
        reservasIds: JSON.stringify(idsCriados),
        valor_total_original: totalAmount.toString(),
        pagamento_tipo: tipoPagamentoDeSinal(sinalPctServidor),
        sinal_percentagem: String(sinalPctServidor),
        is_guest: isGuest ? 'true' : 'false',
        guest_reset_link: resetLink,
      },
    };

    if (stripeAccountId) {
      (sessionData as any).payment_intent_data = {
        application_fee_amount: Math.round(
          valorCobrarAgora * taxaComissao * 100
        ),
        transfer_data: { destination: stripeAccountId },
      };
    }

    const session = await stripe.checkout.sessions.create(sessionData);

    await supabaseAdmin
      .from('reservas')
      .update({ stripe_session_id: session.id })
      .in('id', idsCriados);

    return NextResponse.json({ url: session.url });
  } catch (err: any) {
    console.error('Erro no Checkout:', err);
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}