import { NextResponse } from "next/server";
import { SENDERS, wrapEmail } from '@/lib/email';
import { createClient } from "@supabase/supabase-js";
import { Resend } from "resend";
import { requireSuperadmin } from "@/lib/apiAuth";

export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const { action, email, newPassword, lang = "pt" } = body;

    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!;
    const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY!;
    const resendApiKey = process.env.RESEND_API_KEY;

    if (!supabaseUrl || !serviceRoleKey) {
      return NextResponse.json(
        { error: "Falta SUPABASE_SERVICE_ROLE_KEY no ficheiro .env.local." },
        { status: 500 }
      );
    }

    const supabaseAdmin = createClient(supabaseUrl, serviceRoleKey, {
      auth: { autoRefreshToken: false, persistSession: false },
    });

    const cleanEmail = (email || "").trim().toLowerCase();
    if (!cleanEmail) {
      return NextResponse.json(
        { error: "Por favor, introduza um endereço de e-mail válido." },
        { status: 400 }
      );
    }

    // 1. Procurar se o utilizador existe na tabela perfis e em auth.users
    const { data: perfil } = await supabaseAdmin
      .from("perfis")
      .select("id, nome_completo, empresa_nome, role, is_superadmin")
      .ilike("email", cleanEmail)
      .maybeSingle();

    const { data: listUsersData } =
      await supabaseAdmin.auth.admin.listUsers({
        page: 1,
        perPage: 1000,
      });

    const authUser = listUsersData?.users?.find(
      (u) => u.email?.toLowerCase() === cleanEmail
    );

    // =========================================================================
    // AÇÃO 1: ENVIAR MAGIC LINK INSTANTÂNEO VIA RESEND (OU GERAR LINK DE ACESSO)
    // =========================================================================
    if (action === "magic_link") {
      // Se o perfil existir na tabela `perfis` mas ainda não existir em `auth.users`, cria-o oficialmente!
      if (!authUser && perfil) {
        await supabaseAdmin.auth.admin.createUser({
          id: perfil.id,
          email: cleanEmail,
          email_confirm: true,
          user_metadata: {
            nome_completo: perfil.nome_completo || perfil.empresa_nome || "",
            role: perfil.role || "cliente",
          },
        });
      }

      const origin =
        req.headers.get("origin") || "https://www.hellocamp.pt";

      let destinoFinal = `${origin}/${lang}/cliente/dashboard`;
      if (perfil?.is_superadmin) {
        destinoFinal = `${origin}/${lang}/superadmin/parceiros`;
      } else if (perfil?.role === "organizador") {
        destinoFinal = `${origin}/${lang}/admin/dashboard`;
      } else if (perfil?.role === "monitor") {
        destinoFinal = `${origin}/${lang}/monitores/portal/perfil`;
      }

      const { data: linkData, error: linkError } =
        await supabaseAdmin.auth.admin.generateLink({
          type: "magiclink",
          email: cleanEmail,
          options: {
            redirectTo: destinoFinal,
          },
        });

      if (linkError || !linkData?.properties?.action_link) {
        return NextResponse.json(
          {
            error:
              linkError?.message ||
              "Não foi possível gerar o link mágico para este e-mail.",
          },
          { status: 400 }
        );
      }

      const magicUrl = linkData.properties.action_link;

      // Enviar via Resend para chegar em 1 segundo!
      if (resendApiKey) {
        const resend = new Resend(resendApiKey);
        await resend.emails.send({
          from: SENDERS.geral,
          to: cleanEmail,
          subject:
            lang === "en"
              ? "✨ Your Instant Login Link - HelloCamp"
              : "✨ O Seu Link de Acesso Direto - HelloCamp",
          html: wrapEmail({
            lang: lang === "en" ? "en" : "pt",
            title: lang === "en" ? "Instant access to your account" : "Acesso direto à sua conta HelloCamp",
            bodyHtml: `<p>${lang === "en" ? "Click the button below to sign in immediately without typing a password." : "Clique no botão abaixo para entrar imediatamente na sua conta sem precisar de palavra-passe."}</p><p style="font-size:11px;color:#94a3b8;word-break:break-all;">${lang === "en" ? "Direct link" : "Link direto"}: ${magicUrl}</p>`,
            cta: { href: magicUrl, label: lang === "en" ? "Sign in now" : "Entrar na minha conta" },
          }),
        });
      }

      return NextResponse.json({
        success: true,
        sentViaResend: Boolean(resendApiKey),
      });
    }

    // =========================================================================
    // AÇÃO 1B: RESET DE PASSWORD NA MARCA (link recovery via Resend)
    // Resposta sempre genérica: não revela se o email existe.
    // =========================================================================
    if (action === "password_reset") {
      const origin = req.headers.get("origin") || "https://www.hellocamp.pt";
      if (authUser && resendApiKey) {
        const { data: linkData } = await supabaseAdmin.auth.admin.generateLink({
          type: "recovery",
          email: cleanEmail,
          options: { redirectTo: `${origin}/${lang}/atualizar-password` },
        });
        const resetUrl = linkData?.properties?.action_link;
        if (resetUrl) {
          const resend = new Resend(resendApiKey);
          await resend.emails.send({
            from: SENDERS.geral,
            to: cleanEmail,
            subject: lang === "en" ? "Reset your HelloCamp password" : "Recuperar a palavra-passe HelloCamp",
            html: wrapEmail({
              lang: lang === "en" ? "en" : "pt",
              title: lang === "en" ? "Reset your password" : "Recuperar palavra-passe",
              bodyHtml: `<p>${lang === "en" ? "We received a request to reset your HelloCamp password. Click below to choose a new one. If you did not ask for this, you can ignore this email." : "Recebemos um pedido para recuperar a sua palavra-passe HelloCamp. Clique abaixo para definir uma nova. Se não foi você, ignore este e-mail."}</p>`,
              cta: { href: resetUrl, label: lang === "en" ? "Choose new password" : "Definir nova palavra-passe" },
            }),
          });
        }
      }
      return NextResponse.json({ success: true });
    }

    // =========================================================================
    // AÇÃO 2: REPARAR E SINCRONIZAR CONTA / PASSWORD PELA API OFICIAL DO SUPABASE
    // =========================================================================
    if (action === "sync_repair_account") {
      // Reparação de contas: apenas superadmin autenticado, sem password por omissão.
      const auth = await requireSuperadmin(req);
      if (!auth.ok) return auth.response;
      if (!newPassword || newPassword.length < 12) {
        return NextResponse.json(
          { error: "Indique uma nova password com pelo menos 12 caracteres." },
          { status: 400 }
        );
      }
      const passToSet = newPassword.trim();

      if (authUser) {
        // Atualiza oficialmente via GoTrue Admin API (cria o hash bcrypt nativo e repara identidades!)
        const { error: updErr } =
          await supabaseAdmin.auth.admin.updateUserById(authUser.id, {
            email: cleanEmail,
            password: passToSet,
            email_confirm: true,
            user_metadata: {
              ...authUser.user_metadata,
              role: perfil?.role || authUser.user_metadata?.role || "organizador",
            },
          });

        if (updErr) {
          return NextResponse.json({ error: updErr.message }, { status: 400 });
        }

        return NextResponse.json({
          success: true,
          userId: authUser.id,
          message: "Conta sincronizada oficialmente na API Auth do Supabase.",
        });
      } else if (perfil) {
        // O perfil existia em `public.perfis` mas não tinha utilizador em `auth.users`!
        const { data: created, error: createErr } =
          await supabaseAdmin.auth.admin.createUser({
            id: perfil.id,
            email: cleanEmail,
            password: passToSet,
            email_confirm: true,
            user_metadata: {
              nome_completo:
                perfil.nome_completo || perfil.empresa_nome || "Utilizador",
              role: perfil.role || "organizador",
            },
          });

        if (createErr) {
          return NextResponse.json(
            { error: createErr.message },
            { status: 400 }
          );
        }

        return NextResponse.json({
          success: true,
          userId: created.user?.id,
          message: "Conta criada e sincronizada com o perfil existente.",
        });
      } else {
        return NextResponse.json(
          {
            error:
              "Não foi encontrada nenhuma conta registada com este endereço de e-mail.",
          },
          { status: 404 }
        );
      }
    }

    return NextResponse.json({ error: "Ação inválida." }, { status: 400 });
  } catch (err: any) {
    return NextResponse.json(
      { error: err.message || "Erro interno do servidor." },
      { status: 500 }
    );
  }
}