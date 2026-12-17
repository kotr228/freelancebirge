import axios, { AxiosError } from 'axios';
import { Platform } from 'react-native';

import { API_URL } from './config';
import { tokenStorage } from './storage';
import type { AppNotification, Message, Room, Task, TaskDetails, UserMe, UserPublic } from './types';

export const TOKEN_KEY = 'userToken';

export const http = axios.create({ baseURL: API_URL, timeout: 15000 });

http.interceptors.request.use(async (config) => {
  const token = await tokenStorage.get(TOKEN_KEY);
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

let onUnauthorized: (() => void) | null = null;
/** AuthProvider реєструє тут вихід з акаунта, коли токен протух. */
export function setUnauthorizedHandler(handler: (() => void) | null) {
  onUnauthorized = handler;
}

http.interceptors.response.use(
  (response) => response,
  (error: AxiosError) => {
    const url = error.config?.url ?? '';
    if (error.response?.status === 401 && !url.startsWith('/auth/')) onUnauthorized?.();
    return Promise.reject(error);
  },
);

/** Людське повідомлення з помилки FastAPI (detail буває рядком або списком). */
export function errorMessage(error: unknown, fallback = 'Щось пішло не так'): string {
  if (!axios.isAxiosError(error)) return fallback;
  if (!error.response) return 'Сервер недоступний. Перевірте, що бекенд запущено.';
  const detail = (error.response.data as { detail?: unknown })?.detail;
  if (typeof detail === 'string') return detail;
  if (Array.isArray(detail) && detail[0]?.msg) {
    const field = detail[0].loc?.at(-1);
    return field ? `${field}: ${detail[0].msg}` : detail[0].msg;
  }
  return fallback;
}

export const api = {
  // Авторизація
  register: (data: { username: string; email: string; password: string }) =>
    http.post<UserMe>('/auth/register', data).then((r) => r.data),
  login: (data: { username: string; password: string }) =>
    http.post<{ access_token: string }>('/auth/login', data).then((r) => r.data.access_token),

  // Користувачі
  me: () => http.get<UserMe>('/users/me').then((r) => r.data),
  updateMe: (data: Partial<Pick<UserMe, 'username' | 'email' | 'bio' | 'avatar_url'>>) =>
    http.patch<UserMe>('/users/me', data).then((r) => r.data),
  users: (ids: string[]) =>
    http.get<UserPublic[]>('/users', { params: { ids: ids.join(',') } }).then((r) => r.data),

  // Задачі
  feed: (q?: string) => http.get<Task[]>('/tasks/feed', { params: q ? { q } : {} }).then((r) => r.data),
  myTasks: (role: 'employer' | 'freelancer' | 'all' = 'all') =>
    http.get<Task[]>('/tasks/my', { params: { role } }).then((r) => r.data),
  task: (id: string) => http.get<TaskDetails>(`/tasks/${id}`).then((r) => r.data),
  createTask: (data: { title: string; description: string; price: number; deadline: string | null }) =>
    http.post<Task>('/tasks', data).then((r) => r.data),
  taskAction: (id: string, action: 'take' | 'submit' | 'approve' | 'reject' | 'cancel') =>
    http.post<Task>(`/tasks/${id}/${action}`).then((r) => r.data),

  // Чати
  rooms: () => http.get<Room[]>('/chat/rooms').then((r) => r.data),
  room: (id: string) => http.get<Room>(`/chat/rooms/${id}`).then((r) => r.data),
  openRoom: (data: { peer_id: string; task_id?: string; title?: string }) =>
    http.post<Room>('/chat/rooms', data).then((r) => r.data),
  messages: (roomId: string) => http.get<Message[]>(`/chat/rooms/${roomId}/messages`).then((r) => r.data),
  sendMessage: (roomId: string, text: string) =>
    http.post<Message>(`/chat/rooms/${roomId}/messages`, { text }).then((r) => r.data),

  // Сповіщення
  notifications: () => http.get<AppNotification[]>('/notify/my').then((r) => r.data),

  // Файли
  async uploadImage(asset: { uri: string; fileName?: string | null; mimeType?: string | null }) {
    const name = asset.fileName ?? 'avatar.jpg';
    const type = asset.mimeType ?? 'image/jpeg';
    const form = new FormData();
    if (Platform.OS === 'web') {
      // У браузері uri — це blob:/data: посилання, перетворюємо на справжній файл
      const blob = await (await fetch(asset.uri)).blob();
      form.append('file', new File([blob], name, { type: blob.type || type }));
    } else {
      form.append('file', { uri: asset.uri, name, type } as unknown as Blob);
    }
    // У браузері boundary для multipart ставить сам браузер, вручну заголовок не задаємо
    const headers = Platform.OS === 'web' ? undefined : { 'Content-Type': 'multipart/form-data' };
    const res = await http.post<{ id: string; url: string }>('/storage', form, { headers });
    return res.data;
  },
};
