import { Platform } from 'react-native';
import { pushNotif } from './notifStore';

let Notifications: typeof import('expo-notifications') | null = null;

try {
  Notifications = require('expo-notifications');
  Notifications!.setNotificationHandler({
    handleNotification: async () => ({
      shouldShowAlert: true,
      shouldShowBanner: true,
      shouldShowList: true,
      shouldPlaySound: true,
      shouldSetBadge: false,
    }),
  });
} catch {
  // expo-notifications no disponible en Expo Go SDK 53+
}

// ─── Permisos ────────────────────────────────────────────────────────────────
export async function requestNotificationPermissions(): Promise<boolean> {
  if (!Notifications) return false;
  try {
    if (Platform.OS === 'android') {
      await Notifications.setNotificationChannelAsync('default', {
        name: 'Urban Barber',
        importance: Notifications.AndroidImportance.MAX,
        vibrationPattern: [0, 250, 250, 250],
        lightColor: '#C8A96E',
      });
      await Notifications.setNotificationChannelAsync('admin', {
        name: 'Admin – Gestión de citas',
        importance: Notifications.AndroidImportance.HIGH,
        vibrationPattern: [0, 100, 100, 100],
      });
    }
    const { status: existing } = await Notifications.getPermissionsAsync();
    if (existing === 'granted') return true;
    const { status } = await Notifications.requestPermissionsAsync();
    return status === 'granted';
  } catch {
    return false;
  }
}

// ─── Helper interno ───────────────────────────────────────────────────────────
async function sendNow(title: string, body: string, channelId = 'default'): Promise<string> {
  if (!Notifications) return '';
  try {
    return await Notifications.scheduleNotificationAsync({
      content: { title, body, sound: true },
      trigger: null, // inmediata
      ...(Platform.OS === 'android' ? { channelId } : {}),
    } as any);
  } catch {
    return '';
  }
}

async function scheduleAt(date: Date, title: string, body: string, channelId = 'default'): Promise<string> {
  if (!Notifications) return '';
  try {
    return await Notifications.scheduleNotificationAsync({
      content: { title, body, sound: true },
      trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date },
      ...(Platform.OS === 'android' ? { channelId } : {}),
    } as any);
  } catch {
    return '';
  }
}

// ─── USUARIO: confirmación de reserva ────────────────────────────────────────
export async function notifyUserBookingConfirmed(params: {
  date: string; time: string; service: string; barber: string;
}): Promise<void> {
  const { date, time, service, barber } = params;
  const fmtDate = date.split('-').reverse().join('/');
  const title = '¡Reserva confirmada!';
  const body  = `${service} el ${fmtDate} a las ${time} con ${barber}. ¡Te esperamos!`;
  pushNotif({ role: 'user', type: 'confirmed', title, body });
  await sendNow(title, body);
}

// ─── USUARIO: recordatorios programados 24h y 1h antes ───────────────────────
export async function scheduleBookingReminder(params: {
  date: string; time: string; service: string; barber: string;
}): Promise<string[]> {
  if (!Notifications) return [];
  try {
    const { date, time, service, barber } = params;
    const [year, month, day] = date.split('-').map(Number);
    const [hour, minute]     = time.split(':').map(Number);
    const apptDate = new Date(year, month - 1, day, hour, minute, 0, 0);
    const now      = new Date();
    const ids: string[] = [];

    const t24 = new Date(apptDate.getTime() - 24 * 60 * 60 * 1000);
    if (t24 > now) {
      const id = await scheduleAt(
        t24,
        'Tu cita mañana',
        `Mañana a las ${time} con ${barber} — ${service}. ¡No lo olvides!`,
      );
      if (id) ids.push(id);
    }

    const t1h = new Date(apptDate.getTime() - 60 * 60 * 1000);
    if (t1h > now) {
      const id = await scheduleAt(
        t1h,
        'Tu cita en 1 hora',
        `En 1 hora te esperamos con ${barber} para tu ${service}. ¡Hasta pronto!`,
      );
      if (id) ids.push(id);
    }

    return ids;
  } catch {
    return [];
  }
}

// ─── USUARIO: cita cancelada por el barbero ──────────────────────────────────
export async function notifyUserBookingCancelled(params: {
  date: string; time: string; service: string;
}): Promise<void> {
  const { date, time, service } = params;
  const fmtDate = date.split('-').reverse().join('/');
  const title = 'Cita cancelada';
  const body  = `Tu cita de ${service} el ${fmtDate} a las ${time} ha sido cancelada. Puedes reservar de nuevo cuando quieras.`;
  pushNotif({ role: 'user', type: 'cancelled', title, body });
  await sendNow(title, body);
}

