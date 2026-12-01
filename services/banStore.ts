import AsyncStorage from '@react-native-async-storage/async-storage';
import { useState, useEffect } from 'react';

const STORAGE_KEY = 'banned_emails';

let bannedEmails: Set<string> | null = null;
const listeners = new Set<() => void>();

function notifyListeners() {
  listeners.forEach(l => l());
}

async function load(): Promise<Set<string>> {
  if (bannedEmails !== null) return bannedEmails;
  try {
    const raw = await AsyncStorage.getItem(STORAGE_KEY);
    bannedEmails = new Set(raw ? JSON.parse(raw) : []);
  } catch {
    bannedEmails = new Set();
  }
  return bannedEmails;
}

async function persist() {
  try {
    await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify([...bannedEmails!]));
  } catch {}
}

export async function banEmail(email: string): Promise<void> {
  const set = await load();
  set.add(email.toLowerCase().trim());
  await persist();
  notifyListeners();
}

export async function unbanEmail(email: string): Promise<void> {
  const set = await load();
  set.delete(email.toLowerCase().trim());
  await persist();
  notifyListeners();
}

export async function isEmailBanned(email: string): Promise<boolean> {
  const set = await load();
  return set.has(email.toLowerCase().trim());
}

export function useBannedEmails(): Set<string> {
  const [set, setSet] = useState<Set<string>>(bannedEmails ?? new Set());
  useEffect(() => {
    load().then(s => setSet(new Set(s)));
    const cb = () => setSet(new Set(bannedEmails!));
    listeners.add(cb);
    return () => { listeners.delete(cb); };
  }, []);
  return set;
}
