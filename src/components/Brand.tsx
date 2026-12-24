import React, { useEffect, useMemo, useRef } from 'react';
import { Animated, Easing, StyleSheet, View } from 'react-native';
import Svg, { ClipPath, Defs, G, LinearGradient, Path, Stop } from 'react-native-svg';
import { reduceMotion } from './Tap';
import { C, contrast, isDark, isHex, mix } from '../theme';

/* Yeni logo: konum iğnesi içinde lale. Tüm yollar 0–100'lük bir kutuda çizilir. */
export const LOGO = {
  D: 'M50 95 C46.00 85.00 31.30 76.33 21.81 50.26 A30 30 0 1 1 78.19 50.26 C68.70 76.33 54.00 85.00 50 95Z',
  CEN: 'M50 12 C56.8 21 60.6 32.5 60 44 C59.4 53.5 55.8 60 50 64 C44.2 60 40.6 53.5 40 44 C39.4 32.5 43.2 21 50 12Z',
  SIDE: 'M50 66 C40 66 32.6 60.5 30.6 51 C29 43.5 29.6 35 27 26.5 C32.5 30 37.5 36 41.5 43 C44.5 48.5 47.5 54 50 58Z',
  STEM: 'M48.9 64 C48.7 74 49.2 83 50 91 C50.8 83 51.3 74 51.1 64Z',
  LEAF: 'M49.6 90 C40.5 88 33 81.5 30.2 70.5 C29.4 67 29.2 63.5 29.6 60 C33.6 68 40 76 49.6 82Z',
  HILL: 'M-5 76.5 C15 67.5 35 65.5 50 67 C66 68.5 84 72.5 105 80.5 L105 110 L-5 110Z',
};
const TUL = 'translate(50 37) scale(.62) translate(-50 -40)';
const MIRROR = 'translate(100 0) scale(-1 1)';

/* Sabit marka logosu (açılış ekranının son hali): koyu iğne, yeşil tepe, kırmızı lale */
export function TulipLogo({ size = 64 }: { size?: number }) {
  const id = useRef('t' + Math.random().toString(36).slice(2, 8)).current;
  return (
    <Svg width={size} height={size} viewBox="0 0 100 100">
      <Defs>
        <LinearGradient id={`${id}p`} x1="0" y1="0" x2="0" y2="1"><Stop offset="0" stopColor="#22505E" /><Stop offset="1" stopColor="#0F2A32" /></LinearGradient>
        <LinearGradient id={`${id}r`} x1="0" y1="0" x2="0" y2="1"><Stop offset="0" stopColor="#F2545E" /><Stop offset="1" stopColor="#C81F33" /></LinearGradient>
        <LinearGradient id={`${id}s`} x1="0" y1="0" x2="0" y2="1"><Stop offset="0" stopColor="#C42838" /><Stop offset="1" stopColor="#8E1626" /></LinearGradient>
        <LinearGradient id={`${id}h`} x1="0" y1="0" x2="0" y2="1"><Stop offset="0" stopColor="#4FA862" /><Stop offset="0.55" stopColor="#2F7D47" /><Stop offset="1" stopColor="#1D5232" /></LinearGradient>
        <ClipPath id={`${id}c`}><Path d={LOGO.D} /></ClipPath>
      </Defs>
      <Path d={LOGO.D} fill={`url(#${id}p)`} stroke={`url(#${id}p)`} strokeWidth={3.2} strokeLinejoin="round" />
      <G clipPath={`url(#${id}c)`}><Path d={LOGO.HILL} fill={`url(#${id}h)`} /></G>
      <G transform={TUL}>
        <G fill="#72C27E"><Path d={LOGO.STEM} /><Path d={LOGO.LEAF} /><G transform={MIRROR}><Path d={LOGO.LEAF} /></G></G>
        <G fill={`url(#${id}s)`}><Path d={LOGO.SIDE} /><G transform={MIRROR}><Path d={LOGO.SIDE} /></G></G>
        <Path d={LOGO.CEN} fill="#14313A" stroke="#14313A" strokeWidth={2.2} strokeLinejoin="round" />
        <Path d={LOGO.CEN} fill={`url(#${id}r)`} />
      </G>
    </Svg>
  );
}

/* Temaya uyan logo renkleri: iğne yazı renginde, kesikler zemin renginde, orta yaprak vurgu renginde */
function decoColors() {
  const dark = isDark;
  const pin = isHex(C.ink) ? C.ink : '#14313A';
  const g = C.grad ? C.grad.split(',') : null;
  const ground = g && g.length === 2 && isHex(g[0]) && isHex(g[1]) ? mix(g[0], g[1], 0.5) : isHex(C.bg) ? C.bg : dark ? '#11191C' : '#FBF8F1';
  let center = isHex(C.accent) ? C.accent : '#B8321F';
  for (let i = 0; i < 6 && contrast(center, pin) < 2.4; i++) center = dark ? mix(center, '#000000', 0.12) : mix(center, '#FFFFFF', 0.08);
  const hill = mix(pin, isHex(C.ok) ? C.ok : '#2F6B3F', dark ? 0.55 : 0.6);
  return { pin, cut: ground, center, hill };
}

/* Alt çubuğun ortasındaki süs logo: işlevi yok, dokunulmaz, ekran okuyucu atlar.
   6 saniyelik döngü: lale esintiyle sallanır, yan yapraklar açılıp kapanır, orta yaprak parlar, üç polen süzülür.
   Her şey tek bir saatten (yerel sürücüyle) türetilir: JS meşgulken bile akıcı. */
