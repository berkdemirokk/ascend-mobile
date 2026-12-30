import { useEffect, useRef, useCallback } from 'react';
import { AppState } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { STORAGE_KEYS } from '../config/constants';
import { ACTION_TYPES } from '../contexts/appActionTypes';
import { sanitizePersistedState } from '../contexts/stateHydration';
import {
  MAX_HEARTS,
  LOCAL_STATE_LOAD_TIMEOUT_MS,
  getTodayDateString,
  withTimeout,
} from '../contexts/appStateConstants';

async function writeSnapshot(state) {
  const toSave = { ...state };
  delete toSave._loaded;
  delete toSave._streakFreezeToast;
  delete toSave._milestoneToast;
  delete toSave._momentumToast;
  delete toSave._lessonReward;
  await AsyncStorage.setItem(STORAGE_KEYS.USER_STATE, JSON.stringify(toSave));
}

export function useLocalPersistence({ state, dispatch, appReducer }) {
  const savingProgress = useRef(false);
  const deferredFlush = useRef(false);
  const saveTimerRef = useRef(null);
  const lastRewardRef = useRef(null);
  const latestStateRef = useRef(state);
  const canPersistRef = useRef(false);

  // Bootstrap: hydrate from AsyncStorage on initial mount
  useEffect(() => {
    (async () => {
      try {
        const raw = await withTimeout(
          AsyncStorage.getItem(STORAGE_KEYS.USER_STATE),
          LOCAL_STATE_LOAD_TIMEOUT_MS,
          'AsyncStorage USER_STATE load',
        );
        if (raw) {
          const parsed = sanitizePersistedState(JSON.parse(raw));
          const today = getTodayDateString();
          const todayCompleted = parsed.lastCompletedDate === today;

          // Auto-refill hearts if past refillAt
          let hearts = parsed.hearts ?? MAX_HEARTS;
          let heartsRefillAt = parsed.heartsRefillAt;
          if (heartsRefillAt && new Date(heartsRefillAt) < new Date()) {
            hearts = MAX_HEARTS;
            heartsRefillAt = null;
          }

          canPersistRef.current = true;
          dispatch({
            type: ACTION_TYPES.LOAD_STATE,
            payload: { ...parsed, todayCompleted, hearts, heartsRefillAt },
          });
        } else {
          canPersistRef.current = true;
          dispatch({ type: ACTION_TYPES.LOAD_STATE, payload: {} });
        }
      } catch (e) {
        // A timed-out/failed read does not mean storage is empty. Keep the
        // existing snapshot intact; a later launch can recover that progress.
        canPersistRef.current = false;
        console.warn('[useLocalPersistence] Failed to load local state:', e?.message);
        dispatch({ type: ACTION_TYPES.LOAD_STATE, payload: {} });
      }
    })();
  }, [dispatch]);

  useEffect(() => {
    latestStateRef.current = state;
  }, [state]);

  const flushSaveNow = useCallback(() => {
    const cur = latestStateRef.current;
    if (!cur || !cur._loaded || !canPersistRef.current) return;
    if (saveTimerRef.current) {
      clearTimeout(saveTimerRef.current);
      saveTimerRef.current = null;
    }
    if (savingProgress.current) {
      deferredFlush.current = true;
      return;
    }
    writeSnapshot(cur).catch((e) => console.error('[useLocalPersistence] Failed to save state:', e));
  }, []);

  // Serialize durable progress updates against ordinary background flushes.
  // The screen can acknowledge the action only after AsyncStorage succeeds.
  const saveProgressAction = useCallback(async (action, isStillValid) => {
    const current = latestStateRef.current;
    if (!current._loaded || !canPersistRef.current || savingProgress.current) {
      throw new Error('Local storage unavailable');
    }
    savingProgress.current = true;
    try {
      const next = appReducer(current, action);
      if (next === current) return;
      await writeSnapshot(next);
      const latest = latestStateRef.current;
      if (current.stateOwnerUserId !== latest.stateOwnerUserId
        || !isStillValid(current, latest)) {
        deferredFlush.current = true;
        throw new Error('Progress reset during save');
      }
      latestStateRef.current = current === latest
        ? next : appReducer(latest, action);
      dispatch(action);
    } finally {
      savingProgress.current = false;
      if (deferredFlush.current) {
        deferredFlush.current = false;
        flushSaveNow();
      }
    }
  }, [dispatch, appReducer, flushSaveNow]);

  const saveQuizAnswer = useCallback((lessonId, checkpoint, loseHeart) => (
    saveProgressAction({
      type: ACTION_TYPES.SAVE_QUIZ_ANSWER,
      payload: { lessonId, checkpoint, loseHeart },
      now: Date.now(),
    }, (current, latest) => current.quizCheckpoints?.[lessonId] === latest.quizCheckpoints?.[lessonId])
  ), [saveProgressAction]);

  const saveLessonCompletion = useCallback((payload) => (
    saveProgressAction({
      type: ACTION_TYPES.COMPLETE_PATH_LESSON,
      payload,
      now: Date.now(),
    }, (current, latest) => (
      current.pathProgress === latest.pathProgress
      && current.quizCheckpoints?.[payload.lessonId] === latest.quizCheckpoints?.[payload.lessonId]
    ))
  ), [saveProgressAction]);

  useEffect(() => {
    if (!state._loaded || !canPersistRef.current) return;
    if (saveTimerRef.current) clearTimeout(saveTimerRef.current);
    // Commit completion and the cleared quiz together before the usual debounce.
    const completed = state._lessonReward && state._lessonReward !== lastRewardRef.current;
    lastRewardRef.current = state._lessonReward;
    if (completed) {
      flushSaveNow();
      return;
    }
    saveTimerRef.current = setTimeout(flushSaveNow, 600);
    return () => {
      if (saveTimerRef.current) clearTimeout(saveTimerRef.current);
    };
  }, [state, flushSaveNow]);

  useEffect(() => {
    const sub = AppState.addEventListener('change', (next) => {
      if (next !== 'active') flushSaveNow();
    });
    return () => {
      try {
        sub.remove();
      } catch {}
    };
  }, [flushSaveNow]);

  return { flushSaveNow, saveQuizAnswer, saveLessonCompletion };
}
