import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Animated, Easing, Image, StyleSheet, View, useWindowDimensions } from 'react-native';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';
import { reduceMotion } from './Tap';
import { photoOf, photoSrc } from '../data/photos';
import { BACKDROP, C, isDark, type BgAnim } from '../theme';

/* =========================================================================
   Arka planlar: sayfaların arkasında tüm ekranı kaplayan, sabit duran katman.
   - Ambient: odaktaki yerin bulanık fotoğrafı (PS5 / YouTube ortam ışığı), yumuşak geçişle değişir
   - Backdrop: Temalar'dan seçilen arka plan (fotoğraf + hareketli animasyon)
   Katman ekranın tamamını kapladığı için hiçbir yerde "bittiği yer" çizgisi oluşmaz.
   Bütün hareketler yerel sürücüde (JS'i meşgul etmez, pil dostu); "Animasyonları azalt" açıksa durur.
   ========================================================================= */

const rgbOf = (hex: string) => { const m = hex.replace('#', ''); const n = parseInt(m.length === 3 ? m.split('').map((c) => c + c).join('') : m, 16); return `${(n >> 16) & 255},${(n >> 8) & 255},${n & 255}`; };

/* yükselen ışık parçacıkları */
export function Particles({ color = C.accent, n = 14 }: { color?: string; n?: number }) {
  const { width, height } = useWindowDimensions();
  const rgb = color.startsWith('#') ? rgbOf(color) : C.accentRgb;
  const ps = useMemo(() => Array.from({ length: n }, (_, i) => ({
    x: ((i * 37) % 100) / 100, r: 3 + ((i * 7) % 6), dur: 10000 + ((i * 1733) % 8000), delay: (i * 811) % 7000, a: new Animated.Value(0),
  })), [n]);
  useLoops(ps.map((p) => Animated.loop(Animated.sequence([Animated.delay(p.delay), Animated.timing(p.a, { toValue: 1, duration: p.dur, easing: Easing.linear, useNativeDriver: true }), Animated.timing(p.a, { toValue: 0, duration: 0, useNativeDriver: true })]))), [ps]);
  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      {ps.map((p, i) => (
        <Animated.View key={i} style={{
          position: 'absolute', left: p.x * width, top: 0, width: p.r * 2, height: p.r * 2, borderRadius: p.r,
          backgroundColor: `rgba(${rgb},${isDark ? 0.9 : 0.6})`, shadowColor: color, shadowOpacity: 0.9, shadowRadius: 6,
          opacity: p.a.interpolate({ inputRange: [0, 0.12, 0.5, 0.88, 1], outputRange: [0, 0.55, 0.25, 0.5, 0] }),
          transform: [{ translateY: p.a.interpolate({ inputRange: [0, 1], outputRange: [height * 1.02, -20] }) }, { translateX: p.a.interpolate({ inputRange: [0, 0.5, 1], outputRange: [0, 12, -8] }) }],
        }} />
      ))}
    </View>
  );
}

/* yıldızlı gece: göz kırpan yıldızlar ve arada bir kayan yıldız */
function Stars() {
  const { width, height } = useWindowDimensions();
  const ss = useMemo(() => Array.from({ length: 46 }, (_, i) => ({ x: ((i * 61) % 97) / 97, y: ((i * 37) % 89) / 89, r: 0.8 + ((i * 13) % 5) * 0.35, d: 1600 + ((i * 397) % 2600), a: new Animated.Value(0) })), []);
  const shoot = useRef(new Animated.Value(0)).current;
  useLoops([
    ...ss.map((s) => Animated.loop(Animated.sequence([Animated.timing(s.a, { toValue: 1, duration: s.d, easing: Easing.inOut(Easing.sin), useNativeDriver: true }), Animated.timing(s.a, { toValue: 0, duration: s.d, easing: Easing.inOut(Easing.sin), useNativeDriver: true })]))),
    Animated.loop(Animated.sequence([Animated.delay(5200), Animated.timing(shoot, { toValue: 1, duration: 900, easing: Easing.in(Easing.quad), useNativeDriver: true }), Animated.timing(shoot, { toValue: 0, duration: 0, useNativeDriver: true })])),
  ], [ss]);
  const star = isDark ? '#FFFFFF' : C.ink;
  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      {ss.map((s, i) => (
        <Animated.View key={i} style={{ position: 'absolute', left: s.x * width, top: s.y * height * 0.9, width: s.r * 2, height: s.r * 2, borderRadius: s.r, backgroundColor: star,
          opacity: s.a.interpolate({ inputRange: [0, 1], outputRange: [isDark ? 0.15 : 0.08, isDark ? 0.9 : 0.35] }) }} />
      ))}
      <Animated.View style={{ position: 'absolute', left: width * 0.15, top: height * 0.12, width: 90, height: 2, borderRadius: 1, backgroundColor: star,
        opacity: shoot.interpolate({ inputRange: [0, 0.2, 0.8, 1], outputRange: [0, isDark ? 0.9 : 0.4, isDark ? 0.6 : 0.25, 0] }),
        transform: [{ rotate: '24deg' }, { translateX: shoot.interpolate({ inputRange: [0, 1], outputRange: [0, width * 0.7] }) }] }} />
    </View>
  );
}

