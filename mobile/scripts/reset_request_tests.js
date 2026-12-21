const assert = require('node:assert/strict');
const babel = require('@babel/core');
const { code } = babel.transformFileSync(require.resolve('../src/screens/auth/ForgotPasswordScreen'), {
  babelrc: false, configFile: false,
  plugins: ['@babel/plugin-transform-modules-commonjs', '@babel/plugin-transform-react-jsx'],
});
let calls = 0, alerts = 0;
const fixtures = {
  react: { ...require('react'), useState: x => [x === '' ? 'test@example.org' : x, () => {}], useRef: current => ({ current }) },
  'react-native': { View: 'View', Text: 'Text', TextInput: 'Input', ScrollView: 'ScrollView',
    StatusBar: 'StatusBar', KeyboardAvoidingView: 'Keyboard', Platform: { OS: 'ios' },
    StyleSheet: { create: x => x }, Alert: { alert: () => alerts++ } },
  'react-native-safe-area-context': { SafeAreaView: 'SafeAreaView' },
  'react-i18next': { useTranslation: () => ({ t: key => key }) },
  '@react-native-vector-icons/material-icons/static': { MaterialIcons: 'Icon' },
  '../../components/AccessibleControls': { AccessibleTouchableOpacity: 'Button' },
  '../../config/lightTheme': { LT: {} },
  '../../contexts/AuthContext': { getAuthErrorMessage: () => 'offline', useAuth: () => ({
    resetPassword: async () => { calls++; if (calls === 1) throw new Error('offline'); return { error: null }; },
  }) },
};
const screen = {};
new Function('require', 'exports', code)(name => fixtures[name], screen);
function find(node, type) {
  if (Array.isArray(node)) return node.map(child => find(child, type)).find(Boolean);
  if (!node?.props) return;
  return node.type === type && (type !== 'Button' || node.props.disabled !== undefined) ? node.props : find(node.props.children, type);
}
(async () => {
  const tree = screen.default({ navigation: {} });
  const input = find(tree, 'Input');
  const button = find(tree, 'Button');
  assert.equal(input.accessibilityLabel, 'auth.email');
  assert.equal(button.accessibilityLabel, 'auth.sendResetLink');
  assert.equal(button.accessibilityState.busy, false);
  const press = button.onPress;
  await Promise.all([input.onSubmitEditing(), press()]);
  assert.equal(calls, 1, 'only one request per double tap');
  assert.equal(alerts, 1);
  await press();
  assert.equal(calls, 2, 'retry after failure');
  console.log('Password reset double tap and retry passed');
})().catch(error => { console.error(error); process.exitCode = 1; });
