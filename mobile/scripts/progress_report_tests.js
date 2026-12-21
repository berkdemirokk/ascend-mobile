const assert = require('node:assert/strict');
const babel = require('@babel/core');
const en = require('../src/i18n/locales/en.json').progressReport;
const tr = require('../src/i18n/locales/tr.json').progressReport;
const dimensions = { width: 375, fontScale: 1 };
let locale = tr;
const fixtures = {
  react: { ...require('react'), useEffect() {} },
  'react-native': { View: 'View', Text: 'Text', ScrollView: 'ScrollView', StatusBar: 'StatusBar',
    StyleSheet: { create: x => x }, useWindowDimensions: () => dimensions },
  'react-native-safe-area-context': { SafeAreaView: 'SafeAreaView' },
  'react-i18next': { useTranslation: () => ({ t: key => locale[key.split('.')[1]] }) },
  'expo-haptics': {},
  '@react-native-vector-icons/material-icons/static': { MaterialIcons: 'Icon' },
  '../components/AccessibleControls': { AccessibleTouchableOpacity: 'Button' },
  '../components/ConfettiBurst': 'Confetti',
  '../config/lightTheme': { LT: {} },
  '../data/assessment': { totalScore: () => 0, computeDelta: () => ({ totalDelta: 0, dimensions: [] }) },
  '../contexts/AppContext': { useApp: () => ({
    baselineAssessment: { scores: {}, ts: Date.UTC(2026, 0, 1) }, latestAssessment: { scores: {} },
    lessonHistory: { '2025-12-31': 10, '2026-01-01': 1234 }, currentStreak: 0,
    pathProgress: { a: { reflections: { a: true, b: true } } },
    dailyDeckHistory: [{ date: '2026-01-02' }],
  }) },
};
const { code } = babel.transformFileSync(require.resolve('../src/screens/ProgressReportScreen'), {
  babelrc: false, configFile: false,
  plugins: ['@babel/plugin-transform-modules-commonjs', '@babel/plugin-transform-react-jsx'],
});
const screen = {};
new Function('require', 'exports', code)(name => fixtures[name], screen);
function indicators(node) {
  if (Array.isArray(node)) return node.flatMap(indicators);
  if (!node?.props) return [];
  return node.props.accessible ? [node.props] : indicators(node.props.children);
}
for (locale of [tr, en]) {
  for (const [scale, width] of [[1, '50%'], [3.12, '100%']]) {
    dimensions.fontScale = scale;
    const cells = indicators(screen.default({}));
    assert.equal(cells.length, 4);
    cells.forEach((cell, i) => {
      const [value, label] = cell.children.map(child => child.props);
      assert.equal(value.children, [1234, 0, 2, 1][i]);
      assert.equal(label.children, [locale.lessonsLabel, locale.streakLabel, locale.reflectionsLabel, locale.decksLabel][i]);
      assert.equal(cell.accessibilityLabel, `${label.children}, ${value.children}`);
      assert.equal(Object.assign({}, ...cell.style).width, width);
      assert.ok(label.style.fontSize >= 14);
      for (const text of [value, label]) {
        assert.equal(text.numberOfLines, undefined);
        assert.notEqual(text.allowFontScaling, false);
      }
    });
  }
}
console.log('Progress report indicators passed (375 pt, TR/EN, 1x and 3.12x).');
