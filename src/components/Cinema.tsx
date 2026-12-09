import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Animated, Easing, Image, Pressable as RNPressable, ScrollView, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { FadeImage } from './Anim';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Pressable, reduceMotion } from './Tap';
import { useT } from '../i18n';
import { useStore } from '../lib/store';
import { useNav } from '../lib/ui';
import { usePrefs, forYouGroups } from '../lib/prefs';
import { inSeason, bestMonths, monthsText } from '../lib/season';
import { sunTimes, trClock } from '../lib/sun';
import { feel } from '../lib/feel';
import { showPreview } from './Fx';
import { photoOf, photoSrc } from '../data/photos';
import { groupOf, catName, type Place } from '../data/catalog';
import { isOpenNow, useHours } from './Extras4';
import { C, R, isDark } from '../theme';

/* =========================================================================
   PS5 hissi: Keşfet'in üstündeki sinematik bölüm
   - odaktaki yerin fotoğrafı bulanık olarak arka plana yayılır (YouTube "ortam modu" gibi), üstünde ışık parçacıkları süzülür
   - 3B, sonsuz dönen kart dizisi: ortadaki kart öne çıkar, yandakiler içe döner ve geriye çekilir
   - "Bu yer için" kartları (PS5 etkinlik kartları gibi): açık mı, gün batımı, il ilerlemesi, en güzel ayları
   ========================================================================= */

const CARD = 150, GAP = 12, ITEM = CARD + GAP, CARD_H = Math.round(CARD * 1.25);
const SPRING = { stiffness: 300, damping: 30, mass: 1, useNativeDriver: true } as const;

/* bugünün önerileri: fotoğrafı olan, mevsiminde, ilgi alanına uyan, bilinen yerler; her gün farklı sıra */
function usePicks(n = 8): Place[] {
  const { places, stats } = useStore();
  const { interests } = usePrefs();
  return useMemo(() => {
    const g = forYouGroups(interests), day = Math.floor(Date.now() / 864e5);
    const hash = (s: string) => { let h = day * 2654435761; for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 2246822519); return ((h >>> 0) % 1000) / 1000; };
    const scored = places.filter((p) => photoOf(p.id) && !p.closed).map((p) => {
      const s = stats(p.id);
      return { p, v: (p.t || 2) * 0.9 + (inSeason(p) ? 1.4 : 0) + (g.has(groupOf(p.c)) ? 1.6 : 0) + Math.log10(1 + s.visits) * 0.6 + hash(p.id) * 2.2 };
    }).sort((a, b) => b.v - a.v);
    // aynı ilden en fazla iki yer: dizi çeşitli olsun
    const out: Place[] = [], per: Record<string, number> = {};
    for (const x of scored) { if ((per[x.p.il] || 0) >= 2) continue; per[x.p.il] = (per[x.p.il] || 0) + 1; out.push(x.p); if (out.length >= n) break; }
    return out;
  }, [places, stats, interests, n]);
}

/* süzülen ışık parçacıkları (yerel sürücüde, JS'i meşgul etmez) */
function Particles({ h }: { h: number }) {
  const { width } = useWindowDimensions();
  const ps = useMemo(() => Array.from({ length: 14 }, (_, i) => ({
    x: ((i * 37) % 100) / 100, r: 3 + ((i * 7) % 6), dur: 9000 + ((i * 1733) % 7000), delay: (i * 811) % 6000, a: new Animated.Value(0),
  })), []);
  useEffect(() => {
    if (reduceMotion()) return;
    const loops = ps.map((p) => Animated.loop(Animated.sequence([Animated.delay(p.delay), Animated.timing(p.a, { toValue: 1, duration: p.dur, easing: Easing.linear, useNativeDriver: true }), Animated.timing(p.a, { toValue: 0, duration: 0, useNativeDriver: true })])));
    loops.forEach((l) => l.start());
    return () => loops.forEach((l) => l.stop());
  }, [ps]);
  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      {ps.map((p, i) => (
        <Animated.View key={i} style={{
          position: 'absolute', left: p.x * width, top: 0, width: p.r * 2, height: p.r * 2, borderRadius: p.r,
          backgroundColor: isDark ? `rgba(${C.accentRgb},0.9)` : `rgba(${C.accentRgb},0.55)`, shadowColor: C.accent, shadowOpacity: 0.9, shadowRadius: 6,
          opacity: p.a.interpolate({ inputRange: [0, 0.15, 0.5, 0.85, 1], outputRange: [0, 0.55, 0.25, 0.5, 0] }),
          transform: [{ translateY: p.a.interpolate({ inputRange: [0, 1], outputRange: [h * 0.95, h * 0.05] }) }, { translateX: p.a.interpolate({ inputRange: [0, 0.5, 1], outputRange: [0, 10, -6] }) }],
        }} />
      ))}
    </View>
  );
}

