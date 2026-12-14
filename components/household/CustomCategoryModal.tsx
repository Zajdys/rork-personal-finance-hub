import React from 'react';
import {
  Modal,
  Pressable,
  ScrollView,
  Text,
  TextInput,
  TouchableOpacity,
  View,
  type StyleProp,
  type TextStyle,
} from 'react-native';
import type { ThemeColors } from '@/constants/theme-colors';
import { useLanguageStore } from '@/store/language-store';
import { CUSTOM_CATEGORY_EMOJI_OPTIONS } from '@/hooks/household/utils';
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
            autoFocus
            returnKeyType="done"
            onSubmitEditing={() => canSubmit && onSubmit()}
          />
          <Text style={[styles.fieldLabel, { color: colors.text }]}>{t('hhIcon')}</Text>
          <ScrollView
            style={styles.emojiGridScroll}
            nestedScrollEnabled
            showsVerticalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
          >
            <View style={styles.emojiGrid}>
              {CUSTOM_CATEGORY_EMOJI_OPTIONS.map((em) => {
                const selected = emoji === em;
                return (
                  <TouchableOpacity
                    key={em}
                    style={[
                      styles.emojiCell,
                      { backgroundColor: colors.muted, borderColor: colors.border },
                      selected && { backgroundColor: colors.primary, borderColor: colors.primary },
                    ]}
                    onPress={() => setEmoji(em)}
                    activeOpacity={0.85}
                  >
                    <Text style={styles.emojiCellText}>{em}</Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          </ScrollView>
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
