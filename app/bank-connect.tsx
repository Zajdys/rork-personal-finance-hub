/**
 * Automatické napojení banky (Lunch Flow, connect sessions – odkaz).
 * Česká úvodní obrazovka → odkaz na připojení (anglicky u partnera) → návrat
 * přes moneybuddy://bank-connect?status=done → stažení transakcí.
 */
import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  AppState,
  Linking,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { Stack, useLocalSearchParams } from 'expo-router';
import { Building2, CheckCircle2, Eye, Lock, RefreshCw, ShieldCheck } from 'lucide-react-native';
import { ScreenHeader } from '@/components/ScreenHeader';
import { useTheme } from '@/hooks/use-theme';
import { useLanguageStore } from '@/store/language-store';
import { useFinanceStore } from '@/store/finance-store';
import { supabase } from '@/lib/supabase';
import { logAndGetUserFacingError } from '@/lib/user-facing-error';
import {
  createBankConnectLink,
  syncConnectedBanks,
  type LunchFlowConnection,
} from '@/lib/lunchflow-client';

const STATUS_CS: Record<string, string> = {
  connecting: 'Připojuje se…',
  active: 'Připojeno',
  action_required: 'Je potřeba znovu potvrdit',
  degraded: 'Dočasný problém u banky',
  disconnected: 'Odpojeno',
};
const STATUS_EN: Record<string, string> = {
  connecting: 'Connecting…',
  active: 'Connected',
  action_required: 'Needs re-confirmation',
  degraded: 'Temporary bank issue',
  disconnected: 'Disconnected',
};

function formatDate(iso: string | null, lang: string): string | null {
  if (!iso) return null;
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return null;
  return d.toLocaleDateString(lang === 'en' ? 'en-GB' : 'cs-CZ');
}

