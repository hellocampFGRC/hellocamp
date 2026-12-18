import { createClient, type SupabaseClient, type User } from "@supabase/supabase-js";
import { NextResponse } from "next/server";

/**
 * Autenticação/autorização server-side para rotas API (Fase 0).
 *
 * O frontend guarda a sessão Supabase no browser (lib/supabase.ts) e envia
 * o access token em `Authorization: Bearer <token>` (ver `authHeaders`).
 * Aqui validamos o token com o Supabase Auth e lemos role/is_superadmin
 * de `perfis` com service_role — nunca confiar em role vindo do cliente.
 * Sem token válido -> 401; sem permissão -> 403 (fail-closed).
 */

export interface AuthContext {
  user: User;
  role: string | null;
  isSuperadmin: boolean;
  admin: SupabaseClient;
}

type AuthResult =
  | { ok: true; ctx: AuthContext }
  | { ok: false; response: NextResponse };

export function getServiceClient(): SupabaseClient | null {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) return null;
  return createClient(url, key, { auth: { persistSession: false } });
}

function deny(status: number, error: string): AuthResult {
  return { ok: false, response: NextResponse.json({ error }, { status }) };
}

export async function requireUser(req: Request): Promise<AuthResult> {
  const admin = getServiceClient();
  if (!admin) return deny(500, "Configuração do servidor em falta.");

  const header = req.headers.get("authorization") || "";
  const token = header.toLowerCase().startsWith("bearer ")
    ? header.slice(7).trim()
    : "";
  if (!token) return deny(401, "Não autenticado.");

  const { data, error } = await admin.auth.getUser(token);
  if (error || !data?.user) return deny(401, "Sessão inválida ou expirada.");

  const { data: perfil } = await admin
    .from("perfis")
    .select("role, is_superadmin")
    .eq("id", data.user.id)
    .maybeSingle();

  return {
    ok: true,
    ctx: {
      user: data.user,
      role: perfil?.role ?? null,
      isSuperadmin: perfil?.is_superadmin === true,
      admin,
    },
  };
}

export async function requireSuperadmin(req: Request): Promise<AuthResult> {
  const result = await requireUser(req);
  if (!result.ok) return result;
  if (!result.ctx.isSuperadmin) return deny(403, "Acesso reservado a administradores.");
  return result;
}

export async function requireRole(
  req: Request,
  roles: string[]
): Promise<AuthResult> {
  const result = await requireUser(req);
  if (!result.ok) return result;
  if (!result.ctx.isSuperadmin && !(result.ctx.role && roles.includes(result.ctx.role))) {
    return deny(403, "Sem permissão para esta operação.");
  }
  return result;
}

/** Comparação de segredos em tempo constante (webhooks/cron). */
export function secretMatches(received: string | null, expected?: string): boolean {
  if (!received || !expected) return false;
  const a = Buffer.from(received);
  const b = Buffer.from(expected);
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a[i] ^ b[i];
  return diff === 0;
}
