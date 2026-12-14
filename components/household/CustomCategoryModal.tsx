import React from 'react';
import {
  Modal,
  Pressable,
  Text,
  TextInput,
  TouchableOpacity,
  View,
  type StyleProp,
  type TextStyle,
} from 'react-native';
import type { ThemeColors } from '@/constants/theme-colors';
import { useLanguageStore } from '@/store/language-store';
import { householdStyles as styles } from './styles';

type TranslateFn = ReturnType<typeof useLanguageStore.getState>['t'];

type Props = {
  visible: boolean;
  colors: ThemeColors;
  themedInput: StyleProp<TextStyle>;
  t: TranslateFn;
  name: string;
  setName: (v: string) => void;
  emoji: string;
  setEmoji: (v: string) => void;
  onClose: () => void;
  onSubmit: () => void;
};

/** Z nového textu vezme jen nově napsaný znak/emoji (max. jedno emoji, i složené jako 👨‍👩‍👧). */
function pickEmoji(text: string, prev: string): string {
  let next = text.trim();
  if (prev && next.length > prev.length && next.includes(prev)) {
    next = next.replace(prev, '').trim();
  }
  const chars = Array.from(next);
  // složené emoji (ZWJ, vlajky, odstíny pleti) mají víc kódových bodů – ořízneme rozumně
  return chars.slice(0, 8).join('');
}

/**
 * Dialog „Vlastní kategorie“ v domácnosti.
 * Renderuje se UVNITŘ ExpenseFormModal – na iOS se druhý Modal vedle už otevřeného nezobrazí.
 */
export function CustomCategoryModal({
  visible,
  colors,
  themedInput,
  t,
  name,
  setName,
  emoji,
  setEmoji,
  onClose,
  onSubmit,
}: Props) {
  const canSubmit = name.trim().length > 0;
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <View style={styles.customCategoryOverlay}>
        <Pressable
          style={[styles.customCategoryBackdrop, { backgroundColor: colors.overlay }]}
          onPress={onClose}
          accessibilityRole="button"
          accessibilityLabel={t('close')}
        />
        <View style={[styles.customCategoryDialog, { backgroundColor: colors.card }]}>
          <Text style={[styles.modalTitleInHeader, { color: colors.text, marginBottom: 16 }]} numberOfLines={2}>
            {t('hhCustomCategoryTitle')}
          </Text>
          <TextInput
            style={themedInput}
            placeholder={t('hhCategoryNamePlaceholder')}
            placeholderTextColor={colors.textSecondary}
            value={name}
            onChangeText={setName}
            returnKeyType="done"
            onSubmitEditing={() => canSubmit && onSubmit()}
          />
          <Text style={[styles.fieldLabel, { color: colors.text }]}>{t('hhIcon')}</Text>
          <TextInput
            style={[
              themedInput,
              { fontSize: 34, textAlign: 'center', paddingVertical: 10, width: 84, alignSelf: 'center' },
            ]}
            value={emoji}
            onChangeText={(text) => setEmoji(pickEmoji(text, emoji))}
            placeholder="🙂"
            placeholderTextColor={colors.textSecondary}
            autoCorrect={false}
            autoCapitalize="none"
            selectTextOnFocus
            accessibilityLabel={t('hhIcon')}
          />
          <Text style={[styles.fieldLabel, { color: colors.textSecondary, textAlign: 'center', fontWeight: '400', fontSize: 12 }]}>
            {t('hhCustomCategoryEmojiHint')}
          </Text>
          <TouchableOpacity
            style={[styles.primaryButton, { backgroundColor: colors.primary }, !canSubmit && { opacity: 0.5 }]}
            onPress={onSubmit}
            disabled={!canSubmit}
          >
            <Text style={styles.primaryButtonText}>{t('confirm')}</Text>
          </TouchableOpacity>
          <TouchableOpacity style={[styles.secondaryButton, { backgroundColor: colors.muted }]} onPress={onClose}>
            <Text style={[styles.secondaryButtonText, { color: colors.text }]}>{t('cancel')}</Text>
          </TouchableOpacity>
        </View>
      </View>
    </Modal>
  );
}
