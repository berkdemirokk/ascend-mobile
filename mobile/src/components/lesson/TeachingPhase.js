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
      {/* Per-page step label */}
      <View style={styles.teachingPageHeader}>
        <Text style={styles.stepLabel}>{pageLabel}</Text>
        {totalPages > 1 ? (
          <Text style={styles.teachingPageCount}>
            {teachingPageIdx + 1}/{totalPages}
          </Text>
        ) : null}
      </View>

      {/* Title only on the first page */}
      <Text accessibilityRole="header" style={styles.title}>{title}</Text>

      {/* Progress bar across pages */}
      {totalPages > 1 ? (
        <View style={styles.teachingProgressTrack}>
          <View
            style={[
              styles.teachingProgressFill,
              {
                width: `${((teachingPageIdx + 1) / totalPages) * 100}%`,
              },
            ]}
          />
        </View>
      ) : null}

      {/* Paragraph card */}
      <View style={styles.teachingCard}>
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
            color={LT.onPrimary}
          />
          <Text style={styles.speakBtnText}>
            {isSpeaking
              ? t('lesson.stopAudio', 'Durdur')
              : t('lesson.listenWholeLesson', 'Dersin tamamını dinle')}
          </Text>
        </TouchableOpacity>
        <Text style={styles.teachingText}>{currentParagraph}</Text>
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
    paddingHorizontal: LT_SPACING.containerMargin,
    paddingTop: 16,
    paddingBottom: 24,
  },
  teachingPageHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    gap: 8,
    alignItems: 'center',
    marginBottom: 8,
  },
  stepLabel: {
    fontSize: 12,
    fontWeight: '900',
    letterSpacing: 1.5,
    color: LT.primary,
  },
  teachingPageCount: {
    fontSize: 12,
    fontWeight: '700',
    color: LT.onSurfaceVariant,
  },
  title: {
    fontSize: 30,
    fontWeight: '800',
    color: DISCIPLINE.ink,
    lineHeight: 38,
    marginBottom: 14,
  },
  teachingProgressTrack: {
    height: 4,
    backgroundColor: LT.surfaceContainerHigh,
    borderRadius: LT_RADII.pill,
    marginBottom: 16,
    overflow: 'hidden',
  },
  teachingProgressFill: {
    height: '100%',
    backgroundColor: LT.primary,
  },
  teachingCard: {
    backgroundColor: LT.surfaceContainerLowest,
    borderRadius: DISCIPLINE.radius,
    padding: 20,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: DISCIPLINE.line,
    position: 'relative',
  },
  speakBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: DISCIPLINE.ink,
    minHeight: 44,
    paddingVertical: 10,
    paddingHorizontal: 12,
    borderRadius: LT_RADII.pill,
    alignSelf: 'flex-start',
    marginBottom: 14,
  },
  speakBtnText: {
    flexShrink: 1,
    fontSize: 13,
    fontWeight: '800',
    color: LT.onPrimary,
  },
  teachingText: {
    fontSize: 18,
    fontWeight: '400',
    color: DISCIPLINE.ink,
    lineHeight: 29,
  },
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
    fontSize: 11,
    fontWeight: '900',
    letterSpacing: 1.2,
    color: '#854D0E',
    marginBottom: 4,
  },
  proTipBody: {
    fontSize: 13,
    fontWeight: '500',
    color: LT.onSurface,
    lineHeight: 18,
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
    fontSize: 13,
    fontWeight: '600',
    color: LT.onSurfaceVariant,
  },
});