export default function BankConnectScreen() {
  const { colors } = useTheme();
  const { tr, language } = useLanguageStore();
  const params = useLocalSearchParams<{ status?: string }>();
  const [connections, setConnections] = useState<LunchFlowConnection[]>([]);
  const [loading, setLoading] = useState(true);
  const [opening, setOpening] = useState(false);
  const [syncing, setSyncing] = useState(false);
  const waitingForReturn = useRef(false);

  const sync = useCallback(
    async (opts: { silent?: boolean } = {}) => {
      setSyncing(true);
      try {
        const res = await syncConnectedBanks();
        setConnections(res.connections ?? []);
        if (res.imported > 0) {
          await useFinanceStore.getState().loadTransactionsFromSupabase();
          try {
            const { data: { user } } = await supabase.auth.getUser();
            if (user?.id) {
              const { runAfterTransactionsSideEffects } = await import('@/lib/after-transactions-side-effects');
              await runAfterTransactionsSideEffects({ userId: user.id });
            }
          } catch (e) {
            console.warn('[bank-connect] side effects', e);
          }
        }
        if (!opts.silent) {
          const { showToast } = await import('@/store/toast-store');
          showToast({
            type: 'success',
            message:
              res.imported > 0
                ? tr(`Načteno ${res.imported} nových plateb`, `Loaded ${res.imported} new payments`)
                : tr('Vše je aktuální', 'Everything is up to date'),
          });
        }
      } catch (e) {
        if (!opts.silent) Alert.alert(tr('Chyba', 'Error'), logAndGetUserFacingError('lunchflow-sync', e));
        else console.warn('[bank-connect] sync', e);
      } finally {
        setSyncing(false);
        setLoading(false);
      }
    },
    [tr],
  );

  // Načíst stav při otevření; po návratu z připojení (deep link) rovnou stáhnout transakce.
  useEffect(() => {
    if (params.status === 'cancelled' || params.status === 'error') {
      setLoading(false);
      Alert.alert(
        tr('Připojení nedokončeno', 'Connection not finished'),
        tr('Banku se nepodařilo připojit. Můžeš to zkusit znovu.', 'The bank was not connected. You can try again.'),
      );
    }
    if (params.status === 'expired') {
      setLoading(false);
      Alert.alert(
        tr('Odkaz vypršel', 'Link expired'),
        tr('Odkaz na připojení platí jen 10 minut. Zkus to prosím znovu.', 'The connection link is valid for 10 minutes only. Please try again.'),
      );
      return;
    }
    if (params.status === 'done') {
      void sync();
      return;
    }
    // Při běžném otevření jen rychle načteme uložené banky z databáze (bez volání partnera).
    void (async () => {
      try {
        const { data } = await supabase
          .from('bank_links')
          .select('external_connection_id,institution_name,status,status_reason,consent_expires_at')
          .order('created_at', { ascending: true });
        setConnections(
          (data ?? []).map((r) => ({
            id: Number(r.external_connection_id),
            institution: r.institution_name,
            status: r.status,
            status_reason: r.status_reason,
            expires_at: r.consent_expires_at,
          })),
        );
      } catch (e) {
        console.warn('[bank-connect] load links', e);
      } finally {
        setLoading(false);
      }
    })();
  }, [params.status, sync]);

  // Když se uživatel vrátí do appky bez deep linku (např. zavře prohlížeč), zkontrolujeme výsledek.
  useEffect(() => {
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'active' && waitingForReturn.current) {
        waitingForReturn.current = false;
        void sync({ silent: true });
      }
    });
    return () => sub.remove();
  }, [sync]);

  const connect = async () => {
    setOpening(true);
    try {
      const { url, email } = await createBankConnectLink();
      const go = async () => {
        waitingForReturn.current = true;
        await Linking.openURL(url);
      };
      Alert.alert(
        tr('Přijde ti e-mail s kódem', 'You’ll get an email with a code'),
        tr(
          `Partner Lunch Flow ti pro ověření pošle jednorázový kód na ${email}. Zadáš ho na další stránce a pak vybereš banku.`,
          `Our partner Lunch Flow will send a one-time code to ${email}. Enter it on the next page, then choose your bank.`,
        ),
        [
          { text: tr('Zrušit', 'Cancel'), style: 'cancel' },
          { text: tr('Pokračovat', 'Continue'), onPress: () => void go() },
        ],
      );
    } catch (e) {
      Alert.alert(tr('Chyba', 'Error'), logAndGetUserFacingError('lunchflow-connect', e));
    } finally {
      setOpening(false);
    }
  };

  const card = [styles.card, { backgroundColor: colors.card, borderColor: colors.border }];
  const statusLabels = language === 'en' ? STATUS_EN : STATUS_CS;
  const hasConnections = connections.length > 0;

  const points = [
    {
      icon: <Lock color={colors.primary} size={20} />,
      title: tr('Přihlašuješ se přímo u své banky', 'You sign in directly at your bank'),
      body: tr(
        'Heslo k bankovnictví nikdy nevidíme my ani náš partner. Přihlášení probíhá na stránkách banky.',
        'Neither we nor our partner ever see your banking password. You sign in on your bank’s own page.',
      ),
    },
    {
      icon: <Eye color={colors.primary} size={20} />,
      title: tr('Jen čtení plateb', 'Read-only access'),
      body: tr(
        'Vidíme jen pohyby na účtu. Nikdy nemůžeme poslat platbu ani nic změnit.',
        'We only see account transactions. We can never send a payment or change anything.',
      ),
    },
    {
      icon: <ShieldCheck color={colors.primary} size={20} />,
      title: tr('Regulované připojení (PSD2)', 'Regulated connection (PSD2)'),
      body: tr(
        'Připojení zajišťuje náš partner Lunch Flow přes licencovaného poskytovatele podle pravidel EU. Souhlas platí obvykle 90 dní a kdykoli ho můžeš zrušit.',
        'The connection is provided by our partner Lunch Flow through a licensed provider under EU rules. Consent usually lasts 90 days and you can revoke it at any time.',
      ),
    },
  ];

  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      <Stack.Screen options={{ headerShown: false }} />
      <ScreenHeader title={tr('Připojit banku', 'Connect a bank')} />
      <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 140 }}>
        <Text style={[styles.lead, { color: colors.textSecondary }]}>
          {tr(
            'Připoj svůj účet a platby se budou do MoneyBuddy načítat samy, několikrát denně. Už žádné stahování výpisů.',
            'Connect your account and payments will load into MoneyBuddy automatically, several times a day. No more downloading statements.',
          )}
        </Text>

        {loading ? (
          <ActivityIndicator style={{ marginVertical: 24 }} color={colors.primary} />
        ) : hasConnections ? (
          <View style={card}>
            <Text style={[styles.cardTitle, { color: colors.text }]}>{tr('Připojené banky', 'Connected banks')}</Text>
            {connections.map((c) => {
              const expires = formatDate(c.expires_at, language);
              const ok = c.status === 'active';
              return (
                <View key={c.id} style={[styles.connRow, { borderColor: colors.border }]}>
                  <Building2 color={colors.textSecondary} size={20} />
                  <View style={{ flex: 1 }}>
                    <Text style={{ color: colors.text, fontWeight: '600', fontSize: 15 }}>
                      {c.institution ?? tr('Banka', 'Bank')}
                    </Text>
                    <Text style={{ color: ok ? colors.textSecondary : '#D97706', fontSize: 13, marginTop: 2 }}>
                      {statusLabels[c.status] ?? c.status}
                      {expires ? ` · ${tr('souhlas do', 'consent until')} ${expires}` : ''}
                    </Text>
                  </View>
                  {ok ? <CheckCircle2 color="#16A34A" size={20} /> : null}
                </View>
              );
            })}
            <TouchableOpacity
              onPress={() => void sync()}
              disabled={syncing}
              style={[styles.secondaryBtn, { borderColor: colors.border }]}
              accessibilityRole="button"
            >
              {syncing ? (
                <ActivityIndicator color={colors.primary} />
              ) : (
                <>
                  <RefreshCw color={colors.primary} size={18} />
                  <Text style={[styles.secondaryBtnText, { color: colors.primary }]}>
                    {tr('Načíst nové platby', 'Load new payments')}
                  </Text>
                </>
              )}
            </TouchableOpacity>
          </View>
        ) : null}

        <View style={card}>
          <Text style={[styles.cardTitle, { color: colors.text }]}>{tr('Jak to funguje', 'How it works')}</Text>
          {points.map((p) => (
            <View key={p.title} style={styles.point}>
              <View style={styles.pointIcon}>{p.icon}</View>
              <View style={{ flex: 1 }}>
                <Text style={{ color: colors.text, fontWeight: '600', fontSize: 15 }}>{p.title}</Text>
                <Text style={{ color: colors.textSecondary, fontSize: 14, marginTop: 2, lineHeight: 20 }}>{p.body}</Text>
              </View>
            </View>
          ))}
          <Text style={[styles.note, { color: colors.textSecondary }]}>
            {tr(
              'Jak to proběhne (stránka partnera je zatím v angličtině): 1) zadáš kód, který ti přijde e-mailem, 2) vybereš banku a přihlásíš se, 3) potvrdíš, které účty chceš sdílet. Pak tě to vrátí zpět do MoneyBuddy.',
              'How it works (the partner page is in English): 1) enter the code we email you, 2) choose your bank and sign in, 3) confirm which accounts to share. You’ll then be taken back to MoneyBuddy.',
            )}
          </Text>
        </View>

        <TouchableOpacity
          onPress={() => void connect()}
          disabled={opening}
          style={[styles.primaryBtn, { backgroundColor: colors.primary, opacity: opening ? 0.7 : 1 }]}
          accessibilityRole="button"
          testID="bank-connect-start"
        >
          {opening ? (
            <ActivityIndicator color="#fff" />
          ) : (
            <Text style={styles.primaryBtnText}>
              {hasConnections ? tr('Připojit další banku', 'Connect another bank') : tr('Připojit banku', 'Connect a bank')}
            </Text>
          )}
        </TouchableOpacity>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  lead: { fontSize: 15, lineHeight: 22, marginBottom: 16 },
  card: { borderWidth: 1, borderRadius: 16, padding: 16, marginBottom: 16 },
  cardTitle: { fontSize: 17, fontWeight: '700', marginBottom: 12 },
  point: { flexDirection: 'row', gap: 12, marginBottom: 14 },
  pointIcon: { width: 28, alignItems: 'center', paddingTop: 2 },
  note: { fontSize: 13, lineHeight: 19, marginTop: 4 },
  connRow: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 10, borderBottomWidth: StyleSheet.hairlineWidth },
  primaryBtn: { borderRadius: 14, paddingVertical: 16, alignItems: 'center', justifyContent: 'center' },
  primaryBtnText: { color: '#fff', fontSize: 16, fontWeight: '700' },
  secondaryBtn: {
    marginTop: 12,
    borderWidth: 1,
    borderRadius: 12,
    paddingVertical: 12,
    flexDirection: 'row',
    gap: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  secondaryBtnText: { fontSize: 15, fontWeight: '600' },
});
