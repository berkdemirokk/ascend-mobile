#!/usr/bin/env node
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const babel = require('@babel/core');
const React = require('react');

// Execute the actual screen and quiz JSX with persistent hook state. Native
// services and unrelated child views are fixtures; this is not a device test.
const root = path.resolve(__dirname, '..');
const question = { q: 'Choose the correct answer', options: ['Wrong', 'Correct'], correct: 1, explain: 'Why this is correct.' };
const noop = () => {};
const asyncNoop = async () => {};
const animation = () => ({ start: noop });
class AnimatedValue {
  setValue() {}
  interpolate() { return 0; }
}

function createLessonHarness({ isPremium = false, isInGracePeriod = false, hasQuiz = true, teaching = "A teaching paragraph." } = {}) {
  const slots = [];
  const pendingEffects = [];
  const completions = [];
  const announcements = [];
  const timers = [];
  const navigations = [];
  const paywallChecks = [];
  let hookCancellations = 0;
  let speechStops = 0;
  let cursor = 0;
  let dirty = false;
  let heartLosses = 0;
  let hookCount;
  const route = { params: { pathId: 'focus', lessonId: 'focus-1' } };
  const state = {
    pathProgress: {}, hearts: 3, currentStreak: 0, isPremium, isInGracePeriod,
    completePathLesson: payload => {
      completions.push(payload);
      const completed = state.pathProgress[payload.pathId]?.completed || [];
      state.pathProgress = {
        ...state.pathProgress,
        [payload.pathId]: { completed: [...completed, payload.lessonId] },
      };
    },
    saveQuizAnswer: async (id, answer, loseHeart) => { if (loseHeart) heartLosses++; }, gainHeart: noop,
    grantBonusXP: noop, clearMomentumToast: noop,
  };
  const hooks = {
    ...React,
    useState(initial) {
      const i = cursor++;
      if (!(i in slots)) slots[i] = typeof initial === 'function' ? initial() : initial;
      return [slots[i], next => {
        const value = typeof next === 'function' ? next(slots[i]) : next;
        if (!Object.is(value, slots[i])) { slots[i] = value; dirty = true; }
      }];
    },
    useRef(initial) {
      const i = cursor++;
      if (!(i in slots)) slots[i] = { current: initial };
      return slots[i];
    },
    useMemo(factory, deps) {
      const i = cursor++;
      if (!(i in slots) || deps.some((dep, j) => !Object.is(dep, slots[i].deps[j]))) {
        slots[i] = { deps, value: factory() };
      }
      return slots[i].value;
    },
    useEffect(effect, deps) {
      const i = cursor++;
      if (!(i in slots) || deps.some((dep, j) => !Object.is(dep, slots[i][j]))) {
        slots[i] = deps;
        pendingEffects.push(effect);
      }
    },
  };
  const theme = { LT: {}, LT_RADII: {}, LT_SHADOW: {}, LT_SPACING: {}, DISCIPLINE: {} };
  const translate = (key, fallback) => key.endsWith('.teaching') ? teaching : fallback;
  const navigation = {
    goBack: () => navigations.push(['back']),
    replace: (...args) => navigations.push(args),
    navigate: (...args) => navigations.push(args),
  };
  const mocks = {
    react: hooks,
    'react/jsx-runtime': require('react/jsx-runtime'),
    'react-native': {
      AccessibilityInfo: { announceForAccessibility: text => announcements.push(text) },
      View: 'View', Text: 'Text', TextInput: 'TextInput', ScrollView: 'ScrollView', StatusBar: 'StatusBar', KeyboardAvoidingView: 'KeyboardAvoidingView', Platform: { OS: 'ios' },
      StyleSheet: { create: value => value }, Alert: { alert: noop },
      Animated: { Value: AnimatedValue, View: 'AnimatedView', timing: animation, spring: animation, sequence: animation },
      Easing: { out: value => value, cubic: noop },
    },
    'react-native-safe-area-context': { SafeAreaView: 'SafeAreaView' },
    'react-i18next': { useTranslation: () => ({ t: translate }) },
    'expo-linear-gradient': { LinearGradient: 'LinearGradient' },
    '@react-native-vector-icons/material-icons/static': { MaterialIcons: 'Icon' },
    'expo-haptics': { notificationAsync: asyncNoop, NotificationFeedbackType: { Success: 'success', Warning: 'warning' } },
    'expo-audio': { RecordingPresets: { HIGH_QUALITY: {} }, useAudioRecorder: () => ({}) },
    '../contexts/AppContext': { useApp: () => state },
    '../contexts/AuthContext': { useAuth: () => ({ user: null }) },
    '../data/paths': {
      getLessonById: id => id === 'missing' ? null : ({ id, pathId: 'focus', order: 1 }),
      getPathById: () => ({ id: 'focus', duration: 3 }),
      getLessonAccessState: () => 'active',
      getQuizForLesson: () => hasQuiz ? [question, { ...question }] : [],
    },
    '../services/ads': { showInterstitial: asyncNoop, shouldShowAd: () => false },
    '../services/sounds': { playSound: asyncNoop },
    '../services/tts': { speak: async () => true, stop: async () => { speechStops++; } },
    '../services/voiceRecording': { startRecording: asyncNoop, stopRecording: asyncNoop, cancelRecording: asyncNoop, playRecording: asyncNoop },
    '../i18n': { getCurrentLanguage: () => 'en' },
    '../services/review': { requestReviewIfAppropriate: asyncNoop },
    '../services/notifications': { cancelFirstWeekHooks: async () => { hookCancellations++; } },
    '../services/paywallTrigger': { maybeTriggerPostLessonPaywall: async payload => {
      paywallChecks.push(payload);
      return !payload.isPremium && payload.lessonsCompleted === 3;
    } },
    '../services/reflectionMirror': { mirrorReflection: () => ({}) },
    '../services/analytics': { track: noop },
    '../components/AccessibleControls': { AccessibleTouchableOpacity: 'TouchableOpacity' },
    '../AccessibleControls': { AccessibleTouchableOpacity: 'TouchableOpacity' },
    '../config/lightTheme': theme, '../../config/lightTheme': theme,
    '../components/MilestoneModal': { __esModule: true, default: 'MilestoneModal', isMilestone: () => false },
    '../components/PathMilestoneScene': { __esModule: true, default: 'PathMilestoneScene', detectPathSceneStage: () => 0 },
    '../components/ConfettiBurst': { __esModule: true, default: 'ConfettiBurst' },
    '../components/SageMode': { __esModule: true, default: 'SageMode' },
    '../components/OutOfHeartsModal': { __esModule: true, default: 'OutOfHeartsModal' },
    '../components/lesson/TeachingPhase': { TeachingPhase: 'TeachingPhase' },
    '../components/lesson/CommitPhase': { CommitPhase: 'CommitPhase' },
  };
  function load(relative) {
    const filename = path.join(root, relative);
    const { code } = babel.transformSync(fs.readFileSync(filename, 'utf8'), {
      filename, babelrc: false, configFile: false,
      plugins: ['@babel/plugin-transform-modules-commonjs', ['@babel/plugin-transform-react-jsx', { runtime: 'automatic' }]],
    });
    const module = { exports: {} };
    new Function('require', 'module', 'exports', 'setTimeout', 'clearTimeout', code)(request => {
      assert(Object.hasOwn(mocks, request), `Unexpected dependency: ${request}`);
      return mocks[request];
    }, module, module.exports, (fn, delay) => { timers.push({ fn, delay }); return timers.length; }, noop);
    return module.exports;
  }
  const { QuizPhase } = load('src/components/lesson/QuizPhase.js');
  mocks['../components/lesson/QuizPhase'] = { QuizPhase };
  const { TeachingPhase } = load('src/components/lesson/TeachingPhase.js');
  const { CommitPhase } = load('src/components/lesson/CommitPhase.js');
  const LessonScreen = load('src/screens/LessonScreen.js').default;
  function render() {
    let tree;
    let attempts = 0;
    do {
      assert(attempts++ < 10, 'Screen did not settle');
      cursor = 0;
      dirty = false;
      tree = LessonScreen({ route, navigation });
      if (hookCount !== undefined) assert.equal(cursor, hookCount, 'Hook count changed between render paths');
      hookCount = cursor;
      pendingEffects.splice(0).forEach(effect => effect());
    } while (dirty);
    return tree;
  }
  return {
    render, route, state, announcements, completions, timers, navigations, paywallChecks, QuizPhase, TeachingPhase, CommitPhase,
    speechStops: () => speechStops,
    heartLosses: () => heartLosses,
    hookCancellations: () => hookCancellations,
  };
}

