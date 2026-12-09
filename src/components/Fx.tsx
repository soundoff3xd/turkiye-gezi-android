import React, { useEffect, useRef, useState } from 'react';
import { Animated, Easing, Image, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import Svg, { Defs, RadialGradient, Rect, Stop } from 'react-native-svg';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Pressable, reduceMotion } from './Tap';
import { feel } from '../lib/feel';
import { C } from '../theme';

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
      <Pressable scale={false as any} onPress={(e: any) => {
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
