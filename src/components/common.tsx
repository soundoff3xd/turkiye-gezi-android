import React, { useEffect, useRef } from 'react';
import { ActivityIndicator, Animated, Image, StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native';
import { FloatIcon, showPreview, useMorph } from './Fx';
import { Pressable, reduceMotion } from './Tap';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useT } from '../i18n';
import { useStore } from '../lib/store';
import { catName, type Place } from '../data/catalog';
import { C, R } from '../theme';

export function Stars({ value, size = 15 }: { value: number; size?: number }) {
  const { t, num } = useT();
  return (
    <Text style={{ color: C.star, fontSize: size, letterSpacing: 1 }} accessibilityLabel={t('5 üzerinden {1} puan', num(value, 1))}>
      {[1, 2, 3, 4, 5].map((i) => (value >= i - 0.25 ? '★' : '☆')).join('')}
    </Text>
  );
}

export function Avatar({ name, url, size = 40 }: { name: string; url?: string | null; size?: number }) {
  const st = { width: size, height: size, borderRadius: size / 2 };
  if (url) return <Image source={{ uri: url }} style={[st, { backgroundColor: C.line }]} accessibilityIgnoresInvertColors />;
  return (
    <View style={[st, { backgroundColor: C.solid, alignItems: 'center', justifyContent: 'center' }]}>
      <Text style={{ color: '#FFFFFF', fontWeight: '800', fontSize: size * 0.42 }}>{(name || '?').charAt(0).toLocaleUpperCase('tr')}</Text>
    </View>
  );
}

type BtnProps = { label: string; onPress: () => void; kind?: 'pri' | 'out' | 'on' | 'ghost'; disabled?: boolean; busy?: boolean; style?: StyleProp<ViewStyle>; small?: boolean };
export function Btn({ label, onPress, kind = 'out', disabled, busy, style, small }: BtnProps) {
  const bg = kind === 'pri' ? C.accent : kind === 'on' ? C.solid : kind === 'ghost' ? 'transparent' : C.surface;
  const fg = kind === 'pri' ? C.onAccent : kind === 'on' ? '#FFFFFF' : C.ink;
  // basınca köşeler yaylanarak değişir (zemin ayrı katmanda; dokunma alanı ve yerleşim aynı kalır)
  const m = useMorph(small ? 38 : 46);
  return (
    <Pressable onPress={onPress} disabled={disabled || busy} accessibilityRole="button" accessibilityState={{ disabled: !!(disabled || busy), selected: kind === 'on' }}
      hitSlop={small ? { top: 5, bottom: 5, left: 2, right: 2 } : 2} onPressIn={m.onPressIn} onPressOut={m.onPressOut}
      style={[b.btn, small && b.small, disabled && { opacity: 0.45 }, style]}>
      <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, { backgroundColor: bg, borderRadius: m.radius }, kind === 'out' && b.out]} />
      {busy ? <ActivityIndicator color={fg} /> : <Text style={[b.txt, small && { fontSize: 14 }, { color: fg }]} numberOfLines={1}>{label}</Text>}
    </Pressable>
  );
}

export function Chip({ label, on, onPress, count }: { label: string; on?: boolean; onPress: () => void; count?: number }) {
  return (
    <Pressable onPress={onPress} hitSlop={{ top: 6, bottom: 6, left: 2, right: 2 }} style={[b.chip, on && b.chipOn]} accessibilityRole="button" accessibilityState={{ selected: !!on }}>
      <Text style={[b.chipTxt, on && { color: '#FFFFFF' }]}>{label}{count != null ? `  ${count}` : ''}</Text>
    </Pressable>
  );
}

/* Sayfa: başlık çubuğu + kayan içerik. Sayfanın başında büyük başlık durur; kaydırınca solup
   küçülür ve adı üst çubuğa geçer (Apple'ın büyük başlıkları gibi). İçerik açılışta hafifçe yukarı süzülerek gelir. */
