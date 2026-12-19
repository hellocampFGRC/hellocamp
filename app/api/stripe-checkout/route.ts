import { NextResponse } from 'next/server';
import Stripe from 'stripe';
import { tipoPagamentoDeSinal } from '@/lib/campoFlexivel';
import {
  CheckoutInvalidoError,
  recalcularPrecoCheckout,
  validarContaConnect,
  validarTotalCliente,
  valorEmFaltaReserva,
  taxaComissaoPercentagem,
  type SelecaoCheckout,
} from '@/lib/checkoutServidor';
import { createClient } from '@supabase/supabase-js';

export const dynamic = 'force-dynamic';

// SEGURANÇA (2026-12-19): montante, sinal, comissão e conta Connect são
// SEMPRE recalculados no servidor a partir da BD (lib/checkoutServidor).
// O cliente só envia a seleção (pacote/variante/extras/dias); totalAmount
// e stripeAccountId anunciados são apenas conferidos — divergência rejeita.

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

  // Antes da hora limite -> dia seguinte (+1 dia); a partir dela -> +2 dias.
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
      stripeAccountId,
      tipoPagamento,
      campoId,
      isGuest,
      guestData,
      criancas,
      reservaSpecs,
      selecao,
    } = body;

    const siteUrl =
      process.env.NEXT_PUBLIC_SITE_URL || 'https://www.hellocamp.pt';
    const safeLang = lang === 'en' ? 'en' : 'pt';
    const emailCliente = String(userEmail || '').trim().toLowerCase();
    if (!emailCliente) {
      throw new CheckoutInvalidoError('Email do cliente em falta.');
    }

    const buscarCampo = async (id: string) => {
      const { data } = await supabaseAdmin
        .from('campos')
        .select('*')
        .eq('id', id)
        .maybeSingle();
      if (!data) throw new CheckoutInvalidoError('Campo não encontrado.');
      return data;
    };

    const contaConnectDoOrganizador = async (organizadorId: string | null) => {
      if (!organizadorId) return validarContaConnect(stripeAccountId, null);
      const { data: perfil } = await supabaseAdmin
        .from('perfis')
        .select('stripe_account_id')
        .eq('id', organizadorId)
        .maybeSingle();
      return validarContaConnect(stripeAccountId, perfil?.stripe_account_id);
    };

    const nomeCampo = (campo: any) =>
      (safeLang === 'en' && campo.nome_en ? campo.nome_en : campo.nome) ||
      'HelloCamp';

    // =========================================================================
    // CASO A: LIQUIDAÇÃO FINAL (2ª TRANCHE OU PAGAMENTO DE EXTRA)
    // Valor em falta e conta Connect vêm das reservas/campo na BD.
    // =========================================================================
    if (tipoPagamento === 'pagamento_final') {
      if (!Array.isArray(reservasIds) || reservasIds.length === 0) {
        throw new CheckoutInvalidoError('Reserva em falta.');
      }
      const ids = [...new Set(reservasIds.map(String))];
      const { data: reservas } = await supabaseAdmin
        .from('reservas')
        .select(
          'id, campo_id, organizador_id, cliente_id, email_encarregado, valor_total, valor_pago, valor_em_falta, valor_pendente_extra, status_pagamento'
        )
        .in('id', ids);
      if (!reservas || reservas.length !== ids.length) {
        throw new CheckoutInvalidoError('Reserva não encontrada.');
      }
      const campoIds = new Set(reservas.map((r: any) => r.campo_id));
      const organizadorIds = new Set(reservas.map((r: any) => r.organizador_id));
      if (campoIds.size !== 1 || organizadorIds.size !== 1) {
        throw new CheckoutInvalidoError(
          'As reservas indicadas não pertencem ao mesmo campo.'
        );
      }

      // Só o titular da reserva pode liquidá-la.
      const { data: perfilCliente } = await supabaseAdmin
        .from('perfis')
        .select('id, email')
        .eq('id', reservas[0].cliente_id)
        .maybeSingle();
      const emailsTitular = [
        perfilCliente?.email,
        ...reservas.map((r: any) => r.email_encarregado),
      ]
        .filter(Boolean)
        .map((e: string) => e.trim().toLowerCase());
      if (emailsTitular.length > 0 && !emailsTitular.includes(emailCliente)) {
        throw new CheckoutInvalidoError(
          'Esta reserva pertence a outra conta.'
        );
      }

      const campo = await buscarCampo(reservas[0].campo_id);
      const organizadorId = campo.organizador_id || reservas[0].organizador_id;
      const valorCobrarCentimos = reservas.reduce(
        (acc: number, r: any) =>
          acc + Math.round(valorEmFaltaReserva(r) * 100),
        0
      );
      validarTotalCliente(totalAmount, valorCobrarCentimos);
      const contaConnect = await contaConnectDoOrganizador(organizadorId);
      const comissaoCentimos = Math.round(
        (valorCobrarCentimos * taxaComissaoPercentagem(campo)) / 100
      );
      const valorTotalOriginal = reservas.reduce(
        (acc: number, r: any) => acc + (Number(r.valor_total) || 0),
        0
      );

      const sessionDataFinal: Stripe.Checkout.SessionCreateParams = {
        customer_email: emailCliente,
        customer_creation: 'always',
        line_items: [
          {
            price_data: {
              currency: 'eur',
              product_data: {
                name: `Liquidação Final - ${nomeCampo(campo)}`,
              },
              unit_amount: valorCobrarCentimos,
            },
            quantity: 1,
          },
        ],
        mode: 'payment',
        success_url: `${siteUrl}/${safeLang}/cliente/dashboard?pagamento=sucesso`,
        cancel_url: `${siteUrl}/${safeLang}/cliente/dashboard`,
        metadata: {
          reservasIds: JSON.stringify(ids),
          valor_total_original: valorTotalOriginal.toString(),
          pagamento_tipo: 'pagamento_final',
          is_guest: 'false',
        },
      };

      if (contaConnect) {
        (sessionDataFinal as any).payment_intent_data = {
          application_fee_amount: comissaoCentimos,
          transfer_data: { destination: contaConnect },
        };
      }

      const sessionFinal = await stripe.checkout.sessions.create(
        sessionDataFinal
      );
      return NextResponse.json({ url: sessionFinal.url });
    }

    // =========================================================================
    // CASO B: NOVA RESERVA — recálculo completo a partir da BD, ANTES de
    // criar utilizador/crianças/reservas (rejeição sem efeitos colaterais).
    // =========================================================================
    if (!campoId) throw new CheckoutInvalidoError('Campo em falta.');
    if (!Array.isArray(criancas) || criancas.length === 0) {
      throw new CheckoutInvalidoError('Participantes em falta.');
    }
    if (
      reservaSpecs?.quantidade_reservas !== undefined &&
      Number(reservaSpecs.quantidade_reservas) !== criancas.length
    ) {
      throw new CheckoutInvalidoError(
        'O número de participantes não corresponde à seleção.'
      );
    }

    const campo = await buscarCampo(String(campoId));
    const organizadorId = campo.organizador_id || null;

    // Seleção: formato novo (ids) ou derivada do formato antigo, resolvendo
    // nomes contra a BD. Preços nunca vêm daqui.
    const extrasAntigos = reservaSpecs?.extras_escolhidos || {};
    const selecaoEfetiva: SelecaoCheckout = selecao
      ? {
          pacoteId: selecao.pacoteId ?? null,
          varianteNome: selecao.varianteNome ?? null,
          diasSoltos: selecao.diasSoltos ?? extrasAntigos.dias_soltos ?? [],
          quantidadeCriancas: criancas.length,
          alojamentoId: selecao.alojamentoId ?? null,
          extSeguro: Boolean(selecao.extSeguro),
          extTransporte: Boolean(selecao.extTransporte),
          transporteId: selecao.transporteId ?? null,
          transportePonto: selecao.transportePonto ?? null,
        }
      : {
          pacoteId:
            (Array.isArray(campo.pacotes)
              ? campo.pacotes.find(
                  (p: any) =>
                    reservaSpecs?.turno_nome &&
                    (String(reservaSpecs.turno_nome).startsWith(p.titulo) ||
                      (p.titulo_en &&
                        String(reservaSpecs.turno_nome).startsWith(p.titulo_en)))
                )?.id
              : null) ?? null,
          varianteNome: null,
          diasSoltos: extrasAntigos.dias_soltos ?? [],
          quantidadeCriancas: criancas.length,
          alojamentoId:
            (Array.isArray(campo.opcoes_alojamento)
              ? campo.opcoes_alojamento.find(
                  (a: any) =>
                    a.nome === extrasAntigos.extAlojamento ||
                    a.nome_en === extrasAntigos.extAlojamento
                )?.id
              : null) ?? null,
          extSeguro: Boolean(extrasAntigos.ext_seguro),
          extTransporte: Boolean(extrasAntigos.ext_transporte),
          transporteId: null,
          transportePonto: extrasAntigos.transporte_ponto ?? null,
        };
    // Variante no formato antigo: vem entre parênteses no turno_nome.
    if (!selecaoEfetiva.varianteNome && selecaoEfetiva.pacoteId) {
      const pacote = (campo.pacotes || []).find(
        (p: any) => String(p.id) === String(selecaoEfetiva.pacoteId)
      );
      const variante = (pacote?.variantes || []).find(
        (v: any) =>
          reservaSpecs?.turno_nome?.includes(`(${v.nome})`) ||
          (v.nome_en && reservaSpecs?.turno_nome?.includes(`(${v.nome_en})`))
      );
      if (variante) selecaoEfetiva.varianteNome = variante.nome;
    }

    const preco = recalcularPrecoCheckout(campo, selecaoEfetiva, {
      lang: safeLang,
    });
    validarTotalCliente(totalAmount, preco.totalCentimos);
    const contaConnect = await contaConnectDoOrganizador(organizadorId);

    // Corte da véspera (hora de Lisboa), com os dias validados.
    const horaLimiteVespera =
      campo.calendario_funcionamento?.hora_limite_vespera || null;
    const minAllowedIso = getLisbonMinAllowedIso(horaLimiteVespera);
    const diasValidados = preco.extrasEscolhidos.dias_soltos as string[];
    const dataInicioCheck =
      diasValidados[0] ||
      (preco.extrasEscolhidos.data_inicio as string | null) ||
      null;
    if (minAllowedIso && dataInicioCheck && dataInicioCheck < minAllowedIso) {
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

    let clienteId = '';
    let criancasProcessadas: any[] = [];
    let resetLink = '';

    if (isGuest && guestData) {
      const emailLimpo = String(guestData.email || '').trim().toLowerCase();
      if (!emailLimpo || emailLimpo !== emailCliente) {
        throw new CheckoutInvalidoError('Email do cliente inválido.');
      }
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
        .ilike('email', emailCliente)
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
        campo_id: campo.id,
        organizador_id: organizadorId,
        quantidade_criancas: 1,
        // Valor recalculado no servidor, nunca o do cliente.
        valor_total: preco.valorPorReserva,
        turno_nome: preco.turnoNome,
        status_pagamento: 'Pendente',
        extras_escolhidos: preco.extrasEscolhidos,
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
          email_encarregado: (guestData.email || emailCliente || '').trim(),
          telefone_encarregado: guestData.telefone || null,
        })
        .in('id', idsCriados);
    }

    try {
      if (idsCriados && idsCriados.length > 0 && organizadorId) {
        const msgTexto = `Nova intenção de inscrição iniciada. O cliente paga ${preco.sinalPercentagem}% agora. A aguardar conclusão na Stripe. (Ref Reservas: ${idsCriados.join(', ')})`;
        await supabaseAdmin.from('mensagens').insert([
          {
            campo_id: campo.id,
            sender_id: clienteId,
            receiver_id: organizadorId,
            texto: msgTexto,
            lida: false,
          },
        ]);
      }
    } catch {}

    const isSinal = preco.sinalPercentagem < 100;
    const nomeProdutoStripe = isSinal
      ? `Sinal (${preco.sinalPercentagem}%) - ${nomeCampo(campo)}`
      : `Inscrição - ${nomeCampo(campo)}`;
    const slugOuIdCancel =
      (safeLang === 'en' && campo.slug_en ? campo.slug_en : campo.slug) ||
      campo.id;

    const sessionData: Stripe.Checkout.SessionCreateParams = {
      customer_email: emailCliente,
      customer_creation: 'always',
      line_items: [
        {
          price_data: {
            currency: 'eur',
            product_data: { name: nomeProdutoStripe },
            unit_amount: preco.agoraCentimos,
          },
          quantity: 1,
        },
      ],
      mode: 'payment',
      success_url: `${siteUrl}/${safeLang}/sucesso?session_id={CHECKOUT_SESSION_ID}`,
      cancel_url: `${siteUrl}/${safeLang}/campo/${slugOuIdCancel}`,
      metadata: {
        reservasIds: JSON.stringify(idsCriados),
        valor_total_original: preco.total.toString(),
        pagamento_tipo: tipoPagamentoDeSinal(preco.sinalPercentagem),
        sinal_percentagem: String(preco.sinalPercentagem),
        is_guest: isGuest ? 'true' : 'false',
        guest_reset_link: resetLink,
      },
    };

    if (contaConnect) {
      (sessionData as any).payment_intent_data = {
        application_fee_amount: preco.comissaoCentimos,
        transfer_data: { destination: contaConnect },
      };
    }

    const session = await stripe.checkout.sessions.create(sessionData);

    await supabaseAdmin
      .from('reservas')
      .update({ stripe_session_id: session.id })
      .in('id', idsCriados);

    return NextResponse.json({ url: session.url });
  } catch (err: any) {
    if (err instanceof CheckoutInvalidoError) {
      return NextResponse.json({ error: err.message }, { status: 400 });
    }
    console.error('Erro no Checkout:', err);
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
