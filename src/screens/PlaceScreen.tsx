import React, { useEffect, useRef, useState } from 'react';
import { Animated, Image, ScrollView, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { Ambient } from '../components/Backdrop';
import { Pressable } from '../components/Tap';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useT } from '../i18n';
import { useStore } from '../lib/store';
import { fmtDist, useLocation } from '../lib/location';
import { trError } from '../lib/auth';
import { useNav, useToast } from '../lib/ui';
import { Btn, Empty, Header, Stars, b } from '../components/common';
import ReviewCard from '../components/ReviewCard';
import Weather from '../components/Weather';
import CorrectionSheet from '../components/CorrectionSheet';
import { NeedsBox, SpeakButton, SunBox } from '../components/Extras2';
import { QATab, VisitorInfoBox } from '../components/Extras3';
import { HoursBox, MosqueBox } from '../components/Extras4';
import { AddToShared, BlueFlagBox, PhotoSpotBox } from '../components/Extras5';
import { Dishes, MuseumBox, NearbyFood, PlaceHero, SeasonBox } from '../components/Extras';
import { SkeletonPage, useDeferred, FadeImage } from '../components/Anim';
import { DoubleTapHeart, Pop, TabsBar, flyTo } from '../components/Fx';
import { peekOrigin } from '../components/Tap';
import { photoOf } from '../data/photos';
import { useTrip } from '../lib/trip';
import { useMine } from '../lib/mine';
import NoteBox from '../components/NoteBox';
import { sharePlace } from '../lib/share';
import { REGIONS, catName } from '../data/catalog';
import { C, R } from '../theme';