export function PageScroll({ title, onBack, right, children, big = true, ...rest }: { title?: string; onBack?: () => void; right?: React.ReactNode; children: React.ReactNode; big?: boolean; [k: string]: any }) {
  const y = useRef(new Animated.Value(0)).current;
  const show = big && !!title;
  const op = y.interpolate({ inputRange: [18, 52], outputRange: [0, 1], extrapolate: 'clamp' });
  const rise = useRef(new Animated.Value(reduceMotion() ? 1 : 0)).current;
  useEffect(() => { if (!reduceMotion()) Animated.spring(rise, { toValue: 1, stiffness: 260, damping: 26, mass: 1, useNativeDriver: true }).start(); }, [rise]);
  return (
    <>
      <Header onBack={onBack} title={title} right={right} titleOpacity={show ? op : undefined} />
      <Animated.ScrollView {...rest} scrollEventThrottle={16} onScroll={Animated.event([{ nativeEvent: { contentOffset: { y } } }], { useNativeDriver: true })}>
        {show && (
          <Animated.Text style={[b.bigTitle, { opacity: Animated.subtract(1, op), transform: [{ translateY: y.interpolate({ inputRange: [-80, 0, 60], outputRange: [16, 0, -6], extrapolate: 'clamp' }) }, { scale: y.interpolate({ inputRange: [-80, 0], outputRange: [1.08, 1], extrapolate: 'clamp' }) }] }]}
            accessibilityRole="header" numberOfLines={2}>{title}</Animated.Text>
        )}
        <Animated.View style={{ opacity: rise, transform: [{ translateY: rise.interpolate({ inputRange: [0, 1], outputRange: [16, 0] }) }] }}>{children}</Animated.View>
      </Animated.ScrollView>
    </>
  );
}

/* üst başlık: geri düğmesi + başlık */
export function Header({ title, onBack, right, titleOpacity }: { title?: string; onBack?: () => void; right?: React.ReactNode; titleOpacity?: any }) {
  const insets = useSafeAreaInsets();
  const { t } = useT();
  return (
    <View style={[b.header, { paddingTop: insets.top + 6 }]}>
      {onBack ? (
        <Pressable onPress={onBack} hitSlop={10} style={b.back} accessibilityRole="button" accessibilityLabel={t('Geri')}>
          <Text style={{ fontSize: 24, color: C.ink, marginTop: -2 }}>‹</Text>
        </Pressable>
      ) : <View style={{ width: 8 }} />}
      {/* titleOpacity verilirse başlık, sayfadaki büyük başlık kaydırılıp kaybolunca belirir (küçülen büyük başlık) */}
      <Animated.Text style={[b.htitle, titleOpacity != null && { opacity: titleOpacity, transform: [{ translateY: titleOpacity.interpolate({ inputRange: [0, 1], outputRange: [8, 0] }) }] }]} numberOfLines={1} accessibilityRole="header">{title || ''}</Animated.Text>
      <View style={{ minWidth: 40, alignItems: 'flex-end' }}>{right}</View>
    </View>
  );
}

export function Empty({ title, note, action, onAction, icon = '🧭' }: { title: string; note?: string; action?: string; onAction?: () => void; icon?: string }) {
  return (
    <View style={b.empty}>
      {!!icon && <FloatIcon icon={icon} />}
      <Text style={b.emptyT}>{title}</Text>
      {!!note && <Text style={b.note}>{note}</Text>}
      {!!action && onAction && <Btn label={action} kind="pri" onPress={onAction} style={{ marginTop: 12, alignSelf: 'stretch' }} />}
    </View>
  );
}