/* arka plan: iki katman arasında yumuşak geçiş; fotoğraf küçük yüklenip bulanıklaştırılır (hızlı ve ucuz) */
function AmbientBg({ place, h }: { place: Place | undefined; h: number }) {
  const [layers, setLayers] = useState<[string | null, string | null]>([null, null]);
  const front = useRef(0);
  const op = useRef([new Animated.Value(0), new Animated.Value(0)]).current;
  const zoom = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    const ph = place && photoOf(place.id); if (!ph) return;
    const next = 1 - front.current; front.current = next;
    setLayers((l) => { const n = [...l] as [string | null, string | null]; n[next] = ph.url(250); return n; });
    Animated.parallel([
      Animated.timing(op[next], { toValue: 1, duration: 260, easing: Easing.out(Easing.quad), useNativeDriver: true }),
      Animated.timing(op[1 - next], { toValue: 0, duration: 260, easing: Easing.in(Easing.quad), useNativeDriver: true }),
    ]).start();
    // yavaş yakınlaşma (Ken Burns)
    zoom.setValue(0); if (!reduceMotion()) Animated.timing(zoom, { toValue: 1, duration: 9000, easing: Easing.out(Easing.quad), useNativeDriver: true }).start();
  }, [place?.id]); // eslint-disable-line
  return (
    <View pointerEvents="none" style={[StyleSheet.absoluteFill, { height: h, overflow: 'hidden' }]}>
      {layers.map((u, i) => u ? (
        <Animated.Image key={i} source={photoSrc(u)} blurRadius={14} resizeMode="cover"
          style={[StyleSheet.absoluteFill, { opacity: op[i], transform: [{ scale: zoom.interpolate({ inputRange: [0, 1], outputRange: [1.15, 1.3] }) }] }]} />
      ) : null)}
      <Svg style={StyleSheet.absoluteFill} preserveAspectRatio="none">
        <Defs><LinearGradient id="cs" x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor={C.bg} stopOpacity={isDark ? 0.35 : 0.5} />
          <Stop offset="0.55" stopColor={C.bg} stopOpacity={isDark ? 0.62 : 0.72} />
          <Stop offset="1" stopColor={C.bg} stopOpacity={1} />
        </LinearGradient></Defs>
        <Rect x="0" y="0" width="100%" height="100%" fill="url(#cs)" />
      </Svg>
      <Particles h={h} />
    </View>
  );
}

/* yer adı kelime kelime bulanıktan netleşir gibi yukarı süzülür */
function RevealTitle({ text, style }: { text: string; style: any }) {
  const words = text.split(' ');
  const vs = useMemo(() => words.map(() => new Animated.Value(reduceMotion() ? 1 : 0)), [text]); // eslint-disable-line
  useEffect(() => { if (!reduceMotion()) Animated.stagger(38, vs.map((v) => Animated.spring(v, { toValue: 1, ...SPRING }))).start(); }, [vs]);
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap' }} accessible accessibilityRole="header" accessibilityLabel={text}>
      {words.map((w, i) => (
        <Animated.Text key={i} style={[style, { opacity: vs[i], transform: [{ translateY: vs[i].interpolate({ inputRange: [0, 1], outputRange: [14, 0] }) }] }]}>{w + (i < words.length - 1 ? ' ' : '')}</Animated.Text>
      ))}
    </View>
  );
}

