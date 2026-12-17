import { router } from 'expo-router';
import { useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, Text, View } from 'react-native';

import { Button, Chip, ErrorBanner, Input } from '@/components/ui';
import { colors, font, spacing } from '@/constants/theme';
import { api, errorMessage } from '@/lib/api';

const DEADLINES = [
  { label: 'Без дедлайну', days: null },
  { label: '1 день', days: 1 },
  { label: '3 дні', days: 3 },
  { label: 'Тиждень', days: 7 },
  { label: '2 тижні', days: 14 },
  { label: 'Місяць', days: 30 },
];

type Errors = Partial<Record<'title' | 'description' | 'price', string>>;

export default function NewTaskScreen() {
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [price, setPrice] = useState('');
  const [days, setDays] = useState<number | null>(7);
  const [errors, setErrors] = useState<Errors>({});
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const submit = async () => {
    const amount = Number(price.replace(',', '.'));
    const found: Errors = {};
    if (title.trim().length < 3) found.title = 'Мінімум 3 символи';
    if (!description.trim()) found.description = 'Опишіть, що потрібно зробити';
    if (!Number.isFinite(amount) || amount <= 0) found.price = 'Вкажіть суму більше нуля';
    setErrors(found);
    if (Object.keys(found).length) return;

    setSaving(true);
    setError(null);
    try {
      const deadline = days ? new Date(Date.now() + days * 86400000).toISOString() : null;
      const task = await api.createTask({ title: title.trim(), description: description.trim(), price: amount, deadline });
      router.replace({ pathname: '/task/[id]', params: { id: task.id } });
    } catch (e) {
      setError(errorMessage(e, 'Не вдалося створити задачу'));
    } finally {
      setSaving(false);
    }
  };

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView contentContainerStyle={styles.container} keyboardShouldPersistTaps="handled">
        {error && <ErrorBanner message={error} />}

        <Input label="Назва" placeholder="Напр. «Зверстати лендинг для кав’ярні»" value={title} onChangeText={setTitle} maxLength={200} error={errors.title} />
        <Input
          label="Опис"
          placeholder="Що саме потрібно, які вимоги, що буде результатом"
          value={description}
          onChangeText={setDescription}
          multiline
          maxLength={2000}
          error={errors.description}
        />
        <Input label="Бюджет, ₴" placeholder="1500" value={price} onChangeText={setPrice} keyboardType="decimal-pad" error={errors.price} />

        <Text style={styles.label}>Термін виконання</Text>
        <View style={styles.chips}>
          {DEADLINES.map((d) => (
            <Chip key={d.label} label={d.label} active={days === d.days} onPress={() => setDays(d.days)} />
          ))}
        </View>

        <Button title="Опублікувати задачу" icon="send" onPress={submit} loading={saving} style={{ marginTop: spacing.xl }} />
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: { padding: spacing.lg, paddingBottom: spacing.xxl },
  label: { fontSize: font.small, fontWeight: '600', color: colors.text, marginBottom: spacing.sm },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
});
