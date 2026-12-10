import React, { useEffect, useRef, useState } from 'react';
import { Animated, Easing, Image, Pressable as RNPressable, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import Svg, { Defs, RadialGradient, Rect, Stop } from 'react-native-svg';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Pressable, reduceMotion } from './Tap';
import { feel } from '../lib/feel';
import { C } from '../theme';
import { useT } from '../i18n';
import { useStore } from '../lib/store';
import { useNav, useToast } from '../lib/ui';
import { photoOf, photoSrc } from '../data/photos';
import { catName } from '../data/catalog';

/* 3. grup: sevilen küçük detaylar */

/* --- küçük olay yolu: uçan resim indiğinde sekme zıplar --- */
type Fn = (tab: string) => void;
const landSubs = new Set<Fn>();
export const onLand = (f: Fn) => { landSubs.add(f); return () => { landSubs.delete(f); }; };

/* parmağın altında yanan ışık: basılan noktada temanın renginde yumuşak bir parıltı */
export function GlowPressable({ style, children, onPressIn, onPressOut, ...rest }: any) {
  const a = useRef(new Animated.Value(0)).current;
  const [pt, setPt] = useState({ x: -200, y: -200 });
  return (
    <Pressable {...rest} style={[style, { overflow: 'hidden' }]}
      onPressIn={(e: any) => { setPt({ x: e.nativeEvent.locationX, y: e.nativeEvent.locationY }); if (!reduceMotion()) Animated.timing(a, { toValue: 1, duration: 120, useNativeDriver: true }).start(); onPressIn?.(e); }}
      onPressOut={(e: any) => { Animated.timing(a, { toValue: 0, duration: 260, useNativeDriver: true }).start(); onPressOut?.(e); }}>
      <Animated.View pointerEvents="none" style={{ position: 'absolute', left: pt.x - 90, top: pt.y - 90, width: 180, height: 180, opacity: a, transform: [{ scale: a.interpolate({ inputRange: [0, 1], outputRange: [0.6, 1] }) }] }}>
        <Svg width={180} height={180}>
          <Defs><RadialGradient id="gl" cx="50%" cy="50%" r="50%"><Stop offset="0" stopColor={C.accent} stopOpacity={0.42} /><Stop offset="1" stopColor={C.accent} stopOpacity={0} /></RadialGradient></Defs>
          <Rect x="0" y="0" width="180" height="180" fill="url(#gl)" />
        </Svg>
      </Animated.View>
      {children}
    </Pressable>
  );
}

/* çift dokunarak favorileme: büyük kalp patlar, etrafa küçük kalpler saçılır */
export function DoubleTapHeart({ onDouble, children, style }: { onDouble: () => void; children: React.ReactNode; style?: any }) {
  const last = useRef(0);
  const [burst, setBurst] = useState<{ x: number; y: number; k: number } | null>(null);
  return (
    <View style={style}>
      <Pressable scale={false as any} style={style?.flex ? { flex: 1 } : undefined} onPress={(e: any) => {
        const n = Date.now();
        if (n - last.current < 300) { last.current = 0; setBurst({ x: e.nativeEvent.locationX, y: e.nativeEvent.locationY, k: n }); feel.tap(); onDouble(); }
        else last.current = n;
      }} accessibilityHint="Çift dokununca favorilere eklenir">
        {children}
      </Pressable>
      {burst && <Heart key={burst.k} x={burst.x} y={burst.y} onEnd={() => setBurst(null)} />}
    </View>
  );
}
function Heart({ x, y, onEnd }: { x: number; y: number; onEnd: () => void }) {
  const s = useRef(new Animated.Value(0)).current, f = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    Animated.parallel([
      Animated.sequence([Animated.spring(s, { toValue: 1, stiffness: 320, damping: 11, mass: 1, useNativeDriver: true }), Animated.delay(260), Animated.timing(s, { toValue: 1.6, duration: 220, useNativeDriver: true })]),
      Animated.timing(f, { toValue: 1, duration: 700, easing: Easing.out(Easing.cubic), useNativeDriver: true }),
    ]).start(onEnd);
  }, []); // eslint-disable-line
  const op = s.interpolate({ inputRange: [0, 0.3, 1, 1.6], outputRange: [0, 1, 1, 0] });
  return (
    <View pointerEvents="none" style={{ position: 'absolute', left: x - 60, top: y - 60, width: 120, height: 120, alignItems: 'center', justifyContent: 'center' }}>
      {[0, 1, 2, 3, 4, 5].map((i) => {
        const ang = (i / 6) * Math.PI * 2 - Math.PI / 2;
        return <Animated.Text key={i} style={{ position: 'absolute', fontSize: 16, color: C.accent, opacity: f.interpolate({ inputRange: [0, 0.2, 1], outputRange: [0, 1, 0] }),
          transform: [{ translateX: f.interpolate({ inputRange: [0, 1], outputRange: [0, Math.cos(ang) * 58] }) }, { translateY: f.interpolate({ inputRange: [0, 1], outputRange: [0, Math.sin(ang) * 58] }) }] }}>♥</Animated.Text>;
      })}
      <Animated.Text style={{ fontSize: 84, color: '#FFFFFF', textShadowColor: 'rgba(0,0,0,0.35)', textShadowRadius: 12, opacity: op, transform: [{ scale: s }] }}>♥</Animated.Text>
    </View>
  );
}