/* tek kart: kaydırma konumuna göre eğim, ölçek ve karartma (hepsi yerel sürücüde) */
function Card({ p, i, x, onPress }: { p: Place; i: number; x: InstanceType<typeof Animated.Value>; onPress: () => void }) {
  const ph = photoOf(p.id)!;
  const r = [(i - 2) * ITEM, (i - 1) * ITEM, i * ITEM, (i + 1) * ITEM, (i + 2) * ITEM];
  return (
    <Animated.View style={{ width: CARD, height: CARD_H, marginRight: GAP, transform: [
      { perspective: 800 },
      { rotateY: x.interpolate({ inputRange: r, outputRange: ['-22deg', '-16deg', '0deg', '16deg', '22deg'], extrapolate: 'clamp' }) },
      { scale: x.interpolate({ inputRange: r, outputRange: [0.8, 0.88, 1, 0.88, 0.8], extrapolate: 'clamp' }) },
    ] }}>
      <Pressable onPress={onPress} onLongPress={() => showPreview(p.id)} delayLongPress={380} style={{ flex: 1, borderRadius: 22, overflow: 'hidden', backgroundColor: C.line }} accessibilityRole="button" accessibilityLabel={p.n}>
        <FadeImage source={photoSrc(ph.url(330))} style={StyleSheet.absoluteFill} resizeMode="cover" />
        <Svg style={StyleSheet.absoluteFill} preserveAspectRatio="none">
          <Defs><LinearGradient id={`cg${i}`} x1="0" y1="0" x2="0" y2="1"><Stop offset="0.5" stopColor="#000" stopOpacity={0} /><Stop offset="1" stopColor="#000" stopOpacity={0.7} /></LinearGradient></Defs>
          <Rect x="0" y="0" width="100%" height="100%" fill={`url(#cg${i})`} />
        </Svg>
        <Text style={{ position: 'absolute', left: 10, right: 10, bottom: 10, color: '#FFFFFF', fontWeight: '800', fontSize: 14 }} numberOfLines={2}>{p.n}</Text>
        {/* yandaki kartlar kararır, öndeki parlak ve beyaz çerçeveli */}
        <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, { backgroundColor: '#000', opacity: x.interpolate({ inputRange: r, outputRange: [0.5, 0.38, 0, 0.38, 0.5], extrapolate: 'clamp' }) }]} />
        <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, { borderRadius: 22, borderWidth: 2, borderColor: 'rgba(255,255,255,0.9)', opacity: x.interpolate({ inputRange: [r[1] + ITEM * 0.5, r[2], r[3] - ITEM * 0.5], outputRange: [0, 1, 0], extrapolate: 'clamp' }) }]} />
      </Pressable>
    </Animated.View>
  );
}

/* "Bu yer için" kartları: odak değişince sırayla süzülerek gelir */
function ActCards({ p }: { p: Place }) {
  const { t, num, lang } = useT();
  const { places, visited } = useStore();
  const { push } = useNav();
  const hours = useHours();
  const open = isOpenNow(hours, p.id);
  const sun = useMemo(() => sunTimes(p.lat, p.lng), [p.id]); // eslint-disable-line
  const inIl = useMemo(() => places.filter((x) => x.il === p.il), [places, p.il]);
  const seen = inIl.filter((x) => visited.has(x.id)).length;
  const goal = Math.min(inIl.length, seen < 3 ? 3 : seen < 5 ? 5 : seen < 10 ? 10 : inIl.length);
  const months = bestMonths(p);
  const cards: { k: string; head: string; body: string; sub?: string; prog?: number; go: () => void }[] = [
    { k: 'il', head: t('{1} Kâşifi', p.il), body: `🏅 ${num(seen)} / ${num(goal)}`, prog: goal ? seen / goal : 0, go: () => push({ name: 'city', il: p.il, subs: [] }) },
    ...(open != null ? [{ k: 'h', head: t('Ziyaret saatleri'), body: open ? `🟢 ${t('Şu an açık')}` : `🔴 ${t('Şu an kapalı')}`, sub: t('Saatleri gör'), go: () => push({ name: 'place', id: p.id }) }] : []),
    ...(sun.set ? [{ k: 's', head: t('Fotoğraf saati'), body: `🌅 ${trClock(sun.set)}`, sub: t('Gün batımı'), go: () => push({ name: 'place', id: p.id }) }] : []),
    ...(months.length && months.length < 12 ? [{ k: 'm', head: t('En güzel zamanı'), body: `🗓 ${monthsText(months, lang)}`, sub: inSeason(p) ? t('Tam mevsimi') : undefined, go: () => push({ name: 'place', id: p.id }) }] : []),
  ];
  const vs = useMemo(() => cards.map(() => new Animated.Value(reduceMotion() ? 1 : 0)), [p.id]); // eslint-disable-line
  useEffect(() => { if (!reduceMotion()) Animated.stagger(45, vs.map((v) => Animated.spring(v, { toValue: 1, ...SPRING }))).start(); }, [vs]);
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 10, paddingHorizontal: 16, paddingBottom: 6 }}>
      {cards.map((c, i) => (
        <Animated.View key={c.k} style={{ opacity: vs[i] || 1, transform: [{ translateY: (vs[i] || new Animated.Value(1)).interpolate({ inputRange: [0, 1], outputRange: [14, 0] }) }] }}>
          <Pressable onPress={c.go} style={st.act} accessibilityRole="button">
            <Text style={st.actHead} numberOfLines={1}>{c.head.toLocaleUpperCase(lang)}</Text>
            <Text style={st.actBody} numberOfLines={1}>{c.body}</Text>
            {c.prog != null ? <Bar v={c.prog} /> : !!c.sub && <Text style={st.actSub} numberOfLines={1}>{c.sub}</Text>}
          </Pressable>
        </Animated.View>
      ))}
    </ScrollView>
  );
}
function Bar({ v }: { v: number }) {
  const a = useRef(new Animated.Value(0)).current;
  const [w, setW] = useState(0);
  useEffect(() => { Animated.spring(a, { toValue: Math.max(0, Math.min(1, v)), stiffness: 120, damping: 20, mass: 1, useNativeDriver: true }).start(); }, [v, a]);
  return (
    <View onLayout={(e) => setW(e.nativeEvent.layout.width)} style={{ height: 5, borderRadius: 3, backgroundColor: C.chipLine, marginTop: 9, overflow: 'hidden' }}>
      <Animated.View style={{ position: 'absolute', left: 0, top: 0, bottom: 0, width: w, backgroundColor: C.accent, borderRadius: 3,
        transform: [{ translateX: a.interpolate({ inputRange: [0, 1], outputRange: [-w, 0] }) }] }} />
    </View>
  );
}

