import { useEffect, useState } from 'react';

import { api } from './api';
import type { UserPublic } from './types';

// Простий кеш профілів на час сесії, щоб не питати сервер про ті самі імена
const cache = new Map<string, UserPublic>();

/** Профілі за списком ID — для імен і аватарів замість UUID. */
export function useUsers(ids: (string | null | undefined)[]): Record<string, UserPublic> {
  const key = [...new Set(ids.filter(Boolean) as string[])].sort().join(',');
  const [users, setUsers] = useState<Record<string, UserPublic>>(() => pick(key));

  useEffect(() => {
    if (!key) return;
    const missing = key.split(',').filter((id) => !cache.has(id));
    if (missing.length === 0) {
      setUsers(pick(key));
      return;
    }
    let alive = true;
    api
      .users(missing)
      .then((list) => {
        list.forEach((u) => cache.set(u.id, u));
        if (alive) setUsers(pick(key));
      })
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, [key]);

  return users;
}

export function rememberUser(user: UserPublic) {
  cache.set(user.id, user);
}

function pick(key: string): Record<string, UserPublic> {
  const out: Record<string, UserPublic> = {};
  if (key) key.split(',').forEach((id) => cache.get(id) && (out[id] = cache.get(id)!));
  return out;
}
