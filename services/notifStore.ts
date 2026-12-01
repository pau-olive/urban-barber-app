import { useState, useEffect } from 'react';

export type NotifRole = 'admin' | 'user';
export type NotifType = 'new_booking' | 'cancelled' | 'confirmed' | 'delayed' | 'done';

export type NotifEntry = {
  id: string;
  title: string;
  body: string;
  ts: number;
  read: boolean;
  role: NotifRole;
  type: NotifType;
};

const store: NotifEntry[] = [];
const listeners = new Set<() => void>();

function notify() {
  listeners.forEach(l => l());
}

export function pushNotif(entry: Omit<NotifEntry, 'id' | 'ts' | 'read'>) {
  store.unshift({ ...entry, id: Date.now().toString() + Math.random(), ts: Date.now(), read: false });
  notify();
}

export function markAllRead(role: NotifRole) {
  store.forEach(n => { if (n.role === role) n.read = true; });
  notify();
}

export function clearNotifs(role: NotifRole) {
  const keep = store.filter(n => n.role !== role);
  store.length = 0;
  keep.forEach(n => store.push(n));
  notify();
}

export function useNotifStore(role: NotifRole): NotifEntry[] {
  const [, tick] = useState(0);
  useEffect(() => {
    const cb = () => tick(n => n + 1);
    listeners.add(cb);
    return () => { listeners.delete(cb); };
  }, []);
  return store.filter(n => n.role === role);
}

export function unreadCount(role: NotifRole): number {
  return store.filter(n => n.role === role && !n.read).length;
}

export function useUnreadCount(role: NotifRole): number {
  const notifs = useNotifStore(role);
  return notifs.filter(n => !n.read).length;
}