export function CinemaHero({ top, compact }: { top: React.ReactNode; compact?: boolean }) {
  const { t, lang } = useT();
  const { width } = useWindowDimensions();
  const { push } = useNav();
  const picks = usePicks(8);
  const N = picks.length;
  const data = useMemo(() => (N ? [...picks, ...picks, ...picks] : []), [picks, N]);
  const x = useRef(new Animated.Value(N * ITEM)).current;
  const sv = useRef<any>(null);
  const [cur, setCur] = useState(N);   // kopyalar içindeki indeks; yer = cur % N
  const curRef = useRef(cur);
  const [h, setH] = useState(560);
  useEffect(() => { // yerler yüklenince ortadaki kopyaya git
    if (!N) return; curRef.current = N; setCur(N); x.setValue(N * ITEM);
    requestAnimationFrame(() => sv.current?.scrollTo?.({ x: N * ITEM, animated: false }));
  }, [N]); // eslint-disable-line
  useEffect(() => {
    const id = x.addListener(({ value }) => {
      const i = Math.round(value / ITEM);
      if (i !== curRef.current) { const sameP = N && i % N === curRef.current % N; curRef.current = i; setCur(i); if (!sameP) feel.focus(); }
    });
    return () => x.removeListener(id);
  }, [x, N]);
  // kaydırma bitince ortadaki kopyaya sessizce atla: son kart ilkinin solunda durur, dizi hiç bitmez
  const recentre = () => {
    const i = curRef.current;
    if (!N || (i >= N && i < 2 * N)) return;
    const j = i < N ? i + N : i - N; curRef.current = j; setCur(j);
    sv.current?.scrollTo?.({ x: j * ITEM, animated: false });
  };
  const p = N ? picks[cur % N] : undefined;
  const pad = (width - CARD) / 2;
  return (
    <View onLayout={(e) => setH(e.nativeEvent.layout.height + 40)}>
      <AmbientBg place={p} h={h} />
      {top}
      {!!p && !compact && <>
      <View style={{ paddingHorizontal: 16, marginTop: 18, minHeight: 92 }}>
        <Text style={st.kick}>{t('Bugün için öneri').toLocaleUpperCase(lang)}</Text>
        <RevealTitle key={p.id} text={p.n} style={st.title} />
        <Text style={st.sub} numberOfLines={1}>{`${p.il} · ${t(catName(p.c))}`}</Text>
      </View>
      <Animated.ScrollView ref={sv} horizontal showsHorizontalScrollIndicator={false} decelerationRate="fast" snapToInterval={ITEM} disableIntervalMomentum
        contentOffset={{ x: curRef.current * ITEM, y: 0 }} contentContainerStyle={{ paddingHorizontal: pad, paddingVertical: 14 }} scrollEventThrottle={16}
        onScroll={Animated.event([{ nativeEvent: { contentOffset: { x } } }], { useNativeDriver: true })}
        onMomentumScrollEnd={recentre} onScrollEndDrag={(e: any) => { if (!e?.nativeEvent?.velocity?.x) setTimeout(recentre, 60); }}>
        {data.map((q, i) => (
          <Card key={`${q.id}-${i}`} p={q} i={i} x={x}
            onPress={() => (i === curRef.current ? push({ name: 'place', id: q.id }) : sv.current?.scrollTo?.({ x: i * ITEM, animated: true }))} />
        ))}
      </Animated.ScrollView>
      <Text style={[st.sec, { paddingHorizontal: 16 }]}>{t('Bu yer için').toLocaleUpperCase(lang)}</Text>
      <ActCards key={p.id} p={p} />
      </>}
    </View>
  );
}

