import { DefaultTheme, ThemeProvider } from '@react-navigation/native';
import { Stack, router, useSegments } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { Platform, StyleSheet, View } from 'react-native';
import 'react-native-reanimated';

import { Loading } from '@/components/ui';
import { colors } from '@/constants/theme';
import { AuthProvider, useAuth } from '@/lib/auth';

const theme = {
  ...DefaultTheme,
  colors: { ...DefaultTheme.colors, primary: colors.primary, background: colors.background, card: colors.card },
};

const PUBLIC_ROUTES = ['register'];

// Браузер малює власну чорну рамку фокусу — у нас фокус і так видно по полю
if (Platform.OS === 'web' && typeof document !== 'undefined') {
  const style = document.createElement('style');
  style.textContent = 'input, textarea { outline: none; }';
  document.head.appendChild(style);
}

/** Неавторизованого — на вхід, авторизованого — геть з екранів входу. */
function AuthGate() {
  const { user, loading } = useAuth();
  const segments = useSegments();

  useEffect(() => {
    if (loading) return;
    const first = segments[0] as string | undefined;
    const onAuthScreen = first === undefined || first === 'index' || PUBLIC_ROUTES.includes(first);
    if (!user && !onAuthScreen) router.replace('/');
    if (user && onAuthScreen) router.replace('/feed');
  }, [user, loading, segments]);

  if (loading) return <Loading />;

  return (
    <Stack
      screenOptions={{
        headerTintColor: colors.text,
        headerTitleStyle: { fontWeight: '700' },
        headerShadowVisible: false,
        headerStyle: { backgroundColor: colors.card },
        contentStyle: { backgroundColor: colors.background },
        headerBackTitle: 'Назад',
      }}
    >
      <Stack.Screen name="index" options={{ headerShown: false }} />
      <Stack.Screen name="register" options={{ title: 'Реєстрація' }} />
      <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
      <Stack.Screen name="task/new" options={{ title: 'Нова задача' }} />
      <Stack.Screen name="task/[id]" options={{ title: 'Задача' }} />
      <Stack.Screen name="chat/[id]" options={{ title: 'Чат' }} />
    </Stack>
  );
}

export default function RootLayout() {
  return (
    <ThemeProvider value={theme}>
      <AuthProvider>
        {/* У браузері показуємо застосунок колонкою завширшки з телефон */}
        <View style={styles.page}>
          <View style={styles.app}>
            <AuthGate />
          </View>
        </View>
        <StatusBar style="dark" />
      </AuthProvider>
    </ThemeProvider>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: Platform.OS === 'web' ? '#E8EAF2' : colors.background },
  app: {
    flex: 1,
    width: '100%',
    maxWidth: Platform.OS === 'web' ? 480 : undefined,
    alignSelf: 'center',
    backgroundColor: colors.background,
    overflow: 'hidden',
  },
});