function elements(node) {
  if (Array.isArray(node)) return node.flatMap(elements);
  if (!node?.props) return [];
  return [node, ...elements(node.props.children)];
}
const find = (tree, type) => elements(tree).find(node => node.type === type);
const cta = tree => elements(tree).filter(node => node.type === 'TouchableOpacity' && node.props.activeOpacity === 0.9)[0];
const celebrationContinue = tree => elements(tree).find(node => node.type === 'TouchableOpacity'
  && elements(node).some(child => child.type === 'Text' && child.props.children === 'Yola Dön'));
function quiz(harness) {
  const element = find(harness.render(), harness.QuizPhase);
  assert(element, 'Quiz should be visible');
  const tree = harness.QuizPhase(element.props);
  return { element, tree, choices: elements(tree).filter(node => node.props.accessibilityRole === 'radio') };
}

async function main() {
  // Native React memoizes lesson/path/translation/navigation identities across
  // local state updates. The heart gate must not depend on incidental rerenders.
  const gated = createLessonHarness();
  gated.state.hearts = 0;
  assert.equal(find(gated.render(), 'OutOfHeartsModal').props.visible, true,
    'A cold-opened unfinished lesson must be gated at zero hearts');
  gated.route.params.lessonId = 'focus-2';
  assert.equal(find(gated.render(), 'OutOfHeartsModal').props.visible, true,
    'Replacing an unfinished lesson must not clear the zero-heart gate');
  // The user can return from a dismissed paywall without changing hearts.
  find(gated.render(), 'OutOfHeartsModal').props.onPaywall();
  cta(gated.render()).props.onPress();
  assert.equal(find(gated.render(), 'OutOfHeartsModal').props.visible, true,
    'Returning from the paywall must not unlock an unfinished zero-heart lesson');
  assert(find(gated.render(), 'TeachingPhase'), 'Do not advance a gated lesson');
  for (const flags of [{ isPremium: true }, { isInGracePeriod: true }]) {
    const exempt = createLessonHarness(flags);
    exempt.state.hearts = 0;
    assert.equal(find(exempt.render(), 'OutOfHeartsModal').props.visible, false,
      'Premium and grace users are not blocked');
  }
  const reviewing = createLessonHarness();
  reviewing.state.hearts = 0;
  reviewing.state.pathProgress = { focus: { completed: ['focus-1'] } };
  assert.equal(find(reviewing.render(), 'OutOfHeartsModal').props.visible, false,
    'Already-completed lessons remain reviewable at zero hearts');

  // Reviewing completed lessons is read-only study, not a new attempt.
  const review = createLessonHarness();
  review.state.pathProgress = { focus: { completed: ['focus-1'] } };
  let writes = 0;
  review.state.saveQuizAnswer = async () => { writes++; };
  review.state.hearts = 1;
  cta(review.render()).props.onPress();
  await quiz(review).choices[0].props.onPress();
  assert(quiz(review).element.props.revealed, 'Review still shows answer feedback');
  assert.equal(writes, 0, 'Completed lesson review must not save a new quiz checkpoint or consume a heart');
  assert.equal(review.timers.filter(t => t.delay === 800).length, 0, 'Review must not trigger an out-of-hearts modal');

  // While a durable answer write is in flight, show the actual busy state.
  const saving = createLessonHarness();
  cta(saving.render()).props.onPress();
  let releaseAnswer;
  saving.state.saveQuizAnswer = () => new Promise(resolve => { releaseAnswer = resolve; });
  const answerRequest = quiz(saving).choices[1].props.onPress();
  const pendingQuiz = quiz(saving);
  assert(pendingQuiz.choices.every(node => node.props.disabled), 'All answer buttons disabled while saving');
  assert.equal(pendingQuiz.choices[1].props.accessibilityState.busy, true, 'Chosen answer exposes busy status');
  const busyCta = cta(saving.render());
  assert.equal(busyCta.props.accessibilityState.busy, true, 'The next action exposes a visible save-in-progress state');
  assert(elements(busyCta).some(n => n.type === 'Text' && n.props.children === 'Yanıt kaydediliyor…'));
  assert(!busyCta.props.style?.shadowOpacity, 'Disabled CTA must not glow');
  releaseAnswer();
  await answerRequest;
  assert(quiz(saving).element.props.revealed);
  assert(!cta(saving.render()).props.disabled);

  // The bottom action must occupy its own space instead of occluding long
  // contents of the scroll view at large font sizes. Check the actual JSX
  // and style contracts (not physical geometry).
  const lessonLayout = createLessonHarness();
  const lessonTree = lessonLayout.render();
  const reading = lessonLayout.TeachingPhase({ title: 'A focused day', teachingPages: ['One', 'Two'], teachingPageIdx: 1 });
  assert(elements(reading).some(n => n.props.accessibilityRole === 'header' && n.props.children === 'A focused day'));
  assert(!elements(reading).some(n => n.props.style?.height === 4), 'Only the lesson header displays a progress track');
  assert(elements(reading).find(n => n.props.accessibilityRole === 'header').props.style.fontSize <= 24);
  const audio = elements(reading).find(n => n.props.accessibilityLabel === 'Dersin tamamını dinle');
  assert(audio && audio.props.style.minHeight >= 44);
  const practice = lessonLayout.CommitPhase({ action: 'Put phone away', reflectionPrompt: 'What did you notice?' });
  assert(elements(practice).some(n => n.props.accessibilityRole === 'header'));
  assert(elements(practice).some(n => n.props.accessibilityRole === 'checkbox'));
  assert(find(practice, 'TextInput'));
  const progress = elements(lessonTree).find(n => n.props.accessibilityRole === 'progressbar');
  assert(progress, 'Expose the lesson phase progress to assistive technology');
  assert.deepEqual(progress.props.accessibilityValue, { min: 0, max: 4, now: 1 });
  assert.equal(find(lessonTree, 'KeyboardAvoidingView')?.props.behavior, 'padding', 'iOS keyboard must not cover the reflection controls');
  const bottom = elements(lessonTree).find(n => n.props.testID === 'lesson-bottom-actions');
  assert(bottom && bottom.props.style.position !== 'absolute', 'Footer is in normal layout flow');
  await find(lessonTree, 'TeachingPhase').props.handleToggleSpeak();
  assert(find(lessonLayout.render(), 'TeachingPhase').props.isSpeaking);
  const stopsBefore = lessonLayout.speechStops();
  cta(lessonLayout.render()).props.onPress();
  assert.equal(lessonLayout.speechStops(), stopsBefore + 1, 'Narration must stop before moving beyond teaching');
  const progressValue = h => elements(h.render()).find(n => n.props.accessibilityRole === 'progressbar').props.accessibilityValue;
  const fourPages = createLessonHarness({ teaching: 'One\n\nTwo\n\nThree\n\nFour' });
  for (let step = 1; step <= 4; step++) {
    assert.deepEqual(progressValue(fourPages), { min: 0, max: 7, now: step });
    cta(fourPages.render()).props.onPress();
  }
  assert.deepEqual(progressValue(fourPages), { min: 0, max: 7, now: 5 });
  const quizProgress = elements(lessonLayout.render()).find(n => n.props.accessibilityRole === 'progressbar');
  assert.equal(quizProgress.props.accessibilityValue.now, 2);

  for (const flags of [{}, { isPremium: true }, { isInGracePeriod: true }]) {
    const h = createLessonHarness(flags);
    assert(find(h.render(), 'TeachingPhase'));
    cta(h.render()).props.onPress();
    assert.equal(cta(h.render()).props.disabled, true, 'Continue is blocked until an answer is selected');
    await quiz(h).choices[1].props.onPress();
    assert.equal(quiz(h).element.props.selectedAnswer, 1);
    const result = quiz(h);
    assert(result.choices.every(node => node.props.disabled));
    const offsets = [];
    result.tree.props.ref.current = { scrollTo: opts => offsets.push(opts.y) };
    const feedback = elements(result.tree).find(node => node.props.onLayout);
    for (const y of [420, 430]) feedback.props.onLayout({ nativeEvent: { layout: { y } } });
    assert.deepEqual(offsets, [396], 'Show feedback once without stealing subsequent scrolls');
    assert.equal(h.announcements.length, 1);
    assert(h.announcements[0].includes(question.explain));
    quiz(h).element.props.handleSelectAnswer(0); // A repeated event must not alter the revealed answer.
    assert.equal(quiz(h).element.props.selectedAnswer, 1);
    cta(h.render()).props.onPress();
    assert.notEqual(quiz(h).element.key, result.element.key, 'Next question starts with a fresh scroll view');
    assert.equal(quiz(h).element.props.quizIndex, 1);
    assert.deepEqual(progressValue(h), { min: 0, max: 4, now: 3 });
    assert.equal(quiz(h).element.props.selectedAnswer, null);
    assert.equal(quiz(h).element.props.revealed, false);
    await quiz(h).choices[0].props.onPress();
    assert.equal(h.heartLosses(), flags.isPremium || flags.isInGracePeriod ? 0 : 1);
    cta(h.render()).props.onPress();
    assert.equal(cta(h.render()).props.disabled, true, 'Commitment is required before completion');
    assert.deepEqual(progressValue(h), { min: 0, max: 4, now: 4 });
    find(h.render(), 'CommitPhase').props.setActionDone(true);
    assert.equal(cta(h.render()).props.disabled, false);
    await cta(h.render()).props.onPress();
    assert.equal(h.completions.length, 1);
    assert.equal(h.completions[0].quizCorrect, 1);
    assert.equal(h.completions[0].quizTotal, 2);
    assert.equal(h.completions[0].xp, 20);
    assert(celebrationContinue(h.render()), 'Completion renders celebration');
    assert(!find(h.render(), 'ConfettiBurst'), 'Reduced motion keeps the result without particles');
    h.route.params.lessonId = 'focus-2';
    assert(find(h.render(), 'TeachingPhase'), 'Changing lesson resets the phase');
    cta(h.render()).props.onPress();
    assert.equal(quiz(h).element.props.quizIndex, 0);
    assert.equal(quiz(h).element.props.revealed, false);
    h.route.params.lessonId = 'missing';
    assert.doesNotThrow(h.render, 'Missing lesson must preserve hook count');
  }
  const noQuiz = createLessonHarness({ hasQuiz: false });
  assert.deepEqual(progressValue(noQuiz), { min: 0, max: 2, now: 1 });
  cta(noQuiz.render()).props.onPress();
  assert(find(noQuiz.render(), 'CommitPhase'), 'Lessons without a quiz go directly to commitment');
  find(noQuiz.render(), 'CommitPhase').props.setActionDone(true);
  await cta(noQuiz.render()).props.onPress();
  const summary = elements(noQuiz.render()).find(node => node.props.accessibilityViewIsModal);
  const scroll = find(summary, 'ScrollView');
  assert(celebrationContinue(scroll), 'Long lesson summaries must scroll through the final action');
  await celebrationContinue(scroll).props.onPress();
  assert.equal(noQuiz.hookCancellations(), 1, 'First completed lesson cancels first-week reminders');
  noQuiz.timers.find(timer => timer.delay === 250).fn();
  assert.deepEqual(noQuiz.navigations, [['Assessment', { mode: 'baseline' }]]);
  assert.equal(noQuiz.paywallChecks.length, 0, 'First lesson assessment takes priority over paywall');

  for (const total of [2, 3]) {
    const h = createLessonHarness({ hasQuiz: false });
    h.route.params.lessonId = `focus-${total}`;
    h.state.pathProgress = { focus: { completed: Array.from({ length: total - 1 }, (_, i) => `focus-${i + 1}`) } };
    h.state.baselineAssessment = { complete: true };
    cta(h.render()).props.onPress();
    find(h.render(), 'CommitPhase').props.setActionDone(true);
    await cta(h.render()).props.onPress();
    await celebrationContinue(h.render()).props.onPress();
    assert.equal(h.paywallChecks[0].lessonsCompleted, total, 'Post-lesson count must include current lesson exactly once');
    assert.deepEqual(h.navigations, total === 3 ? [['Paywall', { source: 'post_lesson_3' }]] : [['back']]);
    await celebrationContinue(h.render()).props.onPress();
    assert.equal(h.paywallChecks.length, 1, 'Repeated continue cannot replay the post-lesson flow');
  }
  console.log('Lesson regressions passed: quiz render, answer selection, hearts/grace/premium, scoring, completion, lesson reset, missing/no-quiz paths, first-lesson assessment, and third-lesson paywall.');
}
module.exports = { createLessonHarness, quiz, cta, elements, find, question };
if (require.main === module) main().catch(error => { console.error(error); process.exitCode = 1; });