/* liste satırı: ad, il · kategori, puan ve sayılar */
// Extras common'u içe aktarıyor; döngüyü kırmak için burada geç yüklenir
function PlaceThumb(props: { p: Place; size?: number }) { const X = require('./Extras'); return <X.PlaceThumb {...props} />; }
export function PlaceRow({ p, onPress, hot, dist }: { p: Place; onPress: () => void; hot?: string; dist?: string }) {
  const { t, num } = useT();
  const { stats } = useStore();
  const s = stats(p.id);
  return (
    <Pressable onPress={onPress} onLongPress={() => showPreview(p.id)} delayLongPress={380} style={({ pressed }) => [b.row, pressed && { backgroundColor: C.line }]} accessibilityRole="button" accessibilityHint={t('Basılı tut: önizleme')}>
      <View style={{ marginRight: 12 }}><PlaceThumb p={p} /></View>
      <View style={{ flex: 1 }}>
        <Text style={b.rowN}>{p.n}</Text>
        <Text style={b.rowM}>{`${p.il} · ${t(catName(p.c))}`}{dist ? <Text style={[b.rowM, hot === 'near' && b.hot]}>{`  ·  📍 ${dist}`}</Text> : null}</Text>
        <View style={b.rowS}>
          {s.count ? (<><Text style={{ color: C.star }}>★</Text><Text style={[b.rowSt, hot === 'rating' && b.hot]}>{num(s.rating, 1)}</Text><Text style={[b.rowSt, hot === 'reviews' && b.hot]}>{t('({1} yorum)', num(s.count))}</Text></>)
            : <Text style={b.rowSt}>{t('Henüz puan yok')}</Text>}
          <Text style={[b.rowSt, hot === 'visits' && b.hot]}>{`· ${t('{1} kişi gitti', num(s.visits))}`}</Text>
          {hot === 'favs' && <Text style={[b.rowSt, b.hot]}>{`· ${t('{1} favori', num(s.favs))}`}</Text>}
        </View>
      </View>
      <Text style={{ color: C.muted, fontSize: 22 }}>›</Text>
    </Pressable>
  );
}

export const b = StyleSheet.create({
  btn: { borderRadius: R.pill, paddingVertical: 12, paddingHorizontal: 16, alignItems: 'center', justifyContent: 'center', minHeight: 46 },
  small: { paddingVertical: 8, minHeight: 38 },
  out: { borderWidth: 1.5, borderColor: C.ink },
  txt: { fontSize: 15, fontWeight: '700' },
  chip: { backgroundColor: C.surface, borderRadius: R.pill, paddingHorizontal: 15, paddingVertical: 9, borderWidth: 1, borderColor: C.chipLine },
  chipOn: { backgroundColor: C.solid, borderColor: C.solid },
  chipTxt: { color: C.ink, fontSize: 14, fontWeight: '600' },
  bigTitle: { color: C.ink, fontSize: 30, fontWeight: '900', letterSpacing: -0.5, marginBottom: 10, marginTop: -2, transformOrigin: 'left' } as any,
  header: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 8, paddingBottom: 8, backgroundColor: C.screen, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: C.line, gap: 6 },
  back: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center' },
  htitle: { flex: 1, fontSize: 18, fontWeight: '800', color: C.ink },
  empty: { backgroundColor: C.surface, borderRadius: R.md, borderWidth: 1, borderColor: C.line, padding: 18, alignItems: 'center', marginTop: 12 },
  emptyT: { fontSize: 16, fontWeight: '800', color: C.ink, textAlign: 'center' },
  note: { color: C.muted, fontSize: 13.5, lineHeight: 19, marginTop: 6, textAlign: 'center' },
  row: { flexDirection: 'row', alignItems: 'center', paddingVertical: 13, paddingHorizontal: 16, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: C.line, backgroundColor: 'transparent' },
  rowN: { fontSize: 16.5, fontWeight: '800', color: C.ink },
  rowM: { fontSize: 13.5, color: C.muted, marginTop: 2 },
  rowS: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 4, marginTop: 4 },
  rowSt: { fontSize: 13, color: C.muted },
  hot: { color: C.accent, fontWeight: '800' },
  box: { backgroundColor: C.surface, borderWidth: 1, borderColor: C.line, borderRadius: R.md, padding: 14, marginTop: 12 },
  boxH: { color: C.muted, fontSize: 12.5, fontWeight: '800', marginBottom: 4 },
  boxT: { color: C.ink, fontSize: 15, lineHeight: 21 },
  h2: { fontSize: 22, fontWeight: '800', color: C.ink },
  fine: { color: C.muted, fontSize: 12.5, lineHeight: 18, marginTop: 10 },
  card: { backgroundColor: C.surface, borderWidth: 1, borderColor: C.line, borderRadius: R.md, padding: 14, marginTop: 12 },
});
