#!/usr/bin/env node
const assert = require('node:assert/strict');
const path = require('node:path');
const { loadModule, moduleMocks, asyncStorageMock } = require('./runtime_tests');

global.fetch = async () => { throw new Error('Offline'); };
let slots, cursor;
moduleMocks.react = {
  useRef(value) { return slots[cursor++] ??= { current: value }; },
  useCallback(fn) { return fn; },
  useEffect(effect, deps) {
    const i = cursor++;
    const prev = slots[i];
    if (prev && deps.every((dep, j) => Object.is(dep, prev.deps[j]))) return;
    prev?.cleanup?.();
    slots[i] = { deps, cleanup: effect() };
  },
};
const load = file => loadModule(path.join(__dirname, '../src', file));
const { useLocalPersistence } = load('hooks/useLocalPersistence.js');
const { initialState, getTodayDateString } = load('contexts/appStateConstants.js');
const { appReducer } = load('contexts/appReducer.js');
const { getLessonById, getLessonState } = load('data/paths.js');

// 1.0.44 (706af81), config/constants.js and contexts/AppContext.js.
// Keep the legacy key and fields independent of current defaults.
const key = '@ascend/user_state_v1';
const today = getTodayDateString();
const legacy = {
  onboarded: true, totalXP: 125, currentStreak: 2, longestStreak: 4,
  lastCompletedDate: today, lastLessonAtMs: Date.now(), lessonHistory: { [today]: 1 },
  lastDailyDeckCompletedDate: today, dailyChallengeCompletedAt: today,
  dailyDeckHistory: [{
    deckId: 'aurelius-control', ts: Date.now(), date: today,
    response: 'Focus on my own choices', actionCommitted: true,
  }],
  activePathId: 'dopamine-detox',
  pathProgress: {
    'dopamine-detox': {
      completed: ['dopamine-detox-1', 'dopamine-detox-2'],
      reflections: { 'dopamine-detox-2': 'Phone outside the bedroom' },
      reflectionAudio: {}, quizCorrect: { 'dopamine-detox-1': 2, 'dopamine-detox-2': 3 },
    },
  },
};
const disk = new Map([[key, JSON.stringify(legacy)]]);
asyncStorageMock.getItem = async k => disk.get(k);
asyncStorageMock.setItem = async (k, value) => disk.set(k, value);

async function launch() {
  slots = [];
  let state = initialState;
  const dispatch = action => { state = appReducer(state, action); };
  const render = () => {
    cursor = 0;
    return useLocalPersistence({ state, dispatch, appReducer });
  };
  render();
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(state._loaded, true);
  assert.equal(state.todayCompleted, true);
  for (const [field, expected] of Object.entries(legacy)) assert.deepEqual(state[field], expected, field);
  assert.equal(getLessonState(getLessonById('dopamine-detox-2'), state.pathProgress), 'completed');
  assert.equal(getLessonState(getLessonById('dopamine-detox-3'), state.pathProgress), 'current');
  render().flushSaveNow();
  slots.forEach(slot => slot.cleanup?.());
  assert.deepEqual(JSON.parse(disk.get(key)).quizCheckpoints, {});
}

launch().then(launch).then(() => console.log('Offline 1.0.44 upgrade and relaunch passed'));