/* listeye ekleyince yerin küçük resmi Planla sekmesine uçar; sekme inişte zıplar */
type Fly = { uri?: string; emoji?: string; x: number; y: number; tab: string; k: number; pill?: string };
let flyFn: ((f: Fly) => void) | null = null;
/* pill verilirse (sekme çubuğu bir sayfanın altında kalmışsa) resim alttaki küçük bir "Gezi listen" etiketine uçar */
export function flyTo(tab: string, from: { x: number; y: number }, uri?: string, pill?: string, emoji = '📍') { flyFn?.({ uri, emoji, x: from.x, y: from.y, tab, k: Date.now(), pill }); }
const TAB_ORDER = ['map', 'explore', 'plan', 'photos'];
export function FlyHost() {
  const [f, setF] = useState<Fly | null>(null);
  useEffect(() => { flyFn = setF; return () => { flyFn = null; }; }, []);
  return f ? <Flyer key={f.k} f={f} onEnd={() => { landSubs.forEach((g) => g(f.tab)); setF(null); }} /> : null;
}
function Flyer({ f, onEnd }: { f: Fly; onEnd: () => void }) {
  const { width, height } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const p = useRef(new Animated.Value(0)).current;
  const i = Math.max(0, TAB_ORDER.indexOf(f.tab));
  const tx = f.pill ? width / 2 : (width / 4) * (i + 0.5), ty = height - insets.bottom - (f.pill ? 46 : 34);
  const pill = useRef(new Animated.Value(0)).current, land = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    if (reduceMotion()) { onEnd(); return; }
    if (f.pill) Animated.spring(pill, { toValue: 1, stiffness: 300, damping: 22, mass: 1, useNativeDriver: true }).start();
    Animated.timing(p, { toValue: 1, duration: 620, easing: Easing.bezier(0.4, 0, 0.2, 1), useNativeDriver: true }).start(() => {
      if (!f.pill) { onEnd(); return; }
      feel.tap(); land.setValue(0);
      Animated.sequence([Animated.spring(land, { toValue: 1, stiffness: 420, damping: 9, mass: 1, useNativeDriver: true }), Animated.delay(700),
        Animated.timing(pill, { toValue: 0, duration: 200, useNativeDriver: true })]).start(onEnd);
    });
  }, []); // eslint-disable-line
  // yay çizerek uçar: yatayda düz, dikeyde önce yukarı sonra aşağı
  const lift = Math.min(140, Math.abs(ty - f.y) * 0.5 + 60);
  return (
    <>
    {!!f.pill && (
      <Animated.View pointerEvents="none" style={{ position: 'absolute', left: 0, right: 0, bottom: insets.bottom + 26, alignItems: 'center', zIndex: 299, elevation: 39, opacity: pill,
        transform: [{ translateY: pill.interpolate({ inputRange: [0, 1], outputRange: [30, 0] }) }, { scale: land.interpolate({ inputRange: [0, 0.5, 1], outputRange: [1, 1.12, 1] }) }] }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 16, height: 40, borderRadius: 20, backgroundColor: C.solid }}>
          <Text style={{ fontSize: 16 }}>🧳</Text><Text style={{ color: '#FFFFFF', fontWeight: '800' }}>{f.pill}</Text>
        </View>
      </Animated.View>
    )}
    <Animated.View pointerEvents="none" style={{ position: 'absolute', left: 0, top: 0, zIndex: 300, elevation: 40,
      transform: [
        { translateX: p.interpolate({ inputRange: [0, 1], outputRange: [f.x - 28, tx - 28] }) },
        { translateY: p.interpolate({ inputRange: [0, 0.35, 1], outputRange: [f.y - 28, Math.min(f.y, ty) - lift, ty - 28] }) },
        { scale: p.interpolate({ inputRange: [0, 0.2, 1], outputRange: [0.6, 1.1, 0.35] }) },
      ], opacity: p.interpolate({ inputRange: [0, 0.85, 1], outputRange: [1, 1, 0] }) }}>
      {f.uri ? <Image source={{ uri: f.uri, headers: { 'User-Agent': 'TurkiyeGeziRehberi/1.0' } } as any} style={{ width: 56, height: 56, borderRadius: 16, borderWidth: 2, borderColor: '#FFFFFF' }} />
        : <View style={{ width: 56, height: 56, borderRadius: 16, backgroundColor: C.accent, alignItems: 'center', justifyContent: 'center' }}><Text style={{ fontSize: 26 }}>{f.emoji}</Text></View>}
    </Animated.View>
    </>
  );
}

