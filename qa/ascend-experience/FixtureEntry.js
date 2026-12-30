// Simulator only: real product Home/Path/Lesson components, deterministic synthetic data.
// Disable application-level networking before loading any app modules.
global.fetch = async () => { throw new Error('QA offline fixture: network disabled'); };
const React = require('react');
const { registerRootComponent } = require('expo');
const { Pressable, View, Text } = require('react-native');
const { SafeAreaProvider } = require('react-native-safe-area-context');
const { GestureHandlerRootView } = require('react-native-gesture-handler');
const { FixtureContext } = require('./src/contexts/AppContext');
const { initialState, getYesterdayDateString } = require('./src/contexts/appStateConstants');
const { initI18n, setLanguage, getCurrentLanguage } = require('./src/i18n');
const { appReducer } = require('./src/contexts/appReducer');
const { useLocalPersistence } = require('./src/hooks/useLocalPersistence');
const { NavigationContainer } = require('@react-navigation/native');
const Stack = require('@react-navigation/native-stack').createNativeStackNavigator();
const { createMainTabs } = require('./src/navigation/MainTabs');
const HomeScreen = require('./src/screens/HomeScreen').default;
const PathScreen = require('./src/screens/PathScreen').default;
const Lesson = require('./src/screens/LessonScreen').default;
function UnexpectedTab() { throw Error('Outside offline lesson scope'); }
const MainTabs = createMainTabs({
  Home: HomeScreen,
  Paths: PathScreen,
  Stats: UnexpectedTab,
  Profile: UnexpectedTab,
});

const noop = () => {};
const pathId = 'dopamine-detox';
const fixedCompleted = Array.from({ length: 7 }, (_, n) => pathId + '-' + (n + 1));
const lessonId = pathId + '-8';
function seed() {
  const localHistory = {};
  for (const daysAgo of [1,2,3,5,6]) {
    const date = new Date();
    date.setDate(date.getDate()-daysAgo);
    localHistory[`${date.getFullYear()}-${String(date.getMonth()+1).padStart(2,'0')}-${String(date.getDate()).padStart(2,'0')}`] = 1;
  }
  return {
    ...initialState, _loaded:false, onboarded:true, userProfile:{name:'Deniz',answers:{goal:'discipline'}},
    pathProgress:{[pathId]:{completed:fixedCompleted,reflections:{}}}, activePathId:pathId,
    isPremium:false, isInGracePeriod:false, todayCompleted:false, hearts:5,
    lastCompletedDate:getYesterdayDateString(), currentStreak:3, longestStreak:5, totalXP:350, level:2,

    lessonHistory:localHistory, baselineAssessment:{ts:Date.now(),scores:{discipline:3}},
  };
}
function Fixture() {
  const [state,dispatch] = React.useReducer(appReducer, null, seed);
  const { saveQuizAnswer, saveLessonCompletion } = useLocalPersistence({ state, dispatch, appReducer });
  const [language,select] = React.useState(null);
  const [ready,setReady] = React.useState(false);
  const [error,setError] = React.useState('');
  React.useEffect(() => {
    initI18n().then(() => setReady(true)).catch(e => setError(String(e)));
  }, []);
  const choose = async lang => {
    try {
      await setLanguage(lang);
      if (getCurrentLanguage() !== lang) throw Error('Wrong locale');
      select(lang);
    } catch(e) { setError(String(e)); }
  };
  if (error) return <Text>{error}</Text>;
  if (!ready || !state._loaded) return <Text>Loading</Text>;
  const p = state.pathProgress[pathId];
  const restored = JSON.stringify(p?.completed) === JSON.stringify([...fixedCompleted,lessonId])
    && p?.quizCorrect?.[lessonId] === 2 && !state.quizCheckpoints?.[lessonId]
    && state.todaySessionLessons === 1 && state.totalXP > 350 && state.todayCompleted;
  if (!language) return (
    <View style={{flex:1,justifyContent:'center',padding:24,gap:12,backgroundColor:'#fff'}}>
      <Text testID="qa-fixture-menu">Offline fixture selector</Text>
      {restored && <Text testID="qa-restored">8 lessons · 2/2 · 1 today · {state.totalXP} XP</Text>}
      {['tr','en'].map(lang => <Pressable key={lang} testID={'qa-home-'+lang}
        accessibilityRole="button" onPress={() => choose(lang)} style={{minHeight:56}}>
        <Text>HOME · {lang}</Text>
      </Pressable>)}
    </View>
  );
  const fixtureState = {
    ...state, setActivePath:noop, saveQuizAnswer, completePathLesson:saveLessonCompletion,
    pathPledges:{[pathId]:language === 'en' ? 'I will give myself five minutes every day.' : 'Her gün kendime beş dakika ayıracağım.'},
    clearStreakFreezeToast:noop, clearStreakLostInfo:noop, restoreStreakFromRepair:noop,
    setPathPledge:noop, completeDailyChallenge:noop, gainHeart:noop, grantBonusXP:noop, clearMomentumToast:noop,
  };
  return (
    <GestureHandlerRootView style={{flex:1}}>
      <SafeAreaProvider>
        <FixtureContext.Provider value={fixtureState}>
          <NavigationContainer>
            <Stack.Navigator screenOptions={{headerShown:false}}>
              <Stack.Screen name="MainTabs" component={MainTabs} />
              <Stack.Screen name="Lesson" component={Lesson} />
            </Stack.Navigator>
          </NavigationContainer>
        </FixtureContext.Provider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}
registerRootComponent(Fixture);
