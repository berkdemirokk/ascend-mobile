#!/usr/bin/env node
const assert = require('node:assert/strict');
const path = require('node:path');
const { loadModule, moduleMocks, asyncStorageMock } = require('./runtime_tests');
const { createLessonHarness, quiz, cta, elements, find, question } = require('./lesson_regression_tests');

// Run the real local persistence hook without mounting native services.
let slots, cursor;
moduleMocks.react = {
  useRef(value) { return slots[cursor++] ??= { current: value }; },
  useCallback(fn) { return fn; },
  useEffect(effect, deps) {
    const i = cursor++;
    const previous = slots[i];
    if (previous && deps.every((dep, j) => Object.is(dep, previous.deps[j]))) return;
    previous?.cleanup?.();
    slots[i] = { deps, cleanup: effect() };
  },
};
const load = file => loadModule(path.join(__dirname, '../src', file));
const { useLocalPersistence } = load('hooks/useLocalPersistence.js');
const { initialState, PERFECT_LESSON_BONUS_XP } = load('contexts/appStateConstants.js');
const { appReducer } = load('contexts/appReducer.js');
const { ACTION_TYPES } = load('contexts/appActionTypes.js');
const { STORAGE_KEYS } = load('config/constants.js');
const settle = () => new Promise(resolve => setImmediate(resolve));
const close = () => slots.forEach(slot => slot.cleanup?.());

async function open(disk) {
  slots = [];
  const h = createLessonHarness();
  let state = initialState;
  const dispatch = action => { state = appReducer(state, action); };
  asyncStorageMock.getItem = async key => disk.get(key);
  asyncStorageMock.setItem = async (key, value) => { disk.set(key, value); };
  function sync() {
    cursor = 0;
    const api = useLocalPersistence({ state, dispatch, appReducer });
    Object.assign(h.state, state, api);
  }
  sync();
  await settle();
  sync();
  assert(state._loaded);
  h.state.completePathLesson = async payload => {
    await h.state.saveLessonCompletion(payload);
    h.completions.push(payload);
  };
  return Object.assign(h, { sync });
}

async function trial(answer, mode) {
  const disk = new Map([[STORAGE_KEYS.USER_STATE, JSON.stringify({
    installedAt: '2020-01-01T00:00:00Z', hearts: 3, totalXP: 0,
  })]]);
  let h = await open(disk);
  const next = () => cta(h.render()).props.onPress();
  const choose = idx => quiz(h).choices[idx].props.onPress();
  await next();
  const second = mode === 'second';
  if (second) {
    await choose(question.correct);
    h.sync();
    await next();
  }
  if (mode === 'background') {
    // A kill before any bytes reach disk must leave the old state usable.
    const previous = disk.get(STORAGE_KEYS.USER_STATE);
    asyncStorageMock.setItem = () => new Promise(() => {});
    void choose(answer);
    await settle();
    assert.equal(quiz(h).element.props.revealed, false);
    assert.equal(h.state.hearts, 3);
    assert.equal(disk.get(STORAGE_KEYS.USER_STATE), previous);
    close();
    h = await open(disk);
    await next();
    assert.equal(quiz(h).element.props.selectedAnswer, null);
  }
  const write = asyncStorageMock.setItem;
  if (mode === 'retry') {
    asyncStorageMock.setItem = async () => { throw new Error('Disk full'); };
    await choose(answer);
    h.sync();
    assert.equal(quiz(h).element.props.revealed, false);
    assert.equal(h.state.hearts, 3);
    assert(!quiz(h).choices[answer].props.disabled);
    asyncStorageMock.setItem = write;
  }
  if (mode === 'before-ack') {
    // Disk committed, but the old process never receives the write callback.
    asyncStorageMock.setItem = (key, value) => {
      disk.set(key, value);
      return new Promise(() => {});
    };
    void choose(answer);
    await settle();
    h.state.flushSaveNow();
  } else {
    const press = quiz(h).choices[answer].props.onPress;
    await Promise.all([press(), mode === 'double' && press()]);
    h.sync();
    if (mode === 'background') await h.state.flushSaveNow();
  }
  close();
  h = await open(disk);
  const restored = quiz(h);
  assert.equal(restored.element.props.quizIndex, Number(second));
  assert.equal(restored.element.props.selectedAnswer, answer);
  assert(restored.choices.every(choice => choice.props.disabled));
  assert(elements(restored.tree).some(node => node.props.children === question.explain));
  await restored.element.props.handleSelectAnswer(1 - answer);
  h.sync();
  const correct = answer === question.correct;
  assert.equal(h.state.hearts, correct ? 3 : 2);
  assert.equal(h.state.totalXP, 0);
  await next();
  if (!second) {
    assert.equal(quiz(h).element.props.selectedAnswer, null);
    await choose(question.correct);
    h.sync();
    await next();
  }
  find(h.render(), 'CommitPhase').props.setActionDone(true);
  await next();
  assert.equal(h.completions.length, 1);
  assert.equal(h.completions[0].quizCorrect, correct ? 2 : 1);
  await h.state.completePathLesson(h.completions[0]);
  h.sync();
  assert.equal(h.state.totalXP, correct ? 25 + PERFECT_LESSON_BONUS_XP : 20);
  assert.equal(h.state.hearts, correct ? 3 : 2);
  assert(!h.state.quizCheckpoints?.[h.route.params.lessonId]);
  // Relaunch before the ordinary 600 ms save timer, without a background event.
  const { lessonId, pathId } = h.completions[0];
  const xp = h.state.totalXP;
  await settle();
  close();
  h = await open(disk);
  assert.equal(h.state.totalXP, xp, 'completion must survive an immediate restart');
  assert.deepEqual(h.state.pathProgress[pathId].completed, [lessonId]);
  assert(!h.state.quizCheckpoints?.[lessonId]);
  assert.equal(h.state.hearts, correct ? 3 : 2);
  close();
}

