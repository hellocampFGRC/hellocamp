import { NextResponse } from "next/server";
import { SENDERS } from '@/lib/email';
import { createClient } from "@supabase/supabase-js";
import { requireUser } from "@/lib/apiAuth";

export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  try {
    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!;
    const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY!;
    const resendKey = process.env.RESEND_API_KEY;

    if (!supabaseUrl || !serviceRoleKey) {
      return NextResponse.json(
        { error: "Configuração SUPABASE_SERVICE_ROLE_KEY em falta no servidor." },
        { status: 500 }
      );
    }

    const supabaseAdmin = createClient(supabaseUrl, serviceRoleKey, {
      auth: { autoRefreshToken: false, persistSession: false },
    });

    const formData = await req.formData();
    const id = (formData.get("id") as string | null)?.trim() || "";
    const emailFromForm =
      ((formData.get("emailAcesso") || formData.get("email")) as string | null)?.trim() || "";
    const passwordNova = (formData.get("passwordNova") as string | null) || "";
    const contratoDadosStr = (formData.get("contratoDados") as string | null) || "";
    const lang = ((formData.get("lang") as string | null) || "pt").toLowerCase();
    const isPt = lang !== "en";
    const pdfFile = formData.get("pdf") as File | null;

    // 1. Verificar parâmetros obrigatórios
    const faltam: string[] = [];
    if (!id) faltam.push("ID do Parceiro");
    if (!contratoDadosStr) faltam.push("Dados do Contrato");
    if (!pdfFile) faltam.push("Ficheiro PDF do Contrato");

    if (faltam.length > 0) {
      return NextResponse.json(
        {
          error: `Dados incompletos submetidos no formulário. Em falta: ${faltam.join(", ")}.`,
        },
        { status: 400 }
      );
    }

    const contratoDados = JSON.parse(contratoDadosStr);

    // 2. Carregar o perfil na base de dados
    const { data: perfil, error: fetchError } = await supabaseAdmin
      .from("perfis")
      .select("email, email_publico, contrato_dados, taxa_comissao, base_comissao, status_contrato")
      .eq("id", id)
      .maybeSingle();

    if (fetchError || !perfil) {
      return NextResponse.json(
        { error: "Perfil de parceiro não encontrado na base de dados." },
        { status: 404 }
      );
    }

    // Fase 0: sessão opcional (link de assinatura), mas com limites:
    // - com sessão, só o próprio parceiro ou superadmin;
    // - sem sessão, só onboarding ainda não aprovado (nunca reset de conta aprovada);
    // - aprovação final é do superadmin (sem auto-aprovação).
    const auth = await requireUser(req);
    const isSelf = auth.ok && auth.ctx.user.id === id;
    const isSuper = auth.ok && auth.ctx.isSuperadmin;
    if (auth.ok && !isSelf && !isSuper) {
      return NextResponse.json({ error: "Sem permissão." }, { status: 403 });
    }
    if (!auth.ok && perfil.status_contrato === "Aprovado") {
      return NextResponse.json(
        { error: "Este contrato já foi aprovado. Inicie sessão para continuar." },
        { status: 403 }
      );
    }

    const emailFinal = (
      contratoDados.emailContacto ||
      emailFromForm ||
      perfil.email ||
      perfil.email_publico ||
      ""
    )
      .trim()
      .toLowerCase();

    if (!emailFinal) {
      return NextResponse.json(
        { error: "Falta indicar o E-mail Comercial / Login no formulário." },
        { status: 400 }
      );
    }

    const emailReservasFinal = (
      contratoDados.emailReservas ||
      emailFinal
    )
      .trim()
      .toLowerCase();

    // 3. Atualizar ou criar o utilizador em auth.users com 3 níveis de fallback
    let loginReady = false;
    if (passwordNova && passwordNova.length >= 6) {
      const { error: updateErr } =
        await supabaseAdmin.auth.admin.updateUserById(id, {
          email: emailFinal,
          password: passwordNova,
          email_confirm: true,
          user_metadata: {
            role: "organizador",
            empresa_nome:
              contratoDados.empresaNome || contratoDados.nomeEmpresa || "",
          },
        });

      if (!updateErr) {
        loginReady = true;
      } else {
        const { error: createErr } =
          await supabaseAdmin.auth.admin.createUser({
            id,
            email: emailFinal,
            password: passwordNova,
            email_confirm: true,
            user_metadata: {
              role: "organizador",
              empresa_nome:
                contratoDados.empresaNome || contratoDados.nomeEmpresa || "",
            },
          });

        if (!createErr) {
          loginReady = true;
        } else {
          const { error: rpcError } = await supabaseAdmin.rpc(
            "admin_set_partner_password",
            {
              target_user_id: id,
              new_password: passwordNova,
              target_email: emailFinal,
            }
          );
          if (!rpcError) loginReady = true;
        }
      }
    }

    // 4. Upload do Documento PDF assinado para o Storage + Base64 para anexo de e-mail
    const fileName = `contrato_global_${id}_${Date.now()}.pdf`;
    const arrayBuffer = await pdfFile!.arrayBuffer();
    const buffer = Buffer.from(arrayBuffer);
    const pdfBase64 = buffer.toString("base64");

    let contratoUrl = `https://www.hellocamp.pt/${lang}/assinatura-contrato/${id}`;
    let uploadedRealPdf = false;

    const { error: uploadError } = await supabaseAdmin.storage
      .from("campos-documentos")
      .upload(fileName, buffer, {
        contentType: "application/pdf",
        cacheControl: "31536000",
        upsert: true,
      });

    if (!uploadError) {
      const { data: publicUrlData } = supabaseAdmin.storage
        .from("campos-documentos")
        .getPublicUrl(fileName);
      if (publicUrlData?.publicUrl) {
        contratoUrl = publicUrlData.publicUrl;
        uploadedRealPdf = true;
      }
    } else {
      console.warn("Aviso Storage campos-documentos:", uploadError.message);
    }

    const nomeEmpresaFinal =
      contratoDados.empresaNome ||
      contratoDados.nomeEmpresa ||
      "Parceiro HelloCamp";
    const taxaFinal =
      contratoDados.taxaComissao ?? perfil.taxa_comissao ?? 12;
    const baseFinal =
      contratoDados.baseComissao || perfil.base_comissao || "total";

    const contratoDadosFinal = {
      ...contratoDados,
      ...(uploadedRealPdf ? { contratoPdfUrl: contratoUrl } : {}),
    };

    // 5. Atualizar a Tabela 'perfis' com Aprovação e Dados Fiscais Completos
    const { error: updatePerfilError } = await supabaseAdmin
      .from("perfis")
      .update({
        email: emailFinal,
        email_publico: emailReservasFinal,
        role: "organizador",
        empresa_nome: nomeEmpresaFinal,
        nome_empresa: nomeEmpresaFinal,
        nome: nomeEmpresaFinal,
        nif_empresa: contratoDados.nif || null,
        nome_completo:
          contratoDados.pessoaContacto ||
          contratoDados.assinaturaNome ||
          nomeEmpresaFinal,
        telefone: contratoDados.telefone || null,
        telefone_publico: contratoDados.telefone || null,
        morada_sede: contratoDados.morada || null,
        website: contratoDados.website || null,
        status_contrato: isSuper ? "Aprovado" : "Pendente de Revisão",
        parceiro_verificado: isSuper,
        verificado: isSuper,
        contrato_dados: contratoDadosFinal,
        taxa_comissao: taxaFinal,
        base_comissao: baseFinal,
        modalidade_reserva: contratoDados.modalidadeReserva || "direta",
        link_externo_reserva:
          contratoDados.modalidadeReserva === "link_externo"
            ? contratoDados.linkExternoReserva
            : null,
      })
      .eq("id", id);

    if (updatePerfilError) {
      throw new Error(`Erro ao atualizar perfil: ${updatePerfilError.message}`);
    }

    // 6. Ativar todos os campos associados ao organizador
    const { data: camposOrg } = await supabaseAdmin
      .from("campos")
      .select("id, nome, nome_en, local, preco")
      .eq("organizador_id", id);

    await supabaseAdmin
      .from("campos")
      .update({
        status_aprovacao: isSuper ? "Aprovado" : "Pendente de Revisão",
        ativo: isSuper,
        contrato_dados: contratoDadosFinal,
        contrato_parceiro_url: contratoUrl,
        taxa_comissao: taxaFinal,
        base_comissao: baseFinal,
        modalidade_reserva: contratoDados.modalidadeReserva || "direta",
        link_externo_reserva:
          contratoDados.modalidadeReserva === "link_externo"
            ? contratoDados.linkExternoReserva
            : null,
        tipo_pagamento:
          contratoDados.modalidadeReserva !== "link_externo"
            ? contratoDados.tipoPagamento ||
              contratoDados.tipo_pagamento ||
              "100_total"
            : null,
        politica_cancelamento:
          contratoDados.modalidadeReserva !== "link_externo"
            ? contratoDados.politicaCancelamento ||
              contratoDados.politica_cancelamento ||
              "Moderada (Reembolso a 50% até 15 dias antes)"
            : null,
      })
      .eq("organizador_id", id);

    // 7. Enviar E-mails de Confirmação com o PDF Assinado em Anexo (HelloCamp + Parceiro)
    if (resendKey) {
      const attachments = [
        {
          filename: pdfFile?.name || fileName,
          content: pdfBase64,
        },
      ];

      const listaCamposHtml =
        Array.isArray(camposOrg) && camposOrg.length > 0
          ? `<ul style="margin: 8px 0 0 0; padding-left: 18px; color: #334155; font-size: 13px;">
              ${camposOrg
                .map(
                  (c: any) =>
                    `<li style="margin-bottom: 4px;"><strong>${
                      !isPt && c.nome_en ? c.nome_en : c.nome
                    }</strong> (${c.local || "HelloCamp"} — ${c.preco}€)</li>`
                )
                .join("")}
            </ul>`
          : `<p style="margin: 6px 0 0 0; font-size: 13px; color: #64748B;">Conta ativa para publicação de programas.</p>`;

      // A) E-mail de alerta para a equipa HelloCamp
      const htmlAdmin = `
        <div style="font-family: 'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; max-width: 640px; margin: 0 auto; background: #FFFFFF; border: 1px solid #E2E8F0; border-radius: 8px; overflow: hidden; color: #0F172A;">
          <div style="background: #0F172A; padding: 22px 26px; border-bottom: 4px solid #16A34A;">
            <span style="display: inline-block; background: #16A34A; color: #FFFFFF; font-size: 10px; font-weight: 900; text-transform: uppercase; letter-spacing: 0.08em; padding: 4px 10px; border-radius: 4px; margin-bottom: 8px;">
              ✅ Contrato Assinado & Campos Ativados
            </span>
            <h1 style="margin: 0; font-size: 20px; font-weight: 900; color: #FFFFFF;">
              ${nomeEmpresaFinal}
            </h1>
          </div>

          <div style="padding: 24px 26px; font-size: 14px; line-height: 1.6; color: #1E293B;">
            <p style="margin-top: 0;">
              O parceiro <strong>${nomeEmpresaFinal}</strong> concluiu o perfil, definiu a sua palavra-passe e assinou digitalmente o <strong>Contrato Global de Parceria</strong>. Os programas ficaram ativos automaticamente.
            </p>

            <div style="background: #F8FAFC; border: 1px solid #E2E8F0; border-radius: 6px; padding: 16px; margin: 18px 0; font-size: 13px;">
              <p style="margin: 0 0 6px 0;"><strong>Signatário:</strong> ${contratoDados.assinaturaNome || "-"} (${contratoDados.assinaturaCargo || "-"})</p>
              <p style="margin: 0 0 6px 0;"><strong>Entidade / NIF:</strong> ${nomeEmpresaFinal} • NIF ${contratoDados.nif || "-"}</p>
              <p style="margin: 0 0 6px 0;"><strong>E-mail Login / Reservas:</strong> ${emailFinal} / ${emailReservasFinal}</p>
              <p style="margin: 0 0 6px 0;"><strong>Telefone:</strong> ${contratoDados.telefone || "-"}</p>
              <p style="margin: 0 0 6px 0;"><strong>Comissão & Modalidade:</strong> ${taxaFinal}% (${baseFinal}) • ${contratoDados.modalidadeReserva || "direta"} • ${contratoDados.tipoPagamento || "100_total"}</p>
              <p style="margin: 0;"><strong>IP & Data Assinatura:</strong> ${contratoDados.ipAssinatura || "-"} • ${
                contratoDados.dataSubmissao
                  ? new Date(contratoDados.dataSubmissao).toLocaleString("pt-PT")
                  : new Date().toLocaleString("pt-PT")
              }</p>
            </div>

            <div style="margin: 18px 0;">
              <strong style="font-size: 12px; text-transform: uppercase; letter-spacing: 0.05em; color: #0F172A;">
                Programas Ativados (${camposOrg?.length || 0}):
              </strong>
              ${listaCamposHtml}
            </div>

            <div style="margin-top: 24px; text-align: center;">
              ${
                uploadedRealPdf
                  ? `<a href="${contratoUrl}" target="_blank" style="display: inline-block; background: #2563EB; color: #FFFFFF; text-decoration: none; font-size: 12px; font-weight: 800; padding: 12px 20px; border-radius: 6px; margin-right: 8px;">📄 Ver Contrato PDF</a>`
                  : ""
              }
              <a href="https://www.hellocamp.pt/pt/superadmin/parceiros" target="_blank" style="display: inline-block; background: #0F172A; color: #FFFFFF; text-decoration: none; font-size: 12px; font-weight: 800; padding: 12px 20px; border-radius: 6px;">
                Abrir SuperAdmin Parceiros →
              </a>
            </div>
          </div>
        </div>
      `;

      await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${resendKey}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          from: SENDERS.parceiros,
          to: ["info@hellocamp.pt"],
          subject: `✅ [Contrato Assinado] ${nomeEmpresaFinal} (${taxaFinal}% • ${camposOrg?.length || 0} programas)`,
          html: htmlAdmin,
          attachments,
        }),
      }).catch((e) => console.error("Erro envio e-mail admin:", e));

      // B) E-mail de confirmação com PDF anexado para o Parceiro
      const destinatariosParceiro = Array.from(
        new Set([emailFinal, emailReservasFinal].filter(Boolean))
      );

      if (destinatariosParceiro.length > 0) {
        const htmlParceiro = isPt
          ? `
            <div style="font-family: 'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; max-width: 640px; margin: 0 auto; background: #FFFFFF; border: 1px solid #E2E8F0; border-radius: 8px; overflow: hidden; color: #0F172A;">
              <div style="background: #0F172A; padding: 24px 28px; border-bottom: 4px solid #F59E0B;">
                <span style="display: inline-block; background: #16A34A; color: #FFFFFF; font-size: 10px; font-weight: 900; text-transform: uppercase; letter-spacing: 0.08em; padding: 4px 10px; border-radius: 4px; margin-bottom: 8px;">
                  Parceria Ativada com Sucesso
                </span>
                <h1 style="margin: 0; font-size: 22px; font-weight: 900; color: #FFFFFF;">
                  Bem-vindo oficialmente à HelloCamp!
                </h1>
              </div>

              <div style="padding: 28px; font-size: 14px; line-height: 1.65; color: #1E293B;">
                <p style="margin-top: 0;">Olá <strong>${contratoDados.pessoaContacto || nomeEmpresaFinal}</strong>,</p>
                <p>
                  Confirmamos a assinatura digital do <strong>Contrato Global de Parceria</strong> da entidade <strong>${nomeEmpresaFinal}</strong>. O seu perfil e os seus programas encontram-se agora <strong>publicados e ativos</strong> na plataforma HelloCamp!
                </p>

                <div style="background: #F8FAFC; border: 1px solid #E2E8F0; border-radius: 6px; padding: 16px; margin: 20px 0; font-size: 13px;">
                  <p style="margin: 0 0 6px 0;"><strong>🔗 Acesso ao Painel de Parceiro:</strong> <a href="https://www.hellocamp.pt/pt/login" style="color: #2563EB;">www.hellocamp.pt/pt/login</a></p>
                  <p style="margin: 0 0 6px 0;"><strong>✉️ E-mail de Acesso:</strong> ${emailFinal}</p>
                  <p style="margin: 0;"><strong>🔑 Palavra-Passe:</strong> A palavra-passe definitiva que acabou de configurar.</p>
                </div>

                <p style="font-size: 13px; color: #475569;">
                  Em anexo enviamos uma cópia integral em PDF do contrato assinado digitalmente para o vosso arquivo.
                </p>

                <div style="margin-top: 26px; text-align: center;">
                  ${
                    uploadedRealPdf
                      ? `<a href="${contratoUrl}" target="_blank" style="display: inline-block; background: #2563EB; color: #FFFFFF; text-decoration: none; font-size: 12px; font-weight: 800; padding: 12px 20px; border-radius: 6px; margin-right: 8px;">📥 Descarregar Contrato PDF</a>`
                      : ""
                  }
                  <a href="https://www.hellocamp.pt/pt/admin/dashboard" target="_blank" style="display: inline-block; background: #16A34A; color: #FFFFFF; text-decoration: none; font-size: 12px; font-weight: 800; padding: 12px 22px; border-radius: 6px;">
                    Aceder ao Meu Painel →
                  </a>
                </div>
              </div>

              <div style="background: #F8FAFC; padding: 16px 28px; border-top: 1px solid #E2E8F0; font-size: 11px; color: #64748B; text-align: center;">
                Equipa HelloCamp • info@hellocamp.pt • <a href="https://www.hellocamp.pt" style="color: #2563EB; text-decoration: none; font-weight: 700;">www.hellocamp.pt</a>
              </div>
            </div>
          `
          : `
            <div style="font-family: 'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; max-width: 640px; margin: 0 auto; background: #FFFFFF; border: 1px solid #E2E8F0; border-radius: 8px; overflow: hidden; color: #0F172A;">
              <div style="background: #0F172A; padding: 24px 28px; border-bottom: 4px solid #F59E0B;">
                <span style="display: inline-block; background: #16A34A; color: #FFFFFF; font-size: 10px; font-weight: 900; text-transform: uppercase; letter-spacing: 0.08em; padding: 4px 10px; border-radius: 4px; margin-bottom: 8px;">
                  Partnership Successfully Activated
                </span>
                <h1 style="margin: 0; font-size: 22px; font-weight: 900; color: #FFFFFF;">
                  Welcome Officially to HelloCamp!
                </h1>
              </div>

              <div style="padding: 28px; font-size: 14px; line-height: 1.65; color: #1E293B;">
                <p style="margin-top: 0;">Hello <strong>${contratoDados.pessoaContacto || nomeEmpresaFinal}</strong>,</p>
                <p>
                  We confirm receipt of the digital signature for the <strong>Global Partnership Agreement</strong> of <strong>${nomeEmpresaFinal}</strong>. Your profile and programs are now <strong>published and live</strong> on the HelloCamp platform!
                </p>

                <div style="background: #F8FAFC; border: 1px solid #E2E8F0; border-radius: 6px; padding: 16px; margin: 20px 0; font-size: 13px;">
                  <p style="margin: 0 0 6px 0;"><strong>🔗 Partner Dashboard Login:</strong> <a href="https://www.hellocamp.pt/en/login" style="color: #2563EB;">www.hellocamp.pt/en/login</a></p>
                  <p style="margin: 0 0 6px 0;"><strong>✉️ Login Email:</strong> ${emailFinal}</p>
                  <p style="margin: 0;"><strong>🔑 Password:</strong> The permanent password you just set.</p>
                </div>

                <p style="font-size: 13px; color: #475569;">
                  Attached to this email you will find a full PDF copy of your digitally signed agreement for your records.
                </p>

                <div style="margin-top: 26px; text-align: center;">
                  ${
                    uploadedRealPdf
                      ? `<a href="${contratoUrl}" target="_blank" style="display: inline-block; background: #2563EB; color: #FFFFFF; text-decoration: none; font-size: 12px; font-weight: 800; padding: 12px 20px; border-radius: 6px; margin-right: 8px;">📥 Download Signed PDF</a>`
                      : ""
                  }
                  <a href="https://www.hellocamp.pt/en/admin/dashboard" target="_blank" style="display: inline-block; background: #16A34A; color: #FFFFFF; text-decoration: none; font-size: 12px; font-weight: 800; padding: 12px 22px; border-radius: 6px;">
                    Go to Partner Dashboard →
                  </a>
                </div>
              </div>

              <div style="background: #F8FAFC; padding: 16px 28px; border-top: 1px solid #E2E8F0; font-size: 11px; color: #64748B; text-align: center;">
                The HelloCamp Team • info@hellocamp.pt • <a href="https://www.hellocamp.pt" style="color: #2563EB; text-decoration: none; font-weight: 700;">www.hellocamp.pt</a>
              </div>
            </div>
          `;

        await fetch("https://api.resend.com/emails", {
          method: "POST",
          headers: {
            Authorization: `Bearer ${resendKey}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            from: SENDERS.parceiros,
            to: destinatariosParceiro,
            subject: isPt
              ? `✅ Contrato Assinado & Conta Ativada — ${nomeEmpresaFinal} | HelloCamp`
              : `✅ Signed Agreement & Account Activated — ${nomeEmpresaFinal} | HelloCamp`,
            html: htmlParceiro,
            attachments,
          }),
        }).catch((e) => console.error("Erro envio e-mail parceiro:", e));
      }
    }

    return NextResponse.json({
      success: true,
      url: contratoUrl,
      loginReady,
    });
  } catch (error: any) {
    console.error("Erro na API Assinar Contrato:", error.message);
    return NextResponse.json(
      { error: error.message || "Erro interno ao assinar contrato." },
      { status: 500 }
    );
  }
}