import { NextResponse } from 'next/server';
import { Resend } from 'resend';
import { SENDERS, wrapEmail, escapeHtml } from '@/lib/email';

const resend = new Resend(process.env.RESEND_API_KEY);

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const { email, nomeEmpresa, nome, role, lang = 'pt' } = body;
    if (!email) {
      return NextResponse.json({ error: 'Email em falta.' }, { status: 400 });
    }
    const safeLang = lang === 'en' ? 'en' : 'pt';
    const isEn = safeLang === 'en';
    const loginUrl = `https://www.hellocamp.pt/${safeLang}/login`;

    if (role === 'cliente') {
      const nomeUser = nome || (isEn ? 'Parent / Guardian' : 'Encarregado(a) de Educação');
      const items = isEn
        ? [
            ['Explore Camps', 'Find the perfect holiday programme for your children.'],
            ['Add Participants', "Fill in your children's profiles to book faster."],
            ['Manage Bookings', 'Track your bookings and payments securely.'],
          ]
        : [
            ['Explorar Campos', 'Encontre o programa de férias ideal para os seus educandos.'],
            ['Adicionar Participantes', 'Preencha as fichas das crianças para reservar mais rapidamente.'],
            ['Gerir Reservas', 'Acompanhe as suas reservas e pagamentos em segurança.'],
          ];
      const html = wrapEmail({
        lang: safeLang,
        title: isEn ? 'Account created successfully!' : 'Conta criada com sucesso!',
        preheader: isEn ? 'Your HelloCamp parent account is ready.' : 'A sua conta HelloCamp está pronta.',
        bodyHtml: `<p>${isEn ? 'Hello' : 'Olá'} <strong>${escapeHtml(nomeUser)}</strong>,</p>
<p>${isEn ? 'Welcome to HelloCamp! Your parent account is now ready.' : 'Bem-vindo(a) à HelloCamp! A sua conta de encarregado de educação está pronta a ser utilizada.'}</p>
<p><strong>${isEn ? 'What you can do now:' : 'O que pode fazer agora:'}</strong></p>
<ul style="padding-left:20px;color:#475569;">${items.map(([t, d]) => `<li style="margin-bottom:10px;"><strong>${t}:</strong> ${d}</li>`).join('')}</ul>
<p style="font-size:13px;color:#64748b;">${isEn ? 'Need help? Reply to this email.' : 'Precisa de ajuda? Basta responder a este e-mail.'}</p>`,
        cta: { href: loginUrl, label: isEn ? 'Access my account' : 'Aceder à minha conta' },
      });
      await resend.emails.send({
        from: SENDERS.geral,
        to: email,
        subject: isEn ? `Welcome to HelloCamp, ${nomeUser}!` : `Bem-vindo(a) à HelloCamp, ${nomeUser}!`,
        html,
      });
    } else {
      const nomeUser = nomeEmpresa || nome || 'Parceiro';
      const items = isEn
        ? [
            ['Create your first camp', 'Add photos, dates and prices.'],
            ['Connect Stripe', 'Use the billing tab to receive automatic payouts.'],
            ['Submit for review', 'Once ready, we will review and publish your camp.'],
          ]
        : [
            ['Crie o seu primeiro campo', 'Adicione fotos, datas e preços.'],
            ['Ligue a conta Stripe', 'Use o separador de faturação para receber pagamentos automáticos.'],
            ['Submeta para revisão', 'Assim que estiver pronto, revemos e publicamos o seu campo.'],
          ];
      const html = wrapEmail({
        lang: safeLang,
        title: isEn ? 'Account created successfully!' : 'Conta criada com sucesso!',
        preheader: isEn ? 'Your HelloCamp partner account is ready.' : 'A sua conta de parceiro HelloCamp está pronta.',
        bodyHtml: `<p>${isEn ? 'Hello' : 'Olá'} <strong>${escapeHtml(nomeUser)}</strong>,</p>
<p>${isEn ? 'Welcome to the HelloCamp partner network. Your organizer account is now ready.' : 'Bem-vindo à rede de parceiros da HelloCamp. A sua conta de organizador está pronta a ser utilizada.'}</p>
<p><strong>${isEn ? 'Next steps:' : 'Próximos passos:'}</strong></p>
<ol style="padding-left:20px;color:#475569;">${items.map(([t, d]) => `<li style="margin-bottom:10px;"><strong>${t}:</strong> ${d}</li>`).join('')}</ol>
<p style="font-size:13px;color:#64748b;">${isEn ? 'Need help? Reply to this email.' : 'Precisa de ajuda? Basta responder a este e-mail.'}</p>`,
        cta: { href: loginUrl, label: isEn ? 'Access partner dashboard' : 'Aceder ao dashboard de parceiro' },
      });
      await resend.emails.send({
        from: SENDERS.parceiros,
        to: email,
        subject: isEn ? `Welcome to HelloCamp, ${nomeUser}!` : `Bem-vindo à HelloCamp, ${nomeUser}!`,
        html,
      });
      await resend.emails.send({
        from: SENDERS.parceiros,
        to: 'info@hellocamp.pt',
        subject: `Novo parceiro: ${nomeUser}`,
        html: wrapEmail({
          title: 'Novo parceiro registado',
          bodyHtml: `<p>Um novo organizador criou conta na HelloCamp.</p>
<ul style="padding-left:20px;color:#475569;line-height:1.8;">
<li><strong>Empresa:</strong> ${escapeHtml(nomeUser)}</li>
<li><strong>Email:</strong> ${escapeHtml(email)}</li>
<li><strong>Data:</strong> ${escapeHtml(new Date().toLocaleString('pt-PT'))}</li>
</ul><p>Verifique o perfil no SuperAdmin e acompanhe o onboarding.</p>`,
        }),
      });
    }
    return NextResponse.json({ success: true, message: 'Emails enviados com sucesso.' });
  } catch (error: any) {
    console.error('Erro ao enviar email de boas-vindas:', error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
