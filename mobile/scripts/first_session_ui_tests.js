const assert = require('node:assert/strict');
const path = require('node:path');
const babel = require('@babel/core');
const React = require('react');
const { loadModule } = require('./runtime_tests');
const paths = loadModule(path.join(__dirname, '../src/data/paths.js'));
const en = require('../src/i18n/locales/en.json');
const tr = require('../src/i18n/locales/tr.json');

function elements(node) {
  if (Array.isArray(node)) return node.flatMap(elements);
  if (!node?.props) return [];
  return [node, ...elements(node.props.children)];
}
const id = (tree, testID) => elements(tree).find(n => n.props.testID === testID);
const flatten = style => Array.isArray(style) ? Object.assign({}, ...style.map(flatten)) : (style || {});
const translate = locale => (key, fallback, vars) => {
  let value = key.split('.').reduce((o, k) => o?.[k], locale);
  if (typeof value !== 'string') value = typeof fallback === 'string' ? fallback : key;
  return value.replace(/{{(\w+)}}/g, (_, k) => (vars || fallback || {})[k] ?? '');
};
const noop = () => {};
function harness(name, { locale = en, width = 375, fontScale = 1, progress = {}, premium = false, todayCompleted = false, activePathId = 'dopamine-detox', offer = null, storeError = null } = {}) {
  let slots = [], cursor = 0, effects = [], dirty = false;
  const navigations = [], purchases = [], alerts = [];
  let offerReads = 0;
  const t = translate(locale);
  const animation = () => ({ start: noop, stop: noop });
  const app = { _loaded: true, todayCompleted, pathProgress: progress, activePathId, isPremium: premium, hearts: 5, currentStreak: 0,
    setActivePath: value => { app.activePathId = value; }, setPremium: noop, gainHeart: noop };
  const mocks = {
    react: { ...React, useState(initial) {
      const i = cursor++;
      if (!(i in slots)) slots[i] = typeof initial === 'function' ? initial() : initial;
      return [slots[i], value => {
        value = typeof value === 'function' ? value(slots[i]) : value;
        if (!Object.is(slots[i], value)) { slots[i] = value; dirty = true; }
      }];
    }, useRef(initial) { const i = cursor++; return slots[i] ??= { current: initial }; },
    useMemo(fn) { cursor++; return fn(); },
    useEffect(fn, deps) {
      const i = cursor++;
      if (!(i in slots) || deps.some((d, j) => !Object.is(slots[i][j], d))) {
        slots[i] = deps; effects.push(fn);
      }
    } },
    'react-native': {
      View: 'View', Text: 'Text', ScrollView: 'ScrollView', StatusBar: 'StatusBar', ActivityIndicator: 'ActivityIndicator',
      StyleSheet: { create: o => o }, Alert: { alert: (...args) => alerts.push(args) },
      Animated: { View: 'AnimatedView', Value: class {}, loop: animation, sequence: animation, timing: animation },
      Easing: { inOut: () => noop, ease: noop }, BackHandler: { addEventListener: () => ({ remove: noop }) },
      useWindowDimensions: () => ({ width, fontScale }),
    },
    'react-native-safe-area-context': { SafeAreaView: 'SafeAreaView' },
    'react-i18next': { useTranslation: () => ({ t, i18n: { resolvedLanguage: locale === en ? 'en' : 'tr' } }) },
    '@react-native-vector-icons/material-icons/static': { MaterialIcons: 'Icon' },
    '../components/AccessibleControls': { AccessibleTouchableOpacity: 'Button' },
    '../contexts/AppContext': { useApp: () => app },
    '../contexts/AuthContext': { useAuth: () => ({ user: null }) },
    '../data/paths': paths,
    '../config/lightTheme': loadModule(path.join(__dirname, '../src/config/lightTheme.js')),
    '../components/BannerAdBox': 'BannerAdBox', '../components/OutOfHeartsModal': 'Hearts',
    '../components/StreakInfoModal': 'Streak', '../components/LightTopAppBar': 'AppBar',
    '../components/PathCertificateCard': 'Certificate',
    '../services/streakShare': { captureAndShare: async () => {} },
    '../components/home/DailySummit': 'DailySummit',
    '../components/home/StatCell': { StatCell: 'StatCell' },
    '../components/home/LinkRow': { LinkRow: 'LinkRow' },
    '../components/home/HabitChain': { HabitChain: 'HabitChain' },
    '../components/home/StreakHeroCard': { StreakHeroCard: 'StreakHeroCard' },
    '../components/home/DailyDeckCTA': { DailyDeckCTA: 'DailyDeckCTA' },
    '../components/home/WeekendPremiumOffer': { WeekendPremiumOffer: 'WeekendPremiumOffer' },
    '../components/StreakRiskBanner': 'RiskBanner', '../components/StreakLostBanner': 'LostBanner',
    '../components/PledgeModal': 'PledgeModal', '../components/Skeleton': 'Skeleton',
    '../data/archetypes': { getArchetypeById: () => ({}) },
    '../data/assessment': { POST_ASSESSMENT_INTERVAL_DAYS: 30 },
    '../services/ads': { isAdsReady: () => true },
    '../config/dailyChallenges': { getDailyChallenge: () => null, DAILY_CHALLENGE_BONUS_XP: 25 },
    '../services/reflectionSignals': { collectReflectionTexts: () => [], analyzeReflections: () => ({}), dominantReflectionCategory: () => null },
    '../services/purchases': {
      getAvailablePackages: async () => { offerReads++; if (offer instanceof Error) throw offer; return offer; },
      purchasePremium: async period => { purchases.push(period); if (storeError) throw storeError; return { status: 'cancelled' }; },
      restorePurchases: async () => { if (storeError) throw storeError; return false; }, getPurchasesDiagnostics: () => ({}),
    },
    '../config/paywallVariants': { getPaywallVariant: async () => ({ id: 'A' }), logPaywallEvent: noop },
    '../services/analytics': { track: noop },
    '../utils/openLegalLink': { openLegalLink: noop },
    '../config/constants': { LEGAL: {} },
  };
  const { code } = babel.transformFileSync(path.join(__dirname, '../src/screens', name + '.js'), {
    babelrc: false, configFile: false,
    plugins: ['@babel/plugin-transform-modules-commonjs', '@babel/plugin-transform-react-jsx'],
  });
  const mod = { exports: {} };
  new Function('require', 'module', 'exports', code)(request => {
    assert(Object.hasOwn(mocks, request), 'Unhandled module ' + request);
    return mocks[request];
  }, mod, mod.exports);
  const nav = { navigate: (...args) => navigations.push(args), replace: (...args) => navigations.push(args), goBack: noop };
  const render = () => {
    let tree, attempts = 0;
    do {
      assert(++attempts < 10, 'Screen settles');
      cursor = 0; dirty = false;
      tree = mod.exports.default({ navigation: nav });
      effects.splice(0).forEach(fn => fn());
    } while (dirty);
    return tree;
  };
  return { render, navigations, purchases, alerts, app, offerReads: () => offerReads };
}
const completed = n => ({ 'dopamine-detox': { completed: Array.from({length:n},(_,i)=> 'dopamine-detox-' + (i+1)) } });
const pkg = (price, currencyCode, priceString) => ({ product: { price, currencyCode, priceString } });
const settle = () => new Promise(resolve => setImmediate(resolve));

