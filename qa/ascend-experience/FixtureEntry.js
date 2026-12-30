// Simulator only: real product Home/Path/Lesson components, deterministic synthetic data.
// Disable application-level networking before loading any app modules.
global.fetch = async () => { throw new Error('QA offline fixture: network disabled'); };
const React = require('react');
const { registerRootComponent } = require('expo');
const { Linking, View, Text } = require('react-native');
const { SafeAreaProvider } = require('react-native-safe-area-context');
const { GestureHandlerRootView } = require('react-native-gesture-handler');
const { FixtureContext } = require('./src/contexts/AppContext');
const { initialState } = require('./src/contexts/appStateConstants');
const { initI18n, setLanguage, default: i18n } = require('./src/i18n');
const { getQuizForLesson } = require('./src/data/paths');
const Home = require('./src/screens/HomeScreen').default;
const Path = require('./src/screens/PathScreen').default;
const Lesson = require('./src/screens/LessonScreen').default;
const noop = () => {};
const asyncNoop = async () => {};
const pathId = 'dopamine-detox';
const fixedCompleted = Array.from({ length: 7 }, (_, n) => pathId + '-' + (n + 1));
const lessonId = pathId + '-8';
function Fixture() {
  const [scene,setScene] = React.useState('home');
  const [ready,setReady] = React.useState(false);
  const [activePathId,setActivePath] = React.useState(pathId);
  React.useEffect(() => {
    let active = true;
    async function route(url) {
      const result = /^ascend-qa:\/\/fixture\/(home|path|lesson|quiz)(?:\/(tr|en))?$/.exec(url || '');
      if (!result || !active) return;
      await setLanguage(result[2] || 'tr');
      if (active) setScene(result[1]);
    }
    const link = Linking.addEventListener('url', event => { route(event.url); });
    (async () => {
      await initI18n();
      await setLanguage('tr');
      await route(await Linking.getInitialURL());
      if (active) setReady(true);
    })();
    return () => { active = false; link.remove(); };
  }, []);
  const localHistory = {};
  for (const daysAgo of [1,2,3,5,6]) {
    const date = new Date();
    date.setDate(date.getDate()-daysAgo);
    localHistory[`${date.getFullYear()}-${String(date.getMonth()+1).padStart(2,'0')}-${String(date.getDate()).padStart(2,'0')}`] = 1;
  }
  const questions = ready ? getQuizForLesson(i18n.t.bind(i18n), pathId, 8) : [];
  const correct = questions[0]?.correct;
  const fixtureState = {
    ...initialState, _loaded:true, onboarded:true, userProfile:{name:'Deniz',answers:{goal:'discipline'}},
    pathProgress:{[pathId]:{completed:fixedCompleted,reflections:{}}}, activePathId,
    isPremium:false, isInGracePeriod:false, todayCompleted:false, hearts:5,
    currentStreak:3, longestStreak:5, totalXP:350, level:2,
    lessonHistory:localHistory, setActivePath, baselineAssessment:{ts:Date.now(),scores:{}},
    pathPledges:{[pathId]:'Her gün kendime beş dakika ayıracağım.'},
    quizCheckpoints: scene === 'quiz' && Number.isInteger(correct) ? {[lessonId]:{quizIndex:0, selectedAnswer:correct, correct, correctCount:1}} : {},
    clearStreakFreezeToast:noop, clearStreakLostInfo:noop, restoreStreakFromRepair:noop,
    setPathPledge:noop, completeDailyChallenge:noop, gainHeart:noop, saveQuizAnswer:asyncNoop,
    completePathLesson:asyncNoop, grantBonusXP:noop, clearMomentumToast:noop,
  };
  const navigate = name => {
    if (name === 'Lesson') setScene('lesson');
    else if (name === 'Paths') setScene('path');
    else if (name === 'Home') setScene('home');
  };
  const navigation = { navigate, replace:navigate, goBack:()=>setScene('home') };
  if (!ready) return <View style={{flex:1,justifyContent:'center'}}><Text>QA fixture loading</Text></View>;
  if (scene === 'quiz' && !Number.isInteger(correct)) return <Text>QA fixture error: quiz data unavailable</Text>;
  const Component = scene === 'home' ? Home : scene === 'path' ? Path : Lesson;
  return (
    <GestureHandlerRootView style={{flex:1}}>
      <SafeAreaProvider>
        <FixtureContext.Provider value={fixtureState}>
          <Component key={scene} navigation={navigation} route={{params:{pathId,lessonId}}} />
        </FixtureContext.Provider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}
registerRootComponent(Fixture);
