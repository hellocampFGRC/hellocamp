// Lógica pura do onboarding do portal do parceiro: checklist de completude
// e validação de IBAN. Sem dependências de UI/BD para ser testável.

export type ChecklistState = "done" | "pending" | "missing";

export interface ChecklistItem {
  id: "profile" | "contract" | "payments" | "camp" | "photos" | "priceDates" | "published";
  state: ChecklistState;
  /** Rota relativa a /{lang}/admin */
  href: string;
  /** Detalhe opcional (ex.: nome do campo incompleto) */
  detail?: string;
}

export interface PartnerProfileLike {
  logotipo_url?: string | null;
  descricao?: string | null;
  biografia_empresa?: string | null;
  email_publico?: string | null;
  telefone_publico?: string | null;
  status_contrato?: string | null;
  contrato_dados?: { assinaturaNome?: string } | null;
  stripe_account_id?: string | null;
  iban?: string | null;
  role?: string | null;
}

export interface PartnerCampLike {
  id: string;
  nome?: string | null;
  imagem?: string | null;
  galeria?: unknown;
  preco?: number | null;
  pacotes?: unknown;
  calendario_funcionamento?: unknown;
  ativo?: boolean | null;
  status_aprovacao?: string | null;
}

function hasPhotos(c: PartnerCampLike): boolean {
  if (c.imagem) return true;
  return Array.isArray(c.galeria) && c.galeria.length > 0;
}

function hasPrice(c: PartnerCampLike): boolean {
  if (typeof c.preco === "number" && c.preco > 0) return true;
  if (!Array.isArray(c.pacotes)) return false;
  return c.pacotes.some((p) => {
    const pkg = p as { variantes?: unknown; preco?: unknown };
    return Array.isArray(pkg?.variantes)
      ? pkg.variantes.some((v) => Number((v as { preco?: unknown })?.preco) > 0)
      : Number(pkg?.preco) > 0;
  });
}

function hasDates(c: PartnerCampLike): boolean {
  const cal = c.calendario_funcionamento;
  if (!cal) return false;
  if (Array.isArray(cal)) return cal.length > 0;
  if (typeof cal === "object") return Object.keys(cal).length > 0;
  return Boolean(cal);
}

export function buildPartnerChecklist(
  perfil: PartnerProfileLike | null,
  campos: PartnerCampLike[]
): { items: ChecklistItem[]; done: number; total: number; percent: number; next: ChecklistItem | null } {
  const isAutarquia = perfil?.role === "autarquia";
  const items: ChecklistItem[] = [];

  const profileDone = Boolean(
    perfil?.logotipo_url &&
      (perfil?.descricao || perfil?.biografia_empresa) &&
      (perfil?.email_publico || perfil?.telefone_publico)
  );
  items.push({ id: "profile", state: profileDone ? "done" : "missing", href: "/perfil" });

  if (!isAutarquia) {
    const contractApproved = perfil?.status_contrato === "Aprovado";
    const contractSubmitted = Boolean(
      perfil?.contrato_dados?.assinaturaNome ||
        (perfil?.status_contrato && perfil.status_contrato !== "Pendente")
    );
    items.push({
      id: "contract",
      state: contractApproved ? "done" : contractSubmitted ? "pending" : "missing",
      href: "/contrato",
    });

    const paymentsDone = Boolean(perfil?.stripe_account_id || perfil?.iban);
    items.push({ id: "payments", state: paymentsDone ? "done" : "missing", href: "/faturacao" });
  }

  const firstCamp = campos[0];
  items.push({
    id: "camp",
    state: firstCamp ? "done" : "missing",
    href: firstCamp ? "/campos" : "/campos/novo",
  });

  if (firstCamp) {
    const noPhotos = campos.find((c) => !hasPhotos(c));
    items.push({
      id: "photos",
      state: noPhotos ? "missing" : "done",
      href: noPhotos ? `/campos/editar/${noPhotos.id}` : "/campos",
      detail: noPhotos?.nome || undefined,
    });

    const incomplete = campos.find((c) => !hasPrice(c) || !hasDates(c));
    items.push({
      id: "priceDates",
      state: incomplete ? "missing" : "done",
      href: incomplete ? `/campos/editar/${incomplete.id}` : "/campos",
      detail: incomplete?.nome || undefined,
    });

    const published = campos.some(
      (c) => c.ativo === true && c.status_aprovacao === "Aprovado"
    );
    const awaiting = campos.some((c) => c.status_aprovacao !== "Aprovado");
    items.push({
      id: "published",
      state: published ? "done" : awaiting ? "pending" : "missing",
      href: "/campos",
    });
  }

  const done = items.filter((i) => i.state === "done").length;
  const percent = items.length ? Math.round((done / items.length) * 100) : 0;
  const next = items.find((i) => i.state === "missing") || items.find((i) => i.state === "pending") || null;
  return { items, done, total: items.length, percent, next };
}

/** Valida IBAN (ISO 13616, mod-97). Aceita espaços/minúsculas. */
export function isValidIban(raw: string): boolean {
  const iban = String(raw || "").replace(/\s+/g, "").toUpperCase();
  if (!/^[A-Z]{2}\d{2}[A-Z0-9]{11,30}$/.test(iban)) return false;
  const rearranged = iban.slice(4) + iban.slice(0, 4);
  let remainder = 0;
  for (const ch of rearranged) {
    const code = ch >= "A" && ch <= "Z" ? String(ch.charCodeAt(0) - 55) : ch;
    for (const digit of code) remainder = (remainder * 10 + Number(digit)) % 97;
  }
  return remainder === 1;
}

export function formatIban(raw: string): string {
  return String(raw || "")
    .replace(/\s+/g, "")
    .toUpperCase()
    .replace(/(.{4})/g, "$1 ")
    .trim();
}
