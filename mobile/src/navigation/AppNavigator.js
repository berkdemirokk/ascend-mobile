import React from 'react';
import { View, ActivityIndicator, Linking } from 'react-native';
import { createMainTabs } from './MainTabs';
import {
  NavigationContainer,
  createNavigationContainerRef,
} from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';

// Top-level navigation ref — used by services (e.g., notifications.js)
// that need to navigate from outside the React tree (background push
// taps, deep links). Exposed via `navigateFromAnywhere` below.
export const navigationRef = createNavigationContainerRef();

/**
 * Navigate from non-React code (e.g., a notification action handler).
 * No-ops if the navigator isn't ready yet (e.g., user tapped the
 * notification before the app finished cold-booting); the caller is
 * responsible for retrying or queueing if that case matters.
 */
export const navigateFromAnywhere = (name, params) => {
  if (navigationRef.isReady()) {
    try {
      navigationRef.navigate(name, params);
      return true;
    } catch (e) {
      console.warn('[navigation] navigateFromAnywhere failed:', e?.message);
      return false;
    }
  }
  return false;
};

import { useApp } from '../contexts/AppContext';
import { useAuth } from '../contexts/AuthContext';
import { setLastDeepLinkUrl } from '../services/deepLinks';
import { resolveInitialUrl } from './initialUrl';

import OnboardingScreen from '../screens/OnboardingScreen';
import HomeScreen from '../screens/HomeScreen';
import ProfileScreen from '../screens/ProfileScreen';
import SettingsScreen from '../screens/SettingsScreen';
import PaywallScreen from '../screens/PaywallScreen';
import LessonScreen from '../screens/LessonScreen';
import PathScreen from '../screens/PathScreen';
import ReflectionsScreen from '../screens/ReflectionsScreen';
import InsightsScreen from '../screens/InsightsScreen';
import LessonSearchScreen from '../screens/LessonSearchScreen';
import AssessmentScreen from '../screens/AssessmentScreen';
import ProgressReportScreen from '../screens/ProgressReportScreen';
import DailyDeckScreen from '../screens/DailyDeckScreen';
import WelcomeScreen from '../screens/auth/WelcomeScreen';
import LoginScreen from '../screens/auth/LoginScreen';
import SignupScreen from '../screens/auth/SignupScreen';
import ForgotPasswordScreen from '../screens/auth/ForgotPasswordScreen';
import ResetPasswordScreen from '../screens/auth/ResetPasswordScreen';

import { LT } from '../config/lightTheme';

const Stack = createNativeStackNavigator();

const linking = {
  prefixes: ['ascend://'],
  async getInitialURL() {
    const url = await resolveInitialUrl(() => Linking.getInitialURL());
    setLastDeepLinkUrl(url);
    return url;
  },
  subscribe(listener) {
    const sub = Linking.addEventListener('url', ({ url }) => {
      setLastDeepLinkUrl(url);
      listener(url);
    });
    return () => sub.remove();
  },
  config: {
    screens: {
      ResetPassword: 'reset-password',
    },
  },
};

const MainTabs = createMainTabs({
  Home: HomeScreen,
  Paths: PathScreen,
  Stats: InsightsScreen,
  Profile: ProfileScreen,
});

function AuthLoading() {
  return (
    <View
      style={{
        flex: 1,
        backgroundColor: LT.background,
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      <ActivityIndicator color={LT.primaryContainer} size="large" />
    </View>
  );
}

export default function AppNavigator() {
  const { onboarded, _loaded: appLoaded } = useApp();
  const { isAuthenticated, guestMode, loading: authLoading } = useAuth();

  if (authLoading || !appLoaded) {
    return <AuthLoading />;
  }

  const needsAuth = !isAuthenticated && !guestMode;

  return (
    <NavigationContainer
      ref={navigationRef}
      linking={linking}
      fallback={<AuthLoading />}
    >
      <Stack.Navigator
        screenOptions={{
          headerShown: false,
          contentStyle: { backgroundColor: LT.background },
          animation: 'slide_from_right',
          animationDuration: 250,
        }}
      >
        {needsAuth ? (
          <>
            <Stack.Screen
              name="Welcome"
              component={WelcomeScreen}
              options={{ animation: 'fade' }}
            />
            <Stack.Screen name="Login" component={LoginScreen} />
            <Stack.Screen name="Signup" component={SignupScreen} />
            <Stack.Screen
              name="ForgotPassword"
              component={ForgotPasswordScreen}
            />
          </>
        ) : !onboarded ? (
          <Stack.Screen
            name="Onboarding"
            component={OnboardingScreen}
            options={{ animation: 'fade' }}
          />
        ) : (
          <Stack.Screen
            name="MainTabs"
            component={MainTabs}
            options={{ animation: 'fade' }}
          />
        )}
        <Stack.Screen
          name="ResetPassword"
          component={ResetPasswordScreen}
          options={{
            presentation: 'modal',
            animation: 'slide_from_bottom',
          }}
        />
        <Stack.Screen
          name="Paywall"
          component={PaywallScreen}
          options={({ route }) => ({
            presentation: 'modal',
            animation: 'slide_from_bottom',
            gestureEnabled: !route?.params?.afterClose?.name,
          })}
        />
        <Stack.Screen
          name="Lesson"
          component={LessonScreen}
          options={{
            presentation: 'modal',
            animation: 'slide_from_bottom',
          }}
        />
        <Stack.Screen
          name="Settings"
          component={SettingsScreen}
          options={{
            presentation: 'modal',
            animation: 'slide_from_bottom',
          }}
        />
        <Stack.Screen
          name="Reflections"
          component={ReflectionsScreen}
          options={{
            presentation: 'modal',
            animation: 'slide_from_bottom',
          }}
        />
        <Stack.Screen
          name="LessonSearch"
          component={LessonSearchScreen}
          options={{
            presentation: 'modal',
            animation: 'slide_from_bottom',
          }}
        />
        <Stack.Screen
          name="Assessment"
          component={AssessmentScreen}
          options={{
            presentation: 'modal',
            animation: 'slide_from_bottom',
          }}
        />
        <Stack.Screen
          name="ProgressReport"
          component={ProgressReportScreen}
          options={{
            presentation: 'modal',
            animation: 'slide_from_bottom',
          }}
        />
        <Stack.Screen
          name="DailyDeck"
          component={DailyDeckScreen}
          options={{
            presentation: 'fullScreenModal',
            animation: 'slide_from_bottom',
          }}
        />
      </Stack.Navigator>
    </NavigationContainer>
  );
}
