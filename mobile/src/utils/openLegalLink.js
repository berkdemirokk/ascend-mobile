import { Alert, Linking } from 'react-native';

export async function openLegalLink(url, t) {
  try {
    await Linking.openURL(url);
  } catch {
    Alert.alert(t('common.error'), t('common.linkUnavailable') + '\n' + url);
  }
}
