import { Text, StyleSheet } from 'react-native';
import { AccessibleTouchableOpacity as TouchableOpacity } from '../AccessibleControls';
import { MaterialIcons } from '@react-native-vector-icons/material-icons/static';
import { useTranslation } from 'react-i18next';
import { DISCIPLINE, LT_SPACING } from '../../config/lightTheme';

export function StreakHeroCard({ currentStreak, longestStreak, onPress }) {
  const { t } = useTranslation();

  return (
    <TouchableOpacity
      style={styles.streakHero}
      accessibilityRole="button"
      onPress={onPress}
      activeOpacity={0.9}
    >
      <Text style={styles.stat}>{t('home.currentStreak', 'MEVCUT SERİ')} · {currentStreak}</Text>
      <Text style={styles.stat}>{t('home.longestStreak', 'EN UZUN')} · {longestStreak || 0}</Text>
      <MaterialIcons name="chevron-right" size={20} color={DISCIPLINE.onInkMuted} />
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  streakHero: {
    flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 12,
    minHeight: 48, paddingVertical: 14, paddingHorizontal: LT_SPACING.containerMargin,
    backgroundColor: DISCIPLINE.ink, marginBottom: 20,
  },
  stat: { flexGrow: 1, flexShrink: 1, fontSize: 14, fontWeight: '600', color: DISCIPLINE.onInk },
});