/* sekme ikonu: seçilince ya da üstüne bir şey uçup inince yaylanarak zıplar */
export function BounceIcon({ tab, on, children }: { tab: string; on: boolean; children: React.ReactNode }) {
  const s = useRef(new Animated.Value(1)).current;
  const first = useRef(true);
  const bounce = () => { if (reduceMotion()) return; s.setValue(0.7); Animated.spring(s, { toValue: 1, stiffness: 420, damping: 9, mass: 1, useNativeDriver: true }).start(); };
  useEffect(() => { if (first.current) { first.current = false; return; } if (on) bounce(); }, [on]); // eslint-disable-line
  useEffect(() => onLand((t) => { if (t === tab) { bounce(); feel.tap(); } }), [tab]); // eslint-disable-line
  return <Animated.View style={{ transform: [{ scale: s }] }}>{children}</Animated.View>;
}

/* arama kutusunda dönen örnekler: boşken yer adları yukarı kayarak değişir */
export function RotatingHint({ items, visible, style }: { items: string[]; visible: boolean; style?: any }) {
  const [i, setI] = useState(0);
  const a = useRef(new Animated.Value(1)).current;
  useEffect(() => {
    if (!visible || items.length < 2) return;
    const id = setInterval(() => {
      Animated.timing(a, { toValue: 0, duration: 160, useNativeDriver: true }).start(() => {
        setI((k) => (k + 1) % items.length); a.setValue(0);
        Animated.spring(a, { toValue: 1, stiffness: 260, damping: 22, mass: 1, useNativeDriver: true }).start();
      });
    }, 2800);
    return () => clearInterval(id);
  }, [visible, items.length, a]);
  if (!visible || !items.length) return null;
  return (
    <Animated.Text pointerEvents="none" numberOfLines={1} style={[style, { opacity: a, transform: [{ translateY: a.interpolate({ inputRange: [0, 1], outputRange: [10, 0] }) }] }]}>
      {items[i % items.length]}
    </Animated.Text>
  );
}

