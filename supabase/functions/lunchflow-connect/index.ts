// Připraví uživatele u Lunch Flow a vrátí odkaz na jejich hostovanou stránku (OAuth):
// uživatel potvrdí e-mail jednorázovým kódem, připojí banku a vrátí se do appky.
import {
  adminClient,
  authorizeUrl,
  corsHeaders,
  ensureLunchFlowUser,
  errorResponse,
  json,
  LunchFlowError,
  requireUser,
} from '../_shared/lunchflow.ts';

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });
  if (req.method !== 'POST') return json({ error: 'method_not_allowed' }, 405);

  try {
    const user = await requireUser(req);
    if (!user.email) {
      throw new LunchFlowError('K připojení banky potřebuješ účet s e-mailem.', 400, 'email_required', false, null);
    }
    const admin = adminClient();
    await ensureLunchFlowUser(admin, user.id, user.email);

    // Náhodný state: po návratu podle něj najdeme uživatele a ověříme, že návrat patří k tomuto pokusu.
    const state = crypto.randomUUID();
    await admin.from('lunchflow_sessions').insert({ session_id: state, user_id: user.id, status: 'oauth_pending' });

    return json({ url: authorizeUrl(user.email, state), session_id: state, email: user.email });
  } catch (e) {
    return errorResponse(e);
  }
});
