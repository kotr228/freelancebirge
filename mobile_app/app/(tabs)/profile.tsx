import { Ionicons } from '@expo/vector-icons';
import * as ImagePicker from 'expo-image-picker';
import { useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { Avatar, Button, Card, ErrorBanner, Input, SectionTitle } from '@/components/ui';
import { colors, font, radius, spacing } from '@/constants/theme';
import { api, errorMessage } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { confirmAction } from '@/lib/confirm';
import { formatDate, timeAgo } from '@/lib/format';
import type { AppNotification, Task, UserMe } from '@/lib/types';

const NOTIFY_ICON = { chat: 'chatbubble-ellipses', task: 'briefcase', system: 'information-circle' } as const;

export default function ProfileScreen() {
  const { user } = useAuth();
  // Після виходу екран ще мить живий до редиректу — нічого не малюємо
  return user ? <Profile user={user} /> : null;
}

function Profile({ user }: { user: UserMe }) {
  const { signOut, setUser } = useAuth();

  const [editing, setEditing] = useState(false);
  const [form, setForm] = useState({ username: user.username, email: user.email, bio: user.bio ?? '' });
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [tasks, setTasks] = useState<Task[]>([]);
  const [notifications, setNotifications] = useState<AppNotification[]>([]);

  useFocusEffect(
    useCallback(() => {
      api.myTasks('all').then(setTasks).catch(() => {});
      api.notifications().then(setNotifications).catch(() => {});
    }, []),
  );

  const posted = tasks.filter((t) => t.employer_id === user.id).length;
  const working = tasks.filter((t) => t.freelancer_id === user.id && ['in_progress', 'review'].includes(t.status)).length;
  const done = tasks.filter((t) => t.freelancer_id === user.id && t.status === 'completed').length;

  const startEdit = () => {
    setForm({ username: user.username, email: user.email, bio: user.bio ?? '' });
    setError(null);
    setEditing(true);
  };

  const save = async () => {
    setSaving(true);
    setError(null);
    try {
      setUser(await api.updateMe({ username: form.username.trim(), email: form.email.trim(), bio: form.bio.trim() }));
      setEditing(false);
    } catch (e) {
      setError(errorMessage(e, 'Не вдалося зберегти'));
    } finally {
      setSaving(false);
    }
  };

  const changeAvatar = async () => {
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      allowsEditing: true,
      aspect: [1, 1],
      quality: 0.8,
    });
    if (result.canceled) return;

    setUploading(true);
    setError(null);
    try {
      const file = await api.uploadImage(result.assets[0]);
      setUser(await api.updateMe({ avatar_url: file.url }));
    } catch (e) {
      setError(errorMessage(e, 'Не вдалося завантажити фото'));
    } finally {
      setUploading(false);
    }
  };

  const logout = async () => {
    if (await confirmAction('Вийти з акаунта?', 'Щоб повернутися, доведеться увійти знову.', 'Вийти')) signOut();
  };

  return (
    <ScrollView contentContainerStyle={styles.container}>
      <View style={styles.header}>
        <Pressable onPress={changeAvatar} disabled={uploading}>
          <Avatar name={user.username} url={user.avatar_url} size={88} />
          <View style={styles.cameraBadge}>
            {uploading ? <ActivityIndicator size="small" color="#fff" /> : <Ionicons name="camera" size={16} color="#fff" />}
          </View>
        </Pressable>
        <Text style={styles.name}>{user.username}</Text>
        <Text style={styles.since}>На біржі з {formatDate(user.created_at)}</Text>
      </View>

      <View style={styles.stats}>
        <Stat value={posted} label="Створено" />
        <Stat value={working} label="В роботі" />
        <Stat value={done} label="Виконано" />
      </View>

      {error && <ErrorBanner message={error} />}

      <SectionTitle>Про мене</SectionTitle>
      <Card>
        {editing ? (
          <>
            <Input label="Логін" value={form.username} onChangeText={(v) => setForm({ ...form, username: v })} autoCapitalize="none" />
            <Input label="Email" value={form.email} onChangeText={(v) => setForm({ ...form, email: v })} autoCapitalize="none" keyboardType="email-address" />
            <Input
              label="Коротко про себе"
              value={form.bio}
              onChangeText={(v) => setForm({ ...form, bio: v })}
              multiline
              maxLength={500}
              placeholder="Чим займаєтесь, які навички маєте"
            />
            <View style={styles.row}>
              <Button title="Скасувати" variant="secondary" onPress={() => setEditing(false)} style={{ flex: 1 }} />
              <Button title="Зберегти" onPress={save} loading={saving} style={{ flex: 1 }} />
            </View>
          </>
        ) : (
          <>
            <InfoRow icon="mail-outline" text={user.email} />
            <InfoRow icon="document-text-outline" text={user.bio || 'Розкажіть про себе — це допоможе замовникам'} muted={!user.bio} />
            <Button title="Редагувати профіль" icon="create-outline" variant="secondary" onPress={startEdit} style={{ marginTop: spacing.md }} />
          </>
        )}
      </Card>

      <SectionTitle>Сповіщення</SectionTitle>
      <Card style={{ paddingVertical: spacing.sm }}>
        {notifications.length === 0 ? (
          <Text style={styles.emptyNote}>Тут з’являться події по ваших задачах і чатах</Text>
        ) : (
          notifications.slice(0, 10).map((n, i) => (
            <View key={n.id} style={[styles.notification, i > 0 && styles.notificationBorder]}>
              <Ionicons name={NOTIFY_ICON[n.type]} size={20} color={colors.primary} />
              <View style={{ flex: 1 }}>
                <Text style={styles.notificationTitle}>{n.title}</Text>
                <Text style={styles.notificationText} numberOfLines={2}>
                  {n.message}
                </Text>
              </View>
              <Text style={styles.notificationTime}>{timeAgo(n.created_at)}</Text>
            </View>
          ))
        )}
      </Card>

      <Button title="Вийти з акаунта" icon="log-out-outline" variant="danger" onPress={logout} style={{ marginTop: spacing.xl }} />
    </ScrollView>
  );
}

