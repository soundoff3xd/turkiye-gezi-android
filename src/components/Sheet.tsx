import React, { forwardRef, useEffect, useImperativeHandle, useRef, useState } from 'react';
import { Animated, Modal, PanResponder, Pressable as RNPressable, StyleSheet, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { reduceMotion } from './Tap';
import { feel } from '../lib/feel';
import { Backdrop } from './Backdrop';
import { C, shadow } from '../theme';

/* =========================================================================
   Sürüklenebilir alt panel (Apple Haritalar / Google Haritalar gibi)
   - 2–3 durak noktası (küçük, yarım, büyük); tutma çubuğundan ya da panelin herhangi bir yerinden sürüklenir
   - bırakınca hız hesaba katılarak en yakın durağa yaylanır; en alttan aşağı fırlatılırsa kapanır (onClose varsa)
   - panel en büyük haldeyken içerik kayar; içerik en üstteyken aşağı çekmek paneli küçültür
   - sınırların ötesine çekince lastik gibi direnç gösterir
   ========================================================================= */
export type SheetRef = { snapTo: (i: number) => void; close: () => void };
type Props = {
  snaps: number[];                 // panelin görünen yükseklikleri (küçükten büyüğe, px)
  initial?: number;                // açılıştaki durak
  onClose?: () => void;            // verilirse aşağı fırlatınca kapanır
  onSnap?: (i: number) => void;
  header?: React.ReactNode;        // her zaman görünen üst kısım (tutma alanı)
  footer?: React.ReactNode;        // altta sabit kısım (ana düğmeler)
  children: React.ReactNode;
  style?: any;
};
const SPRING = { stiffness: 340, damping: 34, mass: 1, restDisplacementThreshold: 0.5, restSpeedThreshold: 0.5, useNativeDriver: true } as const;

export const Sheet = forwardRef<SheetRef, Props>(function Sheet({ snaps, initial = 0, onClose, onSnap, header, footer, children, style }, ref) {
  const max = snaps[snaps.length - 1];
  const ys = snaps.map((h) => max - h);                      // her durağın translateY değeri
  const ysRef = useRef(ys); ysRef.current = ys;
  const y = useRef(new Animated.Value(reduceMotion() ? ys[initial] : max)).current;
  const cur = useRef(initial);
  const yNow = useRef(ys[initial]);
  const scrollY = useRef(0);
  const [full, setFull] = useState(initial === snaps.length - 1);
  useEffect(() => { const id = y.addListener(({ value }) => { yNow.current = value; }); return () => y.removeListener(id); }, [y]);
  const snapTo = (i: number, v = 0) => {
    const k = Math.max(0, Math.min(snaps.length - 1, i));
    if (k !== cur.current) feel.tap();
    cur.current = k; setFull(k === snaps.length - 1); onSnap?.(k);
    Animated.spring(y, { toValue: ys[k], velocity: v, ...SPRING }).start();
  };
  const close = (v = 0) => {
    if (!onClose) return snapTo(0, v);
    Animated.spring(y, { toValue: max + 40, velocity: Math.max(v, 1.5), ...SPRING }).start(() => onClose());
  };
  useImperativeHandle(ref, () => ({ snapTo: (i) => snapTo(i), close: () => close() }));
  // açılış: aşağıdan yaylanarak gelir
  useEffect(() => { if (!reduceMotion()) Animated.spring(y, { toValue: ys[initial], ...SPRING }).start(); }, []); // eslint-disable-line
  // durak yükseklikleri değişirse (ekran dönmesi, içerik) mevcut durağa yeniden otur
  useEffect(() => { Animated.spring(y, { toValue: ys[cur.current], ...SPRING }).start(); }, [snaps.join(',')]); // eslint-disable-line

  const start = useRef(0);
  const pan = useRef(PanResponder.create({
    // en büyük haldeyken içerik kayıyorsa ve en üstte değilse paneli sürükleme; değilse dikey hareket panelindir
    onMoveShouldSetPanResponderCapture: (_e, g) => {
      if (Math.abs(g.dy) < 8 || Math.abs(g.dy) < Math.abs(g.dx) * 1.3) return false;
      if (!fullRef.current) return true;
      return g.dy > 0 && scrollY.current <= 0;
    },
    onPanResponderGrant: () => { y.stopAnimation((v: number) => { start.current = v; yNow.current = v; }); },
    onPanResponderMove: (_e, g) => {
      let v = start.current + g.dy;
      const Y = ysRef.current, lo = Y[Y.length - 1], hi = Y[0];
      if (v < lo) v = lo - Math.sqrt(lo - v) * 3;                 // yukarıda lastik direnç
      else if (v > hi && !onCloseRef.current) v = hi + Math.sqrt(v - hi) * 3;
      y.setValue(v);
    },
    onPanResponderRelease: (_e, g) => {
      const v = g.vy;                                              // px/ms
      const proj = yNow.current + v * 180;                         // hıza göre gideceği yer
      const Y = ysRef.current;
      if (onCloseRef.current && (proj > Y[0] + 70 || (v > 1.3 && cur.current === 0))) { closeRef.current(v); return; }
      let best = 0; Y.forEach((t, i) => { if (Math.abs(t - proj) < Math.abs(Y[best] - proj)) best = i; });
      snapRef.current(best, v);
    },
    onPanResponderTerminate: () => snapRef.current(cur.current),
  })).current;
  const fullRef = useRef(full); fullRef.current = full;
  const onCloseRef = useRef(onClose); onCloseRef.current = onClose;
  const snapRef = useRef(snapTo); snapRef.current = snapTo;
  const closeRef = useRef(close); closeRef.current = close;

  return (
    <Animated.View {...pan.panHandlers} style={[s.sheet, { height: max, transform: [{ translateY: y }] }, style]}>
      <RNPressable onPress={() => snapTo(cur.current === snaps.length - 1 ? 0 : cur.current + 1)} hitSlop={8} accessibilityRole="adjustable" accessibilityLabel="Paneli büyüt veya küçült" style={s.gripHit}>
        <View style={s.grip} />
      </RNPressable>
      {header}
      <Animated.ScrollView style={{ flex: 1 }} scrollEnabled={full} showsVerticalScrollIndicator={false} scrollEventThrottle={16}
        onScroll={(e: any) => { scrollY.current = e.nativeEvent.contentOffset.y; }} contentContainerStyle={{ paddingBottom: footer ? 96 : 24 }}>
        {children}
      </Animated.ScrollView>
      {/* alt düğmeler: panel hangi boyda olursa olsun ekranın altında görünür kalır (başparmak bölgesi) */}
      {!!footer && (
        <Animated.View style={{ position: 'absolute', left: 0, right: 0, bottom: 0, transform: [{ translateY: y.interpolate({ inputRange: [0, Math.max(1, ys[0])], outputRange: [0, -Math.max(1, ys[0])], extrapolate: 'clamp' }) }] }}>
          {footer}
        </Animated.View>
      )}
    </Animated.View>
  );
});

/* =========================================================================
   Pencere olarak açılan alt panel (eski "aşağıdan kayan" pencerelerin yerine):
   karartma solar, panel yaylanarak gelir, tutma çubuğundan aşağı çekince kapanır
   ========================================================================= */
export function SheetModal({ visible, onClose, children, maxH = 0.86 }: { visible: boolean; onClose: () => void; children: React.ReactNode; maxH?: number }) {
  const { height } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const [shown, setShown] = useState(visible);
  const a = useRef(new Animated.Value(0)).current;      // 0 kapalı, 1 açık
  const drag = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    if (visible) { setShown(true); drag.setValue(0); a.setValue(0); Animated.spring(a, { toValue: 1, stiffness: 320, damping: 32, mass: 1, useNativeDriver: true }).start(); }
    else if (shown) Animated.timing(a, { toValue: 0, duration: 180, useNativeDriver: true }).start(() => setShown(false));
  }, [visible]); // eslint-disable-line
  const pan = useRef(PanResponder.create({
    onMoveShouldSetPanResponder: (_e, g) => g.dy > 8 && g.dy > Math.abs(g.dx),
    onPanResponderMove: (_e, g) => drag.setValue(Math.max(0, g.dy)),
    onPanResponderRelease: (_e, g) => {
      if (g.dy > 110 || g.vy > 1) Animated.timing(drag, { toValue: height, duration: 200, useNativeDriver: true }).start(() => onCloseRef.current());
      else Animated.spring(drag, { toValue: 0, stiffness: 420, damping: 30, mass: 1, velocity: g.vy, useNativeDriver: true }).start();
    },
  })).current;
  const onCloseRef = useRef(onClose); onCloseRef.current = onClose;
  if (!shown) return null;
  return (
    <Modal visible transparent animationType="none" onRequestClose={onClose} statusBarTranslucent>
      <Animated.View style={[StyleSheet.absoluteFill, { backgroundColor: C.scrim, opacity: a }]}>
        <RNPressable style={StyleSheet.absoluteFill} onPress={onClose} accessibilityRole="button" accessibilityLabel="Kapat" />
      </Animated.View>
      <Animated.View style={[s.modal, { maxHeight: height * maxH, paddingBottom: insets.bottom + 12,
        transform: [{ translateY: Animated.add(drag, a.interpolate({ inputRange: [0, 1], outputRange: [height * 0.6, 0] })) }] }]}>
        <View {...pan.panHandlers} style={s.gripHit}><View style={s.grip} /></View>
        {children}
      </Animated.View>
    </Modal>
  );
}