/* kar: yavaşça yalpalayarak düşen taneler */
function Snow() {
  const { width, height } = useWindowDimensions();
  const fs = useMemo(() => Array.from({ length: 34 }, (_, i) => ({ x: ((i * 53) % 101) / 101, r: 1.5 + ((i * 7) % 4), d: 9000 + ((i * 911) % 8000), o: (i * 733) % 9000, a: new Animated.Value(0) })), []);
  useLoops(fs.map((f) => Animated.loop(Animated.sequence([Animated.delay(f.o), Animated.timing(f.a, { toValue: 1, duration: f.d, easing: Easing.linear, useNativeDriver: true }), Animated.timing(f.a, { toValue: 0, duration: 0, useNativeDriver: true })]))), [fs]);
  const col = isDark ? '#FFFFFF' : '#9FB4C7';
  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      {fs.map((f, i) => (
        <Animated.View key={i} style={{ position: 'absolute', left: f.x * width, top: -10, width: f.r * 2, height: f.r * 2, borderRadius: f.r, backgroundColor: col,
          opacity: f.a.interpolate({ inputRange: [0, 0.1, 0.9, 1], outputRange: [0, 0.85, 0.85, 0] }),
          transform: [{ translateY: f.a.interpolate({ inputRange: [0, 1], outputRange: [0, height + 20] }) }, { translateX: f.a.interpolate({ inputRange: [0, 0.25, 0.5, 0.75, 1], outputRange: [0, 14, 0, -14, 0] }) }] }} />
      ))}
    </View>
  );
}

/* ışık bulutu: temanın renklerinde, ağır ağır süzülen büyük yumuşak ışıklar (aurora) */
function Aurora() {
  const { width, height } = useWindowDimensions();
  const bs = useMemo(() => [
    { c: C.accent, s: width * 1.1, x: -0.25, y: 0.05, d: 14000, a: new Animated.Value(0) },
    { c: C.grad ? C.grad.split(',')[1] : C.link, s: width * 1.2, x: 0.35, y: 0.45, d: 17000, a: new Animated.Value(0) },
    { c: C.star, s: width * 0.9, x: -0.1, y: 0.7, d: 20000, a: new Animated.Value(0) },
  ], [width]);
  useLoops(bs.map((b) => Animated.loop(Animated.sequence([Animated.timing(b.a, { toValue: 1, duration: b.d, easing: Easing.inOut(Easing.sin), useNativeDriver: true }), Animated.timing(b.a, { toValue: 0, duration: b.d, easing: Easing.inOut(Easing.sin), useNativeDriver: true })]))), [bs]);
  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      {bs.map((b, i) => (
        <Animated.View key={i} style={{ position: 'absolute', left: b.x * width, top: b.y * height, width: b.s, height: b.s, borderRadius: b.s / 2, backgroundColor: b.c,
          opacity: isDark ? 0.16 : 0.12, transform: [{ translateX: b.a.interpolate({ inputRange: [0, 1], outputRange: [-40, 60] }) }, { translateY: b.a.interpolate({ inputRange: [0, 1], outputRange: [30, -50] }) }, { scale: b.a.interpolate({ inputRange: [0, 1], outputRange: [0.9, 1.15] }) }] }} />
      ))}
    </View>
  );
}

function useLoops(make: { start: () => void; stop: () => void }[], deps: any[]) {
  useEffect(() => {
    if (reduceMotion()) return;
    make.forEach((l) => l.start()); return () => make.forEach((l) => l.stop());
  }, deps); // eslint-disable-line
}

export function BgAnimation({ kind }: { kind: BgAnim }) {
  if (kind === 'particles') return <Particles />;
  if (kind === 'stars') return <Stars />;
  if (kind === 'snow') return <Snow />;
  if (kind === 'aurora') return <Aurora />;
  return null;
}

/* fotoğrafın üstündeki karartma: üstte açık, aşağı doğru temanın zeminine yaklaşır ama hiç tam örtmez */
function Shade({ strong = 0.6 }: { strong?: number }) {
  // degrade temalarda karartma da degradenin renklerinden yapılır: fotoğraf degradeyi bastırmaz, ikisi birlikte görünür
  const g = C.grad ? C.grad.split(',') : null;
  const top = g ? g[0] : C.bg, mid = g ? C.bg : C.bg, bot = g ? g[1] : C.bg;
  return (
    <Svg style={StyleSheet.absoluteFill} preserveAspectRatio="none" pointerEvents="none">
      <Defs><LinearGradient id="bdshade" x1="0" y1="0" x2="0.35" y2="1">
        <Stop offset="0" stopColor={top} stopOpacity={isDark ? 0.3 : 0.45} />
        <Stop offset="0.45" stopColor={mid} stopOpacity={isDark ? strong : strong + 0.1} />
        <Stop offset="1" stopColor={bot} stopOpacity={isDark ? Math.min(0.92, strong + 0.25) : Math.min(0.94, strong + 0.3)} />
      </LinearGradient></Defs>
      <Rect x="0" y="0" width="100%" height="100%" fill="url(#bdshade)" />
    </Svg>
  );
}
export const bgPhotoUri = (v?: string) => {
  if (!v) return null;
  if (v.startsWith('p:')) { const ph = photoOf(v.slice(2)); return ph ? ph.url(500) : null; }
  if (v.startsWith('u:')) return v.slice(2);
  return null;
};

