import React, { useCallback, useRef, useState } from 'react';
import { AccessibilityInfo, Animated, Pressable as RNPressable, StyleSheet, type PressableProps, type StyleProp, type ViewStyle } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';

/* Dokunmatik düğme (uygulamadaki bütün Pressable'lar bunu kullanır):
   - parmak değdiği an yay fiziğiyle hafifçe küçülür, bırakınca yaylanarak geri gelir (Apple "akışkan arayüz" ilkesi)
   - küçülme miktarı boyuta göre: küçük düğmede %4, tam genişlikteki satırda birkaç piksel
   - kaydırılan listelerde yanlış basmayı önlemek için basma tepkisi çok kısa bir gecikmeyle başlar
   - basılan öğenin ekrandaki yeri kaydedilir: açılan sayfa oradan büyüyerek gelir (Anim.tsx StackHost) */

export type Origin = { x: number; y: number; w: number; h: number; t: number };
let lastOrigin: Origin | null = null;
/* son 700 ms içinde basılan öğenin yeri (yoksa null); bir kez alınır */
/* son basılan öğenin yeri (silmeden) */
export const peekOrigin = (): Origin | null => (lastOrigin && Date.now() - lastOrigin.t < 1500 ? lastOrigin : null);
export function takeOrigin(): Origin | null {
  const o = lastOrigin; lastOrigin = null;
  return o && Date.now() - o.t < 700 ? o : null;
}

/* "Animasyonları azalt": telefonun ayarı açıksa ya da uygulamadaki anahtar açıksa kayan, zıplayan, süzülen
   hareketler yerine yalnızca kısa solmalar kullanılır (Ayarlar → Animasyonları azalt). */
let sysReduce = false, appReduce = false;
AccessibilityInfo.isReduceMotionEnabled?.().then((v: boolean) => { sysReduce = !!v; }).catch(() => {});
AccessibilityInfo.addEventListener?.('reduceMotionChanged', (v: boolean) => { sysReduce = !!v; });
AsyncStorage.getItem('gezi-reduce').then((v) => { appReduce = v === '1'; }).catch(() => {});
export const reduceMotion = () => sysReduce || appReduce;
export const appReduceMotion = () => appReduce;
export const systemReduceMotion = () => sysReduce;
export function setAppReduceMotion(v: boolean) { appReduce = v; AsyncStorage.setItem('gezi-reduce', v ? '1' : '0').catch(() => {}); }

type TapProps = Omit<PressableProps, 'style'> & { style?: StyleProp<ViewStyle> | ((s: { pressed: boolean; hovered: boolean }) => StyleProp<ViewStyle>); scale?: boolean; ref?: any; children?: React.ReactNode };
const AnimatedPressable = Animated.createAnimatedComponent(RNPressable);

export const Pressable = React.forwardRef((props: any, ref: any) => {
  const { style, onPressIn, onPressOut, onLayout, scale: scaleOn = true, disabled, ...rest } = props;
  const sc = useRef(new Animated.Value(1)).current;
  const size = useRef(0);
  const inner = useRef<any>(null);
  const [pressed, setPressed] = useState(false);
  const setRef = useCallback((n: any) => { inner.current = n; if (typeof ref === 'function') ref(n); else if (ref) ref.current = n; }, [ref]);
  const resolved = typeof style === 'function' ? style({ pressed, hovered: false }) : style;
  const flat = StyleSheet.flatten(resolved) || {};
  const shrink = Math.max(0.955, 1 - 9 / Math.max(40, size.current || 120));
  const anim = scaleOn && !disabled && !reduceMotion();
  return (
    <AnimatedPressable ref={setRef} unstable_pressDelay={90} disabled={disabled} accessibilityRole={rest.onPress ? 'button' : undefined} {...rest}
      onLayout={(e: any) => { size.current = Math.max(e.nativeEvent.layout.width, e.nativeEvent.layout.height); onLayout?.(e); }}
      onPressIn={(e: any) => {
        setPressed(true);
        if (anim) Animated.spring(sc, { toValue: shrink, stiffness: 900, damping: 40, mass: 1, useNativeDriver: true }).start();
        const ne = e?.nativeEvent; // önce parmağın yeri (anında), sonra öğenin tam yeri
        if (ne && ne.pageX != null) lastOrigin = { x: ne.pageX - 24, y: ne.pageY - 24, w: 48, h: 48, t: Date.now() };
        try { inner.current?.measureInWindow?.((x: number, y: number, w: number, h: number) => { if (w && h) lastOrigin = { x, y, w, h, t: Date.now() }; }); } catch { /* yok */ }
        onPressIn?.(e);
      }}
      onPressOut={(e: any) => {
        setPressed(false);
        if (anim) Animated.spring(sc, { toValue: 1, stiffness: 520, damping: 22, mass: 1, useNativeDriver: true }).start();
        onPressOut?.(e);
      }}
      style={[resolved, anim && { transform: [...(Array.isArray(flat.transform) ? flat.transform : []), { scale: sc }] }]} />
  );
}) as unknown as React.ComponentType<TapProps>;
