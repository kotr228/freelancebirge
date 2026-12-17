import { router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { FlatList, Pressable, RefreshControl, StyleSheet, Text, View } from 'react-native';

import { Avatar, EmptyState, ErrorBanner, Loading } from '@/components/ui';
import { colors, font, spacing } from '@/constants/theme';
import { api, errorMessage } from '@/lib/api';
import { shortStamp } from '@/lib/format';
import type { Room } from '@/lib/types';
import { useUsers } from '@/lib/useUsers';

export default function ChatsScreen() {
  const [rooms, setRooms] = useState<Room[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const peers = useUsers(rooms.map((r) => r.peer_id));

  const load = useCallback(async () => {
    try {
      setRooms(await api.rooms());
      setError(null);
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load]),
  );

  if (loading) return <Loading />;

  return (
    <FlatList
      style={styles.list}
      data={rooms}
      keyExtractor={(r) => r.id}
      contentContainerStyle={{ flexGrow: 1 }}
      ListHeaderComponent={error ? <View style={{ padding: spacing.lg }}><ErrorBanner message={error} onRetry={load} /></View> : null}
      ItemSeparatorComponent={() => <View style={styles.separator} />}
      renderItem={({ item }) => {
        const peer = peers[item.peer_id];
        const stamp = item.last_message_at ?? item.created_at;
        return (
          <Pressable
            style={({ pressed }) => [styles.row, pressed && { backgroundColor: colors.neutralSoft }]}
            onPress={() => router.push({ pathname: '/chat/[id]', params: { id: item.id } })}
          >
            <Avatar name={peer?.username} url={peer?.avatar_url} size={50} />
            <View style={styles.body}>
              <View style={styles.top}>
                <Text style={styles.name} numberOfLines={1}>
                  {peer?.username ?? '…'}
                </Text>
                <Text style={styles.time}>{shortStamp(stamp)}</Text>
              </View>
              {item.title && (
                <Text style={styles.task} numberOfLines={1}>
                  {item.title}
                </Text>
              )}
              <Text style={[styles.last, !item.last_message && styles.lastEmpty]} numberOfLines={1}>
                {item.last_message ?? 'Повідомлень ще немає'}
              </Text>
            </View>
          </Pressable>
        );
      }}
      ListEmptyComponent={
        error ? null : (
          <EmptyState
            icon="chatbubbles-outline"
            title="Чатів поки немає"
            text="Напишіть замовнику або виконавцю зі сторінки задачі"
          />
        )
      }
      refreshControl={
        <RefreshControl
          refreshing={refreshing}
          onRefresh={() => {
            setRefreshing(true);
            load();
          }}
          tintColor={colors.primary}
        />
      }
    />
  );
}

const styles = StyleSheet.create({
  list: { flex: 1, backgroundColor: colors.card },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, paddingHorizontal: spacing.lg, paddingVertical: spacing.md },
  body: { flex: 1, gap: 2 },
  top: { flexDirection: 'row', justifyContent: 'space-between', gap: spacing.sm },
  name: { flex: 1, fontSize: 16, fontWeight: '700', color: colors.text },
  time: { fontSize: font.small, color: colors.textFaint },
  task: { fontSize: font.small, color: colors.primary, fontWeight: '600' },
  last: { fontSize: font.body, color: colors.textMuted },
  lastEmpty: { fontStyle: 'italic', color: colors.textFaint },
  separator: { height: 1, backgroundColor: colors.border, marginLeft: 80 },
});
