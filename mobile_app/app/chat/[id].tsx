import { Ionicons } from '@expo/vector-icons';
import { Stack, router, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { FlatList, KeyboardAvoidingView, Platform, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Avatar, ErrorBanner, Loading } from '@/components/ui';
import { colors, font, radius, spacing } from '@/constants/theme';
import { api, errorMessage, TOKEN_KEY } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { WS_URL } from '@/lib/config';
import { formatTime } from '@/lib/format';
import { tokenStorage } from '@/lib/storage';
import type { Message, Room } from '@/lib/types';
import { useUsers } from '@/lib/useUsers';

/** Додає повідомлення, якщо його ще немає (своє приходить і з REST, і з WebSocket). */
function prepend(list: Message[], message: Message): Message[] {
  return list.some((m) => m.id === message.id) ? list : [message, ...list];
}

export default function ChatScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { user } = useAuth();
  const insets = useSafeAreaInsets();

  const [room, setRoom] = useState<Room | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [text, setText] = useState('');
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [online, setOnline] = useState(false);
  const peer = useUsers([room?.peer_id])[room?.peer_id ?? ''];

  useEffect(() => {
    Promise.all([api.room(id), api.messages(id)])
      .then(([r, m]) => {
        setRoom(r);
        setMessages(m);
      })
      .catch((e) => setError(errorMessage(e, 'Не вдалося відкрити чат')));
  }, [id]);

  // Живі повідомлення через WebSocket (через шлюз, з токеном) з автоперепідключенням
  const socket = useRef<WebSocket | null>(null);
  useEffect(() => {
    let closed = false;
    let retry: ReturnType<typeof setTimeout>;

    const connect = async () => {
      const token = await tokenStorage.get(TOKEN_KEY);
      if (closed || !token) return;
      const ws = new WebSocket(`${WS_URL}/chat/ws/${id}?token=${encodeURIComponent(token)}`);
      socket.current = ws;
      ws.onopen = () => setOnline(true);
      ws.onmessage = (event) => {
        const payload = JSON.parse(event.data);
        if (payload.type === 'new_message') setMessages((prev) => prepend(prev, payload.data));
      };
      ws.onclose = (event) => {
        setOnline(false);
        // 4401/4403 — немає доступу, перепідключатися безглуздо
        if (!closed && event.code !== 4401 && event.code !== 4403) retry = setTimeout(connect, 3000);
      };
    };

    connect();
    return () => {
      closed = true;
      clearTimeout(retry);
      socket.current?.close();
    };
  }, [id]);

  const send = useCallback(async () => {
    const value = text.trim();
    if (!value || sending) return;
    setSending(true);
    setError(null);
    try {
      const message = await api.sendMessage(id, value);
      setMessages((prev) => prepend(prev, message));
      setText('');
    } catch (e) {
      setError(errorMessage(e, 'Повідомлення не надіслано'));
    } finally {
      setSending(false);
    }
  }, [id, text, sending]);

  if (!user) return null;

  return (
    <KeyboardAvoidingView
      style={styles.container}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      keyboardVerticalOffset={Platform.OS === 'ios' ? 90 : 0}
    >
      <Stack.Screen
        options={{
          headerTitle: () => (
            <View style={styles.header}>
              <Avatar name={peer?.username} url={peer?.avatar_url} size={34} />
              <View style={{ flexShrink: 1 }}>
                <Text style={styles.headerName} numberOfLines={1}>
                  {peer?.username ?? 'Чат'}
                </Text>
                <Text style={styles.headerSub} numberOfLines={1}>
                  {online ? 'на зв’язку' : 'підключення…'}
                  {room?.title ? ` · ${room.title}` : ''}
                </Text>
              </View>
            </View>
          ),
        }}
      />

      {room?.task_id && (
        <Pressable style={styles.taskLink} onPress={() => router.push({ pathname: '/task/[id]', params: { id: room.task_id! } })}>
          <Ionicons name="briefcase-outline" size={16} color={colors.primary} />
          <Text style={styles.taskLinkText} numberOfLines={1}>
            {room.title ?? 'Задача'}
          </Text>
          <Ionicons name="chevron-forward" size={16} color={colors.primary} />
        </Pressable>
      )}

      {error && <View style={{ padding: spacing.md }}><ErrorBanner message={error} /></View>}

      {!room && !error ? (
        <Loading />
      ) : (
        <FlatList
          data={messages}
          inverted
          keyExtractor={(m) => m.id}
          contentContainerStyle={styles.list}
          renderItem={({ item }) => {
            const mine = item.sender_id === user.id;
            return (
              <View style={[styles.bubble, mine ? styles.mine : styles.other]}>
                <Text style={[styles.text, mine && { color: '#fff' }]}>{item.text}</Text>
                <Text style={[styles.time, mine && { color: 'rgba(255,255,255,0.7)' }]}>{formatTime(item.created_at)}</Text>
              </View>
            );
          }}
          ListEmptyComponent={
            <View style={styles.empty}>
              <Text style={styles.emptyText}>Напишіть перше повідомлення 👋</Text>
            </View>
          }
        />
      )}

      <View style={[styles.inputBar, { paddingBottom: Math.max(insets.bottom, spacing.sm) }]}>
        <TextInput
          style={styles.input}
          value={text}
          onChangeText={setText}
          placeholder="Повідомлення"
          placeholderTextColor={colors.textFaint}
          multiline
          maxLength={2000}
          onKeyPress={(e) => {
            // У браузері Enter надсилає, Shift+Enter — новий рядок
            const event = e.nativeEvent as unknown as { key: string; shiftKey?: boolean };
            if (Platform.OS === 'web' && event.key === 'Enter' && !event.shiftKey) {
              e.preventDefault();
              send();
            }
          }}
        />
        <Pressable style={[styles.send, (!text.trim() || sending) && { opacity: 0.5 }]} onPress={send} disabled={!text.trim() || sending}>
          <Ionicons name="send" size={18} color="#fff" />
        </Pressable>
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  header: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, maxWidth: 260 },
  headerName: { fontSize: 16, fontWeight: '700', color: colors.text },
  headerSub: { fontSize: font.tiny, color: colors.textMuted },
  taskLink: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    backgroundColor: colors.primarySoft,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.sm,
  },
  taskLinkText: { flex: 1, color: colors.primary, fontWeight: '600', fontSize: font.small },
  list: { padding: spacing.md, gap: spacing.sm, flexGrow: 1 },
  bubble: { maxWidth: '80%', paddingHorizontal: 14, paddingVertical: 8, borderRadius: radius.lg },
  mine: { alignSelf: 'flex-end', backgroundColor: colors.bubbleMine, borderBottomRightRadius: 4 },
  other: { alignSelf: 'flex-start', backgroundColor: colors.bubbleOther, borderBottomLeftRadius: 4, borderWidth: 1, borderColor: colors.border },
  text: { fontSize: font.body, color: colors.text, lineHeight: 21 },
  time: { fontSize: font.tiny, color: colors.textFaint, alignSelf: 'flex-end', marginTop: 2 },
  // Список перевернутий, тому заглушку теж перевертаємо
  empty: { flex: 1, alignItems: 'center', justifyContent: 'center', transform: [{ scaleY: -1 }], padding: spacing.xl },
  emptyText: { color: colors.textMuted, fontSize: font.body },
  inputBar: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: spacing.sm,
    paddingHorizontal: spacing.md,
    paddingTop: spacing.sm,
    backgroundColor: colors.card,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  input: {
    flex: 1,
    maxHeight: 120,
    backgroundColor: colors.neutralSoft,
    borderRadius: 20,
    paddingHorizontal: spacing.lg,
    paddingVertical: 10,
    fontSize: font.body,
    color: colors.text,
  },
  send: { width: 42, height: 42, borderRadius: 21, backgroundColor: colors.primary, alignItems: 'center', justifyContent: 'center' },
});
