import { Share } from 'react-native';
import { SITE_URL } from './supabase';
import type { Place } from '../data/catalog';

/* Paylaş: bağlantı web sitesinde doğrudan o yeri açar */
export const placeLink = (id: string) => `${SITE_URL.replace(/\/$/, '')}/?yer=${encodeURIComponent(id)}`;
export async function sharePlace(p: Place, t: (s: string, ...a: any[]) => string) {
  const url = placeLink(p.id);
  try { await Share.share({ message: `${p.n} (${p.il}) · ${t('Türkiye Gezi Rehberi')}\n${url}`, title: p.n }); } catch { /* vazgeçti */ }
}

/* Gezi listesini bağlantıyla paylaş: ?gezi=id1,id2… açılınca "Listeme ekle" çıkar (site ve uygulama) */
/* gün gün planlıysa &g=2,3,1 (gün başına durak sayısı, ids gün sırasıyla) */
export const tripLink = (ids: string[], dayCounts?: number[]) => `${SITE_URL.replace(/\/$/, '')}/?gezi=${ids.map(encodeURIComponent).join(',')}${dayCounts && dayCounts.length > 1 ? `&g=${dayCounts.join(',')}` : ''}`;
export async function shareTrip(ids: string[], t: (s: string, ...a: any[]) => string, num: (n: number) => string, dayCounts?: number[]) {
  const days = dayCounts && dayCounts.length > 1 ? ` · ${t('{1} gün', num(dayCounts.length))}` : '';
  try { await Share.share({ message: `${t('Gezi listem')} · ${t('{1} durak', num(ids.length))}${days} · ${t('Türkiye Gezi Rehberi')}\n${tripLink(ids, dayCounts)}`, title: t('Gezi listem') }); } catch { /* vazgeçti */ }
}
/* gelen bağlantıyı çöz: site adresi veya turkiyegezi:// */
export function parseLink(url: string): { yer?: string; gezi?: string[]; g?: number[]; gunluk?: string; rota?: { r: string; m: string | null; k: string | null }; ortak?: { id: string; k: string } } | null {
  try {
    const u = new URL(url);
    const ortak = u.searchParams.get('ortak'), ok = u.searchParams.get('k');
    if (ortak && /^[0-9a-f-]{36}$/i.test(ortak) && ok && /^[0-9a-f]{6,64}$/i.test(ok)) return { ortak: { id: ortak, k: ok } };
    const rota = u.searchParams.get('rota');
    if (rota) return { rota: { r: rota.slice(0, 2000), m: u.searchParams.get('m'), k: u.searchParams.get('k') } };
    const yer = u.searchParams.get('yer'), gezi = u.searchParams.get('gezi'), gl = u.searchParams.get('gunluk');
    if (gl && /^[0-9a-f-]{36}$/i.test(gl)) return { gunluk: gl };
    if (gezi) {
      const list = gezi.split(',').map((x) => x.trim()).filter((x) => /^[a-z0-9_-]{1,64}$/i.test(x)).slice(0, 24);
      const g = (u.searchParams.get('g') || '').split(',').map((x) => parseInt(x, 10)).filter((n) => n >= 0 && n <= 24).slice(0, 14);
      return { gezi: list, g: g.length > 1 && g.reduce((a, b) => a + b, 0) === list.length ? g : undefined };
    }
    if (yer && /^[a-z0-9_-]{1,64}$/i.test(yer)) return { yer };
  } catch { /* geçersiz */ }
  return null;
}