const s = StyleSheet.create({
  sheet: { position: 'absolute', left: 0, right: 0, bottom: 0, backgroundColor: C.bg, borderTopLeftRadius: 24, borderTopRightRadius: 24, ...shadow, elevation: 14, overflow: 'hidden' },
  modal: { position: 'absolute', left: 0, right: 0, bottom: 0, backgroundColor: C.surface, borderTopLeftRadius: 24, borderTopRightRadius: 24, ...shadow, elevation: 20 },
  gripHit: { alignSelf: 'stretch', alignItems: 'center', paddingTop: 10, paddingBottom: 8 },
  grip: { width: 42, height: 5, borderRadius: 3, backgroundColor: C.chipLine },
});

/* =========================================================================
   Eski pencerelerin yerine geçen yaylı pencere: React Native Modal ile aynı kullanım
   (visible, onRequestClose), ama karartma ayrı solar; içerik "sheet" ise alttan yaylanarak gelir,
   "center" ise ortada büyüyerek belirir. Kapanırken de animasyonla gider.
   ========================================================================= */
export function SpringModal({ visible, onRequestClose, children, kind = 'sheet' }: { visible: boolean; onRequestClose: () => void; children: React.ReactNode; kind?: 'sheet' | 'center' }) {
  const { height } = useWindowDimensions();
  const [shown, setShown] = useState(visible);
  const a = useRef(new Animated.Value(visible ? 1 : 0)).current;
  useEffect(() => {
    if (visible) { setShown(true); a.setValue(reduceMotion() ? 1 : 0); if (!reduceMotion()) Animated.spring(a, { toValue: 1, stiffness: 320, damping: kind === 'center' ? 22 : 32, mass: 1, useNativeDriver: true }).start(); }
    else if (shown) Animated.timing(a, { toValue: 0, duration: reduceMotion() ? 1 : 170, useNativeDriver: true }).start(() => setShown(false));
  }, [visible]); // eslint-disable-line
  if (!shown) return null;
  return (
    <Modal visible transparent animationType="none" onRequestClose={onRequestClose} statusBarTranslucent>
      <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, { backgroundColor: C.scrim, opacity: a }]} />
      <Animated.View pointerEvents="box-none" style={[StyleSheet.absoluteFill, kind === 'center'
        ? { opacity: a, transform: [{ scale: a.interpolate({ inputRange: [0, 1], outputRange: [0.88, 1] }) }] }
        : { transform: [{ translateY: a.interpolate({ inputRange: [0, 1], outputRange: [height * 0.55, 0] }) }] }]}>
        {children}
      </Animated.View>
    </Modal>
  );
}

/* tam ekran pencere (aşağıdan kayar): içinde de temanın degradesi / arka planı görünür
   (pencereler uygulamanın arka planının üstünde değil, ayrı açıldığı için kendi zeminini çizer) */
export function ThemedModal({ visible, onRequestClose, children }: { visible: boolean; onRequestClose: () => void; children: React.ReactNode }) {
  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onRequestClose}>
      <View style={{ flex: 1, backgroundColor: C.bg }}>
        <Backdrop />
        {children}
      </View>
    </Modal>
  );
}
