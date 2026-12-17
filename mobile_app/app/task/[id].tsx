import { Ionicons } from '@expo/vector-icons';
import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useCallback, useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';

import { Avatar, Button, Card, ErrorBanner, Loading, Meta, SectionTitle, StatusBadge } from '@/components/ui';
import { colors, font, radius, spacing } from '@/constants/theme';
import { api, errorMessage } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { confirmAction } from '@/lib/confirm';
import { deadlineLabel, formatPrice, timeAgo } from '@/lib/format';
import type { TaskDetails, UserPublic } from '@/lib/types';
import { rememberUser } from '@/lib/useUsers';

type Action = 'take' | 'submit' | 'approve' | 'reject' | 'cancel';

export default function TaskScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { user } = useAuth();
  const [task, setTask] = useState<TaskDetails | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState<Action | 'chat' | null>(null);

  const load = useCallback(async () => {
    try {
      const data = await api.task(id);
      [data.employer, data.freelancer].forEach((u) => u && rememberUser(u));
      setTask(data);
      setError(null);
    } catch (e) {
      setError(errorMessage(e, 'Не вдалося завантажити задачу'));
    }
  }, [id]);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load]),
  );

  if (!user) return null;
  if (!task) return error ? <View style={{ padding: spacing.lg }}><ErrorBanner message={error} onRetry={load} /></View> : <Loading />;

  const isEmployer = task.employer_id === user.id;
  const isFreelancer = task.freelancer_id === user.id;
  const deadline = task.deadline ? deadlineLabel(task.deadline) : null;

  const run = async (action: Action) => {
    if (action === 'cancel' && !(await confirmAction('Скасувати задачу?', 'Виконавець отримає сповіщення.', 'Скасувати задачу')))
      return;
    setBusy(action);
    setError(null);
    try {
      await api.taskAction(task.id, action);
      await load();
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setBusy(null);
    }
  };

  const openChat = async (peer: UserPublic) => {
    setBusy('chat');
    setError(null);
    try {
      const room = await api.openRoom({ peer_id: peer.id, task_id: task.id, title: task.title });
      router.push({ pathname: '/chat/[id]', params: { id: room.id } });
    } catch (e) {
      setError(errorMessage(e, 'Не вдалося відкрити чат'));
    } finally {
      setBusy(null);
    }
  };

  // З ким говорити: замовнику — з виконавцем, усім іншим — із замовником
  const contact = isEmployer ? task.freelancer : task.employer;

  return (
    <ScrollView contentContainerStyle={styles.container}>
      <View style={styles.top}>
        <StatusBadge status={task.status} />
        <Text style={styles.posted}>{timeAgo(task.created_at)}</Text>
      </View>
      <Text style={styles.title}>{task.title}</Text>
      <Text style={styles.price}>{formatPrice(task.price)}</Text>
      {deadline && (
        <Meta icon="time-outline" text={`Дедлайн: ${deadline.text}`} color={deadline.overdue ? colors.danger : colors.textMuted} />
      )}

      {error && <View style={{ marginTop: spacing.md }}><ErrorBanner message={error} /></View>}

      <SectionTitle>Опис</SectionTitle>
      <Card>
        <Text style={styles.description}>{task.description}</Text>
      </Card>

      <SectionTitle>Учасники</SectionTitle>
      <Card style={{ gap: spacing.md }}>
        <Person role="Замовник" user={task.employer} isMe={isEmployer} />
        <View style={styles.divider} />
        {task.freelancer ? (
          <Person role="Виконавець" user={task.freelancer} isMe={isFreelancer} />
        ) : (
          <View style={styles.person}>
            <View style={styles.placeholder}>
              <Ionicons name="person-add-outline" size={20} color={colors.textFaint} />
            </View>
            <Text style={styles.noFreelancer}>Виконавця ще немає</Text>
          </View>
        )}
      </Card>

      <View style={styles.actions}>
        {task.status === 'open' && !isEmployer && (
          <Button title="Взяти в роботу" icon="hand-right-outline" loading={busy === 'take'} onPress={() => run('take')} />
        )}
        {task.status === 'in_progress' && isFreelancer && (
          <Button title="Здати роботу" icon="checkmark-done" loading={busy === 'submit'} onPress={() => run('submit')} />
        )}
        {task.status === 'review' && isFreelancer && (
          <Hint text="Роботу здано — чекаємо, поки замовник перевірить." />
        )}
        {task.status === 'review' && isEmployer && (
          <>
            <Button title="Прийняти роботу" icon="checkmark-circle" loading={busy === 'approve'} onPress={() => run('approve')} />
            <Button title="Повернути на доопрацювання" icon="arrow-undo" variant="secondary" loading={busy === 'reject'} onPress={() => run('reject')} />
          </>
        )}
        {task.status === 'completed' && <Hint text="Задачу виконано 🎉" />}

        {contact && (
          <Button
            title={isEmployer ? 'Написати виконавцю' : 'Написати замовнику'}
            icon="chatbubble-ellipses-outline"
            variant="secondary"
            loading={busy === 'chat'}
            onPress={() => openChat(contact)}
          />
        )}
        {isEmployer && (task.status === 'open' || task.status === 'in_progress') && (
          <Button title="Скасувати задачу" icon="close-circle-outline" variant="danger" loading={busy === 'cancel'} onPress={() => run('cancel')} />
        )}
      </View>
    </ScrollView>
  );
}

function Person({ role, user, isMe }: { role: string; user: UserPublic | null; isMe: boolean }) {
  return (
    <View style={styles.person}>
      <Avatar name={user?.username} url={user?.avatar_url} size={44} />
      <View style={{ flex: 1 }}>
        <Text style={styles.role}>{role}</Text>
        <Text style={styles.personName}>
          {user?.username ?? 'невідомо'}
          {isMe && <Text style={styles.me}> · ви</Text>}
        </Text>
        {user?.bio && (
          <Text style={styles.bio} numberOfLines={2}>
            {user.bio}
          </Text>
        )}
      </View>
    </View>
  );
}

function Hint({ text }: { text: string }) {
  return (
    <View style={styles.hint}>
      <Text style={styles.hintText}>{text}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { padding: spacing.lg, paddingBottom: spacing.xxl },
  top: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  posted: { fontSize: font.small, color: colors.textFaint },
  title: { fontSize: font.title, fontWeight: '800', color: colors.text, marginTop: spacing.md },
  price: { fontSize: 28, fontWeight: '800', color: colors.primary, marginVertical: spacing.sm },
  description: { fontSize: font.body, color: colors.text, lineHeight: 22 },
  person: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  role: { fontSize: font.tiny, color: colors.textMuted, textTransform: 'uppercase', fontWeight: '700', letterSpacing: 0.3 },
  personName: { fontSize: 16, fontWeight: '700', color: colors.text },
  me: { fontWeight: '400', color: colors.textMuted },
  bio: { fontSize: font.small, color: colors.textMuted, marginTop: 2 },
  divider: { height: 1, backgroundColor: colors.border },
  placeholder: {
    width: 44,
    height: 44,
    borderRadius: 22,
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: colors.textFaint,
    alignItems: 'center',
    justifyContent: 'center',
  },
  noFreelancer: { fontSize: font.body, color: colors.textMuted },
  actions: { gap: spacing.md, marginTop: spacing.xl },
  hint: { backgroundColor: colors.primarySoft, borderRadius: radius.md, padding: spacing.md },
  hintText: { color: colors.primaryDark, fontSize: font.body, textAlign: 'center', fontWeight: '500' },
});