const st = StyleSheet.create({
  kick: { color: C.accent, fontWeight: '800', fontSize: 12.5, letterSpacing: 1.2 },
  title: { color: C.ink, fontSize: 30, fontWeight: '900', letterSpacing: -0.4, marginTop: 4 },
  sub: { color: C.muted, marginTop: 4, fontSize: 14.5 },
  sec: { color: C.muted, fontSize: 12.5, fontWeight: '800', letterSpacing: 1, marginTop: 2, marginBottom: 8 },
  act: { width: 176, minHeight: 88, borderRadius: R.lg, padding: 12, backgroundColor: isDark ? 'rgba(255,255,255,0.07)' : 'rgba(255,255,255,0.7)', borderWidth: 1, borderColor: C.chipLine },
  actHead: { color: C.muted, fontSize: 11, fontWeight: '800', letterSpacing: 0.6 },
  actBody: { color: C.ink, fontSize: 15.5, fontWeight: '800', marginTop: 6 },
  actSub: { color: C.muted, fontSize: 12.5, marginTop: 3 },
  toast: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 10, paddingRight: 14, borderRadius: 18, overflow: 'hidden',
    backgroundColor: isDark ? 'rgba(20,16,16,0.96)' : 'rgba(30,26,26,0.95)', borderWidth: 1, borderColor: 'rgba(255,255,255,0.12)',
    shadowColor: '#000', shadowOpacity: 0.4, shadowRadius: 16, shadowOffset: { width: 0, height: 8 } },
  medal: { width: 46, height: 46, borderRadius: 14, alignItems: 'center', justifyContent: 'center', backgroundColor: '#E2B24A', borderWidth: 1, borderColor: '#F7D774',
    shadowColor: '#F7D774', shadowOpacity: 0.6, shadowRadius: 12 },
  tHead: { color: '#C9BDB6', fontSize: 11, fontWeight: '800', letterSpacing: 0.6 },
  tTitle: { color: '#FFFFFF', fontSize: 15.5, fontWeight: '800', marginTop: 1 },
  tSub: { color: '#C9BDB6', fontSize: 12.5, marginTop: 1 },
});

/* =========================================================================
   Rozet bildirimi (PS5 kupa bildirimi gibi): üstten yaylanarak kayan altın kart, parlama ve zil sesi
   ========================================================================= */
type BadgeMsg = { icon: string; title: string; sub?: string };
let showFn: ((m: BadgeMsg) => void) | null = null;
const waiting: BadgeMsg[] = [];
export function showBadge(m: BadgeMsg) { if (showFn) showFn(m); else waiting.push(m); }

export function BadgeToastHost() {
  const { t } = useT();
  const { width } = useWindowDimensions();
  const insets = useSafeTop();
  const [m, setM] = useState<BadgeMsg | null>(null);
  const y = useRef(new Animated.Value(0)).current;      // 0 gizli, 1 görünür
  const shine = useRef(new Animated.Value(0)).current;
  const medal = useRef(new Animated.Value(0)).current;
  const queue = useRef<BadgeMsg[]>([]);
  const busy = useRef(false);
  const next = () => {
    const n = queue.current.shift(); if (!n) { busy.current = false; return; }
    busy.current = true; setM(n); y.setValue(0); shine.setValue(0); medal.setValue(0);
    feel.badge();
    Animated.sequence([
      Animated.parallel([
        Animated.spring(y, { toValue: 1, stiffness: 260, damping: 20, mass: 1, useNativeDriver: true }),
        Animated.sequence([Animated.delay(140), Animated.spring(medal, { toValue: 1, stiffness: 300, damping: 12, mass: 1, useNativeDriver: true })]),
        Animated.sequence([Animated.delay(260), Animated.timing(shine, { toValue: 1, duration: 850, easing: Easing.inOut(Easing.quad), useNativeDriver: true })]),
      ]),
      Animated.delay(2300),
      Animated.spring(y, { toValue: 0, stiffness: 320, damping: 30, mass: 1, useNativeDriver: true }),
    ]).start(() => next());
  };
  useEffect(() => {
    showFn = (b) => { queue.current.push(b); if (!busy.current) next(); };
    while (waiting.length) showFn(waiting.shift()!);
    return () => { showFn = null; };
  }, []); // eslint-disable-line
  if (!m) return null;
  return (
    <Animated.View pointerEvents="none" accessibilityLiveRegion="polite" style={{ position: 'absolute', left: 12, right: 12, top: insets + 8, zIndex: 200, elevation: 30,
      transform: [{ translateY: y.interpolate({ inputRange: [0, 1], outputRange: [-(insets + 120), 0] }) }] }}>
      <View style={st.toast}>
        <Animated.View style={[st.medal, { transform: [{ scale: medal.interpolate({ inputRange: [0, 1], outputRange: [0.3, 1] }) }, { rotate: medal.interpolate({ inputRange: [0, 1], outputRange: ['-25deg', '0deg'] }) }] }]}>
          <Text style={{ fontSize: 24 }}>{m.icon}</Text>
        </Animated.View>
        <View style={{ flex: 1 }}>
          <Text style={st.tHead}>{t('Rozet kazandın').toLocaleUpperCase()}</Text>
          <Text style={st.tTitle} numberOfLines={1}>{m.title}</Text>
          {!!m.sub && <Text style={st.tSub} numberOfLines={1}>{m.sub}</Text>}
        </View>
        <Animated.View pointerEvents="none" style={{ position: 'absolute', top: 0, bottom: 0, width: 90, transform: [{ translateX: shine.interpolate({ inputRange: [0, 1], outputRange: [-120, width] }) }, { skewX: '-20deg' }] }}>
          <Svg width={90} height="100%"><Defs><LinearGradient id="ts" x1="0" y1="0" x2="1" y2="0"><Stop offset="0" stopColor="#FFFFFF" stopOpacity={0} /><Stop offset="0.5" stopColor="#FFFFFF" stopOpacity={0.22} /><Stop offset="1" stopColor="#FFFFFF" stopOpacity={0} /></LinearGradient></Defs><Rect x="0" y="0" width="100%" height="100%" fill="url(#ts)" /></Svg>
        </Animated.View>
      </View>
    </Animated.View>
  );
}
function useSafeTop() { return useSafeAreaInsets().top; }