async function main() {
  for (const locale of [tr, en]) {
    for (const [width, fontScale] of [[320, 1], [375, 3.12], [430, 1]]) {
      const homePaid = harness('HomeScreen', { locale, width, fontScale, progress: completed(10) });
      const homeTree = homePaid.render();
      const homeCta = id(homeTree, 'home-next-lesson');
      assert(homeCta && homeCta.props.accessibilityLabel.toLowerCase().includes('premium'), 'Home must disclose that the next lesson opens a paywall');
      homeCta.props.onPress();
      assert.deepEqual(homePaid.navigations, [['Paywall', { source: 'home_locked_lesson' }]]);
      const browse = id(homeTree, 'home-other-paths');
      assert(browse, 'A free learner can explicitly choose other paths');
      browse.props.onPress();
      assert.deepEqual(homePaid.navigations[1], ['Paths']);
      const homeFree = harness('HomeScreen', { locale, width, fontScale, progress: completed(7) });
      const freeTree = homeFree.render();
      assert(!id(freeTree, 'home-other-paths'));
      const freeCta = id(freeTree, 'home-next-lesson');
      assert(!freeCta.props.accessibilityLabel.toLowerCase().includes('premium'));
      freeCta.props.onPress();
      assert.deepEqual(homeFree.navigations, [['Lesson', { pathId: 'dopamine-detox', lessonId: 'dopamine-detox-8' }]]);

      const pathScreen = harness('PathScreen', { locale, width, fontScale, progress: completed(7) });
      const tree = pathScreen.render();
      const routeMeter = id(tree, 'path-progress-meter');
      assert(routeMeter, 'Path must show actual completed/total progress at the top');
      assert.deepEqual(routeMeter.props.accessibilityValue, { min: 0, max: 50, now: 7 });
      const homeMeter = id(freeTree, 'home-progress-meter');
      assert(homeMeter.props.accessible && flatten(freeCta.props.style).minHeight >= 44);
      assert(homeMeter, 'Home mission must show actual progress in active path');
      assert.deepEqual(homeMeter.props.accessibilityValue, { min: 0, max: 50, now: 7 });
      const returned = harness('HomeScreen', { locale, width, fontScale, progress: completed(7), todayCompleted: true });
      const returnedTree = returned.render();
      assert(id(returnedTree, 'home-return-plan'), 'After completing today, show actual next lesson, not just generic button');
      assert(elements(id(returnedTree, 'home-return-plan')).some(n => typeof n.props.children === 'string' && n.props.children.includes(locale.lessons?.['dopamine-detox']?.[8]?.title || '8')));
      const homeNodes = elements(freeTree);
      assert(homeNodes.indexOf(freeCta) < homeNodes.findIndex(n => n.type === 'DailySummit'), 'Daily mission action must appear before decorative art');

      const next = id(tree, 'path-next-lesson');
      assert(next, 'Next lesson must be immediately visible before the 50-lesson history');
      assert(flatten(next.props.style).minHeight >= 44, 'Quick action touch target');
      assert(next.props.accessibilityLabel.includes('8'));
      next.props.onPress();
      assert.deepEqual(pathScreen.navigations, [['Lesson', { pathId: 'dopamine-detox', lessonId: 'dopamine-detox-8' }]]);
      const pathPills = elements(tree).filter(n => n.props.accessibilityRole === 'radio');
      assert.equal(pathPills.length, 5);
      assert.equal(pathPills.filter(n => n.props.accessibilityState.checked).length, 1);
      const cards = elements(tree).filter(n => n.props.lesson && typeof n.type === 'function');
      assert.equal(cards.length, 50, 'Keep the complete chronological lesson history');
      const activeCard = cards[7];
      const renderedCard = activeCard.type(activeCard.props);
      const cardButton = elements(renderedCard).find(n => n.type === 'Button');
      assert(cardButton.props.accessibilityLabel.includes('8'));
      const isCompact = width < 360 || fontScale > 1.15;
      assert.equal(activeCard.props.compact, isCompact);
      if (isCompact) {
        assert(elements(renderedCard).some(n => flatten(n.props.style).flexDirection === 'column'));
        assert(elements(renderedCard).filter(n => n.type === 'Text' && n.props.allowFontScaling !== false).every(n => n.props.numberOfLines === undefined));
      }
      const locked = harness('PathScreen', { locale, width, fontScale, progress: completed(10) });
      const paid = id(locked.render(), 'path-next-lesson');
      assert(paid.props.accessibilityLabel.includes('11'));
      assert(paid.props.accessibilityLabel.toLowerCase().includes('premium'));
      paid.props.onPress();
      assert.deepEqual(locked.navigations, [['Paywall', { source: 'path_locked_lesson' }]]);
      const allDone = harness('PathScreen', { locale, width, fontScale, progress: completed(50) });
      assert(!id(allDone.render(), 'path-next-lesson'));
      const homeDone = harness('HomeScreen', { locale, width, fontScale, progress: completed(50) });
      assert(elements(homeDone.render()).some(n => n.props.children === locale.home.pathDone), 'One completed path is not all paths');

      const paywall = harness('PaywallScreen', { locale, width, fontScale, offer: {
        monthly: pkg(99.99, 'TRY', '₺99,99'), yearly: pkg(999.99, 'TRY', '₺999,99'),
      }});
      let payTree = paywall.render();
      assert(id(payTree, 'paywall-loading'), 'Loading is explicitly visible');
      assert(id(payTree, 'paywall-cta').props.disabled);
      await settle();
      payTree = paywall.render();
      const payNodes = elements(payTree);
      const disclosure = id(payTree, 'paywall-disclosure'), cta = id(payTree, 'paywall-cta');
      assert(disclosure && cta && payNodes.indexOf(disclosure) < payNodes.indexOf(cta), 'Actual billing terms must precede CTA');
      assert(disclosure.props.children.includes('₺999,99'));
      const yearly = id(payTree, 'paywall-plan-yearly');
      assert(yearly.props.accessibilityLabel.includes('₺999,99'));
      const priceLine = id(payTree, 'paywall-price-line-yearly');
      assert.equal(flatten(priceLine.props.style).flexDirection, width < 360 || fontScale > 1.15 ? 'column' : 'row');
      assert(id(payTree, 'paywall-cta-fill').props.style.some(s => s?.minHeight >= 44));
      assert(elements(payTree).filter(n => n.props.accessibilityRole === 'link').every(n => flatten(n.props.style).minHeight >= 44));

      const monthly = id(payTree, 'paywall-plan-monthly');
      monthly.props.onPress();
      payTree = paywall.render();
      assert(id(payTree, 'paywall-disclosure').props.children.includes('₺99,99'));
      assert.equal(paywall.purchases.length, 0);
    }
  }
  const empty = harness('PaywallScreen', { offer: { yearly: pkg(999.99, 'TRY', ''), monthly: null } });
  empty.render();
  await settle();
  const emptyTree = empty.render();
  assert(id(emptyTree, 'paywall-error'), 'Price unavailable may not appear as a buyable package');
  await id(emptyTree, 'paywall-cta').props.onPress();
  assert.equal(empty.purchases.length, 0);
  assert(empty.offerReads() > 1, 'Unpriced CTA retries instead of opening payment');
  const unavailable = harness('PaywallScreen', { offer: new Error('Store disconnected') });
  unavailable.render(); await settle();
  assert(id(unavailable.render(), 'paywall-error'), 'Rejected store request exposes error recovery');
  const missingCurrency = harness('PaywallScreen', { offer: { yearly: pkg(59.99, '', '$59.99'), monthly: null } });
  missingCurrency.render(); await settle();
  const missing = id(missingCurrency.render(), 'paywall-plan-yearly');
  assert(missing.props.accessibilityLabel.includes('Billed yearly'));
  assert(!missing.props.accessibilityLabel.includes('Equivalent'));
  const single = harness('PaywallScreen', { offer: { monthly: pkg(4.99,'USD','$4.99'), yearly: null }});
  single.render(); await settle();
  assert(id(single.render(), 'paywall-disclosure').props.children.includes('$4.99'));
  // A timed-out native StoreKit request could still succeed; the UI must
  // be truthful about uncertainty and not instruct the user to repurchase.
  for (const locale of [en, tr]) {
    const timeout = harness('PaywallScreen', { locale, storeError: Object.assign(new Error('purchase timed out'), { code: 'ASCEND_PURCHASE_TIMEOUT' }), offer: { monthly: pkg(4.99, 'USD', '$4.99'), yearly: null } });
    timeout.render(); await settle();
    await id(timeout.render(), 'paywall-cta').props.onPress();
    const expected = locale === en ? 'The App Store has not confirmed the result yet. Wait before starting another purchase or restore.' : 'App Store sonucu henüz doğrulamadı. Yeni bir satın alma veya geri yükleme başlatmadan önce bekle.';
    assert(timeout.alerts.some(a => a.includes(expected)), 'Native timeout must disclose uncertain status, not generic retry');
  }
  console.log('First-session UI contracts passed: Home premium routing and alternative, next lesson, 50 chronological cards, language, 320/375/430pt, 3.12x font scale, price loading/error/selection, exact pre-CTA billing. Native screenshot/VoiceOver remains unverified.');
}
main().catch(e => { console.error(e); process.exitCode = 1; });

