// Stáhne z Lunch Flow připojené banky a nové transakce přihlášeného uživatele
// a uloží je do public.transactions (s kategorizací jako u importu výpisu).
import {
  adminClient,
  corsHeaders,
  ensureLunchFlowUser,
  errorResponse,
  json,
  lf,
  requireUser,
} from '../_shared/lunchflow.ts';
import { classifyImportRow } from '../parse-bank-pdf-v2/classify-import-category.ts';

type LfConnection = {
  id: number;
  provider: string;
  institution: { id: string; name: string; logo?: string | null };
  status: string;
  status_reason: string | null;
  expires_at: string | null;
};
type LfAccount = { id: number; connection_id: number; name: string; currency: string; last_synced_at: string | null };
type LfTransaction = {
  id: string;
  accountId: number;
  amount: number;
  currency: string;
  date: string;
  merchant: string | null;
  description: string | null;
  isPending: boolean;
};

const FIRST_SYNC_DAYS = 90;
const OVERLAP_DAYS = 10;

const SOURCE_MAP: Record<string, string> = {
  user_rule: 'user',
  crowd: 'crowd',
  dictionary: 'dictionary',
  keywords: 'keyword',
  transfer: 'transfer',
};

function isoDate(d: Date): string {
  return d.toISOString().slice(0, 10);
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });
  if (req.method !== 'POST') return json({ error: 'method_not_allowed' }, 405);

  try {
    const userId = await requireUser(req);
    const admin = adminClient();

    const { data: lfUser } = await admin.from('lunchflow_users').select('lf_user_id').eq('user_id', userId).maybeSingle();
    if (!lfUser) return json({ connected: false, imported: 0, connections: [] });

    // 1) Dořešit otevřené connect sessions (výsledek neověřujeme z prohlížeče, ale ze serveru).
    const { data: openSessions } = await admin
      .from('lunchflow_sessions')
      .select('session_id')
      .eq('user_id', userId)
      .in('status', ['created', 'open', 'consented']);
    for (const s of openSessions ?? []) {
      try {
        const info = await lf<{ status: string; exit_status: string | null }>(`/connect-sessions/${s.session_id}`);
        await admin
          .from('lunchflow_sessions')
          .update({ status: info.status, exit_status: info.exit_status, checked_at: new Date().toISOString() })
          .eq('session_id', s.session_id);
      } catch (e) {
        console.warn('[lunchflow-sync] session check', s.session_id, (e as Error).message);
      }
    }

    // 2) Čerstvý access token (POST /users vrací nové tokeny pro už registrovaného uživatele).
    const { accessToken } = await ensureLunchFlowUser(admin, userId);

    // 3) Připojení (banky)
    const conns = await lf<{ connections: LfConnection[] }>('/connections?limit=200', { bearer: accessToken });
    const now = new Date().toISOString();
    if (conns.connections.length) {
      await admin.from('bank_links').upsert(
        conns.connections.map((c) => ({
          user_id: userId,
          provider: 'lunchflow',
          external_connection_id: String(c.id),
          upstream_provider: c.provider,
          institution_name: c.institution?.name ?? null,
          institution_logo: c.institution?.logo ?? null,
          status: c.status,
          status_reason: c.status_reason,
          consent_expires_at: c.expires_at,
        })),
        { onConflict: 'user_id,provider,external_connection_id' },
      );
    }

    // 4) Účty a transakce
    const { accounts } = await lf<{ accounts: LfAccount[] }>('/accounts', { bearer: accessToken });

    const { data: links } = await admin
      .from('bank_links')
      .select('external_connection_id,last_sync_at')
      .eq('user_id', userId)
      .eq('provider', 'lunchflow');
    const lastSyncByConn = new Map((links ?? []).map((l) => [l.external_connection_id, l.last_sync_at as string | null]));

    const [{ data: rules }, { data: crowd }, { data: rates }] = await Promise.all([
      admin.from('user_category_rules').select('merchant_key,category').eq('user_id', userId),
      admin.from('merchant_categories').select('merchant_key,category').eq('source', 'crowd').limit(10000),
      admin.from('exchange_rates').select('date,currency,rate,amount').order('date', { ascending: false }).limit(400),
    ]);
    const userRules = new Map((rules ?? []).map((r) => [r.merchant_key, r.category]));
    const globalCache = new Map((crowd ?? []).map((r) => [r.merchant_key, r.category]));
    const rateByCurrency = new Map<string, number>();
    for (const r of rates ?? []) {
      if (!rateByCurrency.has(r.currency) && Number(r.amount) > 0) {
        rateByCurrency.set(r.currency, Number(r.rate) / Number(r.amount));
      }
    }

    const rows: Record<string, unknown>[] = [];
    const to = isoDate(new Date());
    for (const acc of accounts) {
      const last = lastSyncByConn.get(String(acc.connection_id));
      const fromDate = last
        ? new Date(new Date(last).getTime() - OVERLAP_DAYS * 86400000)
        : new Date(Date.now() - FIRST_SYNC_DAYS * 86400000);
      let txs: LfTransaction[] = [];
      try {
        const res = await lf<{ transactions: LfTransaction[] }>(
          `/accounts/${acc.id}/transactions?from=${isoDate(fromDate)}&to=${to}`,
          { bearer: accessToken },
        );
        txs = res.transactions ?? [];
      } catch (e) {
        console.warn('[lunchflow-sync] transactions', acc.id, (e as Error).message);
        continue;
      }

      for (const tx of txs) {
        if (tx.isPending || !tx.id) continue;
        const raw = Number(tx.amount) || 0;
        if (raw === 0) continue;
        const type = raw < 0 ? 'expense' : 'income';
        const currency = (tx.currency || acc.currency || 'CZK').toUpperCase();
        let amount = Math.abs(raw);
        let original: { original_amount: number; original_currency: string; exchange_rate: number } | null = null;
        if (currency !== 'CZK') {
          const rate = rateByCurrency.get(currency);
          if (rate) {
            original = { original_amount: amount, original_currency: currency, exchange_rate: rate };
            amount = Math.round(amount * rate * 100) / 100;
          }
        }
        const text = (tx.merchant || tx.description || '').trim();
        const cls = classifyImportRow(
          {
            type,
            category: 'Ostatní',
            description: text,
            title: tx.description ?? text,
            amount,
            counterpartyName: tx.merchant ?? null,
            merchantRaw: text,
            isRefund: false,
          },
          { userRules, globalCache },
        );
        rows.push({
          user_id: userId,
          date: tx.date,
          booking_date: tx.date,
          amount,
          type,
          category: cls.category || 'Ostatní',
          description: cls.description || text || 'Bez popisu',
          counterparty_name: cls.counterpartyName ?? tx.merchant ?? null,
          merchant_key: cls.merchantKey,
          category_source: SOURCE_MAP[cls.source] ?? 'import',
          source: 'lunchflow',
          external_id: `lunchflow:${tx.id}`,
          unique_key: `${userId}|lunchflow|tx:${tx.id}`,
          category_type: 'personal',
          ...(original ?? {}),
        });
      }
    }

    let imported = 0;
    for (let i = 0; i < rows.length; i += 500) {
      const chunk = rows.slice(i, i + 500);
      const { data, error } = await admin
        .from('transactions')
        .upsert(chunk, { onConflict: 'user_id,unique_key', ignoreDuplicates: true })
        .select('id');
      if (error) throw error;
      imported += data?.length ?? 0;
    }

    const syncedConnIds = [...new Set(accounts.map((a) => String(a.connection_id)))];
    if (syncedConnIds.length) {
      await admin
        .from('bank_links')
        .update({ last_sync_at: now })
        .eq('user_id', userId)
        .eq('provider', 'lunchflow')
        .in('external_connection_id', syncedConnIds);
    }

    return json({
      connected: conns.connections.length > 0,
      imported,
      total: rows.length,
      accounts: accounts.length,
      connections: conns.connections.map((c) => ({
        id: c.id,
        institution: c.institution?.name ?? null,
        status: c.status,
        status_reason: c.status_reason,
        expires_at: c.expires_at,
      })),
    });
  } catch (e) {
    return errorResponse(e);
  }
});