/* il ilerlemesi: bir ilde 3, 5, 10 yer ve ilin tamamı gezilince rozet bildirimi */
export function useIlMilestones() {
  const { t, num } = useT();
  const { visited, places, loading } = useStore();
  const prev = useRef<Set<string> | null>(null);
  useEffect(() => {
    if (loading) return;
    if (!prev.current) { prev.current = new Set(visited); return; }
    const added = [...visited].filter((id) => !prev.current!.has(id));
    prev.current = new Set(visited);
    for (const id of added) {
      const p = places.find((x) => x.id === id); if (!p) continue;
      const inIl = places.filter((x) => x.il === p.il), n = inIl.filter((x) => visited.has(x.id)).length;
      if ([3, 5, 10].includes(n) || n === inIl.length) {
        showBadge({ icon: n === inIl.length ? '👑' : '🏅', title: t('{1} Kâşifi', p.il), sub: t('{1} içinde {2} / {3} yer gezdin', p.il, num(n), num(inIl.length)) });
      }
    }
  }, [visited, loading]); // eslint-disable-line
}

/* =========================================================================
   İl merkezi (PS5 oyun merkezi gibi): büyük il görseli, ilerleme, il madalyaları, öne çıkan yerler
   ========================================================================= */
const TIERS: [number, string][] = [[3, '🥉'], [5, '🥈'], [10, '🥇']];
export function CityHero({ il }: { il: string }) {
  const { t, num, lang } = useT();
  const { width } = useWindowDimensions();
  const { places, stats, visited } = useStore();
  const { push } = useNav();
  const inIl = useMemo(() => places.filter((p) => p.il === il), [places, il]);
  const top = useMemo(() => [...inIl].filter((p) => photoOf(p.id)).sort((a, b) => ((b.t || 2) - (a.t || 2)) || (stats(b.id).visits - stats(a.id).visits)).slice(0, 10), [inIl, stats]);
  const seen = inIl.filter((p) => visited.has(p.id)).length;
  const hero = top[0];
  const H = Math.round(width * 0.72);
  const rise = useRef(new Animated.Value(reduceMotion() ? 1 : 0)).current;
  useEffect(() => { if (!reduceMotion()) Animated.spring(rise, { toValue: 1, ...SPRING }).start(); }, [rise]);
  const tiers: [number, string][] = [...TIERS.filter(([n]) => n < inIl.length), [inIl.length, '👑']];
  return (
    <View style={{ marginHorizontal: -16, marginTop: -16, marginBottom: 8 }}>
      <View style={{ height: H, overflow: 'hidden', backgroundColor: C.line }}>
        {hero && <FadeImage source={photoSrc(photoOf(hero.id)!.url(width * 2))} style={StyleSheet.absoluteFill} resizeMode="cover" />}
        <Svg style={StyleSheet.absoluteFill} preserveAspectRatio="none">
          <Defs><LinearGradient id="ch" x1="0" y1="0" x2="0" y2="1"><Stop offset="0.35" stopColor={C.bg} stopOpacity={0} /><Stop offset="1" stopColor={C.bg} stopOpacity={1} /></LinearGradient></Defs>
          <Rect x="0" y="0" width="100%" height="100%" fill="url(#ch)" />
        </Svg>
        <Animated.View style={{ position: 'absolute', left: 16, right: 16, bottom: 12, opacity: rise, transform: [{ translateY: rise.interpolate({ inputRange: [0, 1], outputRange: [24, 0] }) }] }}>
          <Text style={st.kick}>{t('İl merkezi').toLocaleUpperCase(lang)}</Text>
          <Text style={{ color: C.ink, fontSize: 38, fontWeight: '900', letterSpacing: -0.6 }} accessibilityRole="header">{il}</Text>
        </Animated.View>
      </View>
      <View style={{ paddingHorizontal: 16 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
          <View style={{ flex: 1 }}>
            <Text style={{ color: C.ink, fontWeight: '800', fontSize: 15.5 }}>{t('{1} içinde {2} / {3} yer gezdin', il, num(seen), num(inIl.length))}</Text>
            <Bar v={inIl.length ? seen / inIl.length : 0} />
          </View>
          <View style={{ flexDirection: 'row', gap: 4 }}>
            {tiers.map(([n, ic]) => (
              <View key={n} style={{ alignItems: 'center', opacity: seen >= n ? 1 : 0.3 }} accessibilityLabel={`${ic} ${num(n)}`}>
                <Text style={{ fontSize: 22 }}>{ic}</Text>
                <Text style={{ color: C.muted, fontSize: 10.5, fontWeight: '700' }}>{num(n)}</Text>
              </View>
            ))}
          </View>
        </View>
        {top.length > 1 && <Text style={[st.sec, { marginTop: 18 }]}>{t('Öne çıkan yerler').toLocaleUpperCase(lang)}</Text>}
      </View>
      {top.length > 1 && (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 10, paddingHorizontal: 16 }}>
          {top.map((p) => (
            <Pressable key={p.id} onPress={() => push({ name: 'place', id: p.id })} onLongPress={() => showPreview(p.id)} delayLongPress={380} style={{ width: 132, height: 168, borderRadius: R.lg, overflow: 'hidden', backgroundColor: C.line }} accessibilityRole="button" accessibilityLabel={p.n}>
              <FadeImage source={photoSrc(photoOf(p.id)!.url(330))} style={StyleSheet.absoluteFill} resizeMode="cover" />
              <View style={{ position: 'absolute', left: 0, right: 0, bottom: 0, padding: 8, backgroundColor: 'rgba(0,0,0,0.45)' }}>
                <Text style={{ color: '#FFFFFF', fontWeight: '800', fontSize: 13 }} numberOfLines={2}>{`${visited.has(p.id) ? '✓ ' : ''}${p.n}`}</Text>
              </View>
            </Pressable>
          ))}
        </ScrollView>
      )}
    </View>
  );
}

