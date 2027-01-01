// Vytvoří connect session u Lunch Flow a vrátí jednorázový odkaz na připojení banky.
import {
  adminClient,
  corsHeaders,
  ensureLunchFlowUser,
  errorResponse,
  json,
  lf,
  REFRESH_URL,
  requireUser,
  RETURN_URL,
} from '../_shared/lunchflow.ts';

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });
  if (req.method !== 'POST') return json({ error: 'method_not_allowed' }, 405);

  try {
    const userId = await requireUser(req);
    const admin = adminClient();
    // Rychlejší cesta: už registrovaného uživatele nemusíme u Lunch Flow registrovat znovu.
    const { data: known } = await admin.from('lunchflow_users').select('lf_user_id').eq('user_id', userId).maybeSingle();
    const lfUserId = known?.lf_user_id ?? (await ensureLunchFlowUser(admin, userId)).lfUserId;

    const session = await lf<{ session_id: string; url: string; expires_at: string }>('/connect-sessions', {
      method: 'POST',
      headers: { 'Idempotency-Key': crypto.randomUUID() },
      body: {
        user: { user_id: lfUserId },
        return_url: RETURN_URL,
        refresh_url: REFRESH_URL,
        state: userId,
      },
    });

    await admin.from('lunchflow_sessions').insert({ session_id: session.session_id, user_id: userId });

    // URL obsahuje tajnou část za #, nelogovat.
    return json({ url: session.url, session_id: session.session_id, expires_at: session.expires_at });
  } catch (e) {
    return errorResponse(e);
  }
});
