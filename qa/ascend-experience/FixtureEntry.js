// Simulator only: real product Home/Path/Lesson components, deterministic synthetic data.
// Disable application-level networking before loading any app modules.
global.fetch = async () => { throw new Error('QA offline fixture: network disabled'); };
const React = require('react');
const { registerRootComponent } = require('expo');
const { Pressable, View, Text } = require('react-native');
const { SafeAreaProvider } = require('react-native-safe-area-context');
const { GestureHandlerRootView } = require('react-native-gesture-handler');
const { FixtureContext } = require('./src/contexts/AppContext');
const { initialState } = require('./src/contexts/appStateConstants');
const { initI18n, setLanguage, getCurrentLanguage } = require('./src/i18n');
const Home = require('./src/screens/HomeScreen').default;
const Path = require('./src/screens/PathScreen').default;
const Lesson = require('./src/screens/LessonScreen').default;
const noop = () => {};
const asyncNoop = async () => {};
const pathId = 'dopamine-detox';
const fixedCompleted = Array.from({ length: 7 }, (_, n) => pathId + '-' + (n + 1));
const lessonId = pathId + '-8';
function Fixture() {
  const [scene,setScene] = React.useState(null);
  const [language,setFixtureLanguage] = React.useState('tr');
  const [origin,setOrigin] = React.useState('home');
  const [error,setError] = React.useState('');
  const selecting = React.useRef(false);
  const [ready,setReady] = React.useState(false);
  const [activePathId,setActivePath] = React.useState(pathId);
  React.useEffect(() => {
    let active = true;
    initI18n().then(() => { if (active) setReady(true); })
      .catch(e => { if (active) setError(String(e)); });
    return () => { active = false; };
  }, []);
  const selectScene = async (selected, lang) => {
    if (selecting.current) return;
    selecting.current = true;
    try {
      await setLanguage(lang);
      if (getCurrentLanguage() !== lang) throw Error('fixture language did not change');
      setFixtureLanguage(lang);
      setOrigin(selected);
      setScene(selected);
    } catch (e) { setError(String(e)); }
    finally { selecting.current = false; }
  };
  const localHistory = {};
  for (const daysAgo of [1,2,3,5,6]) {
    const date = new Date();
    date.setDate(date.getDate()-daysAgo);
    localHistory[`${date.getFullYear()}-${String(date.getMonth()+1).padStart(2,'0')}-${String(date.getDate()).padStart(2,'0')}`] = 1;
  }
  const fixtureState = {
    ...initialState, _loaded:true, onboarded:true, userProfile:{name:'Deniz',answers:{goal:'discipline'}},
    pathProgress:{[pathId]:{completed:fixedCompleted,reflections:{}}}, activePathId,
    isPremium:false, isInGracePeriod:false, todayCompleted:false, hearts:5,
    currentStreak:3, longestStreak:5, totalXP:350, level:2,
    lessonHistory:localHistory, setActivePath, baselineAssessment:{ts:Date.now(),scores:{}},
    pathPledges:{[pathId]:language === 'en' ? 'I will give myself five minutes every day.' : 'Her gün kendime beş dakika ayıracağım.'},
    quizCheckpoints: {},
    clearStreakFreezeToast:noop, clearStreakLostInfo:noop, restoreStreakFromRepair:noop,
    setPathPledge:noop, completeDailyChallenge:noop, gainHeart:noop, saveQuizAnswer:asyncNoop,
    completePathLesson:asyncNoop, grantBonusXP:noop, clearMomentumToast:noop,
  };
  const navigate = (name, params) => {
    if (name === 'Lesson') {
      if (params?.pathId !== pathId || params?.lessonId !== lessonId) {
        setError('Unexpected lesson route: ' + JSON.stringify(params));
        return;
      }
      if (scene === 'home' || scene === 'path') setOrigin(scene);
      setScene('lesson');
    } else if (name === 'Paths') setScene('path');
    else if (name === 'Home') setScene('home');
    else setError('Unexpected fixture navigation: ' + name);
  };
  const navigation = { navigate, replace:navigate, goBack:() => setScene(origin) };
  if (error) return <View style={{flex:1,justifyContent:'center',padding:24}}><Text testID="qa-fixture-error">QA fixture error: {error}</Text></View>;
  if (!ready) return <View style={{flex:1,justifyContent:'center'}}><Text>QA fixture loading</Text></View>;
  // This dispatcher exists only in the disposable QA entry. It unmounts before
  // rendering product screens, so native captures contain no QA overlay. No
  // OS URL permission dialog, no timer-based navigation, no fabricated quiz.
  if (!scene) return (
    <View style={{flex:1,justifyContent:'center',padding:24,gap:12,backgroundColor:'#fff'}}>
      <Text testID="qa-fixture-menu" accessibilityRole="header" style={{fontSize:20}}>Offline fixture selector</Text>
      {['tr','en'].flatMap(lang => ['home','path'].map(target => (
        <Pressable key={lang+'-'+target} testID={'qa-'+target+'-'+lang}
          accessibilityRole="button" onPress={() => selectScene(target,lang)}
          style={{minHeight:56,justifyContent:'center',paddingHorizontal:16,backgroundColor:'#ddd'}}>
          <Text>{target.toUpperCase()} · {lang.toUpperCase()}</Text>
        </Pressable>
      )))}
    </View>
  );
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
