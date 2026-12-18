import { NextResponse } from 'next/server';
import { SENDERS } from '@/lib/email';
import Stripe from 'stripe';
import { Resend } from 'resend';
import { createClient } from '@supabase/supabase-js';
import { fimPeriodoDestaque } from '@/lib/stripeDestaque';

export const dynamic = 'force-dynamic';

function calcularIdade(dataNasc?: string) {
  if (!dataNasc) return 'N/D';
  const hoje = new Date();
  const nasc = new Date(dataNasc);
  if (isNaN(nasc.getTime())) return 'N/D';
  let idade = hoje.getFullYear() - nasc.getFullYear();
  const m = hoje.getMonth() - nasc.getMonth();
  if (m < 0 || (m === 0 && hoje.getDate() < nasc.getDate())) idade--;
  return `${idade} anos`;
}

export async function POST(req: Request) {
  const stripeSecretKey = process.env.STRIPE_SECRET_KEY;
  const webhookSecret = process.env.STRIPE_WEBHOOK_SECRET;
  const resendApiKey = process.env.RESEND_API_KEY;

  if (!stripeSecretKey || !webhookSecret || !resendApiKey) {
    return new NextResponse('Configuração de servidor incompleta.', {
      status: 500,
    });
  }

  const stripe = new Stripe(stripeSecretKey);
  const resend = new Resend(resendApiKey);

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL || '';
  const supabaseServiceKey =
    process.env.SUPABASE_SERVICE_ROLE_KEY ||
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ||
    '';
  const supabase = createClient(supabaseUrl, supabaseServiceKey);

  const body = await req.text();
  const signature = req.headers.get('stripe-signature') as string;

  let event: Stripe.Event;

  try {
    event = stripe.webhooks.constructEvent(body, signature, webhookSecret);
  } catch (error: any) {
    return new NextResponse(`Webhook Error: ${error.message}`, { status: 400 });
  }

  // --- Plano Destaque (subscrição na conta plataforma HelloCamp) ---
  const periodoFimSub = (sub: any): number | null =>
    sub?.items?.data?.[0]?.current_period_end ?? sub?.current_period_end ?? null;

  const desativarDestaque = async (subscriptionId: string) => {
    const { data: perfil } = await supabase.from('perfis')
      .select('id').eq('plano_destaque_stripe_subscription', subscriptionId).maybeSingle();
    if (!perfil) return;
    await supabase.from('perfis').update({ plano_destaque_estado: 'cancelado' }).eq('id', perfil.id);
    await supabase.from('campos').update({ destaque_ativo: false })
      .eq('organizador_id', perfil.id).eq('destaque_ativo', true);
  };

  const ativarDestaque = async (
    parceiroId: string,
    campoIds: string[],
    ate: string,
    customerId: string | null,
    subscriptionId: string | null
  ) => {
    await supabase.from('perfis').update({
      plano_destaque_estado: 'ativo',
      plano_destaque_ate: ate,
      ...(customerId ? { plano_destaque_stripe_customer: customerId } : {}),
      ...(subscriptionId ? { plano_destaque_stripe_subscription: subscriptionId } : {}),
    }).eq('id', parceiroId);
    if (campoIds.length) {
      await supabase.from('campos').update({
        destaque_ativo: true, destaque_desde: new Date().toISOString(), destaque_ate: ate,
      }).in('id', campoIds).eq('organizador_id', parceiroId);
    }
  };

  if (
    event.type === 'customer.subscription.deleted' ||
    event.type === 'customer.subscription.updated'
  ) {
    try {
      const sub = event.data.object as Stripe.Subscription;
      if (sub.metadata?.tipo === 'plano_destaque' || event.type === 'customer.subscription.deleted') {
        if (
          event.type === 'customer.subscription.deleted' ||
          sub.status === 'canceled' ||
          sub.status === 'unpaid' ||
          sub.status === 'incomplete_expired'
        ) {
          await desativarDestaque(sub.id);
        } else if (sub.status === 'active' && sub.metadata?.parceiro_id) {
          // Renovação/reatualização: estende até ao fim do período pago.
          let campoIds: string[] = [];
          try { campoIds = JSON.parse(sub.metadata.campo_ids || '[]'); } catch {}
          await ativarDestaque(
            sub.metadata.parceiro_id,
            Array.isArray(campoIds) ? campoIds : [],
            fimPeriodoDestaque(periodoFimSub(sub)),
            typeof sub.customer === 'string' ? sub.customer : null,
            sub.id
          );
        }
        // past_due/incomplete: mantém destaque até destaque_ate (graça);
        // a ordenação já ignora destaques expirados.
      }
    } catch {}
    return new NextResponse('Subscrição Destaque processada.', { status: 200 });
  }

  if (event.type === 'invoice.paid') {
    try {
      const invoice = event.data.object as any;
      const detalhes = invoice.parent?.subscription_details;
      const metadata = detalhes?.metadata || {};
      if (metadata.tipo === 'plano_destaque' && metadata.parceiro_id) {
        let campoIds: string[] = [];
        try { campoIds = JSON.parse(metadata.campo_ids || '[]'); } catch {}
        const periodoFim = invoice.lines?.data?.[0]?.period?.end ?? null;
        await ativarDestaque(
          metadata.parceiro_id,
          Array.isArray(campoIds) ? campoIds : [],
          fimPeriodoDestaque(periodoFim),
          typeof invoice.customer === 'string' ? invoice.customer : null,
          typeof detalhes?.subscription === 'string' ? detalhes.subscription : null
        );
      }
    } catch {}
    return new NextResponse('Invoice processada.', { status: 200 });
  }

  if (
    event.type === 'checkout.session.completed' ||
    event.type === 'checkout.session.async_payment_succeeded'
  ) {
    const session = event.data.object as Stripe.Checkout.Session;

    if (session.payment_status !== 'paid') {
      return new NextResponse('A aguardar aprovação do pagamento.', {
        status: 200,
      });
    }

    if (session.metadata?.tipo === 'plano_destaque') {
      // Plano Destaque: ativa período de 1 mês nos campos escolhidos.
      // Sem a migration executada, as colunas não existem e isto degrada
      // sem erro (o pagamento fica registado na Stripe para reconciliação).
      try {
        const parceiroId = session.metadata.parceiro_id;
        const campoIds = JSON.parse(session.metadata.campo_ids || '[]');
        const subscriptionId =
          typeof session.subscription === 'string' ? session.subscription : null;
        let periodoFim: number | null = null;
        if (subscriptionId) {
          try {
            const sub = await stripe.subscriptions.retrieve(subscriptionId);
            periodoFim = periodoFimSub(sub);
          } catch {}
        }
        await ativarDestaque(
          parceiroId,
          Array.isArray(campoIds) ? campoIds : [],
          fimPeriodoDestaque(periodoFim),
          typeof session.customer === 'string' ? session.customer : null,
          subscriptionId
        );
      } catch {}
      return new NextResponse('Plano Destaque registado.', { status: 200 });
    }

    if (session.metadata?.reservasIds) {
      const reservasIds = JSON.parse(session.metadata.reservasIds);

      const sinalPct = Number(session.metadata.sinal_percentagem) ||
        (session.metadata.pagamento_tipo === '50_sinal' ? 50 : 100);
      const isSinal = sinalPct < 100;
      const isPagamentoFinal =
        session.metadata.pagamento_tipo === 'pagamento_final';
      const isGuest = session.metadata.is_guest === 'true';
      const guestResetLink = session.metadata.guest_reset_link || '';
      const valorOriginalTotal = Number(
        session.metadata.valor_total_original || 0
      );
      const valorCobradoAgora = (session.amount_total || 0) / 100;

      let novoStatus = 'Pago';
      let valorEmFalta = 0;
      let valorPagoBaseDeDados = valorCobradoAgora;

      if (isSinal) {
        novoStatus = 'Sinal Pago';
        valorEmFalta = Math.max(0, valorOriginalTotal - valorCobradoAgora);
      } else if (isPagamentoFinal) {
        novoStatus = 'Pago';
        valorPagoBaseDeDados = valorOriginalTotal;
      }

      const stripeCustomerId =
        typeof session.customer === 'string' ? session.customer : null;

      const stripeMetodo = session.payment_method_types?.[0] || 'card';
      const metodoFormatado =
        stripeMetodo === 'mb_way'
          ? 'MB WAY'
          : stripeMetodo === 'card'
          ? 'Cartão'
          : stripeMetodo.toUpperCase();

      const nomeStripe = session.customer_details?.name || '';
      const emailStripe =
        session.customer_email || session.customer_details?.email || '';
      const telefoneStripe = session.customer_details?.phone || '';

      const updatePayload: Record<string, any> = {
        status_pagamento: novoStatus,
        status: novoStatus,
        valor_pago: valorPagoBaseDeDados,
        valor_em_falta: valorEmFalta,
        stripe_customer_id: stripeCustomerId,
        stripe_session_id: session.id,
        metodo_pagamento: metodoFormatado,
      };

      if (nomeStripe) updatePayload.nome_encarregado = nomeStripe;
      if (emailStripe) updatePayload.email_encarregado = emailStripe;
      if (telefoneStripe) updatePayload.telefone_encarregado = telefoneStripe;

      const { error: updateError } = await supabase
        .from('reservas')
        .update(updatePayload)
        .in('id', reservasIds);

      if (updateError) {
        console.error('Erro ao atualizar reservas:', updateError);
        return new NextResponse('Erro na Base de Dados', { status: 500 });
      }

      const { data: reservasData } = await supabase
        .from('reservas')
        .select(
          `
          id, valor_total, turno_nome, organizador_id, extras_escolhidos, respostas_customizadas, cliente_id,
          nome_encarregado, email_encarregado, telefone_encarregado,
          criancas ( nome, data_nascimento, sexo, restricoes_alimentares, doencas_cronicas, medicacao_regular ),
          campos ( nome, local )
        `
        )
        .in('id', reservasIds);

      if (reservasData && reservasData.length > 0) {
        const campoObj: any = reservasData[0].campos;
        const campoNome = Array.isArray(campoObj)
          ? campoObj[0]?.nome
          : campoObj?.nome || 'Programa HelloCamp';

        const { data: perfilPaiData } = await supabase
          .from('perfis')
          .select('nome_completo, email, telefone, nif')
          .eq('id', reservasData[0].cliente_id)
          .maybeSingle();

        const nomePai =
          perfilPaiData?.nome_completo ||
          reservasData[0].nome_encarregado ||
          nomeStripe ||
          'Encarregado de Educação';
        const emailPai =
          emailStripe ||
          reservasData[0].email_encarregado ||
          perfilPaiData?.email ||
          '';
        const telefoneFinal =
          telefoneStripe ||
          reservasData[0].telefone_encarregado ||
          perfilPaiData?.telefone ||
          '';
        const nifPai = perfilPaiData?.nif || '';

        // Sincroniza dados completos do encarregado na reserva
        await supabase
          .from('reservas')
          .update({
            nome_encarregado: nomePai,
            email_encarregado: emailPai,
            telefone_encarregado: telefoneFinal || null,
            ...(nifPai ? { nif_encarregado: nifPai } : {}),
          })
          .in('id', reservasIds);

        const { data: orgData } = await supabase
          .from('perfis')
          .select('email, empresa_nome')
          .eq('id', reservasData[0].organizador_id)
          .maybeSingle();
        const emailCampo = orgData?.email || 'info@hellocamp.pt';

        let blocoParticipantesPai = '';
        let blocoParticipantesOrg = '';

        reservasData.forEach((reserva: any, index: number) => {
          const c: any = Array.isArray(reserva.criancas)
            ? reserva.criancas[0]
            : reserva.criancas;
          if (!c) return;

          const idade = calcularIdade(c.data_nascimento);

          const extras = reserva.extras_escolhidos || {};
          const extrasText: string[] = [];
          if (extras.extAlojamento)
            extrasText.push(`Alojamento: ${extras.extAlojamento}`);
          if (extras.ext_seguro || extras.extSeguro)
            extrasText.push('Seguro Opcional');
          if (extras.ext_transporte || extras.extTransporte)
            extrasText.push('Transporte / Transfer');
          if (extras.extAlimentacao) extrasText.push('Alimentação Extra');
          if (extras.extProlongamento) extrasText.push('Prolongamento');
          if (Array.isArray(extras.dias_soltos) && extras.dias_soltos.length > 0) {
            extrasText.push(`Datas: ${extras.dias_soltos.join(', ')}`);
          }
          const extrasString =
            extrasText.length > 0 ? extrasText.join(' | ') : 'Nenhum extra';

          const respostas = reserva.respostas_customizadas || {};
          const respostasHtml =
            Object.keys(respostas).length > 0
              ? Object.entries(respostas)
                  .map(
                    ([p, r]) =>
                      `<tr><td style="padding: 4px 0; color: #64748b; font-size: 13px;">${p}</td><td style="padding: 4px 0; font-weight: bold; font-size: 13px;">${
                        r as string
                      }</td></tr>`
                  )
                  .join('')
              : `<tr><td style="padding: 4px 0; color: #64748b; font-size: 13px;">Detalhes adicionais</td><td style="padding: 4px 0; font-weight: bold; font-size: 13px;">N/A</td></tr>`;

          blocoParticipantesPai += `
            <div style="border: 1px solid #e2e8f0; border-radius: 8px; padding: 15px; margin-bottom: 15px; background-color: #f8fafc;">
              <h3 style="margin: 0 0 10px 0; font-size: 16px; color: #0f172a; border-bottom: 1px solid #cbd5e1; padding-bottom: 8px;">Participante ${
                index + 1
              }: ${c.nome}</h3>
              <table width="100%" style="font-size: 14px; color: #334155; border-collapse: collapse;">
                <tr><td width="40%" style="padding: 4px 0; color: #64748b;">Turno:</td><td style="font-weight: bold;">${
                  reserva.turno_nome
                }</td></tr>
                <tr><td style="padding: 4px 0; color: #64748b;">Extras / Datas:</td><td style="font-weight: bold;">${extrasString}</td></tr>
              </table>
            </div>
          `;

          const hasAlerta =
            (c.restricoes_alimentares?.length || 0) > 3 ||
            (c.doencas_cronicas?.length || 0) > 3;
          blocoParticipantesOrg += `
            <div style="border: 1px solid ${
              hasAlerta ? '#fca5a5' : '#e2e8f0'
            }; border-radius: 8px; padding: 15px; margin-bottom: 15px; background-color: ${
            hasAlerta ? '#fef2f2' : '#f8fafc'
          };">
              <h3 style="margin: 0 0 10px 0; font-size: 16px; color: ${
                hasAlerta ? '#991b1b' : '#0f172a'
              }; border-bottom: 1px solid ${
            hasAlerta ? '#fecaca' : '#cbd5e1'
          }; padding-bottom: 8px;">
                ${c.nome} (Ref: ${reserva.id.split('-')[0]})
              </h3>
              <table width="100%" style="font-size: 14px; color: #334155; border-collapse: collapse;">
                <tr><td width="40%" style="padding: 4px 0; color: #64748b;">Idade / Género:</td><td style="font-weight: bold;">${idade} / ${
            c.sexo || 'N/D'
          }</td></tr>
                <tr><td style="padding: 4px 0; color: #64748b;">Alergias:</td><td style="font-weight: bold; color: ${
                  c.restricoes_alimentares ? '#b91c1c' : '#334155'
                };">${c.restricoes_alimentares || 'Nenhuma'}</td></tr>
                <tr><td style="padding: 4px 0; color: #64748b;">Doenças / Medicação:</td><td style="font-weight: bold; color: ${
                  c.doencas_cronicas || c.medicacao_regular
                    ? '#b91c1c'
                    : '#334155'
                };">${c.doencas_cronicas || 'Não'} | ${
            c.medicacao_regular || 'Nenhuma'
          }</td></tr>
                <tr><td style="padding: 4px 0; color: #64748b;">Extras / Datas:</td><td style="font-weight: bold;">${extrasString}</td></tr>
                <tr><td colspan="2"><div style="height: 1px; background-color: ${
                  hasAlerta ? '#fecaca' : '#cbd5e1'
                }; margin: 10px 0;"></div></td></tr>
                ${respostasHtml}
              </table>
            </div>
          `;
        });

        let tituloEmailPai = `Confirmação de Reserva - ${campoNome}`;
        let statusTextoPai = `<p style="font-size: 15px; line-height: 1.6; color: #475569;">A sua reserva para o programa <strong>${campoNome}</strong> encontra-se validada e totalmente paga.</p>`;

        if (isSinal) {
          statusTextoPai = `<p style="font-size: 15px; line-height: 1.6; color: #475569;">A sua vaga para o programa <strong>${campoNome}</strong> encontra-se garantida através do pagamento do sinal. <br/><br/><strong>Atenção:</strong> O valor remanescente (${valorEmFalta.toFixed(
            2
          )}€) deverá ser pago 1 semana antes do início do programa através do seu Portal de Cliente HelloCamp.</p>`;
        } else if (isPagamentoFinal) {
          tituloEmailPai = `Liquidação Final Confirmada - ${campoNome}`;
          statusTextoPai = `<p style="font-size: 15px; line-height: 1.6; color: #475569;">O pagamento da segunda tranche da sua reserva para o programa <strong>${campoNome}</strong> foi liquidado com sucesso. A sua inscrição encontra-se 100% paga.</p>`;
        }

        const blocoAtivacaoConta =
          isGuest && guestResetLink
            ? `
              <div style="background-color: #fffbeb; border: 1px solid #fde68a; border-radius: 8px; padding: 18px; margin: 25px 0; text-align: center;">
                <p style="margin: 0 0 12px 0; font-size: 14px; color: #92400e; font-weight: bold;">
                  Criámos automaticamente a sua área de cliente HelloCamp para acompanhar esta inscrição:
                </p>
                <a href="${guestResetLink}" style="display: inline-block; background-color: #EBA914; color: #0f172a; padding: 12px 24px; text-decoration: none; border-radius: 8px; font-weight: bold; font-size: 13px;">
                  Definir Palavra-Passe da Minha Conta
                </a>
              </div>
            `
            : '';

        const financeiroOrg = isSinal
          ? `<tr><td style="padding: 4px 0; color: #64748b;">Sinal Recebido (${sinalPct}%):</td><td style="font-weight: bold; color: #059669;">${valorCobradoAgora.toFixed(
              2
            )}€</td></tr><tr><td style="padding: 4px 0; color: #64748b;">Valor Pendente:</td><td style="font-weight: bold; color: #eab308;">${valorEmFalta.toFixed(
              2
            )}€</td></tr>`
          : `<tr><td style="padding: 4px 0; color: #64748b;">Valor Pago Agora:</td><td style="font-weight: bold; color: #059669;">${valorCobradoAgora.toFixed(
              2
            )}€</td></tr><tr><td style="padding: 4px 0; color: #64748b;">Situação:</td><td style="font-weight: bold; color: #059669;">100% Pago</td></tr>`;

        // A. E-MAIL PARA O PAI
        if (emailPai) {
          await resend.emails.send({
            from: SENDERS.reservas,
            to: emailPai,
            subject: tituloEmailPai,
            html: `
              <div style="font-family: 'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 30px 20px; color: #0f172a; border: 1px solid #e2e8f0; border-radius: 12px;">
                <h1 style="font-size: 24px; font-weight: 900; text-align: center; margin-bottom: 30px; color: #0f172a;">
                  Hello<span style="color: #EBA914;">Camp</span>
                </h1>
                <p style="font-size: 15px; line-height: 1.6; color: #475569;">Estimado(a) <strong>${nomePai}</strong>,</p>
                ${statusTextoPai}
                ${blocoAtivacaoConta}
                <div style="margin: 30px 0;">
                  <h3 style="font-size: 12px; text-transform: uppercase; letter-spacing: 1px; color: #94a3b8; border-bottom: 2px solid #e2e8f0; padding-bottom: 8px;">Detalhes Financeiros</h3>
                  <table width="100%" style="font-size: 15px; color: #334155; margin-top: 10px;">
                    <tr><td style="padding: 5px 0;">Valor Pago Agora:</td><td style="text-align: right; font-weight: bold; color: #059669; font-size: 18px;">${valorCobradoAgora.toFixed(
                      2
                    )}€</td></tr>
                    ${
                      isSinal
                        ? `<tr><td style="padding: 5px 0; color: #64748b;">Valor Restante a Pagar:</td><td style="text-align: right; font-weight: bold; color: #64748b;">${valorEmFalta.toFixed(
                            2
                          )}€</td></tr>`
                        : ''
                    }
                  </table>
                </div>
                <div style="margin: 30px 0;">
                  <h3 style="font-size: 12px; text-transform: uppercase; letter-spacing: 1px; color: #94a3b8; border-bottom: 2px solid #e2e8f0; padding-bottom: 8px;">Ficha de Participantes</h3>
                  <div style="margin-top: 15px;">${blocoParticipantesPai}</div>
                </div>
                <div style="text-align: center; margin-top: 30px;">
                  <a href="https://www.hellocamp.pt/pt/cliente/dashboard" style="display: inline-block; background-color: #0f172a; color: #ffffff; padding: 14px 28px; text-decoration: none; border-radius: 8px; font-weight: bold;">
                    Ver as Minhas Reservas
                  </a>
                </div>
              </div>
            `,
          });
        }

        // B. E-MAIL PARA O PARCEIRO
        if (isPagamentoFinal) {
          await resend.emails.send({
            from: SENDERS.parceiros,
            to: emailCampo,
            subject: `Liquidação Recebida - ${campoNome}`,
            html: `
              <div style="font-family: 'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 25px; color: #0f172a; border: 1px solid #e2e8f0; border-radius: 10px;">
                <h2 style="margin-top: 0; color: #167524;">Pagamento Final Recebido</h2>
                <p>O encarregado de educação <strong>${nomePai}</strong> liquidou a segunda parcela de <strong>${valorCobradoAgora.toFixed(
                  2
                )}€</strong> referente ao programa <strong>${campoNome}</strong>.</p>
                <div style="margin-top: 25px;">
                  <a href="https://www.hellocamp.pt/pt/admin/reservas" style="display: inline-block; background-color: #167524; color: #ffffff; padding: 12px 24px; text-decoration: none; border-radius: 8px; font-weight: bold;">
                    Consultar Reservas no Portal
                  </a>
                </div>
              </div>
            `,
          });
        } else {
          await resend.emails.send({
            from: SENDERS.parceiros,
            to: emailCampo,
            subject: `Nova Inscrição Processada - ${campoNome}`,
            html: `
              <div style="font-family: 'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; max-width: 650px; margin: 0 auto; padding: 30px 20px; color: #0f172a; border: 1px solid #e2e8f0; border-radius: 12px;">
                <h2 style="font-size: 22px; font-weight: 700; border-bottom: 2px solid #0f172a; padding-bottom: 10px; margin-top: 0;">Nova Inscrição Processada</h2>
                <div style="background-color: #f8fafc; border: 1px solid #e2e8f0; border-radius: 8px; padding: 20px; margin: 25px 0;">
                  <table width="100%" style="font-size: 14px; color: #334155; border-collapse: collapse;">
                    <tr><td width="30%" style="padding: 4px 0; color: #64748b;">Encarregado:</td><td style="font-weight: bold;">${nomePai}</td></tr>
                    <tr><td style="padding: 4px 0; color: #64748b;">Email:</td><td style="font-weight: bold;">${emailPai}</td></tr>
                    <tr><td style="padding: 4px 0; color: #64748b;">Telefone:</td><td style="font-weight: bold;">${
                      telefoneFinal || 'N/D'
                    }</td></tr>
                    ${financeiroOrg}
                  </table>
                </div>
                ${blocoParticipantesOrg}
                <div style="text-align: center; margin-top: 25px;">
                  <a href="https://www.hellocamp.pt/pt/admin/reservas" style="display: inline-block; background-color: #167524; color: #ffffff; padding: 14px 28px; text-decoration: none; border-radius: 8px; font-weight: bold;">
                    Gerir Reserva no Dashboard
                  </a>
                </div>
              </div>
            `,
          });
        }

        // C. E-MAIL INTERNO PARA A HELLOCAMP
        const assuntoAdmin = `[VENDA] ${valorCobradoAgora.toFixed(2)}€ ${
          isSinal ? '(SINAL)' : isPagamentoFinal ? '(2ª TRANCHE)' : '(100%)'
        } | ${campoNome}`;

        await resend.emails.send({
          from: SENDERS.geral,
          to: 'info@hellocamp.pt',
          subject: assuntoAdmin,
          html: `
            <div style="font-family: 'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; font-size: 14px; padding: 20px; border: 1px solid #cbd5e1; border-radius: 8px; max-width: 600px; margin: 0 auto;">
              <h2 style="margin-top: 0;">Transação HelloCamp</h2>
              <p><strong>Campo:</strong> ${campoNome}</p>
              <p><strong>Cliente:</strong> ${nomePai} (${emailPai})</p>
              <p><strong>Recebido agora:</strong> ${valorCobradoAgora.toFixed(
                2
              )}€ | <strong>Em falta:</strong> ${valorEmFalta.toFixed(2)}€</p>
              <p><strong>Método:</strong> ${metodoFormatado}</p>
            </div>
          `,
        });
      }
    }
  }

  return new NextResponse('Webhook processado com sucesso.', { status: 200 });
}