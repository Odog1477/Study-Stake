import { Feather } from '@expo/vector-icons';
import { Tabs } from 'expo-router/js-tabs';
import type { ComponentProps } from 'react';

import { color, font } from '@/theme/tokens';

const icon =
  (name: ComponentProps<typeof Feather>['name']) =>
  ({ color: c }: { color: unknown }) => <Feather name={name} size={21} color={c as string} />;

export default function TabsLayout() {
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        sceneStyle: { backgroundColor: color.bg },
        tabBarActiveTintColor: color.accent,
        tabBarInactiveTintColor: color.textMuted,
        tabBarLabelStyle: { fontFamily: font.medium, fontSize: 11, marginTop: 2 },
        tabBarStyle: {
          backgroundColor: color.surface,
          borderTopColor: color.border,
          borderTopWidth: 1,
          paddingTop: 6,
        },
      }}>
      <Tabs.Screen name="index" options={{ title: 'Focus', tabBarIcon: icon('target') }} />
      <Tabs.Screen name="room" options={{ title: 'Room', tabBarIcon: icon('home') }} />
      <Tabs.Screen name="progress" options={{ title: 'Progress', tabBarIcon: icon('bar-chart-2') }} />
      <Tabs.Screen name="profile" options={{ title: 'Profile', tabBarIcon: icon('user') }} />
    </Tabs>
  );
}
