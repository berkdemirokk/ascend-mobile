import { View, Text, ScrollView, StyleSheet } from 'react-native';
import { AccessibleTouchableOpacity as TouchableOpacity } from '../AccessibleControls';
import { MaterialIcons } from '@react-native-vector-icons/material-icons/static';
import { useTranslation } from 'react-i18next';
import { LT, LT_RADII, LT_SPACING, DISCIPLINE } from '../../config/lightTheme';

export function TeachingPhase({
  teachingPages = [],
  teachingPageIdx = 0,
  teaching = '',
  title = '',
  proTip = null,
  handleTeachingBack,
  isSpeaking = false,
  handleToggleSpeak,
}) {
  const { t } = useTranslation();

  const pageLabels = [
    t('lesson.teachingPage0', 'SAHNE'),
    t('lesson.teachingPage1', 'BİLİM'),
    t('lesson.teachingPage2', 'MEKANİZMA'),
    t('lesson.teachingPage3', 'PRATİK'),
  ];
  const totalPages = Math.max(teachingPages.length, 1);
  const pageLabel =
    teachingPages.length >= 3
      ? pageLabels[teachingPageIdx] || t('lesson.teaching', 'ÖĞRETİM')
      : t('lesson.teaching', 'ÖĞRETİM');
  const currentParagraph =
    teachingPages[teachingPageIdx] || teaching || '';
  const isLastTeachingPage = teachingPageIdx >= totalPages - 1;

  return (
    <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
      <Text style={styles.stepLabel}>{pageLabel}</Text>
      <Text accessibilityRole="header" style={styles.title}>{title}</Text>

      <View style={styles.teachingCard}>
        <Text style={styles.teachingText}>{currentParagraph}</Text>
        <TouchableOpacity
          onPress={handleToggleSpeak}
          activeOpacity={0.85}
          style={styles.speakBtn}
          accessibilityLabel={
            isSpeaking
              ? t('lesson.stopAudio', 'Sesi durdur')
              : t('lesson.listenWholeLesson', 'Dersin tamamını dinle')
          }
        >
          <MaterialIcons
            name={isSpeaking ? 'stop' : 'volume-up'}
            size={18}
            color={DISCIPLINE.ink}
          />
          <Text style={styles.speakBtnText}>
            {isSpeaking
              ? t('lesson.stopAudio', 'Durdur')
              : t('lesson.listenWholeLesson', 'Dersin tamamını dinle')}
          </Text>
        </TouchableOpacity>
      </View>

      {/* ProTip — only on last page */}
      {proTip && isLastTeachingPage ? (
        <View style={styles.proTipBox}>
          <MaterialIcons name="lightbulb" size={22} color="#FDE047" />
          <View style={{ flex: 1 }}>
            <Text style={styles.proTipLabel}>{t('lesson.proTip', 'PRO İPUCU')}</Text>
            <Text style={styles.proTipBody}>{proTip}</Text>
          </View>
        </View>
      ) : null}

      {/* Back link */}
      {teachingPageIdx > 0 ? (
        <TouchableOpacity
          onPress={handleTeachingBack}
          style={styles.teachingBackLink}
          activeOpacity={0.7}
        >
          <MaterialIcons
            name="arrow-back"
            size={16}
            color={LT.onSurfaceVariant}
          />
          <Text style={styles.teachingBackText}>
            {t('lesson.previousPage', 'Önceki sayfa')}
          </Text>
        </TouchableOpacity>
      ) : null}

    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: {
    flexGrow: 1,
    justifyContent: 'center',
    paddingHorizontal: LT_SPACING.containerMargin,
    paddingVertical: 24,
    width: '100%',
    maxWidth: 600,
    alignSelf: 'center',
  },
  stepLabel: {
    fontSize: 13, fontWeight: '700', letterSpacing: 0.6,
    color: LT.primary, marginBottom: 8,
  },
  title: {
    fontSize: 24, fontWeight: '700', lineHeight: 30,
    color: DISCIPLINE.ink, marginBottom: 14,
  },
  teachingCard: { marginBottom: 12 },
  teachingText: {
    fontSize: 18, fontWeight: '400', color: DISCIPLINE.ink, lineHeight: 28,
  },
  speakBtn: {
    flexDirection: 'row', alignItems: 'center', alignSelf: 'flex-start',
    gap: 8, marginTop: 16, minHeight: 44, paddingVertical: 10, paddingHorizontal: 14,
    backgroundColor: LT.surfaceContainerLowest, borderWidth: 1,
    borderColor: DISCIPLINE.line, borderRadius: LT_RADII.pill,
  },
  speakBtnText: { flexShrink: 1, fontSize: 15, fontWeight: '600', color: DISCIPLINE.ink },
  proTipBox: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    backgroundColor: 'rgba(253, 224, 71, 0.12)',
    borderRadius: LT_RADII.lg,
    padding: 14,
    gap: 12,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: 'rgba(253, 224, 71, 0.4)',
  },
  proTipLabel: {
    fontSize: 13,
    fontWeight: '900',
    letterSpacing: 1.2,
    color: '#854D0E',
    marginBottom: 4,
  },
  proTipBody: {
    fontSize: 16,
    fontWeight: '500',
    color: LT.onSurface,
    lineHeight: 23,
  },
  teachingBackLink: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    minHeight: 44,
    paddingVertical: 10,
  },
  teachingBackText: {
    flexShrink: 1,
    fontSize: 16,
    fontWeight: '600',
    color: LT.onSurfaceVariant,
  },
});
