import React, { useRef } from 'react';
import { StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { Pressable } from './Tap';
import { useT } from '../i18n';
import { useStore } from '../lib/store';
import { fmtDist, useLocation } from '../lib/location';
import { useNav } from '../lib/ui';
import { Btn, Stars } from './common';
import { C } from '../theme';
import { catName, type Place } from '../data/catalog';
import { useTrip } from '../lib/trip';
import { sharePlace } from '../lib/share';
import { useToast } from '../lib/ui';
import { PlaceHero } from './Extras';
import { Sheet, type SheetRef } from './Sheet';
import { flyTo } from './Fx';
import { peekOrigin } from './Tap';
import { photoOf } from '../data/photos';

type Props = { place: Place; bottom: number; onToggle: (kind: 'visits' | 'favorites') => void; onClose: () => void; onMore: () => void };

/* Haritada seçilen yerin kartı (Google/Apple Haritalar gibi sürüklenebilir panel):
   küçük: ad, puan ve ana düğmeler · yarım: fotoğraf ve kısa bilgi · büyük: açıklamanın tamamı.
   Tutma çubuğundan ya da kartın herhangi bir yerinden yukarı/aşağı sürüklenir; aşağı fırlatınca kapanır. */
export default function PlaceSheet({ place: p, onToggle, onClose, onMore }: Props) {
  const { t, num } = useT();
  const { stats, visited, faved, posts } = useStore();
  const { height, width } = useWindowDimensions();
  const { distTo } = useLocation();
  const { push } = useNav();
  const sheet = useRef<SheetRef | null>(null);
  const trip = useTrip(), toast = useToast(), inTrip = trip.has(p.id);
  const far = distTo(p.lat, p.lng);
  const st = stats(p.id), v = visited.has(p.id), f = faved.has(p.id);
  const photos = posts.filter((x) => x.pid === p.id && x.photo).length;
  const W = Math.min(width, 640) - 32;
  return (
    <Sheet key={p.id} ref={sheet} snaps={[236, Math.round(height * 0.56), Math.round(height * 0.86)]} initial={1} onClose={onClose}
      header={
        <View style={{ paddingHorizontal: 16 }}>
          <Pressable onPress={onClose} style={s.close} hitSlop={12} accessibilityRole="button" accessibilityLabel={t('Kapat')}>
            <Text style={{ fontSize: 16, color: C.muted, fontWeight: '800' }}>✕</Text>
          </Pressable>
          <Text style={s.kicker} numberOfLines={1}>{`${p.il} · ${t(catName(p.c))}`.toLocaleUpperCase()}</Text>
          <Pressable onPress={onMore} accessibilityRole="button" style={{ marginRight: 44 }}><Text style={s.name} numberOfLines={2}>{p.n}</Text></Pressable>
          <View style={s.statsRow}>
            {st.count > 0 ? (<><Stars value={st.rating} /><Text style={s.strong}>{num(st.rating, 1)}</Text><Text style={s.stat}>{t('({1} yorum)', num(st.count))}</Text></>)
              : <Text style={s.stat}>{t('Henüz puan yok')}</Text>}
            {far != null && <Text style={[s.stat, { color: C.ink, fontWeight: '700' }]}>{`  ·  📍 ${fmtDist(far, num)}`}</Text>}
          </View>
        </View>
      }
      footer={
        <View style={s.foot}>
          <Btn label={v ? `✓ ${t('Gittim')}` : t('Gittim mi?')} kind={v ? 'on' : 'out'} onPress={() => onToggle('visits')} style={{ flex: 1, paddingHorizontal: 6 }} small />
          <Btn label={f ? `♥ ${t('Favoride')}` : `♡ ${t('Favori')}`} kind={f ? 'on' : 'out'} onPress={() => onToggle('favorites')} style={{ flex: 1, paddingHorizontal: 6 }} small />
          <Btn label={`🧭 ${t('Yol tarifi')}`} kind="pri" onPress={() => push({ name: 'route', id: p.id })} style={{ flex: 1.3, paddingHorizontal: 6 }} small />
        </View>
      }>
      <View style={{ paddingHorizontal: 16, paddingTop: 10 }}>
        <PlaceHero id={p.id} width={W} height={Math.round(W * 0.5)} radius={16} />
        <Text style={[s.stat, { marginTop: 8 }]}>{`${t('{1} kişi gitti', num(st.visits))} · ${t('{1} favori', num(st.favs))}`}</Text>
        <View style={[s.acts, { marginTop: 12 }]}>
          <Btn small label={inTrip ? `✓ ${t('Gezi listende')}` : `＋ ${t('Gezi listeme ekle')}`} kind={inTrip ? 'on' : 'out'} style={{ flex: 2 }}
            onPress={() => {
              if (inTrip) { trip.remove(p.id); toast('Gezi listenden çıkarıldı'); }
              else if (trip.add(p.id)) { const o = peekOrigin(), ph = photoOf(p.id); if (o) flyTo('plan', { x: o.x + o.w / 2, y: o.y + o.h / 2 }, ph?.url(120)); toast('Gezi listene eklendi'); }
              else toast('Gezi listen dolu (en fazla {1} yer).', 24);
            }} />
          <Btn small label={`↗ ${t('Paylaş')}`} onPress={() => sharePlace(p, t)} style={{ flex: 1 }} />
        </View>
        {!!p.d && <Text style={s.desc}>{t(p.d)}</Text>}
        <Btn label={`${t('Yorumlar')} (${num(st.count)}) · ${t('Fotoğraflar')} (${num(photos)})  ›`} onPress={onMore} style={{ marginTop: 14 }} />
      </View>
    </Sheet>
  );
}

const s = StyleSheet.create({
  close: { position: 'absolute', right: 14, top: -4, zIndex: 2, width: 34, height: 34, borderRadius: 17, alignItems: 'center', justifyContent: 'center', backgroundColor: C.line },
  kicker: { color: C.accent, fontSize: 12, fontWeight: '800', letterSpacing: 0.6, marginRight: 44 },
  name: { color: C.ink, fontSize: 24, fontWeight: '900', marginTop: 2, letterSpacing: -0.3 },
  statsRow: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 6, flexWrap: 'wrap' },
  strong: { color: C.ink, fontWeight: '800', fontSize: 15 },
  stat: { color: C.muted, fontSize: 14 },
  acts: { flexDirection: 'row', gap: 8 },
  foot: { flexDirection: 'row', gap: 8, paddingHorizontal: 12, paddingTop: 10, paddingBottom: 12, backgroundColor: C.bg, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: C.chipLine },
  desc: { color: C.ink, fontSize: 15.5, lineHeight: 22, marginTop: 14 },
});
