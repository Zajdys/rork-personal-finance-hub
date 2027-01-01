/**
 * Klient pro automatické napojení bank přes Lunch Flow (Edge Functions lunchflow-connect / lunchflow-sync).
 */
import { supabase, supabaseUrl } from '@/lib/supabase';
import { httpError, withNetworkRetry } from '@/lib/with-network-retry';

/** Zatím jen pro vývoj a testování (sandbox). Pro vydání zapnout EXPO_PUBLIC_LUNCHFLOW_ENABLED=1. */
export const LUNCHFLOW_ENABLED = __DEV__ || process.env.EXPO_PUBLIC_LUNCHFLOW_ENABLED === '1';

export type LunchFlowConnection = {
  id: number;
  institution: string | null;
  status: string;
  status_reason: string | null;
  expires_at: string | null;
};

export type LunchFlowSyncResult = {
  connected: boolean;
  imported: number;
  total?: number;
  accounts?: number;
  connections: LunchFlowConnection[];
};

async function call<T>(fn: 'lunchflow-connect' | 'lunchflow-sync', label: string): Promise<T> {
  const { data: sessionData } = await supabase.auth.getSession();
  const token = sessionData.session?.access_token;
  if (!token) throw httpError('Přihlášení vypršelo, přihlas se znovu.', 401);

  return withNetworkRetry(
    async () => {
      const res = await fetch(`${supabaseUrl}/functions/v1/${fn}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: '{}',
      });
      const data = (await res.json().catch(() => ({}))) as T & { error?: string; message?: string };
      if (!res.ok) {
        const msg =
          (typeof data.message === 'string' && data.message) ||
          (typeof data.error === 'string' && data.error) ||
          `HTTP ${res.status}`;
        throw httpError(msg, res.status);
      }
      return data;
    },
    { label, attempts: 2, backoffMs: [600] },
  );
}

/** Vrátí odkaz na stránku partnera, kde uživatel potvrdí e-mail kódem a připojí banku. */
export function createBankConnectLink(): Promise<{ url: string; session_id: string; email: string }> {
  return call('lunchflow-connect', 'lunchflow-connect');
}

/** Stáhne připojené banky a nové transakce. */
export function syncConnectedBanks(): Promise<LunchFlowSyncResult> {
  return call('lunchflow-sync', 'lunchflow-sync');
}