// ─── USUARIO: cita aplazada ───────────────────────────────────────────────────
export async function notifyUserBookingDelayed(params: {
  oldDate: string; oldTime: string; newDate: string; newTime: string; service: string;
}): Promise<void> {
  const { oldDate, oldTime, newDate, newTime, service } = params;
  const fmtOld = oldDate.split('-').reverse().join('/');
  const fmtNew = newDate.split('-').reverse().join('/');
  const title = 'Cita aplazada';
  const body  = `Tu ${service} del ${fmtOld} ${oldTime} se ha movido al ${fmtNew} a las ${newTime}.`;
  pushNotif({ role: 'user', type: 'delayed', title, body });
  await sendNow(title, body);
}

// ─── ADMIN: nueva cita recibida ───────────────────────────────────────────────
export async function notifyAdminNewBooking(params: {
  client: string; date: string; time: string; service: string; barber: string;
}): Promise<void> {
  const { client, date, time, service, barber } = params;
  const fmtDate = date.split('-').reverse().join('/');
  const title = `Nueva cita — ${client}`;
  const body  = `${service} el ${fmtDate} a las ${time} con ${barber}.`;
  pushNotif({ role: 'admin', type: 'new_booking', title, body });
  await sendNow(title, body, 'admin');
}

// ─── ADMIN: cita cancelada por cliente ───────────────────────────────────────
export async function notifyAdminBookingCancelled(params: {
  client: string; date: string; time: string; service: string; barber: string; reason?: string;
}): Promise<void> {
  const { client, date, time, service, barber, reason } = params;
  const fmtDate = date.split('-').reverse().join('/');
  const title = `Cita cancelada — ${client}`;
  const reasonLine = reason?.trim() ? `\nMotivo: "${reason.trim()}"` : '';
  const body  = `${service} del ${fmtDate} a las ${time} (${barber}) ha sido cancelada.${reasonLine}`;
  pushNotif({ role: 'admin', type: 'cancelled', title, body });
  await sendNow(title, body, 'admin');
}

// ─── ADMIN: cita confirmada ───────────────────────────────────────────────────
export async function notifyAdminBookingConfirmed(params: {
  client: string; time: string; service: string; barber: string;
}): Promise<void> {
  const { client, time, service, barber } = params;
  const title = `Cita confirmada — ${client}`;
  const body  = `${service} a las ${time} con ${barber} confirmada.`;
  pushNotif({ role: 'admin', type: 'confirmed', title, body });
  await sendNow(title, body, 'admin');
}

// ─── ADMIN: cita aplazada ─────────────────────────────────────────────────────
export async function notifyAdminBookingDelayed(params: {
  client: string; oldTime: string; newDate: string; newTime: string; service: string;
}): Promise<void> {
  const { client, oldTime, newDate, newTime, service } = params;
  const fmtNew = newDate.split('-').reverse().join('/');
  const title = `Cita aplazada — ${client}`;
  const body  = `${service} de las ${oldTime} aplazada al ${fmtNew} a las ${newTime}.`;
  pushNotif({ role: 'admin', type: 'delayed', title, body });
  await sendNow(title, body, 'admin');
}

// ─── ADMIN: recordatorio del día (todas las citas de hoy) ─────────────────────
export async function scheduleAdminDailyDigest(params: {
  date: string; totalAppts: number;
}): Promise<string> {
  if (!Notifications) return '';
  const { date, totalAppts } = params;
  const [year, month, day] = date.split('-').map(Number);
  const digestTime = new Date(year, month - 1, day, 8, 0, 0, 0);
  const now = new Date();
  if (digestTime <= now) return '';
  return scheduleAt(
    digestTime,
    'Resumen del día',
    `Hoy tienes ${totalAppts} cita${totalAppts !== 1 ? 's' : ''} programada${totalAppts !== 1 ? 's' : ''}. ¡Buen día!`,
    'admin',
  );
}

// ─── Cancelar todas las notificaciones programadas ───────────────────────────
export async function cancelAllNotifications(): Promise<void> {
  if (!Notifications) return;
  try { await Notifications.cancelAllScheduledNotificationsAsync(); } catch {}
}

export async function cancelNotification(id: string): Promise<void> {
  if (!Notifications || !id) return;
  try { await Notifications.cancelScheduledNotificationAsync(id); } catch {}
}