async function completionWriteFailure() {
  const disk = new Map([[STORAGE_KEYS.USER_STATE, JSON.stringify({
    installedAt: '2020-01-01T00:00:00Z', hearts: 3, totalXP: 0,
  })]]);
  const h = await open(disk);
  const next = () => cta(h.render()).props.onPress();
  await next();
  for (let i = 0; i < 2; i++) {
    await quiz(h).choices[question.correct].props.onPress();
    h.sync();
    await next();
  }
  find(h.render(), 'CommitPhase').props.setActionDone(true);
  const prev = disk.get(STORAGE_KEYS.USER_STATE);
  const write = asyncStorageMock.setItem;
  asyncStorageMock.setItem = async () => { throw new Error('Disk full'); };
  await next();
  h.sync();
  assert(!elements(h.render()).some(node => node.props.accessibilityViewIsModal), 'A lesson must not celebrate when its local completion write fails');
  assert.equal(h.completions.length, 0, 'Failed completion is not acknowledged');
  assert.equal(h.state.totalXP, 0);
  assert.equal(disk.get(STORAGE_KEYS.USER_STATE), prev);
  assert(!cta(h.render()).props.disabled, 'The learner must be able to retry completion');
  asyncStorageMock.setItem = write;
  await next();
  h.sync();
  assert.equal(h.completions.length, 1);
  assert(elements(h.render()).some(node => node.props.accessibilityViewIsModal));
  close();
  const reopened = await open(disk);
  assert.deepEqual(reopened.state.pathProgress.focus.completed, ['focus-1']);
  assert(!reopened.state.quizCheckpoints?.['focus-1']);
  close();
}

async function completionBeforeAck() {
  const disk = new Map([[STORAGE_KEYS.USER_STATE, JSON.stringify({
    installedAt: '2020-01-01T00:00:00Z', hearts: 3, totalXP: 0,
  })]]);
  const h = await open(disk);
  const next = () => cta(h.render()).props.onPress();
  await next();
  for (let i = 0; i < 2; i++) {
    await quiz(h).choices[question.correct].props.onPress();
    h.sync();
    await next();
  }
  find(h.render(), 'CommitPhase').props.setActionDone(true);
  let writes = 0;
  asyncStorageMock.setItem = (key, value) => {
    writes++;
    disk.set(key, value);
    return new Promise(() => {});
  };
  const press = cta(h.render()).props.onPress;
  void press();
  void press();
  await settle();
  h.state.flushSaveNow();
  assert.equal(writes, 1, 'Double tap and background flush must not write stale state during completion');
  assert(!elements(h.render()).some(node => node.props.accessibilityViewIsModal), 'Do not acknowledge until the write callback resolves');
  assert.equal(h.completions.length, 0);
  close();
  const reopened = await open(disk);
  assert.deepEqual(reopened.state.pathProgress.focus.completed, ['focus-1']);
  assert(!reopened.state.quizCheckpoints?.['focus-1']);
  assert.equal(reopened.state.totalXP, 25 + PERFECT_LESSON_BONUS_XP);
  close();
}

async function main() {
  await completionWriteFailure();
  await completionBeforeAck();
  for (const answer of [1, 0]) {
    for (const mode of ['before-ack', 'double', 'background', 'retry', 'second']) {
      await trial(answer, mode);
    }
  }
  console.log('Offline lesson resume passed 10/10 (5 correct, 5 wrong) plus completion failure/retry and restart before acknowledgement using in-memory AsyncStorage.');
}
main().catch(error => { console.error(error); process.exitCode = 1; });
