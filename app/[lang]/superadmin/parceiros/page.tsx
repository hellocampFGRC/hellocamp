"use client";

import React, { useEffect, useState, use } from "react";
import { supabase, authHeaders } from "@/lib/supabase";
import { getCampoSlug } from "@/lib/campoSlug";
import Link from "next/link";

const STATUS_OPCOES = [
  "Sem Contrato",
  "Preparação HQ",
  "Pendente de Revisão",
  "Aprovado",
  "Rejeitado",
];

const MODALIDADES_OPCOES = [
  { id: "direta", label: "Reserva Direta no Checkout (Stripe)" },
  { id: "email", label: "Reserva Sob Consulta (E-mail)" },
  { id: "link_externo", label: "Redirecionamento Link Externo" },
];

type InviteLang = "pt" | "en" | "es" | "fr";

const DISTRITOS_PT = [
  "aveiro", "beja", "braga", "bragança", "braganca", "castelo branco",
  "coimbra", "évora", "evora", "faro", "guarda", "leiria", "lisboa",
  "portalegre", "porto", "santarém", "santarem", "setúbal", "setubal",
  "viana do castelo", "vila real", "viseu", "açores", "acores", "madeira",
  "portugal", "cascais", "sintra", "oeiras", "almada", "algarve", "alentejo",
  "alvados", "anadia", "estoril", "amadora", "carcavelos",
];

