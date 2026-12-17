import { router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { FlatList, RefreshControl, StyleSheet, View } from 'react-native';

import { TaskCard } from '@/components/TaskCard';
import { Button, EmptyState, ErrorBanner, Loading, Segmented } from '@/components/ui';
import { colors, spacing } from '@/constants/theme';
import { api, errorMessage } from '@/lib/api';
import type { Task } from '@/lib/types';

type Role = 'employer' | 'freelancer';

export default function MyTasksScreen() {
  const [role, setRole] = useState<Role>('employer');
  const [tasks, setTasks] = useState<Task[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async (r: Role) => {
    try {
      setTasks(await api.myTasks(r));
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
      load(role);
    }, [load, role]),
  );

  const changeRole = (r: Role) => {
    setRole(r);
    setLoading(true);
    setTasks([]);
  };

  return (
    <View style={styles.container}>
      <View style={styles.tabs}>
        <Segmented
          value={role}
          onChange={changeRole}
          options={[
            { value: 'employer', label: 'Я замовник' },
            { value: 'freelancer', label: 'Я виконавець' },
          ]}
        />
      </View>

      {loading ? (
        <Loading />
      ) : (
        <FlatList
          data={tasks}
          keyExtractor={(t) => t.id}
          renderItem={({ item }) => <TaskCard task={item} showStatus />}
          contentContainerStyle={styles.list}
          ItemSeparatorComponent={() => <View style={{ height: spacing.md }} />}
          ListHeaderComponent={error ? <ErrorBanner message={error} onRetry={() => load(role)} /> : null}
          ListEmptyComponent={
            error ? null : role === 'employer' ? (
              <EmptyState
                icon="create-outline"
                title="Ви ще не створили задач"
                text="Опишіть, що потрібно зробити, і призначте ціну"
                action={<Button title="Створити задачу" icon="add" onPress={() => router.push('/task/new')} />}
              />
            ) : (
              <EmptyState
                icon="hammer-outline"
                title="Ви ще не взяли жодної задачі"
                text="Знайдіть цікаву задачу на біржі"
                action={<Button title="Відкрити біржу" icon="search" onPress={() => router.push('/feed')} />}
              />
            )
          }
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={() => {
                setRefreshing(true);
                load(role);
              }}
              tintColor={colors.primary}
            />
          }
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  tabs: { padding: spacing.lg, paddingBottom: spacing.sm },
  list: { padding: spacing.lg, paddingTop: spacing.sm, flexGrow: 1 },
});
