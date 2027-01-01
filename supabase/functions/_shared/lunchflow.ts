// Sdílený klient pro Lunch Flow Platform API (sandbox i ostrý provoz).
// Secrets: LUNCHFLOW_CLIENT_ID, LUNCHFLOW_CLIENT_SECRET, LUNCHFLOW_BASE_URL (výchozí sandbox).
import { createClient, type SupabaseClient } from 'https://esm.sh/@supabase/supabase-js@2';

export const LF_BASE = (Deno.env.get('LUNCHFLOW_BASE_URL') ?? 'https://staging.lunchflow.app').replace(/\/+$/, '');
const LF_API = `${LF_BASE}/api/platform/v1`;
const FUNCTIONS_BASE = `${(Deno.env.get('SUPABASE_URL') ?? '').replace(/\/+$/, '')}/functions/v1`;
export const RETURN_URL = `${FUNCTIONS_BASE}/lunchflow-return`;
export const REFRESH_URL = `${FUNCTIONS_BASE}/lunchflow-refresh`;

export const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

export function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  });
}

export class LunchFlowError extends Error {
  constructor(
    message: string,
    public status: number,
    public code: string | null,
    public retryable: boolean,
    public requestId: string | null,
  ) {
    super(message);
  }
}

function basicAuth(): string {
  const id = Deno.env.get('LUNCHFLOW_CLIENT_ID') ?? '';
  const secret = Deno.env.get('LUNCHFLOW_CLIENT_SECRET') ?? '';
  if (!id || !secret) throw new LunchFlowError('Lunch Flow není nastavený (chybí client ID nebo secret).', 500, 'not_configured', false, null);
  return 'Basic ' + btoa(`${id}:${secret}`);
}

export async function lf<T = any>(
  path: string,
  opts: { method?: string; body?: unknown; bearer?: string; headers?: Record<string, string> } = {},
): Promise<T> {
  const res = await fetch(`${LF_API}${path}`, {
    method: opts.method ?? 'GET',
    headers: {
      Authorization: opts.bearer ? `Bearer ${opts.bearer}` : basicAuth(),
      ...(opts.body !== undefined ? { 'Content-Type': 'application/json' } : {}),
      ...(opts.headers ?? {}),
    },
    body: opts.body !== undefined ? JSON.stringify(opts.body) : undefined,
  });
  const text = await res.text();
  let data: any = null;
  try {
    data = text ? JSON.parse(text) : null;
  } catch {
    data = null;
  }
  if (!res.ok) {
    throw new LunchFlowError(
      (data && (data.message || data.error)) || `Lunch Flow HTTP ${res.status}`,
      res.status,
      (data && data.code) || null,
      Boolean(data && data.retryable),
      (data && data.request_id) || res.headers.get('x-request-id'),
    );
  }
  return data as T;
}

export function adminClient(): SupabaseClient {
  return createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, {
    auth: { persistSession: false },
  });
}

/** Ověří JWT z hlavičky a vrátí přihlášeného uživatele (id + e-mail). */
export async function requireUser(req: Request): Promise<{ id: string; email: string | null }> {
  const auth = req.headers.get('Authorization') ?? '';
  const token = auth.replace(/^Bearer\s+/i, '');
  if (!token) throw new LunchFlowError('Nepřihlášený uživatel.', 401, 'unauthorized', false, null);
  const { data, error } = await adminClient().auth.getUser(token);
  if (error || !data.user) throw new LunchFlowError('Nepřihlášený uživatel.', 401, 'unauthorized', false, null);
  return { id: data.user.id, email: data.user.email ?? null };
}

/**
 * Zaregistruje (nebo znovu načte) uživatele u Lunch Flow a vrátí čerstvé tokeny.
 * OAuth tok (Salt Edge) potřebuje skutečný e-mail: Lunch Flow na něj pošle jednorázový kód.
 */
export async function ensureLunchFlowUser(admin: SupabaseClient, userId: string, email: string): Promise<{
  lfUserId: string;
  accessToken: string;
}> {
  const reg = await lf<{ user_id: string; access_token: string }>('/users', {
    method: 'POST',
    body: { email, external_user_id: userId },
  });
  await admin
    .from('lunchflow_users')
    .upsert({ user_id: userId, lf_user_id: reg.user_id, lf_email: email }, { onConflict: 'user_id' });
  return { lfUserId: reg.user_id, accessToken: reg.access_token };
}

/** Adresa hostované stránky Lunch Flow pro přihlášení e-mailem a připojení banky (OAuth). */
export function authorizeUrl(email: string, state: string): string {
  const q = new URLSearchParams({
    client_id: Deno.env.get('LUNCHFLOW_CLIENT_ID') ?? '',
    redirect_uri: RETURN_URL,
    email,
    state,
  });
  return `${LF_BASE}/api/platform/oauth/authorize?${q.toString()}`;
}

/** Výměna autorizačního kódu po návratu z Lunch Flow. */
export async function exchangeCode(code: string): Promise<{ user_id?: string }> {
  const res = await fetch(`${LF_BASE}/api/platform/oauth/token`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      grant_type: 'authorization_code',
      code,
      redirect_uri: RETURN_URL,
      client_id: Deno.env.get('LUNCHFLOW_CLIENT_ID') ?? '',
      client_secret: Deno.env.get('LUNCHFLOW_CLIENT_SECRET') ?? '',
    }),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new LunchFlowError(data?.message || `Lunch Flow HTTP ${res.status}`, res.status, data?.code ?? null, false, data?.request_id ?? null);
  }
  return data;
}

export function errorResponse(e: unknown): Response {
  if (e instanceof LunchFlowError) {
    console.error('[lunchflow]', e.status, e.code, e.message, e.requestId);
    return json(
      { error: e.code ?? 'lunchflow_error', message: e.message, retryable: e.retryable, request_id: e.requestId },
      e.status >= 400 && e.status < 600 ? e.status : 500,
    );
  }
  console.error('[lunchflow] unexpected', e);
  return json({ error: 'internal_error', message: 'Nastala neočekávaná chyba.' }, 500);
}