/* =========================================================================
   Yıl özeti hikâyesi (Spotify Wrapped gibi): tam ekran, sırayla ilerleyen kartlar
   sağa dokun → sonraki, sola dokun → önceki, basılı tut → dur
   ========================================================================= */
export type StorySlide = { emoji: string; big?: number; title: string; sub?: string; photo?: string };
const STORY_MS = 4200;
export function YearStory({ slides, onDone }: { slides: StorySlide[]; onDone: () => void }) {
  const { t, num } = useT();
  const { width } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const [i, setI] = useState(0);
  const prog = useRef(new Animated.Value(0)).current;
  const pop = useRef(new Animated.Value(0)).current;
  const [count, setCount] = useState(0);
  const held = useRef(false);
  const run = (from = 0) => {
    prog.setValue(from);
    Animated.timing(prog, { toValue: 1, duration: STORY_MS * (1 - from), easing: Easing.linear, useNativeDriver: false }).start(({ finished }) => { if (finished) go(1); });
  };
  const iRef = useRef(0); iRef.current = i;
  const go = (d: number) => {
    prog.stopAnimation();
    const n = iRef.current + d;
    if (n >= slides.length) { onDone(); return; }
    if (n < 0) { run(0); return; }
    setI(n);
  };
  useEffect(() => {
    run(0); feel.focus();
    pop.setValue(0); Animated.spring(pop, { toValue: 1, stiffness: 220, damping: 16, mass: 1, useNativeDriver: true }).start();
    // büyük sayı sıfırdan sayarak gelir
    const big = slides[i]?.big; setCount(0);
    if (big) { const a = new Animated.Value(0); const id = a.addListener(({ value }) => setCount(Math.round(value)));
      Animated.timing(a, { toValue: big, duration: Math.min(1200, 300 + big * 40), easing: Easing.out(Easing.cubic), useNativeDriver: false }).start(() => a.removeListener(id)); }
  }, [i]); // eslint-disable-line
  const s = slides[i]; if (!s) return null;
  const hue = [C.accent, '#7C3AED', '#0369A1', '#C2410C', '#0F766E', '#B91C1C'][i % 6];
  return (
    <View style={[StyleSheet.absoluteFill, { zIndex: 50, backgroundColor: '#0E0B0B' }]}>
      {s.photo ? <Image source={{ uri: s.photo }} blurRadius={2} style={[StyleSheet.absoluteFill, { opacity: 0.55 }]} resizeMode="cover" /> : null}
      <Svg style={StyleSheet.absoluteFill} preserveAspectRatio="none">
        <Defs><LinearGradient id="ys" x1="0" y1="0" x2="0.6" y2="1"><Stop offset="0" stopColor={hue} stopOpacity={s.photo ? 0.55 : 0.95} /><Stop offset="1" stopColor="#0E0B0B" stopOpacity={s.photo ? 0.75 : 1} /></LinearGradient></Defs>
        <Rect x="0" y="0" width="100%" height="100%" fill="url(#ys)" />
      </Svg>
      {/* dokunma alanları: sol üçte bir geri, kalanı ileri; basılı tutunca durur */}
      <RNPressable style={StyleSheet.absoluteFill} delayLongPress={220}
        onLongPress={() => { held.current = true; prog.stopAnimation(); }}
        onPressOut={() => { if (held.current) { held.current = false; (prog as any).stopAnimation((v: number) => run(v)); } }}
        onPress={(e: any) => { if (e.nativeEvent.locationX < width / 3) go(-1); else go(1); }} accessibilityRole="button" accessibilityLabel={t('Sonraki')} />
      <View pointerEvents="box-none" style={{ position: 'absolute', left: 10, right: 10, top: insets.top + 8, flexDirection: 'row', gap: 4 }}>
        {slides.map((_, k) => (
          <View key={k} style={{ flex: 1, height: 3, borderRadius: 2, backgroundColor: 'rgba(255,255,255,0.3)', overflow: 'hidden' }}>
            {k < i ? <View style={[StyleSheet.absoluteFill, { backgroundColor: '#FFFFFF' }]} />
              : k === i ? <Animated.View style={{ position: 'absolute', left: 0, top: 0, bottom: 0, backgroundColor: '#FFFFFF', width: prog.interpolate({ inputRange: [0, 1], outputRange: ['0%', '100%'] }) }} /> : null}
          </View>
        ))}
      </View>
      <Pressable onPress={onDone} hitSlop={12} style={{ position: 'absolute', right: 14, top: insets.top + 20, width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(0,0,0,0.3)' }} accessibilityRole="button" accessibilityLabel={t('Kapat')}>
        <Text style={{ color: '#FFFFFF', fontSize: 18 }}>✕</Text>
      </Pressable>
      <View pointerEvents="none" style={{ position: 'absolute', left: 24, right: 24, top: '28%' }}>
        <Animated.Text style={{ fontSize: 56, opacity: pop, transform: [{ scale: pop.interpolate({ inputRange: [0, 1], outputRange: [0.4, 1] }) }, { rotate: pop.interpolate({ inputRange: [0, 1], outputRange: ['-18deg', '0deg'] }) }] }}>{s.emoji}</Animated.Text>
        {s.big != null && <Animated.Text style={{ color: '#FFFFFF', fontSize: 84, fontWeight: '900', letterSpacing: -2, marginTop: 6, opacity: pop }}>{num(count)}</Animated.Text>}
        <Animated.Text style={{ color: '#FFFFFF', fontSize: 28, fontWeight: '900', lineHeight: 34, marginTop: 8, opacity: pop, transform: [{ translateY: pop.interpolate({ inputRange: [0, 1], outputRange: [20, 0] }) }] }}>{s.title}</Animated.Text>
        {!!s.sub && <Animated.Text style={{ color: 'rgba(255,255,255,0.8)', fontSize: 16.5, lineHeight: 23, marginTop: 10, opacity: pop }}>{s.sub}</Animated.Text>}
      </View>
      {i === slides.length - 1 && (
        <View style={{ position: 'absolute', left: 24, right: 24, bottom: insets.bottom + 32 }}>
          <Pressable onPress={onDone} style={{ height: 52, borderRadius: 26, backgroundColor: '#FFFFFF', alignItems: 'center', justifyContent: 'center' }} accessibilityRole="button">
            <Text style={{ color: '#14110F', fontWeight: '900', fontSize: 16 }}>{t('Özetimi gör ve paylaş')}</Text>
          </Pressable>
        </View>
      )}
    </View>
  );
}
