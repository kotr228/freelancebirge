import { router } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { colors, font, radius, spacing } from '@/constants/theme';
import { deadlineLabel, formatPrice, timeAgo } from '@/lib/format';
import type { Task, UserPublic } from '@/lib/types';
import { Avatar, Meta, StatusBadge } from './ui';

export function TaskCard({ task, author, showStatus }: { task: Task; author?: UserPublic; showStatus?: boolean }) {
  const deadline = task.deadline ? deadlineLabel(task.deadline) : null;

  return (
    <Pressable
      onPress={() => router.push({ pathname: '/task/[id]', params: { id: task.id } })}
      style={({ pressed }) => [styles.card, pressed && { opacity: 0.9 }]}
    >
      <View style={styles.header}>
        <Text style={styles.title} numberOfLines={2}>
          {task.title}
        </Text>
        <Text style={styles.price}>{formatPrice(task.price)}</Text>
      </View>

      <Text style={styles.description} numberOfLines={2}>
        {task.description}
      </Text>

      <View style={styles.footer}>
        {showStatus ? (
          <StatusBadge status={task.status} />
        ) : author ? (
          <View style={styles.author}>
            <Avatar name={author.username} url={author.avatar_url} size={22} />
            <Text style={styles.authorName} numberOfLines={1}>
              {author.username}
            </Text>
          </View>
        ) : (
          <View />
        )}
        <View style={styles.metas}>
          {deadline && (
            <Meta icon="time-outline" text={deadline.text} color={deadline.overdue ? colors.danger : colors.textMuted} />
          )}
          {!deadline && <Meta icon="calendar-outline" text={timeAgo(task.created_at)} />}
        </View>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.card,
    borderRadius: radius.lg,
    padding: spacing.lg,
    borderWidth: 1,
    borderColor: colors.border,
    gap: spacing.sm,
  },
  header: { flexDirection: 'row', justifyContent: 'space-between', gap: spacing.md },
  title: { flex: 1, fontSize: 16, fontWeight: '700', color: colors.text },
  price: { fontSize: 16, fontWeight: '800', color: colors.primary },
  description: { fontSize: font.body, color: colors.textMuted, lineHeight: 21 },
  footer: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 4, gap: spacing.sm },
  author: { flexDirection: 'row', alignItems: 'center', gap: 6, flexShrink: 1 },
  authorName: { fontSize: font.small, color: colors.text, fontWeight: '500' },
  metas: { flexShrink: 1, alignItems: 'flex-end' },
});