/* canlı boş ekran simgesi: hafifçe süzülür */
export function FloatIcon({ icon, size = 52 }: { icon: string; size?: number }) {
  const a = useRef(new Animated.Value(0)).current;
  const inA = useRef(new Animated.Value(reduceMotion() ? 1 : 0)).current;
  useEffect(() => {
    if (reduceMotion()) return;
    Animated.spring(inA, { toValue: 1, stiffness: 200, damping: 14, mass: 1, useNativeDriver: true }).start();
    const l = Animated.loop(Animated.sequence([
      Animated.timing(a, { toValue: 1, duration: 1600, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
      Animated.timing(a, { toValue: 0, duration: 1600, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
    ]));
    l.start(); return () => l.stop();
  }, [a, inA]);
  return (
    <Animated.Text style={{ fontSize: size, textAlign: 'center', opacity: inA, transform: [{ scale: inA.interpolate({ inputRange: [0, 1], outputRange: [0.5, 1] }) }, { translateY: a.interpolate({ inputRange: [0, 1], outputRange: [0, -8] }) }, { rotate: a.interpolate({ inputRange: [0, 1], outputRange: ['-4deg', '4deg'] }) }] }}>{icon}</Animated.Text>
  );
}
export const fxStyles = StyleSheet.create({ abs: { position: 'absolute' } });

/* =========================================================================
   4. grup: basılı tutunca önizleme — arka plan yerin bulanık fotoğrafı olur, ortada önizleme kartı
   ve hızlı düğmeler (Gittim, Favori, Rota) çıkar; karta dokununca yer sayfası açılır
   ========================================================================= */
let previewFn: ((id: string) => void) | null = null;
export const showPreview = (id: string) => { feel.tap(); previewFn?.(id); };
export function PreviewHost() {
  const { t, num } = useT();
  const { width } = useWindowDimensions();
  const { byId, stats, visited, faved, toggle } = useStore();
  const { push } = useNav();
  const toast = useToast();
  const [id, setId] = useState<string | null>(null);
  const a = useRef(new Animated.Value(0)).current;
  useEffect(() => { previewFn = (x) => { setId(x); a.setValue(0); Animated.spring(a, { toValue: 1, stiffness: 340, damping: 24, mass: 1, useNativeDriver: true }).start(); }; return () => { previewFn = null; }; }, [a]);
  const close = (then?: () => void) => Animated.timing(a, { toValue: 0, duration: 160, useNativeDriver: true }).start(() => { setId(null); then?.(); });
  const p = id ? byId(id) : undefined;
  if (!p) return null;
  const ph = photoOf(p.id), s = stats(p.id), v = visited.has(p.id), f = faved.has(p.id);
  const tog = (k: 'visits' | 'favorites') => { const on = !(k === 'visits' ? visited : faved).has(p.id); feel.tap(); if (on) toast(k === 'visits' ? 'Gittiğin yerlere eklendi' : 'Favorilere eklendi'); toggle(k, p.id).catch(() => {}); };
  const W = Math.min(360, width - 48);
  return (
    <View style={[StyleSheet.absoluteFill, { zIndex: 250, elevation: 45, alignItems: 'center', justifyContent: 'center' }]}>
      <Animated.View style={[StyleSheet.absoluteFill, { opacity: a }]}>
        {ph ? <Image source={photoSrc(ph.url(120))} blurRadius={18} style={StyleSheet.absoluteFill} resizeMode="cover" /> : null}
        <RNPressable onPress={() => close()} style={[StyleSheet.absoluteFill, { backgroundColor: 'rgba(0,0,0,0.6)' }]} accessibilityRole="button" accessibilityLabel={t('Kapat')} />
      </Animated.View>
      <Animated.View style={{ width: W, borderRadius: 24, overflow: 'hidden', backgroundColor: C.surface, opacity: a,
        transform: [{ scale: a.interpolate({ inputRange: [0, 1], outputRange: [0.85, 1] }) }, { translateY: a.interpolate({ inputRange: [0, 1], outputRange: [24, 0] }) }] }}>
        <Pressable scale={false} onPress={() => close(() => push({ name: 'place', id: p.id }))} accessibilityRole="button" accessibilityLabel={p.n}>
          {ph ? <Image source={photoSrc(ph.url(W * 2))} style={{ width: W, height: Math.round(W * 0.62), backgroundColor: C.line }} resizeMode="cover" /> : null}
          <View style={{ padding: 14 }}>
            <Text style={{ color: C.accent, fontSize: 12, fontWeight: '800', letterSpacing: 0.6 }}>{`${p.il} · ${t(catName(p.c))}`.toLocaleUpperCase()}</Text>
            <Text style={{ color: C.ink, fontSize: 22, fontWeight: '900', marginTop: 2 }} numberOfLines={2}>{p.n}</Text>
            <Text style={{ color: C.muted, marginTop: 2 }}>{s.count ? `★ ${num(s.rating, 1)} · ${t('({1} yorum)', num(s.count))}` : t('Henüz puan yok')}</Text>
          </View>
        </Pressable>
        <View style={{ flexDirection: 'row', borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: C.line }}>
          {[
            [v ? `✓ ${t('Gittim')}` : t('Gittim mi?'), () => tog('visits'), v],
            [f ? `♥ ${t('Favoride')}` : `♡ ${t('Favori')}`, () => tog('favorites'), f],
            [`🧭 ${t('Yol tarifi')}`, () => close(() => push({ name: 'route', id: p.id })), false],
          ].map(([l, fn, on], i) => (
            <Pressable key={i} onPress={fn as () => void} style={{ flex: 1, paddingVertical: 14, alignItems: 'center', borderLeftWidth: i ? StyleSheet.hairlineWidth : 0, borderLeftColor: C.line }} accessibilityRole="button">
              <Text style={{ fontWeight: '800', color: on ? C.accent : C.ink }} numberOfLines={1}>{l as string}</Text>
            </Pressable>
          ))}
        </View>
      </Animated.View>
    </View>
  );
}

/* şekil değiştiren düğme zemini: basınca köşeler yuvarlaktan daha köşeliye yaylanarak geçer (Material 3 Expressive) */
export function useMorph(h = 46) {
  const r = useRef(new Animated.Value(0)).current;
  const go = (v: number) => { if (!reduceMotion()) Animated.spring(r, { toValue: v, stiffness: 520, damping: v ? 26 : 14, mass: 1, useNativeDriver: false }).start(); };
  return { r, radius: r.interpolate({ inputRange: [0, 1], outputRange: [h / 2, Math.min(14, h / 3.2)] }), onPressIn: () => go(1), onPressOut: () => go(0) };
}

/* =========================================================================
   Yerinden açılan katman: açıldığı yere göre (köşe/kenar) büyüyerek gelir (origin-aware).
   origin: 'tr' sağ üst, 'br' sağ alt, 't' üst, 'b' alt, 'c' orta; delay ile sıralı giriş
   ========================================================================= */
export function Pop({ children, origin = 'c', delay = 0, from = 0.9, style, pointerEvents }: { children: React.ReactNode; origin?: 'c' | 't' | 'b' | 'l' | 'r' | 'tr' | 'tl' | 'br' | 'bl'; delay?: number; from?: number; style?: any; pointerEvents?: any }) {
  const a = useRef(new Animated.Value(reduceMotion() ? 1 : 0)).current;
  const [sz, setSz] = useState({ w: 0, h: 0 });
  useEffect(() => { if (!reduceMotion()) Animated.spring(a, { toValue: 1, delay, stiffness: 380, damping: 26, mass: 1, useNativeDriver: true }).start(); }, [a, delay]);
  const ox = origin.includes('r') ? sz.w / 2 : origin.includes('l') ? -sz.w / 2 : 0;
  const oy = origin.includes('b') ? sz.h / 2 : origin.includes('t') ? -sz.h / 2 : 0;
  return (
    <Animated.View pointerEvents={pointerEvents} onLayout={(e) => { const { width: w, height: h } = e.nativeEvent.layout; if (w !== sz.w || h !== sz.h) setSz({ w, h }); }}
      style={[style, { opacity: a.interpolate({ inputRange: [0, 0.4, 1], outputRange: [0, 1, 1] }), transform: [
        { translateX: a.interpolate({ inputRange: [0, 1], outputRange: [ox * (1 - from), 0] }) },
        { translateY: a.interpolate({ inputRange: [0, 1], outputRange: [oy * (1 - from) + (origin === 'c' ? 8 : 0), 0] }) },
        { scale: a.interpolate({ inputRange: [0, 1], outputRange: [from, 1] }) },
      ] }]}>
      {children}
    </Animated.View>
  );
}

/* haritada nabız gibi atan halka: konumun ve seçili yerin etrafında (yerel sürücüde, pil dostu) */
export function PulseRing({ color, size = 44, rings = 2, period = 1900 }: { color: string; size?: number; rings?: number; period?: number }) {
  const vs = useRef(Array.from({ length: rings }, () => new Animated.Value(0))).current;
  useEffect(() => {
    if (reduceMotion()) return;
    const ls = vs.map((v, i) => Animated.loop(Animated.sequence([Animated.delay((period / rings) * i), Animated.timing(v, { toValue: 1, duration: period, easing: Easing.out(Easing.quad), useNativeDriver: true }), Animated.timing(v, { toValue: 0, duration: 0, useNativeDriver: true })])));
    ls.forEach((l) => l.start()); return () => ls.forEach((l) => l.stop());
  }, [vs, period, rings]);
  return (
    <View pointerEvents="none" style={{ width: size * 2.4, height: size * 2.4, alignItems: 'center', justifyContent: 'center' }}>
      {vs.map((v, i) => (
        <Animated.View key={i} style={{ position: 'absolute', width: size, height: size, borderRadius: size / 2, borderWidth: 2, borderColor: color, backgroundColor: color + '22',
          opacity: v.interpolate({ inputRange: [0, 0.15, 1], outputRange: [0, 0.75, 0] }), transform: [{ scale: v.interpolate({ inputRange: [0, 1], outputRange: [0.45, 2.3] }) }] }} />
      ))}
    </View>
  );
}

/* sekme çubuğu: seçili sekmenin altındaki çizgi yaylanarak kayar ve genişliği yeni sekmeye uyar */
export function TabsBar<K extends string>({ items, value, onChange, style, pill }: { items: [K, string][]; value: K; onChange: (k: K) => void; style?: any; pill?: boolean }) {
  const [lay, setLay] = useState<Record<string, { x: number; w: number }>>({});
  const x = useRef(new Animated.Value(0)).current, w = useRef(new Animated.Value(1)).current;
  const L = lay[value];
  useEffect(() => {
    if (!L) return;
    Animated.parallel([
      Animated.spring(x, { toValue: L.x + L.w / 2 - 50, stiffness: 420, damping: 30, mass: 1, useNativeDriver: true }),
      Animated.spring(w, { toValue: Math.max(0.2, (L.w - (pill ? 0 : 16)) / 100), stiffness: 420, damping: 30, mass: 1, useNativeDriver: true }),
    ]).start();
  }, [L?.x, L?.w]); // eslint-disable-line
  return (
    <Animated.ScrollView horizontal showsHorizontalScrollIndicator={false} style={[{ flexGrow: 0 }, !pill && { borderBottomWidth: 1, borderBottomColor: C.line }, style]} contentContainerStyle={pill ? { gap: 6 } : undefined} accessibilityRole="tablist">
      {/* hap görünümü: seçili sekmenin arkasındaki koyu hap yaylanarak kayar ve genişliğe uyar */}
      {pill && !!L && <Animated.View pointerEvents="none" style={{ position: 'absolute', left: 0, top: 0, bottom: 0, width: 100, borderRadius: 999, backgroundColor: C.solid, transform: [{ translateX: x }, { scaleX: w }] }} />}
      {items.map(([k, l]) => (
        <Pressable key={k} scale={false} onLayout={(e: any) => { const { x: lx, width: lw } = e.nativeEvent.layout; setLay((o) => (o[k]?.x === lx && o[k]?.w === lw ? o : { ...o, [k]: { x: lx, w: lw } })); }}
          onPress={() => { if (k !== value) { feel.focus(); onChange(k); } }} style={pill ? { paddingVertical: 9, paddingHorizontal: 14, borderRadius: 999, borderWidth: 1, borderColor: value === k ? 'transparent' : C.chipLine } : { paddingVertical: 11, paddingHorizontal: 12 }}
          accessibilityRole="tab" accessibilityState={{ selected: value === k }}>
          <Text style={{ fontWeight: '800', color: value === k ? (pill ? '#FFFFFF' : C.ink) : C.muted }}>{l}</Text>
        </Pressable>
      ))}
      {!!L && !pill && <Animated.View pointerEvents="none" style={{ position: 'absolute', left: 0, bottom: 0, width: 100, height: 3, borderRadius: 2, backgroundColor: C.accent, transform: [{ translateX: x }, { scaleX: w }] }} />}
    </Animated.ScrollView>
  );
}

/* Pusula düğmesi: harita döndürülünce belirir, iğne kuzeyi gösterir; dokununca harita kuzeye döner */
export function CompassBtn({ bearing, onPress, style }: { bearing: number; onPress: () => void; style?: any }) {
  const nb = (((bearing || 0) % 360) + 540) % 360 - 180; // -180…180
  const show = Math.abs(nb) > 2; // 2°'den fazla dönükse
  const rot = useRef(new Animated.Value(-nb)).current;
  useEffect(() => { Animated.spring(rot, { toValue: -nb, stiffness: 220, damping: 20, mass: 1, useNativeDriver: true }).start(); }, [nb, rot]);
  if (!show) return null;
  return (
    <Pop from={0.5} style={style}>
      <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel="Kuzey"
        style={{ width: 44, height: 44, borderRadius: 22, backgroundColor: C.surface, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: C.line, shadowColor: '#000', shadowOpacity: 0.18, shadowRadius: 6, shadowOffset: { width: 0, height: 2 }, elevation: 4 }}>
        <Animated.View style={{ alignItems: 'center', transform: [{ rotate: rot.interpolate({ inputRange: [-360, 360], outputRange: ['-360deg', '360deg'] }) }] }}>
          <View style={{ width: 0, height: 0, borderLeftWidth: 6, borderRightWidth: 6, borderBottomWidth: 13, borderLeftColor: 'transparent', borderRightColor: 'transparent', borderBottomColor: '#E5484D' }} />
          <View style={{ width: 0, height: 0, borderLeftWidth: 6, borderRightWidth: 6, borderTopWidth: 13, borderLeftColor: 'transparent', borderRightColor: 'transparent', borderTopColor: C.muted }} />
        </Animated.View>
      </Pressable>
    </Pop>
  );
}
