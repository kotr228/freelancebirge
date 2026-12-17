export type TaskStatus = 'open' | 'in_progress' | 'review' | 'completed' | 'cancelled';

export interface UserPublic {
  id: string;
  username: string;
  bio: string | null;
  avatar_url: string | null;
  created_at: string;
}

export interface UserMe extends UserPublic {
  email: string;
}

export interface Task {
  id: string;
  title: string;
  description: string;
  price: number;
  deadline: string | null;
  employer_id: string;
  freelancer_id: string | null;
  status: TaskStatus;
  created_at: string;
  updated_at: string;
}

/** Задача з профілями учасників (агрегує шлюз). */
export interface TaskDetails extends Task {
  employer: UserPublic | null;
  freelancer: UserPublic | null;
}

export interface Room {
  id: string;
  title: string | null;
  task_id: string | null;
  peer_id: string;
  last_message: string | null;
  last_message_at: string | null;
  created_at: string;
}

export interface Message {
  id: string;
  room_id: string;
  sender_id: string;
  text: string;
  created_at: string;
}

export interface AppNotification {
  id: string;
  type: 'chat' | 'task' | 'system';
  title: string;
  message: string;
  channels: string;
  created_at: string;
}
