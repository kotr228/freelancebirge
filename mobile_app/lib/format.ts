import { colors } from '@/constants/theme';
import type { TaskStatus } from './types';

export const STATUS: Record<TaskStatus, { label: string; color: string; background: string }> = {
  open: { label: 'Відкрита', color: colors.info, background: colors.infoSoft },
  in_progress: { label: 'В роботі', color: colors.warning, background: colors.warningSoft },
  review: { label: 'На перевірці', color: colors.primary, background: colors.primarySoft },
  completed: { label: 'Виконана', color: colors.success, background: colors.successSoft },
  cancelled: { label: 'Скасована', color: colors.textMuted, background: colors.neutralSoft },
};

export function formatPrice(price: number): string {
  const value = Math.round(Number(price) * 100) / 100;
  return `${value.toLocaleString('uk-UA')} ₴`;
}

const pad = (n: number) => String(n).padStart(2, '0');

export function formatTime(iso: string): string {
  const d = new Date(iso);
  return `${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export function formatDate(iso: string): string {
  const d = new Date(iso);
  return `${pad(d.getDate())}.${pad(d.getMonth() + 1)}.${d.getFullYear()}`;
}

/** «щойно», «5 хв тому», «3 год тому», «вчора», далі дата. */
export function timeAgo(iso: string): string {
  const diff = (Date.now() - new Date(iso).getTime()) / 1000;
  if (diff < 60) return 'щойно';
  if (diff < 3600) return `${Math.floor(diff / 60)} хв тому`;
  if (diff < 86400) return `${Math.floor(diff / 3600)} год тому`;
  if (diff < 172800) return 'вчора';
  return formatDate(iso);
}

/** Для списку чатів: сьогодні — час, інакше дата. */
export function shortStamp(iso: string): string {
  const d = new Date(iso);
  return d.toDateString() === new Date().toDateString() ? formatTime(iso) : `${pad(d.getDate())}.${pad(d.getMonth() + 1)}`;
}

/** «залишилось 3 дні» / «прострочено». */
export function deadlineLabel(iso: string): { text: string; overdue: boolean } {
  const days = Math.ceil((new Date(iso).getTime() - Date.now()) / 86400000);
  if (days < 0) return { text: `прострочено (${formatDate(iso)})`, overdue: true };
  if (days === 0) return { text: 'сьогодні', overdue: false };
  if (days === 1) return { text: 'завтра', overdue: false };
  return { text: `до ${formatDate(iso)} · ${days} дн.`, overdue: false };
}
