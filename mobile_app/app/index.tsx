import { Ionicons } from '@expo/vector-icons';
import { Link } from 'expo-router';
import { useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Button, Chip, ErrorBanner, Input } from '@/components/ui';
import { colors, font, radius, spacing } from '@/constants/theme';
import { errorMessage } from '@/lib/api';
import { useAuth } from '@/lib/auth';

// Демо-акаунти створює scripts/seed.py
const DEMO = [
  { label: 'Замовник', username: 'olena_shop', password: 'demo12345' },
  { label: 'Фрілансер', username: 'max_dev', password: 'demo12345' },
];

export default function LoginScreen() {
  const { signIn } = useAuth();
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const submit = async () => {
    if (!username.trim() || !password) {
      setError('Введіть логін і пароль');
      return;
    }
    setLoading(true);
    setError(null);
    try {
      await signIn(username.trim(), password);
    } catch (e) {
      setError(errorMessage(e, 'Не вдалося увійти'));
    } finally {
      setLoading(false);
    }
  };

  return (
    <SafeAreaView style={styles.safe}>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView contentContainerStyle={styles.container} keyboardShouldPersistTaps="handled">
          <View style={styles.logo}>
            <Ionicons name="briefcase" size={32} color="#fff" />
          </View>
          <Text style={styles.title}>Freelance Birge</Text>
          <Text style={styles.subtitle}>Біржа задач для замовників і фрілансерів</Text>

          {error && <ErrorBanner message={error} />}

          <Input
            label="Логін"
            placeholder="username"
            value={username}
            onChangeText={setUsername}
            autoCapitalize="none"
            autoCorrect={false}
          />
          <Input
            label="Пароль"
            placeholder="••••••••"
            value={password}
            onChangeText={setPassword}
            secureTextEntry
            onSubmitEditing={submit}
          />
          <Button title="Увійти" onPress={submit} loading={loading} style={{ marginTop: spacing.sm }} />

          <View style={styles.registerRow}>
            <Text style={styles.muted}>Немає акаунта? </Text>
            <Link href="/register" style={styles.link}>
              Зареєструватися
            </Link>
          </View>

          <View style={styles.demo}>
            <Text style={styles.demoTitle}>Демо-доступ</Text>
            <View style={styles.demoRow}>
              {DEMO.map((d) => (
                <Chip
                  key={d.username}
                  label={d.label}
                  active={username === d.username}
                  onPress={() => {
                    setUsername(d.username);
                    setPassword(d.password);
                    setError(null);
                  }}
                />
              ))}
            </View>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  container: { flexGrow: 1, justifyContent: 'center', padding: spacing.xl },
  logo: {
    width: 64,
    height: 64,
    borderRadius: radius.lg,
    backgroundColor: colors.primary,
    alignSelf: 'center',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: spacing.lg,
  },
  title: { fontSize: 28, fontWeight: '800', textAlign: 'center', color: colors.text },
  subtitle: { fontSize: font.body, textAlign: 'center', color: colors.textMuted, marginTop: 6, marginBottom: spacing.xl },
  registerRow: { flexDirection: 'row', justifyContent: 'center', marginTop: spacing.lg },
  muted: { color: colors.textMuted, fontSize: font.body },
  link: { color: colors.primary, fontWeight: '600', fontSize: font.body },
  demo: {
    marginTop: spacing.xl,
    padding: spacing.lg,
    borderRadius: radius.lg,
    backgroundColor: colors.primarySoft,
    alignItems: 'center',
    gap: spacing.sm,
  },
  demoTitle: { fontSize: font.small, color: colors.primaryDark, fontWeight: '600' },
  demoRow: { flexDirection: 'row', gap: spacing.sm },
});
