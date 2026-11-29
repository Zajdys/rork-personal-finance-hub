/**
 * Bezpečné otevření URL — Linking.openURL na iOS může selhat
 * (např. omezené Safari) a jinak padá do Sentry.
 */
import { Linking } from 'react-native';
import { showToast } from '@/store/toast-store';
import { trNow } from '@/store/language-store';

export async function safeOpenUrl(url: string): Promise<void> {
  try {
    await Linking.openURL(url);
  } catch {
    showToast({
      type: 'error',
      message: trNow(`Odkaz se nepodařilo otevřít: ${url}`, "Couldn't open link"),
    });
  }
}
