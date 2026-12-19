import { Linking } from 'react-native';

/* Planı başka uygulamalara aktar: Google Haritalar'da rota, takvimde etkinlik */
type P = { n: string; il?: string; lat: number; lng: number };

/* Google Haritalar: bulunduğun yerden başlar, son durak varış, aradakiler ara nokta (en fazla 9) */
export function openInGoogleMaps(stops: P[], mode: 'driving' | 'walking' | 'transit' | 'bicycling' = 'driving') {
  if (!stops.length) return Promise.resolve(false);
  const ll = (p: P) => `${p.lat.toFixed(6)},${p.lng.toFixed(6)}`;
  const dest = stops[stops.length - 1], mid = stops.slice(0, -1).slice(0, 9);
  const url = `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(ll(dest))}`
    + (mid.length ? `&waypoints=${encodeURIComponent(mid.map(ll).join('|'))}` : '') + `&travelmode=${mode}`;
  return Linking.openURL(url).then(() => true, () => false);
}

/* Takvim: Google Takvim etkinlik şablonu (uygulama ya da tarayıcı açılır). Gün 09:00–18:00 */
export function addDayToCalendar(o: { title: string; date: Date; stops: P[]; notes?: string }) {
  const p2 = (n: number) => String(n).padStart(2, '0');
  const ymd = `${o.date.getFullYear()}${p2(o.date.getMonth() + 1)}${p2(o.date.getDate())}`;
  const lines = o.stops.map((p, i) => `${i + 1}. ${p.n}${p.il ? ` (${p.il})` : ''} — https://www.google.com/maps/search/?api=1&query=${p.lat.toFixed(5)},${p.lng.toFixed(5)}`);
  const details = [...lines, ...(o.notes ? ['', o.notes] : [])].join('\n').slice(0, 1800);
  const url = `https://calendar.google.com/calendar/render?action=TEMPLATE&text=${encodeURIComponent(o.title)}&dates=${ymd}T090000/${ymd}T180000`
    + `&details=${encodeURIComponent(details)}&location=${encodeURIComponent(o.stops[0]?.il || '')}&ctz=Europe%2FIstanbul`;
  return Linking.openURL(url).then(() => true, () => false);
}
