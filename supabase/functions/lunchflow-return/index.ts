// Sem Lunch Flow vrátí uživatele po připojení banky (?code=…&state=…).
// Vyměníme kód, označíme pokus jako dokončený a přesměrujeme zpět do appky.
import { adminClient, exchangeCode } from '../_shared/lunchflow.ts';

function back(status: string): Response {
  return new Response(null, {
    status: 302,
    headers: { Location: `moneybuddy://bank-connect?status=${status}`, 'Cache-Control': 'no-store' },
  });
}

Deno.serve(async (req) => {
  const url = new URL(req.url);
  const code = url.searchParams.get('code');
  const state = url.searchParams.get('state');
  const error = url.searchParams.get('error');

  if (!state) return back(error ? 'cancelled' : 'done');

  const admin = adminClient();
  const { data: session } = await admin
    .from('lunchflow_sessions')
    .select('session_id,user_id,status')
    .eq('session_id', state)
    .maybeSingle();
  if (!session) return back('error');

  if (error || !code) {
    await admin
      .from('lunchflow_sessions')
      .update({ status: 'exited', exit_status: error ?? 'no_code', checked_at: new Date().toISOString() })
      .eq('session_id', state);
    return back('cancelled');
  }

  try {
    const tok = await exchangeCode(code);
    if (tok.user_id) {
      await admin.from('lunchflow_users').update({ lf_user_id: tok.user_id }).eq('user_id', session.user_id);
    }
    await admin
      .from('lunchflow_sessions')
      .update({ status: 'completed', checked_at: new Date().toISOString() })
      .eq('session_id', state);
    return back('done');
  } catch (e) {
    console.error('[lunchflow-return] exchange failed', (e as Error).message);
    await admin
      .from('lunchflow_sessions')
      .update({ status: 'exited', exit_status: 'exchange_failed', checked_at: new Date().toISOString() })
      .eq('session_id', state);
    // Banka už může být připojená; appka si to stejně ověří synchronizací.
    return back('done');
  }
});