function Stat({ value, label }: { value: number; label: string }) {
  return (
    <View style={styles.stat}>
      <Text style={styles.statValue}>{value}</Text>
      <Text style={styles.statLabel}>{label}</Text>
    </View>
  );
}

function InfoRow({ icon, text, muted }: { icon: 'mail-outline' | 'document-text-outline'; text: string; muted?: boolean }) {
  return (
    <View style={styles.infoRow}>
      <Ionicons name={icon} size={18} color={colors.textMuted} />
      <Text style={[styles.infoText, muted && { color: colors.textFaint, fontStyle: 'italic' }]}>{text}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { padding: spacing.lg, paddingBottom: spacing.xxl },
  header: { alignItems: 'center', marginTop: spacing.sm, marginBottom: spacing.lg },
  cameraBadge: {
    position: 'absolute',
    right: 0,
    bottom: 0,
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: colors.background,
  },
  name: { fontSize: font.title, fontWeight: '800', color: colors.text, marginTop: spacing.md },
  since: { fontSize: font.small, color: colors.textMuted, marginTop: 2 },
  stats: {
    flexDirection: 'row',
    backgroundColor: colors.card,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    paddingVertical: spacing.md,
    marginBottom: spacing.sm,
  },
  stat: { flex: 1, alignItems: 'center' },
  statValue: { fontSize: 22, fontWeight: '800', color: colors.text },
  statLabel: { fontSize: font.small, color: colors.textMuted },
  row: { flexDirection: 'row', gap: spacing.md },
  infoRow: { flexDirection: 'row', gap: spacing.sm, alignItems: 'flex-start', paddingVertical: 6 },
  infoText: { flex: 1, fontSize: font.body, color: colors.text, lineHeight: 21 },
  emptyNote: { fontSize: font.body, color: colors.textFaint, textAlign: 'center', paddingVertical: spacing.md },
  notification: { flexDirection: 'row', gap: spacing.md, paddingVertical: spacing.md, alignItems: 'flex-start' },
  notificationBorder: { borderTopWidth: 1, borderTopColor: colors.border },
  notificationTitle: { fontSize: font.body, fontWeight: '600', color: colors.text },
  notificationText: { fontSize: font.small, color: colors.textMuted, marginTop: 2 },
  notificationTime: { fontSize: font.tiny, color: colors.textFaint },
});
