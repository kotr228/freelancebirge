import { useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, Text } from 'react-native';

import { Button, ErrorBanner, Input } from '@/components/ui';
import { colors, font, spacing } from '@/constants/theme';
import { errorMessage } from '@/lib/api';
import { useAuth } from '@/lib/auth';

type Errors = Partial<Record<'username' | 'email' | 'password' | 'confirm', string>>;

function validate(username: string, email: string, password: string, confirm: string): Errors {
  const errors: Errors = {};
  if (!/^[A-Za-z0-9_.]{3,50}$/.test(username)) errors.username = 'Від 3 символів: латиниця, цифри, _ або .';
  if (!/^\S+@\S+\.\S+$/.test(email)) errors.email = 'Некоректний email';
  if (password.length < 8) errors.password = 'Мінімум 8 символів';
  if (confirm !== password) errors.confirm = 'Паролі не збігаються';
  return errors;
}

export default function RegisterScreen() {
  const { signUp } = useAuth();
  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [errors, setErrors] = useState<Errors>({});
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const submit = async () => {
    const found = validate(username.trim(), email.trim(), password, confirm);
    setErrors(found);
    if (Object.keys(found).length) return;

    setLoading(true);
    setError(null);
    try {
      await signUp(username.trim(), email.trim(), password);
    } catch (e) {
      setError(errorMessage(e, 'Не вдалося зареєструватися'));
    } finally {
      setLoading(false);
    }
  };

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView contentContainerStyle={styles.container} keyboardShouldPersistTaps="handled">
        <Text style={styles.lead}>Один акаунт — і щоб замовляти роботу, і щоб її виконувати.</Text>

        {error && <ErrorBanner message={error} />}

        <Input label="Логін" value={username} onChangeText={setUsername} autoCapitalize="none" autoCorrect={false} error={errors.username} />
        <Input label="Email" value={email} onChangeText={setEmail} autoCapitalize="none" keyboardType="email-address" error={errors.email} />
        <Input label="Пароль" value={password} onChangeText={setPassword} secureTextEntry error={errors.password} />
        <Input label="Повторіть пароль" value={confirm} onChangeText={setConfirm} secureTextEntry error={errors.confirm} onSubmitEditing={submit} />

        <Button title="Створити акаунт" onPress={submit} loading={loading} style={{ marginTop: spacing.sm }} />
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: { padding: spacing.xl },
  lead: { fontSize: font.body, color: colors.textMuted, marginBottom: spacing.xl },
});
