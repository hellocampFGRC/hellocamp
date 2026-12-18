/**
 * Validação forte de email para leads/pré-reservas/carrinho (Fase 3).
 * Formato + rejeição de domínios de exemplo e descartáveis conhecidos.
 */

const DOMINIOS_BLOQUEADOS = new Set([
  "example.com", "example.org", "example.net", "exemplo.com", "exemplo.pt",
  "test.com", "teste.com", "teste.pt", "mailinator.com", "tempmail.com",
  "temp-mail.org", "guerrillamail.com", "10minutemail.com", "yopmail.com",
  "throwawaymail.com", "fakeinbox.com", "sharklasers.com", "getnada.com",
  "dispostable.com", "maildrop.cc", "trashmail.com", "mintemail.com",
]);

const LOCAIS_BLOQUEADOS = new Set([
  "info@example", "teste", "test", "asdf", "qwerty", "noreply", "no-reply",
]);

export function validarEmail(email: unknown): { ok: boolean; email?: string; erro?: string } {
  if (typeof email !== "string") return { ok: false, erro: "Email em falta." };
  const limpo = email.trim().toLowerCase();
  if (limpo.length < 6 || limpo.length > 254) {
    return { ok: false, erro: "Email inválido." };
  }
  const formato = /^[a-z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?)+$/;
  if (!formato.test(limpo)) return { ok: false, erro: "Formato de email inválido." };
  const [local, dominio] = limpo.split("@");
  const tld = dominio.split(".").pop() || "";
  if (tld.length < 2) return { ok: false, erro: "Domínio de email inválido." };
  if (DOMINIOS_BLOQUEADOS.has(dominio) || dominio.endsWith(".example")) {
    return { ok: false, erro: "Use um email real para podermos contactá-lo." };
  }
  if (LOCAIS_BLOQUEADOS.has(local) && dominio.startsWith("example")) {
    return { ok: false, erro: "Use um email real para podermos contactá-lo." };
  }
  if (/^(.)\1{3,}$/.test(local)) {
    return { ok: false, erro: "Use um email real para podermos contactá-lo." };
  }
  return { ok: true, email: limpo };
}

export function validarNome(nome: unknown): { ok: boolean; nome?: string; erro?: string } {
  if (typeof nome !== "string") return { ok: false, erro: "Nome em falta." };
  const limpo = nome.trim().replace(/\s+/g, " ");
  if (limpo.length < 2 || limpo.length > 120 || !/[a-zà-ÿ]/i.test(limpo)) {
    return { ok: false, erro: "Indique o seu nome." };
  }
  return { ok: true, nome: limpo };
}
