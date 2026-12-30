"""Prepare a disposable simulator-only checkout. Never run on an app release branch."""
import json, pathlib, subprocess, sys
ROOT = pathlib.Path(sys.argv[1]).resolve()
SOURCE = '70d6f522137e7f5d55e7d2603e1eccc2742587d6'
assert subprocess.check_output(['git','-C',str(ROOT),'rev-parse','HEAD'], text=True).strip() == SOURCE
mobile = ROOT/'mobile'
def write(p, data):
    (mobile/p).write_text(data+'\n')
app = json.loads((mobile/'app.json').read_text())
app['expo']['name'] = 'Ascend QA'
app['expo'].pop('scheme', None)  # no OS URL navigation in QA
app['expo']['updates'] = {'enabled': False, 'checkAutomatically':'NEVER'}
app['expo']['ios']['bundleIdentifier'] = 'com.ascend.growth.qa'
app['expo']['extra'] = {'supabase': {'url':'https://REPLACE_ME.supabase.co','anonKey':'REPLACE_ME'}}
app['expo']['plugins'] = [p for p in app['expo']['plugins'] if (p[0] if isinstance(p,list) else p) not in ('react-native-google-mobile-ads','expo-notifications','expo-tracking-transparency','expo-apple-authentication')]
app['expo']['ios'].pop('usesAppleSignIn', None)
app['expo']['ios']['infoPlist'].pop('SKAdNetworkItems',None)
write('app.json', json.dumps(app,indent=2))
package = json.loads((mobile/'package.json').read_text())
package.setdefault('expo',{}).setdefault('autolinking',{})['exclude'] = ['react-native-google-mobile-ads','react-native-purchases','expo-notifications','expo-tracking-transparency','expo-apple-authentication']
write('package.json',json.dumps(package,indent=2))
write('src/contexts/AuthContext.js', 'export const useAuth = () => ({ user: null, loading: false });')
write('src/contexts/AppContext.js', """import React from 'react';
export const FixtureContext = React.createContext({});
export const useApp = () => React.useContext(FixtureContext);
""")
write('src/services/ads.js', """
export const requestTrackingPermissionIfNeeded = async () => false;
export const initAds = async () => false;
export const loadInterstitial = async () => false;
export const loadRewarded = async () => false;
export const showRewarded = async () => false;
export const showInterstitial = async () => false;
export const isAdsReady = () => false;
export const isRewardedReady = () => false;
export const shouldShowAd = () => false;
export const getAdDiagnostics = () => [];
""")
write('src/components/BannerAdBox.js', 'export default function BannerAdBox() { return null; }')
write('src/services/analytics.js', 'export const track = () => {}; export const logError = () => {};')
write('src/services/notifications.js', 'export const cancelFirstWeekHooks = async () => {};')
write('src/services/review.js', 'export const requestReviewIfAppropriate = async () => false;')
write('src/services/tts.js', 'export const speak = async () => false; export const stop = async () => {};')
write('src/services/streakShare.js', 'export const captureAndShare = async () => false;')
write('src/services/supabase.js', 'export const SUPABASE_CONFIGURED = false; export const supabase = null;')
write('src/services/purchases.js', 'throw new Error("QA fixture: StoreKit must not be imported");')
write('src/services/voiceRecording.js', 'export const startRecording = async () => false; export const stopRecording = async () => null; export const cancelRecording = async () => {}; export const playRecording = async () => null;')
# Preserve exact product JSX and translations. Only replace entry/provider and external service boundaries.
write('index.js', (pathlib.Path(__file__).parent/'FixtureEntry.js').read_text())
assert subprocess.check_output(['git','-C',str(ROOT),'diff','--','mobile/src/screens','mobile/src/navigation','mobile/src/hooks/useLocalPersistence.js','mobile/src/contexts/appReducer.js','mobile/src/components/lesson','mobile/src/config/lightTheme.js','mobile/src/i18n'],text=True) == ''
print('QA fixture installed; product screen sources unchanged; production network services disabled.')
