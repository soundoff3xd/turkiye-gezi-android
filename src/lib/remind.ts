import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';
import { hhmm, spansOn } from './hours';
import { mosqueWindows, prayerTimes } from './prayer';
import { dayDate } from './trip';

/* Gezi hatırlatmaları (telefonun kendi bildirimleri, internet gerekmez):
   - planlı her günün sabahı 08:30'da o günün durakları
   - o günün bir durağı kapanmadan 1 saat önce (açılış saati biliniyorsa)
   - camide namaz vakti yaklaşırken (o gün plandaysa, öğle namazından 30 dk önce) */
const IDS_KEY = 'gezi-remind-ids';
const MAX = 48;
type P = { id: string; n: string; c: string; lat: number; lng: number };
type T = (s: string, ...a: (string | number)[]) => string;

export async function askReminderPermission(): Promise<boolean> {
  try {
    if (Platform.OS === 'android') await Notifications.setNotificationChannelAsync('trip', { name: 'Gezi hatırlatmaları', importance: Notifications.AndroidImportance.DEFAULT });
    let st = await Notifications.getPermissionsAsync();
    if (!st.granted) st = await Notifications.requestPermissionsAsync();
    return !!st.granted;
  } catch { return false; }
}

export async function cancelTripReminders() {
  try {
    const old: string[] = JSON.parse((await AsyncStorage.getItem(IDS_KEY)) || '[]');
    await Promise.all(old.map((id) => Notifications.cancelScheduledNotificationAsync(id).catch(() => {})));
  } catch { /* */ }
  await AsyncStorage.setItem(IDS_KEY, '[]').catch(() => {});
}

export async function scheduleTripReminders(o: {
  enabled: boolean; start: string | null; days: number; idsOfDay: (d: number) => string[];
  byId: (id: string) => P | undefined; hours: Map<string, string> | null; t: T;
}) {
  await cancelTripReminders();
  if (!o.enabled || !o.start) return 0;
  const st = await Notifications.getPermissionsAsync().catch(() => null);
  if (!st?.granted) return 0;
  const now = Date.now(), ids: string[] = [];
  const add = async (when: number, title: string, body: string, data: Record<string, string>) => {
    if (when <= now + 60e3 || ids.length >= MAX) return;
    try {
      const id = await Notifications.scheduleNotificationAsync({
        content: { title, body, data },
        trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: new Date(when), channelId: 'trip' } as any,
      });
      ids.push(id);
    } catch { /* */ }
  };
  for (let d = 1; d <= o.days; d++) {
    const date = dayDate(o.start, d); if (!date) continue;
    const stops = o.idsOfDay(d).map(o.byId).filter(Boolean) as P[];
    if (!stops.length) continue;
    const y = date.getFullYear(), m = date.getMonth(), dd = date.getDate();
    // Türkiye saatiyle o günün gece yarısı (UTC+3) + dakika
    const trAt = (min: number) => Date.UTC(y, m, dd) - 3 * 3600e3 + min * 60e3;
    await add(trAt(8 * 60 + 30), o.t('Bugün gezi planının {1}. günü', d), stops.map((p) => p.n).join(' → '), { trip: '1', day: String(d) });
    for (const p of stops) {
      const oh = o.hours?.get(p.id);
      const sp = oh ? spansOn(oh, y, m, dd) : null;
      if (sp && sp.length) {
        const end = Math.max(...sp.map((x) => x[1]));
        if (end < 1440) await add(trAt(end - 60), o.t('{1} 1 saat sonra kapanıyor', p.n), o.t('Bugün {1} kapanır.', hhmm(end)), { place_id: p.id });
      }
      if (p.c === 'cami') {
        const w = mosqueWindows(prayerTimes(p.lat, p.lng, new Date(trAt(12 * 60))), date.getDay() === 5);
        const [a, b, name] = w.closed[0];
        await add(trAt(a - 30), o.t('{1}: namaz vakti yaklaşıyor', p.n), o.t('{1} {2}–{3} arası ziyarete kapalı olabilir. Öncesinde ya da sonrasında git.', o.t(name), hhmm(a), hhmm(b)), { place_id: p.id });
      }
    }
  }
  await AsyncStorage.setItem(IDS_KEY, JSON.stringify(ids)).catch(() => {});
  return ids.length;
}