// Run the same tabs the offline simulator and AppNavigator mount. Exercise
// language changes without remounting the navigator or resetting its routes.
function verifyTabs() {
  const filename = path.resolve(__dirname, '../src/navigation/MainTabs.js');
  const { code } = babel.transformFileSync(filename, {
    babelrc: false, configFile: false,
    plugins: ['@babel/plugin-transform-modules-commonjs', ['@babel/plugin-transform-react-jsx', { runtime: 'automatic' }]],
  });
  const i18n = require('i18next').createInstance();
  i18n.init({ lng: 'en', resources: { tr: { translation: tr }, en: { translation: en } }, fallbackLng: false });
  const mocks = {
    react: React, 'react/jsx-runtime': require('react/jsx-runtime'),
    'react-i18next': { useTranslation: () => ({ t: i18n.t.bind(i18n) }) },
    '@react-navigation/bottom-tabs': { createBottomTabNavigator: () => ({ Navigator: 'Navigator', Screen: 'Screen' }) },
    '@react-native-vector-icons/material-icons/static': { MaterialIcons: 'Icon' },
    '../config/lightTheme': { LT: {}, DISCIPLINE: {} },
  };
  const exports = {};
  new Function('require', 'exports', code)(key => mocks[key], exports);
  const tabs = exports.createMainTabs({ Home: noop, Paths: noop, Stats: noop, Profile: noop });
  for (const [lng, labels] of [['en', ['Today','Paths','Stats','You']], ['tr', ['Bugün','Yollar','İstatistik','Sen']], ['en', ['Today','Paths','Stats','You']]]) {
    i18n.changeLanguage(lng);
    const navigator = tabs();
    const screens = React.Children.toArray(navigator.props.children);
    assert.deepEqual(screens.map(s => s.props.name), ['Home','Paths','Stats','Profile']);
    screens.forEach(({ props }, i) => {
      const options = navigator.props.screenOptions({ route: { name: props.name } });
      assert.equal(options.tabBarLabel, labels[i]);
      assert.equal(options.tabBarAccessibilityLabel, labels[i]);
      assert.equal(options.tabBarStyle.height, undefined, 'Navigator must own safe area height');
    });
  }
}
verifyTabs();
