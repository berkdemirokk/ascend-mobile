import { View, Text, StyleSheet } from 'react-native';
import { useTranslation } from 'react-i18next';
import { DISCIPLINE, LT_SPACING } from '../../config/lightTheme';

export function HabitChain({ chainDays }) {
  const { t } = useTranslation();
  if (!chainDays?.length) return null;
  const count = chainDays.filter(day => day.active).length;
  const summary = t('insights.weekActiveDays', '{{count}}/7 gün aktif', { count });
  return (
    <View style={styles.week} accessible accessibilityLabel={summary}>
      <Text style={styles.summary}>{summary}</Text>
      <View style={styles.row}>
        {chainDays.map(day => (
          <View key={day.key} style={styles.day}>
            <Text style={[styles.date, day.isToday && styles.today]}>{Number(day.key.slice(-2))}</Text>
            <View style={[styles.mark, day.active && styles.active]} />
          </View>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  week: { paddingHorizontal: LT_SPACING.containerMargin, paddingVertical: 16, backgroundColor: DISCIPLINE.ink, gap: 12 },
  summary: { fontSize: 17, fontWeight: '600', color: DISCIPLINE.onInk },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  day: { flexGrow: 1, minWidth: 32, gap: 6, alignItems: 'center' },
  date: { fontSize: 15, fontVariant: ['tabular-nums'], color: DISCIPLINE.onInkMuted },
  today: { fontWeight: '700', textDecorationLine: 'underline', color: DISCIPLINE.onInk },
  mark: { height: 8, width: '100%', borderRadius: 4, borderWidth: 1, borderColor: DISCIPLINE.onInkMuted },
  active: { backgroundColor: DISCIPLINE.progress, borderColor: DISCIPLINE.progress },
});