/* bulanık fotoğraf katmanları: yeni fotoğraf eskisinin üstüne yumuşakça geçer, yavaşça yakınlaşır */
function PhotoLayers({ uri, blur = 14 }: { uri: string | null; blur?: number }) {
  const [layers, setLayers] = useState<[string | null, string | null]>([null, null]);
  const front = useRef(0);
  const op = useRef([new Animated.Value(0), new Animated.Value(0)]).current;
  const zoom = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    if (!uri) return;
    const next = 1 - front.current; front.current = next;
    setLayers((l) => { const n = [...l] as [string | null, string | null]; n[next] = uri; return n; });
    Animated.parallel([
      Animated.timing(op[next], { toValue: 1, duration: 300, easing: Easing.out(Easing.quad), useNativeDriver: true }),
      Animated.timing(op[1 - next], { toValue: 0, duration: 300, easing: Easing.in(Easing.quad), useNativeDriver: true }),
    ]).start();
    zoom.setValue(0); if (!reduceMotion()) Animated.timing(zoom, { toValue: 1, duration: 12000, easing: Easing.out(Easing.quad), useNativeDriver: true }).start();
  }, [uri]); // eslint-disable-line
  return (
    <>
      {layers.map((u, i) => u ? (
        <Animated.Image key={i} source={u.startsWith('http') ? photoSrc(u) : { uri: u }} blurRadius={blur} resizeMode="cover"
          style={[StyleSheet.absoluteFill, { opacity: op[i], transform: [{ scale: zoom.interpolate({ inputRange: [0, 1], outputRange: [1.12, 1.26] }) }] }]} />
      ) : null)}
    </>
  );
}

/* sayfaya özgü ortam ışığı: odaktaki yerin fotoğrafı + ışık parçacıkları (tüm ekran, sabit) */
export function Ambient({ placeId, particles = true, strong = 0.62 }: { placeId?: string | null; particles?: boolean; strong?: number }) {
  // Temalar'da kendi arka plan fotoğrafını seçtiysen her yerde o görünür; hareket seçtiysen parçacıklar yerine o oynar
  if (BACKDROP.photo) return <Backdrop />;
  const ph = placeId ? photoOf(placeId) : null;
  const grad = C.grad ? C.grad.split(',') : null;
  return (
    <View pointerEvents="none" style={[StyleSheet.absoluteFill, { overflow: 'hidden', backgroundColor: C.bg }]}>
      {grad && <GradFill a={grad[0]} b={grad[1]} />}
      <PhotoLayers uri={ph ? ph.url(250) : null} />
      <Shade strong={strong} />
      {BACKDROP.anim && BACKDROP.anim !== 'none' ? <BgAnimation kind={BACKDROP.anim} /> : particles && <Particles />}
    </View>
  );
}

function GradFill({ a, b }: { a: string; b: string }) {
  return (
    <Svg style={StyleSheet.absoluteFill} preserveAspectRatio="none">
      <Defs><LinearGradient id="tg" x1="0" y1="0" x2="0.35" y2="1"><Stop offset="0" stopColor={a} /><Stop offset="1" stopColor={b} /></LinearGradient></Defs>
      <Rect x="0" y="0" width="100%" height="100%" fill="url(#tg)" />
    </Svg>
  );
}

/* Temalar'dan seçilen uygulama arka planı (sekme ve sayfa katmanlarının en altında) */
export function Backdrop({ anim = BACKDROP.anim, photo = BACKDROP.photo }: { anim?: BgAnim; photo?: string }) {
  const grad = C.grad ? C.grad.split(',') : null;
  if ((!anim || anim === 'none') && !photo && !grad) return null;
  const uri = bgPhotoUri(photo);
  return (
    <View pointerEvents="none" style={[StyleSheet.absoluteFill, { overflow: 'hidden', backgroundColor: C.bg }]}>
      {grad && <GradFill a={grad[0]} b={grad[1]} />}
      {uri && <><PhotoLayers uri={uri} blur={uri.startsWith('http') ? 10 : 6} /><Shade strong={0.55} /></>}
      <BgAnimation kind={anim || 'none'} />
    </View>
  );
}