/* Yer kartının tamamı: genel bakış, yorumlar, fotoğraflar */
export default function PlaceScreen({ id, initialTab = 'ov' }: { id: string; initialTab?: 'ov' | 'rev' | 'pho' | 'qa' }) {
  const { t, num } = useT();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const { byId, stats, visited, faved, toggle, posts } = useStore();
  const { pop, push, showOnMap } = useNav();
  const toast = useToast();
  const [tab, setTab] = useState(initialTab);
  const [fix, setFix] = useState(false);
  const [shared, setShared] = useState(false);
  const { distTo } = useLocation();
  const trip = useTrip();
  const ready = useDeferred(0);
  const heroH = Math.round(width * 0.58);
  const scrollY = useRef(new Animated.Value(0)).current;
  const titleOp = scrollY.interpolate({ inputRange: [heroH + 20, heroH + 70], outputRange: [0, 1], extrapolate: 'clamp' });
  const { seen } = useMine();
  const exists = !!byId(id);
  useEffect(() => { if (exists) seen(id); }, [id, exists, seen]);
  const p = byId(id);
  if (!p) return <View style={{ flex: 1, backgroundColor: C.screen }}><Header onBack={pop} /><Empty title={t('Bu yer bulunamadı.')} /></View>;
  const s = stats(p.id), mine = posts.filter((x) => x.pid === p.id), media = mine.filter((x) => x.photo);
  const v = visited.has(p.id), f = faved.has(p.id);

  async function onToggle(kind: 'visits' | 'favorites') {
    const on = !(kind === 'visits' ? visited : faved).has(p!.id);   // beklemeden: önce ekranda göster, sonra kaydet
    if (on) toast(kind === 'visits' ? 'Gittiğin yerlere eklendi' : 'Favorilere eklendi');
    try { await toggle(kind, p!.id); }
    catch (e) { toast(trError(e)); }
  }
  const tabs: [typeof tab, string][] = [['ov', t('Genel bakış')], ['rev', t('Yorumlar')], ['pho', media.length ? t('Fotoğraflar ({1})', num(media.length)) : t('Fotoğraflar')], ['qa', t('Sorular')]];

  return (
    <View style={{ flex: 1, backgroundColor: C.screen }}>
      {/* ortam ışığı: yerin fotoğrafı tüm sayfanın arkasına yayılır */}
      <Ambient placeId={p.id} strong={0.74} />
      <Header onBack={pop} title={p.n} titleOpacity={titleOp} right={
        <Pressable onPress={() => showOnMap({ id: p.id })} hitSlop={8} accessibilityRole="button"><Text style={{ color: C.accent, fontWeight: '800' }}>{t('Haritada gör')}</Text></Pressable>
      } />
      {!ready ? <SkeletonPage /> : <Animated.ScrollView contentContainerStyle={{ padding: 18, paddingBottom: insets.bottom + 110 }} scrollEventThrottle={16}
        onScroll={Animated.event([{ nativeEvent: { contentOffset: { y: scrollY } } }], { useNativeDriver: true })}>
        {/* fotoğrafa çift dokun: favorilere ekle (kalp patlar) */}
        <DoubleTapHeart onDouble={() => { if (!f) onToggle('favorites'); }} style={{ marginHorizontal: -18, marginTop: -18, marginBottom: 12 }}><PlaceHero id={p.id} width={width} height={Math.round(width * 0.58)} /></DoubleTapHeart>
        <Pressable onPress={() => push({ name: 'city', il: p.il, subs: [] })} hitSlop={6} accessibilityRole="link" accessibilityHint={t('İl merkezi')} style={{ alignSelf: 'flex-start' }}>
          <Text style={{ color: C.accent, fontSize: 12, fontWeight: '800', letterSpacing: 0.6 }}>{`${p.il} ›  ${t(catName(p.c))}`.toLocaleUpperCase(undefined)}</Text>
        </Pressable>
        {/* büyük başlık: kaydırınca solar ve küçülür, adı üst çubuğa geçer */}
        <Animated.Text style={{ color: C.ink, fontSize: 28, fontWeight: '800', marginTop: 4, opacity: Animated.subtract(1, titleOp), transformOrigin: 'left',
          transform: [{ scale: scrollY.interpolate({ inputRange: [heroH, heroH + 70], outputRange: [1, 0.9], extrapolate: 'clamp' }) }] } as any} accessibilityRole="header">{p.n}</Animated.Text>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 8, flexWrap: 'wrap' }}>
          {s.count ? (<><Stars value={s.rating} /><Text style={{ fontWeight: '800', color: C.ink }}>{num(s.rating, 1)}</Text><Text style={{ color: C.muted }}>{t('({1} yorum)', num(s.count))}</Text></>)
            : <Text style={{ color: C.muted }}>{t('Henüz puan yok')}</Text>}
        </View>
        <Text style={{ color: C.muted, marginTop: 4 }}>{`${t('{1} kişi gitti', num(s.visits))} · ${t('{1} favori', num(s.favs))}`}</Text>
        {!!p.closed && <Text style={{ color: C.danger, fontWeight: '800', marginTop: 6 }}>{`🚫 ${t('Bu yerin kapandığı bildirildi.')}`}</Text>}
        {!!p.added && <Text style={{ color: C.muted, marginTop: 4 }}>{t('{1} önerdi, topluluk onayladı', p.added)}</Text>}
        {distTo(p.lat, p.lng) != null && <Text style={{ color: C.ink, fontWeight: '700', marginTop: 4 }}>{`📍 ${t('Senden {1} uzakta', fmtDist(distTo(p.lat, p.lng) as number, num))}`}</Text>}

        <View style={{ flexDirection: 'row', gap: 8, marginTop: 16 }}>
          <Btn label={t('Yorum yaz')} onPress={() => push({ name: 'compose', id: p.id })} style={{ flex: 1 }} />
          <Btn label={t('Fotoğraf ekle')} onPress={() => push({ name: 'compose', id: p.id })} style={{ flex: 1 }} />
        </View>
        <View style={{ flexDirection: 'row', gap: 8, marginTop: 8 }}>
          <Btn label={trip.has(p.id) ? `✓ ${t('Gezi listende')}` : `＋ ${t('Gezi listeme ekle')}`} kind={trip.has(p.id) ? 'on' : 'out'} style={{ flex: 1 }}
            onPress={() => { if (trip.has(p.id)) { trip.remove(p.id); toast('Gezi listenden çıkarıldı'); } else if (trip.add(p.id)) { const o = peekOrigin(), ph = photoOf(p.id); flyTo('plan', o ? { x: o.x + o.w / 2, y: o.y + o.h / 2 } : { x: width / 2, y: 400 }, ph?.url(120), t('Gezi listen · {1} durak', num(trip.ids.length + 1))); toast('Gezi listene eklendi'); } else toast('Gezi listen dolu (en fazla {1} yer).', 24); }} />
          <Btn label={`↗ ${t('Yeri paylaş')}`} onPress={() => sharePlace(p, t)} style={{ flex: 1 }} />
        </View>
        <Btn small kind="ghost" label={`👥 ${t('Ortak listeye ekle')}`} onPress={() => setShared(true)} style={{ marginTop: 4 }} />
        <AddToShared placeId={p.id} open={shared} onClose={() => setShared(false)} />

        <TabsBar items={tabs} value={tab} onChange={setTab} style={{ marginTop: 18 }} />
        <Pop key={tab} origin="t" from={0.97}>
        {tab === 'qa' && <QATab p={p} />}

        {tab === 'ov' && (
          <View>
            {!!p.d && <Text style={{ color: C.ink, fontSize: 16, lineHeight: 24, marginTop: 14 }}>{t(p.d)}</Text>}
            {!!p.d && <SpeakButton text={`${p.n}. ${t(p.d)}`} />}
            <View style={b.box}><Text style={b.boxH}>{t('Konum')}</Text>
              <Text style={b.boxT}>{[p.il, p.semt, REGIONS[p.r] ? t(REGIONS[p.r] + ' Bölgesi') : ''].filter(Boolean).join(' · ')}</Text></View>
            {!!p.h && <View style={b.box}><Text style={b.boxH}>{t('Nasıl gidilir')}</Text><Text style={b.boxT}>{t(p.h)}</Text></View>}
            <NoteBox id={p.id} />
            <SeasonBox p={p} />
            <SunBox p={p} />
            <PhotoSpotBox p={p} />
            <BlueFlagBox p={p} />
            <HoursBox p={p} />
            <MosqueBox p={p} />
            <MuseumBox p={p} />
            <VisitorInfoBox p={p} />
            <Dishes il={p.il} />
            <NearbyFood p={p} />
            <NeedsBox p={p} />
            <Weather lat={p.lat} lng={p.lng} />
            <Text style={b.fine}>{t('Açılış saatleri ve giriş ücretleri değişebilir; gitmeden önce resmi kaynaktan kontrol edin.')}</Text>
            <Pressable onPress={() => setFix(true)} hitSlop={8} accessibilityRole="button" style={{ alignSelf: 'flex-start', marginTop: 10, paddingVertical: 6 }}>
              <Text style={{ color: C.link, fontWeight: '700' }}>{`⚑ ${t('Bilgi yanlış mı? Düzeltme öner')}`}</Text>
            </Pressable>
          </View>
        )}
        {tab === 'rev' && (
          <View>
            {s.count > 0 && (
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14, marginTop: 14 }}>
                <Text style={{ fontSize: 40, fontWeight: '800', color: C.ink }}>{num(s.rating, 1)}</Text>
                <View><Stars value={s.rating} size={18} /><Text style={{ color: C.muted }}>{t('{1} yorum', num(s.count))}</Text></View>
              </View>
            )}
            {mine.length ? mine.map((x, i) => <Pop key={x.id} delay={Math.min(i, 6) * 40} from={0.96} origin="t"><ReviewCard x={x} /></Pop>)
              : <Empty title={t('Bu yer için gösterilecek yorum yok')} note={t('Gezdiysen ilk deneyimi sen paylaş.')} action={t('Yorum yaz')} onAction={() => push({ name: 'compose', id: p.id })} />}
          </View>
        )}
        {tab === 'pho' && (
          media.length ? (
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 14 }}>
              {media.map((x, i) => (
                <Pop key={x.id} delay={Math.min(i, 8) * 35} from={0.88} style={{ width: '49%' }}><Pressable onPress={() => push({ name: 'photo', id: 'pp' + x.id })} style={{ width: '100%' }} accessibilityRole="imagebutton" accessibilityLabel={t('Fotoğrafı büyüt')}>
                  <FadeImage source={{ uri: x.photo as string }} style={{ width: '100%', aspectRatio: 1, borderRadius: R.sm, backgroundColor: C.line }} />
                </Pressable></Pop>
              ))}
            </View>
          ) : <Empty title={t('Henüz fotoğraf yok')} note={t('Çektiğin kareleri paylaş, gelecek gezginler ne bekleyeceğini görsün.')} action={t('Fotoğraf ekle')} onAction={() => push({ name: 'compose', id: p.id })} />
        )}
        </Pop>
      </Animated.ScrollView>}
      {/* başparmak bölgesi: ana eylemler ekranın altında sabit; en önemlisi (Yol tarifi) büyük ve belirgin */}
      <View style={{ position: 'absolute', left: 0, right: 0, bottom: 0, flexDirection: 'row', gap: 8, paddingHorizontal: 12, paddingTop: 10, paddingBottom: insets.bottom + 10,
        backgroundColor: C.bar, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: C.chipLine }}>
        <Btn label={v ? `✓ ${t('Gittim')}` : t('Gittim mi?')} kind={v ? 'on' : 'out'} onPress={() => onToggle('visits')} style={{ flex: 1, paddingHorizontal: 6 }} />
        {/* yazılar kalır: yalnız simge kullanılabilirliği düşürüyor (Google araştırması) */}
        <Btn label={f ? `♥ ${t('Favoride')}` : `♡ ${t('Favori')}`} kind={f ? 'on' : 'out'} onPress={() => onToggle('favorites')} style={{ flex: 1, paddingHorizontal: 6 }} />
        <Btn label={`🧭 ${t('Yol tarifi')}`} kind="pri" onPress={() => push({ name: 'route', id: p.id })} style={{ flex: 1.3, paddingHorizontal: 6 }} />
      </View>
      <CorrectionSheet placeId={p.id} open={fix} onClose={() => setFix(false)} />
    </View>
  );
}
