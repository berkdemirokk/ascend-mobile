import React from 'react';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { MaterialIcons } from '@react-native-vector-icons/material-icons/static';
import { useTranslation } from 'react-i18next';
import { LT, DISCIPLINE } from '../config/lightTheme';

const Tab = createBottomTabNavigator();
const icons = { Home: 'home', Paths: 'alt-route', Stats: 'bar-chart', Profile: 'person' };

// Bind screen components once, outside render. Changing language must preserve
// each tab's navigation state. The simulator substitutes only unvisited screens.
export function createMainTabs({ Home, Paths, Stats, Profile }) {
  return function MainTabs() {
    const { t } = useTranslation();
    const labels = {
      Home: t('nav.home'),
      Paths: t('nav.paths'),
      Stats: t('nav.stats'),
      Profile: t('nav.profile'),
    };
    return (
      <Tab.Navigator
        screenOptions={({ route }) => ({
          headerShown: false,
          title: labels[route.name],
          tabBarLabel: labels[route.name],
          tabBarAccessibilityLabel: labels[route.name],
          tabBarStyle: {
            backgroundColor: LT.surfaceContainerLowest,
            borderTopColor: DISCIPLINE.line,
          },
          tabBarActiveTintColor: LT.primary,
          tabBarInactiveTintColor: DISCIPLINE.muted,
          tabBarLabelStyle: { fontSize: 11, fontWeight: '600' },
          tabBarIcon: ({ focused, color }) => (
            <MaterialIcons
              name={focused && route.name === 'Home' ? 'home-filled' : icons[route.name]}
              size={24}
              color={color}
            />
          ),
        })}
      >
        <Tab.Screen name="Home" component={Home} />
        <Tab.Screen name="Paths" component={Paths} />
        <Tab.Screen name="Stats" component={Stats} />
        <Tab.Screen name="Profile" component={Profile} />
      </Tab.Navigator>
    );
  };
}