export default function GestaoParceirosHQ({
  params,
}: {
  params: Promise<{ lang: string }>;
}) {
  const { lang } = use(params);

  const [parceiros, setParceiros] = useState<any[]>([]);
  const [camposByParceiro, setCamposByParceiro] = useState<
    Record<string, any[]>
  >({});
  const [iniciativasByParceiro, setIniciativasByParceiro] = useState<
    Record<string, any[]>
  >({});
  const [loading, setLoading] = useState(true);
  const [pesquisa, setPesquisa] = useState("");
  const [filtroRole, setFiltroRole] = useState<
    "todos" | "organizador" | "autarquia" | "por_enviar"
  >("todos");

  // Modal de Criação / Edição de Parceiro
  const [showModal, setShowModal] = useState(false);
  const [isEditing, setIsEditing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [openDropdown, setOpenDropdown] = useState<string | null>(null);

  const [form, setForm] = useState({
    id: "",
    role: "organizador",
    nome_completo: "",
    email: "",
    password: "",
    empresa_nome: "",
    nif_empresa: "",
    telefone: "",
    taxa_comissao: "12",
    base_comissao: "total",
    modalidade_reserva: "direta",
    status_contrato: "Preparação HQ",
  });

  // Modal de Pré-Visualização e Edição de E-mail / Convite
  const [showWelcomeModal, setShowWelcomeModal] = useState(false);
  const [activeEmailTab, setActiveEmailTab] = useState<"edit" | "preview">(
    "preview"
  );
  const [inviteLang, setInviteLang] = useState<InviteLang>("pt");
  const [sendingEmail, setSendingEmail] = useState(false);
  const [welcomeData, setWelcomeData] = useState<{
    id: string;
    role: string;
    nome: string;
    email: string;
    telefone: string;
    password: string;
    empresa: string;
    taxa_comissao: number;
    campos: any[];
    localDetetado: string;
  }>({
    id: "",
    role: "organizador",
    nome: "",
    email: "",
    telefone: "",
    password: "",
    empresa: "",
    taxa_comissao: 12,
    campos: [],
    localDetetado: "",
  });

  const [emailAssunto, setEmailAssunto] = useState("");
  const [emailCorpoEditavel, setEmailCorpoEditavel] = useState("");

  // Modal para Definir Nova Password Manualmente
  const [resetModalParceiro, setResetModalParceiro] = useState<any>(null);
  const [novaPassManual, setNovaPassManual] = useState("");
  const [savingPass, setSavingPass] = useState(false);

  const fetchParceiros = async () => {
    setLoading(true);
    const [{ data, error }, { data: camposData }, { data: instData }] =
      await Promise.all([
        supabase
          .from("perfis")
          .select(
            "id, role, empresa_nome, nome_empresa, nome, nome_completo, nif_empresa, email, telefone, morada_sede, status_contrato, contrato_dados, taxa_comissao, base_comissao, modalidade_reserva, created_at"
          )
          .in("role", ["organizador", "autarquia"])
          .order("created_at", { ascending: false }),
        supabase
          .from("campos")
          .select(
            'id, slug, slug_en, nome, nome_en, categoria, local, "Distrito", pais, preco, ativo, status_aprovacao, organizador_id'
          )
          .order("created_at", { ascending: true }),
        supabase
          .from("institucional_iniciativas")
          .select(
            "id, slug, titulo, distrito, concelho, preco_base, is_active, organizador_id"
          )
          .not("organizador_id", "is", null)
          .order("created_at", { ascending: true }),
      ]);

    if (error) {
      alert("Erro ao ler a base de dados: " + error.message);
    } else {
      setParceiros(data || []);
    }

    const groupedCampos: Record<string, any[]> = {};
    (camposData || []).forEach((c: any) => {
      if (c.organizador_id) {
        if (!groupedCampos[c.organizador_id])
          groupedCampos[c.organizador_id] = [];
        groupedCampos[c.organizador_id].push(c);
      }
    });
    setCamposByParceiro(groupedCampos);

    const groupedInst: Record<string, any[]> = {};
    (instData || []).forEach((i: any) => {
      if (i.organizador_id) {
        if (!groupedInst[i.organizador_id]) groupedInst[i.organizador_id] = [];
        groupedInst[i.organizador_id].push({
          ...i,
          nome: i.titulo,
          local: [i.concelho, i.distrito].filter(Boolean).join(", "),
          Distrito: i.distrito,
          isInstitucional: true,
        });
      }
    });
    setIniciativasByParceiro(groupedInst);
    setLoading(false);
  };

  useEffect(() => {
    fetchParceiros();
  }, []);

  const obterDataEnvioConvite = (p: any): string | null => {
    const cd =
      p?.contrato_dados && typeof p.contrato_dados === "object"
        ? p.contrato_dados
        : null;
    if (cd?.dataEnvio) return cd.dataEnvio;
    if (cd?.dataSubmissao) return cd.dataSubmissao;
    return null;
  };

  const detetarIdiomaPorLocalizacao = (
    listaCampos: any[],
    parceiroObj: any
  ): { idioma: InviteLang; resumoLocal: string } => {
    if (parceiroObj?.role === "autarquia") {
      const primeiro = listaCampos[0];
      const resumo = primeiro?.local || parceiroObj?.morada_sede || "Portugal";
      return { idioma: "pt", resumoLocal: resumo };
    }

    const locaisTexto = listaCampos
      .map((c) => `${c.pais || ""} ${c.local || ""} ${c.Distrito || ""}`)
      .join(" ")
      .toLowerCase();
    const moradaParceiro = (parceiroObj?.morada_sede || "").toLowerCase();
    const emailParceiro = (parceiroObj?.email || "").toLowerCase();
    const textoGlobal = `${locaisTexto} ${moradaParceiro}`.trim();

    const primeiroCampo = listaCampos[0];
    const resumoLocal = primeiroCampo
      ? `${primeiroCampo.local || ""}${
          primeiroCampo.Distrito &&
          !String(primeiroCampo.local || "").includes(primeiroCampo.Distrito)
            ? ` (${primeiroCampo.Distrito})`
            : ""
        }`.trim()
      : parceiroObj?.morada_sede || "Portugal";

    if (
      /\b(espanha|spain|españa|madrid|barcelona|valencia|sevilla|sevilha|malaga|málaga|bilbao|galiza|galicia|vigo|salamanca|andalucia|catalunya|tarragona|alicante|lanzarote)\b/i.test(
        textoGlobal
      ) ||
      emailParceiro.endsWith(".es")
    ) {
      return { idioma: "es", resumoLocal: resumoLocal || "España" };
    }

    if (
      /\b(frança|france|paris|lyon|marseille|toulouse|nice|bordeaux|geneve|genève|lausanne)\b/i.test(
        textoGlobal
      ) ||
      emailParceiro.endsWith(".fr")
    ) {
      return { idioma: "fr", resumoLocal: resumoLocal || "France" };
    }

    if (
      /\b(uk|united kingdom|reino unido|england|london|londres|usa|united states|ireland|dublin|scotland|edinburgh|australia|canada|international|internacional|switzerland|zurich|germany|berlin|italy|italia|cyprus|chipre|malta|south africa|africa do sul|netherlands)\b/i.test(
        textoGlobal
      ) ||
      emailParceiro.endsWith(".uk") ||
      emailParceiro.endsWith(".ie")
    ) {
      return { idioma: "en", resumoLocal: resumoLocal || "International" };
    }

    if (listaCampos.length > 0 && textoGlobal.length > 2) {
      const parecePortugal = DISTRITOS_PT.some((d) => textoGlobal.includes(d));
      if (!parecePortugal && !emailParceiro.endsWith(".pt")) {
        return { idioma: "en", resumoLocal };
      }
    }

    return { idioma: "pt", resumoLocal: resumoLocal || "Portugal" };
  };

  const construirTextoConvitePorIdioma = (
    idioma: InviteLang,
    dados: {
      id: string;
      role: string;
      nome: string;
      email: string;
      password: string;
      empresa: string;
      campos: any[];
      localDetetado: string;
    }
  ) => {
    const {
      id,
      role,
      nome,
      email,
      password,
      empresa,
      campos,
      localDetetado,
    } = dados;
    const primeiroNome = (nome || empresa || "Partner").split(" ")[0];
    const urlLang = idioma === "pt" ? "pt" : "en";
    const linkLogin = `https://www.hellocamp.pt/${urlLang}/login`;

    if (role === "autarquia") {
      const passVisivel = password || "HelloCamp2027!";
      const linhasProgramas =
        campos.length > 0
          ? campos
              .map(
                (c, idx) =>
                  `   ${idx + 1}. ${c.titulo || c.nome}${
                    c.local ? ` (${c.local})` : ""
                  }\n      🔗 Ver em Autarquias: https://www.hellocamp.pt/pt/institucional/${
                    c.slug || c.id
                  }`
              )
              .join("\n\n")
          : `   • Os seus programas municipais estão prontos a ser editados no seu Painel.`;

      const assunto = `HelloCamp Autarquias — Acesso ao Painel e Programas de ${empresa}`;
      const corpo = `Olá ${primeiroNome},

É com enorme gosto que informamos que a conta institucional da ${empresa}${
        localDetetado ? ` (${localDetetado})` : ""
      } e os respetivos programas já se encontram configurados na secção de Autarquias da HelloCamp!

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
1️⃣ PROGRAMAS CONFIGURADOS EM AUTARQUIAS (${campos.length})
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
${linhasProgramas}

🌐 Página Geral de Autarquias:
https://www.hellocamp.pt/pt/institucional

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
2️⃣ ACESSO AO PAINEL PARA EDITAR DATAS, VALORES E LINKS
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
Sempre que precisarem de atualizar datas, valores (incluindo programas gratuitos), descrições ou links externos de inscrição, podem fazê-lo diretamente no vosso painel:

🔗 Link de Login: ${linkLogin}
✉️ E-mail de Acesso: ${email}
🔑 Password Temporária: ${passVisivel}

Estamos inteiramente à disposição para qualquer apoio ou ajuste!

Com os melhores cumprimentos,
Equipa HelloCamp
🌐 www.hellocamp.pt`;

      return { assunto, corpo };
    }

    const linkContrato = id
      ? `https://www.hellocamp.pt/${urlLang}/assinatura-contrato/${id}`
      : `https://www.hellocamp.pt/${urlLang}/login`;
    const linkMontra = id
      ? `https://www.hellocamp.pt/${urlLang}/parceiro/${id}?preview=admin`
      : `https://www.hellocamp.pt/${urlLang}`;

    if (idioma === "en") {
      const passVisivel =
        password ||
        "HelloCamp2026! (or set your own when signing the agreement)";
      const linhasCampos =
        campos.length > 0
          ? campos
              .map(
                (c, idx) =>
                  `   ${idx + 1}. 🏕️ ${c.nome_en || c.nome}${
                    c.local ? ` (${c.local})` : ""
                  }\n      🔗 Preview Page (Admin View): https://www.hellocamp.pt/en/campo/${getCampoSlug(
                    c,
                    "en"
                  )}?preview=admin`
              )
              .join("\n\n")
          : `   • Your programs are ready to be configured in your Organizer Dashboard.`;

      const assunto = `🎉 Welcome to HelloCamp! ${empresa}'s Profile & Programs Ready for Review`;
      const corpo = `Hello ${primeiroNome},

We are delighted to inform you that the official organizer profile for ${empresa}${
        localDetetado ? ` (${localDetetado})` : ""
      } and your respective camps/programs have been created and pre-configured by our team on the HelloCamp platform!

To publish and activate everything for families and schools, simply complete two quick steps:

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
1️⃣ PREVIEW YOUR PROFILE & CAMPS (PRIVATE ADMIN VIEW)
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
Before your camps go live to the general public, you can review how they are structured using these exclusive preview links:

🏢 Public Organization Showcase:
${linkMontra}

🏕️ Configured Programs (${campos.length}):
${linhasCampos}

*(Note: If you wish to adjust any details, photos, dates, prices, or text, you can do so at any time in your Organizer Dashboard).*

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
2️⃣ SIGN THE DIGITAL AGREEMENT & SET YOUR PASSWORD
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
To activate your camps on the platform, click the link below to review and digitally sign the Global Partnership Agreement and set your final password at the end:

📄 Direct Agreement & Activation Link:
${linkContrato}

Alternatively, if you prefer to access your Organizer Dashboard right away:
🔗 Login Link: ${linkLogin}
✉️ Login Email: ${email}
🔑 Temporary Password: ${passVisivel}

We remain entirely at your disposal if you have any questions!

Best regards,
The HelloCamp Team
🌐 www.hellocamp.pt`;

      return { assunto, corpo };
    }

    if (idioma === "es") {
      const passVisivel =
        password || "HelloCamp2026! (o defina la suya al firmar el contrato)";
      const linhasCampos =
        campos.length > 0
          ? campos
              .map(
                (c, idx) =>
                  `   ${idx + 1}. 🏕️ ${c.nome_en || c.nome}${
                    c.local ? ` (${c.local})` : ""
                  }\n      🔗 Vista Previa (Modo Admin): https://www.hellocamp.pt/en/campo/${getCampoSlug(
                    c,
                    "en"
                  )}?preview=admin`
              )
              .join("\n\n")
          : `   • Sus programas están listos para configurar en su Panel de Organizador.`;

      const assunto = `🎉 ¡Bienvenido a HelloCamp! Perfil y Programas de ${empresa} Listos para Revisión`;
      const corpo = `Hola ${primeiroNome},

¡Es un placer informarle que el perfil oficial de organizador de ${empresa}${
        localDetetado ? ` (${localDetetado})` : ""
      } y sus respectivos campamentos/programas ya han sido creados y preconfigurados por nuestro equipo en la plataforma HelloCamp!

Para que todo quede publicado y activo para las familias y colegios, solo tiene que completar dos pasos rápidos:

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
1️⃣ VISTA PREVIA DE SU PERFIL Y CAMPAMENTOS (VISIÓN PRIVADA ADMIN)
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
Antes de que los campamentos sean visibles para el público general, puede revisar cómo han quedado estructurados a través de estos enlaces exclusivos:

🏢 Escaparate Público de la Organización:
${linkMontra}

🏕️ Programas Configurados (${campos.length}):
${linhasCampos}

*(Nota: Si desea ajustar algún detalle, fotografía, precio o texto, podrá hacerlo en cualquier momento desde su Panel de Control).*

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
2️⃣ FIRMAR EL CONTRATO DIGITAL Y DEFINIR SU CONTRASEÑA
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
Para activar sus campamentos en la plataforma, acceda al siguiente enlace para revisar y firmar digitalmente el Acuerdo Global de Colaboración y definir su contraseña definitiva:

📄 Enlace Directo del Contrato y Activación:
${linkContrato}

Alternativamente, si prefiere entrar directamente en su Panel de Organizador ahora mismo:
🔗 Enlace de Acceso: ${linkLogin}
✉️ Correo de Acceso: ${email}
🔑 Contraseña Temporal: ${passVisivel}

¡Estamos a su entera disposición para cualquier consulta!

Atentamente,
El Equipo de HelloCamp
🌐 www.hellocamp.pt`;

      return { assunto, corpo };
    }

    if (idioma === "fr") {
      const passVisivel =
        password ||
        "HelloCamp2026! (ou définissez le vôtre lors de la signature)";
      const linhasCampos =
        campos.length > 0
          ? campos
              .map(
                (c, idx) =>
                  `   ${idx + 1}. 🏕️ ${c.nome_en || c.nome}${
                    c.local ? ` (${c.local})` : ""
                  }\n      🔗 Aperçu de la Page (Vue Admin) : https://www.hellocamp.pt/en/campo/${getCampoSlug(
                    c,
                    "en"
                  )}?preview=admin`
              )
              .join("\n\n")
          : `   • Vos programmes sont prêts à être configurés dans votre Espace Organisateur.`;

      const assunto = `🎉 Bienvenue sur HelloCamp ! Profil et Programmes de ${empresa} Prêts pour Validation`;
      const corpo = `Bonjour ${primeiroNome},

Nous avons le plaisir de vous informer que le profil officiel d'organisateur de ${empresa}${
        localDetetado ? ` (${localDetetado})` : ""
      } ainsi que vos séjours/programmes ont été créés et préconfigurés par notre équipe sur la plateforme HelloCamp !

Pour publier et activer vos offres auprès des familles et des écoles, il vous suffit de compléter deux étapes rapides :

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
1️⃣ PRÉVISUALISER VOTRE PROFIL ET VOS SÉJOURS (VUE ADMIN PRIVÉE)
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
Avant même que vos séjours ne soient visibles par le grand public, vous pouvez vérifier leur présentation via ces liens exclusifs :

🏢 Vitrine Publique de l'Organisation :
${linkMontra}

🏕️ Programmes Configurés (${campos.length}) :
${linhasCampos}

*(Note : Si vous souhaitez modifier un détail, une photo, un tarif ou un texte, vous pourrez le faire à tout moment depuis votre Tableau de Bord).*

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
2️⃣ SIGNER LE CONTRAT NUMÉRIQUE ET DÉFINIR VOTRE MOT DE PASSE
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
Pour activer vos séjours sur la plateforme, cliquez sur le lien ci-dessous pour consulter et signer numériquement l'Accord Global de Partenariat et définir votre mot de passe définitif :

📄 Lien Direct du Contrat & Activation :
${linkContrato}

Alternativement, si vous préférez accéder directement à votre Espace Organisateur dès maintenant :
🔗 Lien de Connexion : ${linkLogin}
✉️ E-mail de Connexion : ${email}
🔑 Mot de Passe Temporaire : ${passVisivel}

Nous restons à votre entière disposition pour toute question !

Cordialement,
L'Équipe HelloCamp
🌐 www.hellocamp.pt`;

      return { assunto, corpo };
    }

    // Português (PT)
    const passVisivel =
      password || "HelloCamp2026! (ou defina a sua ao assinar o contrato)";
    const linhasCampos =
      campos.length > 0
        ? campos
            .map(
              (c, idx) =>
                `   ${idx + 1}. 🏕️ ${c.nome}${
                  c.local ? ` (${c.local})` : ""
                }\n      🔗 Pré-visualizar Página (Visão Admin): https://www.hellocamp.pt/pt/campo/${getCampoSlug(
                  c,
                  "pt"
                )}?preview=admin`
            )
            .join("\n\n")
        : `   • Os seus programas encontram-se prontos a configurar no seu Painel de Organizador.`;

    const assunto = `🎉 Bem-vindo à HelloCamp! Perfil e Programas de ${empresa} Prontos para Revisão`;
    const corpo = `Olá ${primeiroNome},

É com enorme gosto que informamos que o perfil oficial de organizador da ${empresa}${
      localDetetado ? ` (${localDetetado})` : ""
    } e os respetivos campos/programas já foram criados e pré-configurados pela nossa equipa na plataforma HelloCamp!

Para que tudo fique publicado e ativo para as famílias e escolas, basta concluir dois passos rápidos:

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
1️⃣ PRÉ-VISUALIZAR O SEU PERFIL E CAMPOS (VISÃO PRIVADA DE ADMIN)
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
Antes mesmo de os campos ficarem visíveis ao público geral, pode rever como ficaram estruturados através destes links exclusivos de pré-visualização:

🏢 Montra Pública da Organização:
${linkMontra}

🏕️ Programas Configurados (${campos.length}):
${linhasCampos}

*(Nota: Caso pretenda ajustar algum detalhe, fotografia, preço ou texto, poderá fazê-lo a qualquer momento no seu Painel de Controlo).*

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
2️⃣ ASSINAR O CONTRATO DIGITAL E DEFINIR A SUA PASSWORD
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
Para ativar os seus campos na plataforma, aceda ao link abaixo para rever e assinar digitalmente o Contrato Global de Parceria e definir no final a sua própria password definitiva:

📄 Link Direto do Contrato & Ativação:
${linkContrato}

Em alternativa, se preferir entrar diretamente no seu Painel de Organizador agora mesmo:
🔗 Link de Login: ${linkLogin}
✉️ E-mail de Acesso: ${email}
🔑 Password Temporária: ${passVisivel}

Estamos inteiramente ao dispor para ajudar em qualquer questão!

Com os melhores cumprimentos,
Equipa HelloCamp
🌐 www.hellocamp.pt`;

    return { assunto, corpo };
  };

  const prepararModalConvite = (parceiroObj: any, passwordTemp?: string) => {
    const id = parceiroObj.id || "";
    const role = parceiroObj.role || "organizador";
    const empresa =
      parceiroObj.empresa_nome ||
      parceiroObj.nome_empresa ||
      parceiroObj.nome ||
      parceiroObj.nome_completo ||
      "Parceiro";
    const nomeResp = parceiroObj.nome_completo || empresa;
    const emailDestino = (parceiroObj.email || "").trim().toLowerCase();
    const telefoneDestino = (parceiroObj.telefone || "").trim();

    const listaProgramas =
      role === "autarquia"
        ? iniciativasByParceiro[id] || []
        : camposByParceiro[id] || [];

    const { idioma, resumoLocal } = detetarIdiomaPorLocalizacao(
      listaProgramas,
      parceiroObj
    );

    const novoWelcomeData = {
      id,
      role,
      nome: nomeResp,
      email: emailDestino,
      telefone: telefoneDestino,
      password: passwordTemp || "",
      empresa,
      taxa_comissao:
        parceiroObj.taxa_comissao ?? (role === "autarquia" ? 0 : 12),
      campos: listaProgramas,
      localDetetado: resumoLocal,
    };

    const { assunto, corpo } = construirTextoConvitePorIdioma(
      idioma,
      novoWelcomeData
    );

    setInviteLang(idioma);
    setWelcomeData(novoWelcomeData);
    setEmailAssunto(assunto);
    setEmailCorpoEditavel(corpo);
    setActiveEmailTab("preview");
    setShowWelcomeModal(true);
  };

  const handleMudarIdiomaConvite = (novoIdioma: InviteLang) => {
    setInviteLang(novoIdioma);
    const { assunto, corpo } = construirTextoConvitePorIdioma(
      novoIdioma,
      welcomeData
    );
    setEmailAssunto(assunto);
    setEmailCorpoEditavel(corpo);
  };

  const abrirModalNovo = () => {
    const randomPass = Math.random().toString(36).slice(-6) + "Hc26!";
    setForm({
      id: "",
      role: "organizador",
      nome_completo: "",
      email: "",
      password: randomPass,
      empresa_nome: "",
      nif_empresa: "",
      telefone: "",
      taxa_comissao: "12",
      base_comissao: "total",
      modalidade_reserva: "direta",
      status_contrato: "Preparação HQ",
    });
    setIsEditing(false);
    setShowModal(true);
  };

  const abrirModalEditar = (p: any) => {
    setForm({
      id: p.id,
      role: p.role || "organizador",
      nome_completo: p.nome_completo || "",
      email: p.email || "",
      password: "",
      empresa_nome: p.empresa_nome || p.nome_empresa || p.nome || "",
      nif_empresa: p.nif_empresa || "",
      telefone: p.telefone || "",
      taxa_comissao: (
        p.taxa_comissao ?? (p.role === "autarquia" ? 0 : 12)
      ).toString(),
      base_comissao: p.base_comissao || "total",
      modalidade_reserva:
        p.modalidade_reserva ||
        (p.role === "autarquia" ? "link_externo" : "direta"),
      status_contrato: p.status_contrato || "Sem Contrato",
    });
    setIsEditing(true);
    setShowModal(true);
  };

  const handleSubmeter = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.email || (!isEditing && !form.password)) {
      alert("Preencha o E-mail e a Password temporária.");
      return;
    }

    setSaving(true);

    const parsedComissao = parseFloat(form.taxa_comissao);
    const taxaFinal = Number.isFinite(parsedComissao) ? parsedComissao : 12;

    try {
      if (isEditing) {
        const { error } = await supabase
          .from("perfis")
          .update({
            role: form.role,
            nome_completo: form.nome_completo || null,
            empresa_nome: form.empresa_nome || null,
            nome_empresa: form.empresa_nome || null,
            nome: form.empresa_nome || null,
            nif_empresa: form.nif_empresa || null,
            telefone: form.telefone || null,
            taxa_comissao: taxaFinal,
            base_comissao: form.base_comissao,
            modalidade_reserva: form.modalidade_reserva,
            status_contrato: form.status_contrato,
            parceiro_verificado: form.status_contrato === "Aprovado",
          })
          .eq("id", form.id);

        if (error) throw error;

        if (form.role !== "autarquia") {
          await supabase
            .from("campos")
            .update({
              taxa_comissao: taxaFinal,
              base_comissao: form.base_comissao,
              modalidade_reserva: form.modalidade_reserva,
            })
            .eq("organizador_id", form.id);
        }

        alert("Entidade atualizada com sucesso!");
        setShowModal(false);
        fetchParceiros();
      } else {
        const res = await fetch("/api/notificar-reserva/admin/criar-parceiro", {
          method: "POST",
          headers: { "Content-Type": "application/json", ...(await authHeaders()) },
          body: JSON.stringify({
            action: "create",
            role: form.role,
            email: form.email,
            password: form.password,
            nome_completo: form.nome_completo,
            empresa_nome: form.empresa_nome,
            nif_empresa: form.nif_empresa,
            telefone: form.telefone,
            taxa_comissao: taxaFinal,
            base_comissao: form.base_comissao,
            modalidade_reserva: form.modalidade_reserva,
            status_contrato: form.status_contrato,
          }),
        });

        const data = await res.json();
        if (!res.ok) throw new Error(data.error || "Erro ao criar parceiro.");

        setShowModal(false);
        await fetchParceiros();

        prepararModalConvite(
          {
            id: data.user?.id || "",
            role: form.role,
            nome_completo: form.nome_completo,
            empresa_nome: form.empresa_nome,
            email: form.email,
            telefone: form.telefone,
            taxa_comissao: taxaFinal,
          },
          form.password
        );
      }
    } catch (err: any) {
      alert("Erro: " + err.message);
    } finally {
      setSaving(false);
    }
  };

  const handleEnviarEmailRecuperacao = async (email: string) => {
    if (!window.confirm(`Enviar link de recuperação por e-mail para ${email}?`))
      return;

    const { error } = await supabase.auth.resetPasswordForEmail(email, {
      redirectTo: `https://www.hellocamp.pt/${lang}/atualizar-password`,
    });

    if (error) alert("Erro ao enviar e-mail: " + error.message);
    else alert("E-mail de recuperação enviado com sucesso para o parceiro!");
  };

  const handleDefinirPasswordDireta = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!resetModalParceiro || novaPassManual.length < 6) return;
    setSavingPass(true);
    try {
      const res = await fetch("/api/notificar-reserva/admin/criar-parceiro", {
        method: "POST",
        headers: { "Content-Type": "application/json", ...(await authHeaders()) },
        body: JSON.stringify({
          action: "reset_password",
          id: resetModalParceiro.id,
          password: novaPassManual,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Erro ao alterar password.");

      const pTarget = resetModalParceiro;
      const passEscolhida = novaPassManual;
      setResetModalParceiro(null);
      setNovaPassManual("");

      prepararModalConvite(pTarget, passEscolhida);
    } catch (err: any) {
      alert(err.message);
    } finally {
      setSavingPass(false);
    }
  };

  const marcarConviteComoEnviadoManual = async (
    parceiroId: string,
    emailDestino: string,
    assuntoMsg: string
  ) => {
    if (!parceiroId) return;
    const target = parceiros.find((x) => x.id === parceiroId);
    const cdAtual =
      target?.contrato_dados && typeof target.contrato_dados === "object"
        ? target.contrato_dados
        : {};
    const agora = new Date().toISOString();

    await supabase
      .from("perfis")
      .update({
        contrato_dados: {
          ...cdAtual,
          dataEnvio: agora,
          ultimoConviteEmail: emailDestino,
          ultimoConviteAssunto: assuntoMsg,
        },
        status_contrato:
          target?.status_contrato === "Aprovado"
            ? "Aprovado"
            : "Pendente de Revisão",
      })
      .eq("id", parceiroId);

    await fetchParceiros();
  };

  const handleDispararEmailAPI = async () => {
    if (!welcomeData.email) {
      alert("Este parceiro não tem um endereço de e-mail válido.");
      return;
    }

    setSendingEmail(true);
    try {
      const res = await fetch("/api/notificar-reserva/admin/criar-parceiro", {
        method: "POST",
        headers: { "Content-Type": "application/json", ...(await authHeaders()) },
        body: JSON.stringify({
          action: "send_onboarding_email",
          email: welcomeData.email,
          assunto: emailAssunto,
          texto: emailCorpoEditavel,
          empresa: welcomeData.empresa,
          nome: welcomeData.nome,
          parceiroId: welcomeData.id,
          role: welcomeData.role,
          campos: welcomeData.campos,
          lang: inviteLang === "pt" ? "pt" : "en",
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(
          data.error ||
            "Não foi possível disparar via API. Pode usar o botão 'App E-mail'."
        );
      }

      alert(
        `✅ E-mail enviado com sucesso para ${welcomeData.email} e registado na base de dados!`
      );
      setShowWelcomeModal(false);
      await fetchParceiros();
    } catch (err: any) {
      alert("Aviso API: " + err.message);
    } finally {
      setSendingEmail(false);
    }
  };

  const parceirosFiltrados = parceiros.filter((p) => {
    if (filtroRole === "por_enviar" && obterDataEnvioConvite(p) !== null) {
      return false;
    }
    if (
      (filtroRole === "organizador" || filtroRole === "autarquia") &&
      p.role !== filtroRole
    ) {
      return false;
    }
    return `${p.empresa_nome || ""} ${p.nome_empresa || ""} ${p.nome || ""} ${
      p.nome_completo || ""
    } ${p.email || ""} ${p.nif_empresa || ""}`
      .toLowerCase()
      .includes(pesquisa.toLowerCase());
  });

  const totalOrganizadores = parceiros.filter(
    (p) => p.role === "organizador"
  ).length;
  const totalAutarquias = parceiros.filter(
    (p) => p.role === "autarquia"
  ).length;
  const totalPorEnviar = parceiros.filter(
    (p) => obterDataEnvioConvite(p) === null
  ).length;
  const totalAprovados = parceiros.filter(
    (p) => p.status_contrato === "Aprovado"
  ).length;

  const labelClass =
    "text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1.5 block";
  const inputClass =
    "w-full py-2.5 px-3.5 bg-slate-50 border border-slate-200 rounded-lg text-sm font-medium text-slate-900 outline-none focus:border-[#0E3A68] focus:bg-white transition-colors";

  const previewUrlLang = inviteLang === "pt" ? "pt" : "en";
  const whatsappNumeroLimpo = welcomeData.telefone.replace(/\D/g, "");
  const whatsappHref = whatsappNumeroLimpo
    ? `https://wa.me/${whatsappNumeroLimpo}?text=${encodeURIComponent(
        emailCorpoEditavel
      )}`
    : `https://wa.me/?text=${encodeURIComponent(emailCorpoEditavel)}`;

  return (
    <div className="max-w-7xl mx-auto font-sans text-slate-900 pb-20 space-y-6">
      {/* HEADER CLEAN */}
      <div className="bg-white p-6 md:p-8 rounded-2xl border border-slate-200/80 shadow-sm flex flex-col lg:flex-row lg:items-center justify-between gap-6">
        <div>
          <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-widest text-[#0E3A68] bg-blue-50 px-3 py-1 rounded-full mb-2">
            SuperAdmin HQ
          </span>
          <h1 className="text-2xl md:text-3xl font-black text-slate-900 tracking-tight m-0">
            Parceiros & Autarquias
          </h1>
          <p className="text-sm text-slate-500 mt-1 mb-0">
            Gestão de contas, comissões, programas e histórico de convites.
          </p>
        </div>

        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
          <div className="relative">
            <input
              type="text"
              value={pesquisa}
              onChange={(e) => setPesquisa(e.target.value)}
              placeholder="Pesquisar nome, e-mail ou NIF..."
              className="w-full sm:w-72 bg-slate-50 border border-slate-200 rounded-xl px-4 py-2.5 text-sm font-medium text-slate-900 outline-none focus:border-[#0E3A68] focus:bg-white transition-colors"
            />
          </div>
          <button
            type="button"
            onClick={abrirModalNovo}
            className="bg-[#0E3A68] hover:bg-[#0b2b4d] text-white px-5 py-2.5 rounded-xl text-xs uppercase tracking-wider font-bold shadow-sm cursor-pointer transition-colors border-0 whitespace-nowrap"
          >
            + Nova Entidade
          </button>
        </div>
      </div>

      {/* KPIs & TABS DE FILTRO */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="inline-flex flex-wrap bg-white p-1 rounded-xl border border-slate-200/80 shadow-sm w-fit gap-1">
          <button
            type="button"
            onClick={() => setFiltroRole("todos")}
            className={`px-4 py-2 rounded-lg text-xs font-bold cursor-pointer border-0 transition-all ${
              filtroRole === "todos"
                ? "bg-slate-900 text-white shadow-sm"
                : "bg-transparent text-slate-600 hover:text-slate-900"
            }`}
          >
            Todos ({parceiros.length})
          </button>
          <button
            type="button"
            onClick={() => setFiltroRole("por_enviar")}
            className={`px-4 py-2 rounded-lg text-xs font-bold cursor-pointer border-0 transition-all ${
              filtroRole === "por_enviar"
                ? "bg-amber-500 text-white shadow-sm"
                : "bg-transparent text-amber-700 hover:bg-amber-50"
            }`}
          >
            Por Enviar Convite ({totalPorEnviar})
          </button>
          <button
            type="button"
            onClick={() => setFiltroRole("organizador")}
            className={`px-4 py-2 rounded-lg text-xs font-bold cursor-pointer border-0 transition-all ${
              filtroRole === "organizador"
                ? "bg-[#0E3A68] text-white shadow-sm"
                : "bg-transparent text-slate-600 hover:text-slate-900"
            }`}
          >
            Parceiros ({totalOrganizadores})
          </button>
          <button
            type="button"
            onClick={() => setFiltroRole("autarquia")}
            className={`px-4 py-2 rounded-lg text-xs font-bold cursor-pointer border-0 transition-all ${
              filtroRole === "autarquia"
                ? "bg-emerald-600 text-white shadow-sm"
                : "bg-transparent text-slate-600 hover:text-slate-900"
            }`}
          >
            Autarquias ({totalAutarquias})
          </button>
        </div>

        <div className="flex items-center gap-4 text-xs font-semibold text-slate-500">
          <span>
            Contratos Aprovados:{" "}
            <strong className="text-emerald-700">{totalAprovados}</strong>
          </span>
        </div>
      </div>

      {/* TABELA CLEAN */}
      <div className="bg-white border border-slate-200/80 rounded-2xl overflow-x-auto shadow-sm">
        <table className="w-full text-left min-w-[960px] border-collapse">
          <thead>
            <tr className="border-b border-slate-100 bg-slate-50/70">
              <th className="px-6 py-4 text-[11px] font-bold text-slate-400 uppercase tracking-wider">
                Entidade
              </th>
              <th className="px-6 py-4 text-[11px] font-bold text-slate-400 uppercase tracking-wider">
                Contacto & Acesso
              </th>
              <th className="px-6 py-4 text-[11px] font-bold text-slate-400 uppercase tracking-wider">
                Programas
              </th>
              <th className="px-6 py-4 text-[11px] font-bold text-slate-400 uppercase tracking-wider">
                Estado & Envio
              </th>
              <th className="px-6 py-4 text-[11px] font-bold text-slate-400 uppercase tracking-wider text-right">
                Ações
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {loading ? (
              <tr>
                <td
                  colSpan={5}
                  className="p-12 text-center text-slate-400 font-semibold text-xs uppercase tracking-widest animate-pulse"
                >
                  A carregar entidades...
                </td>
              </tr>
            ) : parceirosFiltrados.length === 0 ? (
              <tr>
                <td
                  colSpan={5}
                  className="p-12 text-center text-slate-400 font-medium text-sm"
                >
                  Nenhuma entidade encontrada.
                </td>
              </tr>
            ) : (
              parceirosFiltrados.map((p) => {
                const isAutarquia = p.role === "autarquia";
                const statusLabel = p.status_contrato || "Sem Contrato";
                let statusBadgeClass =
                  "bg-slate-100 text-slate-600 border-slate-200";
                if (p.status_contrato === "Aprovado") {
                  statusBadgeClass =
                    "bg-emerald-50 text-emerald-700 border-emerald-200";
                } else if (
                  p.status_contrato === "Pendente de Revisão" ||
                  p.status_contrato === "Pendente" ||
                  p.status_contrato === "Preparação HQ"
                ) {
                  statusBadgeClass =
                    "bg-amber-50 text-amber-700 border-amber-200";
                } else if (p.status_contrato === "Rejeitado") {
                  statusBadgeClass = "bg-rose-50 text-rose-700 border-rose-200";
                }

                const dataEnvio = obterDataEnvioConvite(p);
                const dataEnvioFormatada = dataEnvio
                  ? new Date(dataEnvio).toLocaleDateString("pt-PT")
                  : null;

                const listaProgramas = isAutarquia
                  ? iniciativasByParceiro[p.id] || []
                  : camposByParceiro[p.id] || [];
                const numProgramas = listaProgramas.length;
                const nomeEmp =
                  p.empresa_nome || p.nome_empresa || p.nome || null;
                const { idioma: idiomaDetetado, resumoLocal } =
                  detetarIdiomaPorLocalizacao(listaProgramas, p);

                return (
                  <tr
                    key={p.id}
                    className="hover:bg-slate-50/70 transition-colors"
                  >
                    <td className="px-6 py-4 align-top">
                      <div className="flex items-center gap-2 mb-1">
                        <span
                          className={`text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-md ${
                            isAutarquia
                              ? "bg-emerald-50 text-emerald-700"
                              : "bg-blue-50 text-[#0E3A68]"
                          }`}
                        >
                          {isAutarquia ? "Autarquia" : "Parceiro"}
                        </span>
                        {p.nif_empresa && (
                          <span className="text-[11px] text-slate-400 font-mono">
                            NIF {p.nif_empresa}
                          </span>
                        )}
                      </div>
                      <div className="font-bold text-sm text-slate-900">
                        {nomeEmp || (
                          <span className="text-slate-400 italic font-normal">
                            Por definir
                          </span>
                        )}
                      </div>
                    </td>

                    <td className="px-6 py-4 align-top">
                      <div className="text-sm font-semibold text-slate-800">
                        {p.nome_completo || nomeEmp || "Sem Responsável"}
                      </div>
                      <div className="text-xs text-[#0E3A68] font-medium mt-0.5 break-all">
                        {p.email}
                      </div>
                      {p.telefone && (
                        <div className="text-xs text-slate-400 mt-0.5">
                          {p.telefone}
                        </div>
                      )}
                    </td>

                    <td className="px-6 py-4 align-top">
                      <div className="flex flex-col items-start gap-1.5">
                        <div className="flex items-center gap-1.5">
                          {isAutarquia ? (
                            <Link
                              href={`/${lang}/institucional`}
                              target="_blank"
                              className="inline-flex items-center gap-1 bg-slate-100 hover:bg-slate-200 text-slate-800 font-bold text-xs px-2.5 py-1 rounded-lg no-underline transition-colors"
                            >
                              {numProgramas}{" "}
                              {numProgramas === 1 ? "Programa" : "Programas"}
                            </Link>
                          ) : (
                            <Link
                              href={`/${lang}/superadmin/campos?parceiro=${p.id}`}
                              className="inline-flex items-center gap-1 bg-slate-100 hover:bg-slate-200 text-slate-800 font-bold text-xs px-2.5 py-1 rounded-lg no-underline transition-colors"
                            >
                              {numProgramas}{" "}
                              {numProgramas === 1 ? "Campo" : "Campos"}
                            </Link>
                          )}
                          <span className="text-[10px] font-bold uppercase text-slate-500 bg-slate-50 border border-slate-200 px-1.5 py-0.5 rounded">
                            {idiomaDetetado}
                          </span>
                        </div>

                        {resumoLocal && (
                          <span className="text-xs text-slate-400 line-clamp-1 max-w-[200px]">
                            {resumoLocal}
                          </span>
                        )}

                        {numProgramas > 0 && (
                          <Link
                            href={
                              isAutarquia
                                ? `/pt/institucional/${
                                    listaProgramas[0].slug ||
                                    listaProgramas[0].id
                                  }`
                                : `/${
                                    idiomaDetetado === "pt" ? "pt" : "en"
                                  }/campo/${getCampoSlug(
                                    listaProgramas[0],
                                    idiomaDetetado === "pt" ? "pt" : "en"
                                  )}?preview=admin`
                            }
                            target="_blank"
                            className="text-[11px] font-semibold text-[#0E3A68] hover:underline no-underline"
                          >
                            Pré-visualizar ↗
                          </Link>
                        )}
                      </div>
                    </td>

                    <td className="px-6 py-4 align-top">
                      <div className="flex flex-col items-start gap-1.5">
                        <span
                          className={`text-[10px] font-bold uppercase tracking-wider px-2.5 py-1 rounded-full border ${statusBadgeClass}`}
                        >
                          {statusLabel}
                        </span>
                        {dataEnvioFormatada ? (
                          <span className="text-[11px] font-semibold text-emerald-700 bg-emerald-50/70 px-2 py-0.5 rounded-md">
                            ✓ Enviado em {dataEnvioFormatada}
                          </span>
                        ) : (
                          <span className="text-[11px] font-semibold text-amber-700 bg-amber-50/80 px-2 py-0.5 rounded-md">
                            Convite por enviar
                          </span>
                        )}
                        <span className="text-xs text-slate-400 font-medium">
                          {p.taxa_comissao ?? (isAutarquia ? 0 : 12)}% •{" "}
                          {p.modalidade_reserva === "link_externo"
                            ? "Link Externo"
                            : p.modalidade_reserva === "email"
                            ? "Sob Consulta"
                            : "Checkout Direto"}
                        </span>
                      </div>
                    </td>

                    <td className="px-6 py-4 align-top text-right">
                      <div className="flex justify-end items-center gap-1.5 flex-wrap">
                        <button
                          type="button"
                          onClick={() => prepararModalConvite(p)}
                          className={`px-3.5 py-2 rounded-lg text-xs font-bold cursor-pointer transition-colors border-0 shadow-sm ${
                            dataEnvioFormatada
                              ? "bg-slate-800 hover:bg-slate-900 text-white"
                              : "bg-[#0E3A68] hover:bg-[#0b2b4d] text-white"
                          }`}
                          title="Pré-visualizar, editar e enviar E-mail Completo"
                        >
                          {dataEnvioFormatada
                            ? `Reenviar (${idiomaDetetado.toUpperCase()})`
                            : `Enviar Convite (${idiomaDetetado.toUpperCase()})`}
                        </button>

                        <button
                          type="button"
                          onClick={() => abrirModalEditar(p)}
                          className="bg-slate-100 hover:bg-slate-200 text-slate-700 px-3 py-2 rounded-lg text-xs font-bold cursor-pointer transition-colors border-0"
                          title="Editar dados da entidade"
                        >
                          Editar
                        </button>

                        <button
                          type="button"
                          onClick={() => {
                            const suggested =
                              Math.random().toString(36).slice(-6) + "Hc26!";
                            setNovaPassManual(suggested);
                            setResetModalParceiro(p);
                          }}
                          className="bg-slate-100 hover:bg-slate-200 text-slate-700 px-3 py-2 rounded-lg text-xs font-bold cursor-pointer transition-colors border-0"
                          title="Definir nova password temporária"
                        >
                          Pass
                        </button>

                        <button
                          type="button"
                          onClick={() => handleEnviarEmailRecuperacao(p.email)}
                          className="bg-slate-100 hover:bg-slate-200 text-slate-500 hover:text-slate-800 px-2.5 py-2 rounded-lg text-xs font-bold cursor-pointer transition-colors border-0"
                          title="Enviar e-mail automático de recuperação"
                        >
                          Reset
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      {/* ===================================================================== */}
      {/* MODAL CRIAR / EDITAR PARCEIRO OU AUTARQUIA                            */}
      {/* ===================================================================== */}
      {showModal && (
        <div
          className="fixed inset-0 bg-slate-900/50 z-50 flex items-center justify-center p-4 backdrop-blur-sm"
          onClick={() => setShowModal(false)}
        >
          <div
            className="bg-white w-full max-w-2xl max-h-[90vh] rounded-2xl flex flex-col overflow-hidden shadow-2xl border border-slate-200"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-6 py-5 border-b border-slate-100 flex justify-between items-center bg-white">
              <div>
                <h2 className="text-lg font-black text-slate-900 m-0">
                  {isEditing ? "Editar Entidade" : "Nova Entidade"}
                </h2>
                <p className="text-xs text-slate-400 m-0 mt-0.5">
                  Configure credenciais, condições comerciais e dados fiscais.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowModal(false)}
                className="w-8 h-8 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-500 font-bold cursor-pointer border-0"
              >
                ✕
              </button>
            </div>

            <div className="p-6 overflow-y-auto flex-1 bg-slate-50/50">
              <form
                id="partner-form"
                onSubmit={handleSubmeter}
                className="space-y-5"
              >
                {/* 1. TIPO & CREDENCIAIS */}
                <div className="bg-white p-5 rounded-xl border border-slate-200/80 space-y-4">
                  <h3 className="text-xs font-bold text-slate-900 uppercase tracking-wider m-0">
                    1. Tipo de Conta & Acesso
                  </h3>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div className="md:col-span-2">
                      <label className={labelClass}>Tipo de Entidade *</label>
                      <div className="grid grid-cols-2 gap-2.5">
                        <button
                          type="button"
                          onClick={() =>
                            setForm({
                              ...form,
                              role: "organizador",
                              taxa_comissao:
                                form.taxa_comissao === "0"
                                  ? "12"
                                  : form.taxa_comissao,
                            })
                          }
                          className={`p-3 rounded-xl text-xs font-bold cursor-pointer border transition-all ${
                            form.role === "organizador"
                              ? "bg-[#0E3A68] text-white border-[#0E3A68]"
                              : "bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100"
                          }`}
                        >
                          Parceiro Organizador
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            setForm({
                              ...form,
                              role: "autarquia",
                              taxa_comissao: "0",
                              modalidade_reserva: "link_externo",
                            })
                          }
                          className={`p-3 rounded-xl text-xs font-bold cursor-pointer border transition-all ${
                            form.role === "autarquia"
                              ? "bg-emerald-600 text-white border-emerald-600"
                              : "bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100"
                          }`}
                        >
                          Autarquia / Município
                        </button>
                      </div>
                    </div>

                    <div>
                      <label className={labelClass}>
                        Nome do Responsável *
                      </label>
                      <input
                        required
                        className={inputClass}
                        value={form.nome_completo}
                        onChange={(e) =>
                          setForm({ ...form, nome_completo: e.target.value })
                        }
                        placeholder="Ex: Jorge Victorino"
                      />
                    </div>
                    <div>
                      <label className={labelClass}>E-mail de Login *</label>
                      <input
                        type="email"
                        required
                        disabled={isEditing}
                        className={`${inputClass} ${
                          isEditing
                            ? "bg-slate-100 text-slate-400 cursor-not-allowed"
                            : ""
                        }`}
                        value={form.email}
                        onChange={(e) =>
                          setForm({ ...form, email: e.target.value })
                        }
                        placeholder="geral@empresa.pt"
                      />
                    </div>
                    {!isEditing && (
                      <div className="md:col-span-2">
                        <label className={labelClass}>
                          Password Temporária Inicial *
                        </label>
                        <input
                          required
                          minLength={6}
                          className={inputClass}
                          value={form.password}
                          onChange={(e) =>
                            setForm({ ...form, password: e.target.value })
                          }
                        />
                      </div>
                    )}
                  </div>
                </div>

                {/* 2. GESTÃO COMERCIAL */}
                <div className="bg-white p-5 rounded-xl border border-slate-200/80 space-y-4">
                  <h3 className="text-xs font-bold text-slate-900 uppercase tracking-wider m-0">
                    2. Condições Comerciais
                  </h3>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div>
                      <label className={labelClass}>
                        Taxa de Comissão (%) *
                      </label>
                      <input
                        type="number"
                        step="0.1"
                        min="0"
                        required
                        className={inputClass}
                        value={form.taxa_comissao}
                        onChange={(e) =>
                          setForm({ ...form, taxa_comissao: e.target.value })
                        }
                      />
                    </div>

                    <div>
                      <label className={labelClass}>Base de Comissão</label>
                      <div className="grid grid-cols-2 gap-2">
                        <button
                          type="button"
                          onClick={() =>
                            setForm({ ...form, base_comissao: "total" })
                          }
                          className={`py-2.5 px-2 rounded-lg text-xs font-bold cursor-pointer border ${
                            form.base_comissao === "total"
                              ? "bg-slate-900 text-white border-slate-900"
                              : "bg-slate-50 text-slate-600 border-slate-200"
                          }`}
                        >
                          Valor Total
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            setForm({
                              ...form,
                              base_comissao: "apenas_programa",
                            })
                          }
                          className={`py-2.5 px-2 rounded-lg text-xs font-bold cursor-pointer border ${
                            form.base_comissao === "apenas_programa"
                              ? "bg-slate-900 text-white border-slate-900"
                              : "bg-slate-50 text-slate-600 border-slate-200"
                          }`}
                        >
                          Só Programa
                        </button>
                      </div>
                    </div>

                    <div className="relative">
                      <label className={labelClass}>Status do Contrato *</label>
                      <div
                        onClick={() =>
                          setOpenDropdown(
                            openDropdown === "status" ? null : "status"
                          )
                        }
                        className={`${inputClass} bg-white cursor-pointer flex justify-between items-center`}
                      >
                        <span>{form.status_contrato}</span>
                        <span className="text-[10px] text-slate-400">▼</span>
                      </div>
                      {openDropdown === "status" && (
                        <div className="absolute top-[calc(100%+4px)] left-0 w-full bg-white border border-slate-200 rounded-xl shadow-xl z-50 overflow-hidden">
                          {STATUS_OPCOES.map((st) => (
                            <div
                              key={st}
                              onClick={() => {
                                setForm({ ...form, status_contrato: st });
                                setOpenDropdown(null);
                              }}
                              className="p-3 text-xs font-semibold hover:bg-slate-50 cursor-pointer border-b border-slate-100 last:border-0"
                            >
                              {st}
                            </div>
                          ))}
                        </div>
                      )}
                    </div>

                    <div className="relative">
                      <label className={labelClass}>Modalidade de Reserva</label>
                      <div
                        onClick={() =>
                          setOpenDropdown(openDropdown === "mod" ? null : "mod")
                        }
                        className={`${inputClass} bg-white cursor-pointer flex justify-between items-center`}
                      >
                        <span className="truncate">
                          {
                            MODALIDADES_OPCOES.find(
                              (m) => m.id === form.modalidade_reserva
                            )?.label
                          }
                        </span>
                        <span className="text-[10px] text-slate-400 ml-2">
                          ▼
                        </span>
                      </div>
                      {openDropdown === "mod" && (
                        <div className="absolute top-[calc(100%+4px)] left-0 w-full bg-white border border-slate-200 rounded-xl shadow-xl z-50 overflow-hidden">
                          {MODALIDADES_OPCOES.map((m) => (
                            <div
                              key={m.id}
                              onClick={() => {
                                setForm({ ...form, modalidade_reserva: m.id });
                                setOpenDropdown(null);
                              }}
                              className="p-3 text-xs font-semibold hover:bg-slate-50 cursor-pointer border-b border-slate-100 last:border-0"
                            >
                              {m.label}
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                </div>

                {/* 3. DADOS DA ENTIDADE */}
                <div className="bg-white p-5 rounded-xl border border-slate-200/80 space-y-4">
                  <h3 className="text-xs font-bold text-slate-900 uppercase tracking-wider m-0">
                    3. Dados da Entidade
                  </h3>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div className="md:col-span-2">
                      <label className={labelClass}>
                        Nome da Empresa / Autarquia
                      </label>
                      <input
                        className={inputClass}
                        value={form.empresa_nome}
                        onChange={(e) =>
                          setForm({ ...form, empresa_nome: e.target.value })
                        }
                        placeholder="Ex: Quinta da Escola"
                      />
                    </div>
                    <div>
                      <label className={labelClass}>NIF / NIPC</label>
                      <input
                        className={inputClass}
                        value={form.nif_empresa}
                        onChange={(e) =>
                          setForm({ ...form, nif_empresa: e.target.value })
                        }
                        placeholder="500000000"
                      />
                    </div>
                    <div>
                      <label className={labelClass}>Telefone</label>
                      <input
                        className={inputClass}
                        value={form.telefone}
                        onChange={(e) =>
                          setForm({ ...form, telefone: e.target.value })
                        }
                        placeholder="+351 910 000 000"
                      />
                    </div>
                  </div>
                </div>
              </form>
            </div>

            <div className="px-6 py-4 border-t border-slate-100 bg-white flex justify-end gap-2.5">
              <button
                type="button"
                onClick={() => setShowModal(false)}
                className="bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold px-5 py-2.5 rounded-xl text-xs cursor-pointer border-0"
              >
                Cancelar
              </button>
              <button
                type="submit"
                form="partner-form"
                disabled={saving}
                className="bg-[#0E3A68] hover:bg-[#0b2b4d] text-white font-bold px-6 py-2.5 rounded-xl text-xs shadow-sm cursor-pointer border-0"
              >
                {saving
                  ? "A guardar..."
                  : isEditing
                  ? "Guardar Alterações"
                  : "Criar & Abrir Convite"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ===================================================================== */}
      {/* MODAL DEFINIR NOVA PASSWORD MANUALMENTE                               */}
      {/* ===================================================================== */}
      {resetModalParceiro && (
        <div
          className="fixed inset-0 bg-slate-900/50 z-50 flex items-center justify-center p-4 backdrop-blur-sm"
          onClick={() => setResetModalParceiro(null)}
        >
          <div
            className="bg-white w-full max-w-md rounded-2xl p-6 shadow-2xl border border-slate-200"
            onClick={(e) => e.stopPropagation()}
          >
            <h3 className="text-lg font-black text-slate-900 m-0 mb-1.5">
              Definir Nova Password
            </h3>
            <p className="text-xs text-slate-500 mb-5 leading-relaxed">
              Defina uma password temporária para{" "}
              <strong className="text-slate-800">
                {resetModalParceiro.email}
              </strong>
              . De seguida abrirá o e-mail de convite atualizado.
            </p>
            <form onSubmit={handleDefinirPasswordDireta} className="space-y-4">
              <div>
                <label className={labelClass}>Nova Password Temporária *</label>
                <input
                  type="text"
                  required
                  minLength={6}
                  value={novaPassManual}
                  onChange={(e) => setNovaPassManual(e.target.value)}
                  className={inputClass}
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setResetModalParceiro(null)}
                  className="px-4 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold cursor-pointer border-0"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={savingPass}
                  className="bg-[#0E3A68] hover:bg-[#0b2b4d] text-white font-bold text-xs px-5 py-2.5 rounded-xl cursor-pointer border-0"
                >
                  {savingPass ? "A atualizar..." : "Guardar & Abrir Convite →"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ===================================================================== */}
      {/* MODAL DE PRÉ-VISUALIZAÇÃO, EDIÇÃO E ENVIO DE E-MAIL DE ONBOARDING     */}
      {/* ===================================================================== */}
      {showWelcomeModal && (
        <div
          className="fixed inset-0 bg-slate-900/60 z-[60] flex items-center justify-center p-4 backdrop-blur-sm"
          onClick={() => setShowWelcomeModal(false)}
        >
          <div
            className="bg-white w-full max-w-4xl max-h-[92vh] rounded-2xl flex flex-col overflow-hidden shadow-2xl border border-slate-200"
            onClick={(e) => e.stopPropagation()}
          >
            {/* CABEÇALHO DO MODAL */}
            <div className="bg-white px-6 py-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4 border-b border-slate-100">
              <div>
                <div className="flex flex-wrap items-center gap-2 mb-1">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-[#0E3A68] bg-blue-50 px-2.5 py-0.5 rounded-full">
                    {welcomeData.role === "autarquia"
                      ? `Autarquia • ${welcomeData.campos.length} Programas`
                      : `Convite B2B • ${welcomeData.campos.length} Campos`}
                  </span>
                  {welcomeData.localDetetado && (
                    <span className="text-xs text-slate-400 font-medium">
                      • {welcomeData.localDetetado}
                    </span>
                  )}
                </div>
                <h2 className="text-xl font-black text-slate-900 m-0">
                  Convite — {welcomeData.empresa}
                </h2>
                <p className="text-slate-500 text-xs mt-0.5 mb-0">
                  Para:{" "}
                  <strong className="text-slate-800">
                    {welcomeData.email}
                  </strong>
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {welcomeData.role !== "autarquia" && (
                  <div className="flex bg-slate-100 p-1 rounded-xl">
                    {(
                      [
                        { code: "pt", label: "PT" },
                        { code: "en", label: "EN" },
                        { code: "es", label: "ES" },
                        { code: "fr", label: "FR" },
                      ] as { code: InviteLang; label: string }[]
                    ).map((item) => (
                      <button
                        key={item.code}
                        type="button"
                        onClick={() => handleMudarIdiomaConvite(item.code)}
                        className={`px-2.5 py-1 rounded-lg text-xs font-bold cursor-pointer border-0 transition-colors ${
                          inviteLang === item.code
                            ? "bg-white text-slate-900 shadow-sm"
                            : "bg-transparent text-slate-500 hover:text-slate-900"
                        }`}
                      >
                        {item.label}
                      </button>
                    ))}
                  </div>
                )}

                <div className="flex bg-slate-100 p-1 rounded-xl">
                  <button
                    type="button"
                    onClick={() => setActiveEmailTab("preview")}
                    className={`px-3 py-1 rounded-lg text-xs font-bold cursor-pointer border-0 transition-colors ${
                      activeEmailTab === "preview"
                        ? "bg-white text-slate-900 shadow-sm"
                        : "bg-transparent text-slate-500 hover:text-slate-900"
                    }`}
                  >
                    Preview
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveEmailTab("edit")}
                    className={`px-3 py-1 rounded-lg text-xs font-bold cursor-pointer border-0 transition-colors ${
                      activeEmailTab === "edit"
                        ? "bg-white text-slate-900 shadow-sm"
                        : "bg-transparent text-slate-500 hover:text-slate-900"
                    }`}
                  >
                    Editar Texto
                  </button>
                </div>
              </div>
            </div>

            {/* CONTEÚDO DO MODAL */}
            <div className="p-6 md:p-8 overflow-y-auto flex-1 bg-slate-50/70 space-y-5">
              <div>
                <label className={labelClass}>Assunto do E-mail</label>
                <input
                  type="text"
                  value={emailAssunto}
                  onChange={(e) => setEmailAssunto(e.target.value)}
                  className="w-full py-2.5 px-4 bg-white border border-slate-200 rounded-xl text-sm font-bold text-slate-900 outline-none focus:border-[#0E3A68]"
                />
              </div>

              {activeEmailTab === "edit" ? (
                <div>
                  <label className={labelClass}>Corpo da Mensagem</label>
                  <textarea
                    value={emailCorpoEditavel}
                    onChange={(e) => setEmailCorpoEditavel(e.target.value)}
                    rows={16}
                    className="w-full p-4 bg-white border border-slate-200 rounded-xl text-xs font-mono text-slate-800 outline-none focus:border-[#0E3A68] leading-relaxed resize-y"
                  />
                </div>
              ) : (
                <div className="bg-white border border-slate-200/80 rounded-xl overflow-hidden shadow-sm">
                  <div className="p-6 md:p-8 space-y-5">
                    <div className="text-sm text-slate-700 whitespace-pre-wrap leading-relaxed font-normal bg-slate-50/70 p-5 rounded-xl border border-slate-100">
                      {emailCorpoEditavel}
                    </div>

                    {/* LINKS RÁPIDOS DE VERIFICAÇÃO COM SLUGS LIMPOS */}
                    <div className="border-t border-slate-100 pt-5">
                      <h4 className="text-[11px] font-bold uppercase tracking-wider text-slate-400 m-0 mb-3">
                        Testar Links Incluídos no E-mail
                      </h4>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                        {welcomeData.role === "autarquia" ? (
                          <>
                            <a
                              href="/pt/institucional"
                              target="_blank"
                              rel="noopener noreferrer"
                              className="p-3 bg-slate-50 hover:bg-slate-100 border border-slate-200 rounded-xl text-xs font-bold text-slate-800 no-underline flex items-center justify-between transition-colors"
                            >
                              <span>Página Geral de Autarquias</span>
                              <span className="text-slate-400">↗</span>
                            </a>
                            {welcomeData.campos.map((c: any) => (
                              <a
                                key={c.id}
                                href={`/pt/institucional/${c.slug || c.id}`}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="p-3 bg-emerald-50/60 hover:bg-emerald-50 border border-emerald-200/80 rounded-xl text-xs font-bold text-emerald-800 no-underline flex items-center justify-between transition-colors"
                              >
                                <span className="truncate pr-2">
                                  {c.titulo || c.nome}
                                </span>
                                <span className="flex-shrink-0">↗</span>
                              </a>
                            ))}
                          </>
                        ) : (
                          <>
                            {welcomeData.id && (
                              <a
                                href={`/${previewUrlLang}/parceiro/${welcomeData.id}?preview=admin`}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="p-3 bg-slate-50 hover:bg-slate-100 border border-slate-200 rounded-xl text-xs font-bold text-slate-800 no-underline flex items-center justify-between transition-colors"
                              >
                                <span>
                                  Montra Pública ({previewUrlLang.toUpperCase()})
                                </span>
                                <span className="text-slate-400">↗</span>
                              </a>
                            )}
                            {welcomeData.id && (
                              <a
                                href={`/${previewUrlLang}/assinatura-contrato/${welcomeData.id}`}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="p-3 bg-amber-50/60 hover:bg-amber-50 border border-amber-200/80 rounded-xl text-xs font-bold text-amber-900 no-underline flex items-center justify-between transition-colors"
                              >
                                <span>
                                  Assinatura de Contrato (
                                  {previewUrlLang.toUpperCase()})
                                </span>
                                <span>↗</span>
                              </a>
                            )}
                            {welcomeData.campos.map((c: any) => {
                              const campoSlug = getCampoSlug(c, previewUrlLang);
                              return (
                                <a
                                  key={c.id}
                                  href={`/${previewUrlLang}/campo/${campoSlug}?preview=admin`}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="p-3 bg-blue-50/60 hover:bg-blue-50 border border-blue-200/80 rounded-xl text-xs font-bold text-[#0E3A68] no-underline flex items-center justify-between transition-colors"
                                >
                                  <span className="truncate pr-2">
                                    {inviteLang !== "pt" && c.nome_en
                                      ? c.nome_en
                                      : c.nome}
                                  </span>
                                  <span className="flex-shrink-0">↗</span>
                                </a>
                              );
                            })}
                          </>
                        )}
                      </div>
                    </div>
                  </div>
                </div>
              )}
            </div>

            {/* RODAPÉ DE AÇÕES */}
            <div className="px-6 py-4 bg-white border-t border-slate-100 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setShowWelcomeModal(false)}
                  className="bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs px-4 py-2.5 rounded-xl cursor-pointer border-0"
                >
                  Fechar
                </button>
                <button
                  type="button"
                  onClick={async () => {
                    await marcarConviteComoEnviadoManual(
                      welcomeData.id,
                      welcomeData.email,
                      emailAssunto
                    );
                    alert("Marcado como enviado na base de dados!");
                  }}
                  className="bg-slate-50 hover:bg-slate-100 text-slate-500 border border-slate-200 font-bold text-xs px-3 py-2.5 rounded-xl cursor-pointer"
                  title="Caso tenha enviado manualmente fora da plataforma"
                >
                  ✓ Marcar Enviado
                </button>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    navigator.clipboard.writeText(
                      `Assunto: ${emailAssunto}\n\n${emailCorpoEditavel}`
                    );
                    alert("Assunto e mensagem copiados!");
                  }}
                  className="bg-slate-100 hover:bg-slate-200 text-slate-800 font-bold text-xs px-4 py-2.5 rounded-xl cursor-pointer border-0"
                >
                  Copiar
                </button>

                <a
                  href={whatsappHref}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={() =>
                    marcarConviteComoEnviadoManual(
                      welcomeData.id,
                      welcomeData.email,
                      emailAssunto
                    )
                  }
                  className="bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border border-emerald-200 font-bold text-xs px-4 py-2.5 rounded-xl no-underline inline-flex items-center justify-center"
                >
                  WhatsApp
                </a>

                <a
                  href={`mailto:${encodeURIComponent(
                    welcomeData.email
                  )}?subject=${encodeURIComponent(
                    emailAssunto
                  )}&body=${encodeURIComponent(emailCorpoEditavel)}`}
                  onClick={() =>
                    marcarConviteComoEnviadoManual(
                      welcomeData.id,
                      welcomeData.email,
                      emailAssunto
                    )
                  }
                  className="bg-slate-100 hover:bg-slate-200 text-slate-800 font-bold text-xs px-4 py-2.5 rounded-xl no-underline inline-flex items-center justify-center"
                >
                  App E-mail
                </a>

                <button
                  type="button"
                  disabled={sendingEmail}
                  onClick={handleDispararEmailAPI}
                  className="bg-[#0E3A68] hover:bg-[#0b2b4d] text-white font-bold text-xs px-5 py-2.5 rounded-xl cursor-pointer border-0 shadow-sm"
                >
                  {sendingEmail ? "A enviar..." : "Enviar E-mail Agora"}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}