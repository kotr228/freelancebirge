import { Ionicons } from '@expo/vector-icons';
import { Tabs } from 'expo-router';
import type { ComponentProps } from 'react';
import { Platform } from 'react-native';

import { colors } from '@/constants/theme';

type IconName = ComponentProps<typeof Ionicons>['name'];

const icon =
  (name: IconName) =>
  ({ color, size }: { color: string; size: number }) => <Ionicons name={name} size={size} color={color} />;

export default function TabLayout() {
  return (
    <Tabs
      screenOptions={{
        tabBarActiveTintColor: colors.primary,
        tabBarInactiveTintColor: colors.textFaint,
        headerTitleStyle: { fontWeight: '700' },
        headerShadowVisible: false,
        headerStyle: { backgroundColor: colors.card },
        // Явна висота: у браузері без неї підписи вкладок обрізаються знизу
        tabBarStyle: { borderTopColor: colors.border, ...(Platform.OS === 'web' && { height: 68, paddingTop: 6, paddingBottom: 10 }) },
        tabBarLabelStyle: { fontSize: 11, lineHeight: 16, fontWeight: '600' },
      }}
    >
      <Tabs.Screen name="feed" options={{ title: 'Біржа', tabBarIcon: icon('search') }} />
      <Tabs.Screen name="tasks" options={{ title: 'Мої задачі', tabBarIcon: icon('briefcase-outline') }} />
      <Tabs.Screen name="chats" options={{ title: 'Чати', tabBarIcon: icon('chatbubbles-outline') }} />
      <Tabs.Screen name="profile" options={{ title: 'Профіль', tabBarIcon: icon('person-circle-outline') }} />
    </Tabs>
  );
}