const T = 6000;
const STEPS = 72;
const sm = (x: number) => (x <= 0 ? 0 : x >= 1 ? 1 : x * x * (3 - 2 * x));
const bump = (u: number, a: number, b: number) => { const k = (u - a) / (b - a); return sm(k * 2) * (1 - sm((k - 0.5) * 2)); };
const IN = Array.from({ length: STEPS + 1 }, (_, i) => i / STEPS);
const curve = (f: (u: number) => number) => IN.map(f);

export function DecoLogo({ size = 50 }: { size?: number }) {
  const clock = useRef(new Animated.Value(0)).current;
  const col = useMemo(decoColors, []); // tema açılışta bir kez uygulanır
  useEffect(() => {
    if (reduceMotion()) return undefined;
    const a = Animated.loop(Animated.timing(clock, { toValue: 1, duration: T, easing: Easing.linear, useNativeDriver: true }));
    a.start();
    return () => a.stop();
  }, [clock]);
  const anim = useMemo(() => {
    const deg = (f: (u: number) => number) => clock.interpolate({ inputRange: IN, outputRange: IN.map((u) => `${f(u).toFixed(3)}deg`) });
    const num = (f: (u: number) => number) => clock.interpolate({ inputRange: IN, outputRange: curve(f) });
    // 6 sn içinde tam dönen iki salınım (3 sn ve 1,5 sn)
    const sway = deg((u) => 2.6 * Math.sin((2 * Math.PI * u * 6) / 3) + 1.1 * Math.sin((2 * Math.PI * u * 6) / 1.5 + 0.8));
    const openL = deg((u) => -bump(u, 0.08, 0.42) * 9);
    const openR = deg((u) => bump(u, 0.08, 0.42) * 9);
    const glow = num((u) => bump(u, 0.18, 0.5) * 0.22);
    const pollen = [0, 1, 2].map((i) => {
      const k = (u: number) => (u - 0.3 - i * 0.07) / 0.45;
      const on = (u: number) => { const x = k(u); return x > 0 && x < 1; };
      return {
        op: num((u) => (on(u) ? Math.sin(k(u) * Math.PI) * 0.95 : 0)),
        x: num((u) => { const x = Math.min(1, Math.max(0, k(u))); return ((Math.sin(x * 5 + i * 2) * 3 + (i - 1) * 5) * size) / 100; }),
        y: num((u) => { const x = Math.min(1, Math.max(0, k(u))); return (-x * 22 * size) / 100; }),
        r: [2.2, 1.7, 1.9][i],
      };
    });
    return { sway, openL, openR, glow, pollen };
  }, [clock, size]);
  const box = { position: 'absolute' as const, left: 0, top: 0, width: size, height: size };
  const vb = '0 0 100 100';
  // dönme merkezleri: sallanma lalenin dibinden (50,66), yan yapraklar çiçeğin dibinden (50, 37+0.62×26)
  const swayO = { transformOrigin: ['50%', '66%', 0] as any };
  const sideO = { transformOrigin: ['50%', '53.12%', 0] as any };
  return (
    <View pointerEvents="none" accessible={false} importantForAccessibility="no-hide-descendants" style={{ width: size, height: size }}>
      <Svg width={size} height={size} viewBox={vb} style={box}>
        <Defs><ClipPath id="dlc"><Path d={LOGO.D} /></ClipPath></Defs>
        <Path d={LOGO.D} fill={col.pin} />
        <G clipPath="url(#dlc)"><Path d={LOGO.HILL} fill={col.hill} /></G>
      </Svg>
      <Animated.View style={[box, swayO, { transform: [{ rotate: anim.sway }] }]}>
        <Svg width={size} height={size} viewBox={vb} style={box}>
          <G transform={TUL} fill={col.cut}><Path d={LOGO.STEM} /><Path d={LOGO.LEAF} /><G transform={MIRROR}><Path d={LOGO.LEAF} /></G></G>
        </Svg>
        <Animated.View style={[box, sideO, { transform: [{ rotate: anim.openL }] }]}>
          <Svg width={size} height={size} viewBox={vb}><G transform={TUL}><Path d={LOGO.SIDE} fill={col.cut} /></G></Svg>
        </Animated.View>
        <Animated.View style={[box, sideO, { transform: [{ rotate: anim.openR }] }]}>
          <Svg width={size} height={size} viewBox={vb}><G transform={TUL}><G transform={MIRROR}><Path d={LOGO.SIDE} fill={col.cut} /></G></G></Svg>
        </Animated.View>
        <Svg width={size} height={size} viewBox={vb} style={box}>
          <G transform={TUL}>
            <Path d={LOGO.CEN} fill={col.pin} stroke={col.pin} strokeWidth={2.4} strokeLinejoin="round" />
            <Path d={LOGO.CEN} fill={col.center} />
          </G>
        </Svg>
        <Animated.View style={[box, { opacity: anim.glow }]}>
          <Svg width={size} height={size} viewBox={vb}><G transform={TUL}><Path d={LOGO.CEN} fill="#FFFFFF" /></G></Svg>
        </Animated.View>
      </Animated.View>
      {anim.pollen.map((p, i) => (
        <Animated.View key={i} style={{
          position: 'absolute', left: (50 - p.r) * size / 100, top: (16 - p.r) * size / 100,
          width: (p.r * 2 * size) / 100, height: (p.r * 2 * size) / 100, borderRadius: size, backgroundColor: col.center,
          opacity: p.op, transform: [{ translateX: p.x }, { translateY: p.y }],
        }} />
      ))}
    </View>
  );
}

export const decoStyles = StyleSheet.create({
  slot: { alignItems: 'center', justifyContent: 'center', marginTop: -4, marginBottom: -4 },
});
