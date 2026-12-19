import React, { createContext, useContext, useEffect, useRef, useState } from 'react';
import { Animated, Easing, Modal, Pressable as RNPressable, ScrollView, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { Pressable, reduceMotion } from './Tap';
import { feel } from '../lib/feel';
import { useStore } from '../lib/store';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useT } from '../i18n';
import { useAuth } from '../lib/auth';
import { useNav } from '../lib/ui';
import { useUnread } from '../lib/inbox';
import { checkForUpdate, VERSION } from '../lib/update';
import { Avatar } from './common';
import { C, R, shadow } from '../theme';

/* Sağ üstteki profil düğmesi ve web sitesindeki gibi açılan küçük hesap penceresi */
export default function AccountMenu({ size = 50, top }: { size?: number; top?: number }) {
  const { t, num } = useT();
  const { height } = useWindowDimensions();
  const { visited, faved } = useStore();
  const insets = useSafeAreaInsets();
  const { me, signOut, requireAccount } = useAuth();
  const { push } = useNav();
  const [open, setOpen] = useState(false);
  const unread = useUnread();
  const topY = top ?? insets.top + 66, maxH = Math.max(220, height - topY - insets.bottom - 170);
  // kısa menü: ayar türü her şey "Ayarlar" ekranında; burada hesap ve destek işleri kalır
  const groups: [string, string, () => void, string?][][] = [
    [
      ['👤', 'Profilim', () => push({ name: 'profile' })],
      ['✨', 'İlgi alanlarım', () => push({ name: 'interests' })],
      ['⚙️', 'Ayarlar', () => push({ name: 'settings' }), unread ? String(unread) : undefined],
    ],
    [
      ['🆘', 'Acil durum', () => push({ name: 'emergency' })],
      ['💬', 'Görüş ve öneri gönder', () => push({ name: 'feedback' })],
      ['⟳', 'Güncellemeleri denetle', () => checkForUpdate(), VERSION],
      ...(me?.isMod ? [['🛡', 'Moderatör paneli', () => push({ name: 'mod' })] as [string, string, () => void]] : []),
      ['♥', 'Bize destek olun', () => push({ name: 'support' })],
    ],
  ];
  return (
    <>
      <Pressable onPress={() => setOpen(true)} style={[s.btn, { width: size, height: size, borderRadius: size / 2 }]} accessibilityRole="button" accessibilityLabel={t('Hesabım')}>
        <Avatar name={me ? me.name : '?'} url={me ? me.av : null} size={size - 6} />
        {unread > 0 && <View style={s.dot}><Text style={s.dotTxt}>{unread > 9 ? '9+' : unread}</Text></View>}
      </Pressable>
      <Menu open={open} onClose={() => setOpen(false)} topY={topY}>
        {(close) => (
          <>
            {/* üst: büyük profil kartı, gezi sayıları */}
            <Pressable onPress={() => close(() => push({ name: 'profile' }))} style={s.head} accessibilityRole="button">
              <Avatar name={me ? me.name : '?'} url={me ? me.av : null} size={46} />
              <View style={{ flex: 1 }}>
                <Text style={s.name} numberOfLines={1}>{me ? me.name : t('Misafir: hesap aç')}</Text>
                <Text style={s.mail} numberOfLines={1}>{`📍 ${t('{1} yer', num(visited.size))}  ·  ♥ ${num(faved.size)}`}</Text>
              </View>
              <Text style={{ color: C.muted, fontSize: 20 }}>›</Text>
            </Pressable>
            <ScrollView style={{ maxHeight: maxH }} bounces={false}>
              {groups.map((items, gi) => (
                <View key={gi} style={s.group}>
                  {items.map(([icon, label, fn, note], ii) => {
                    const hi = label === 'Bize destek olun';
                    return (
                      <Row key={label} i={gi * 4 + ii}>
                        <Pressable onPress={() => close(fn)} style={({ pressed }: any) => [s.item, ii > 0 && s.itemLine, pressed && { backgroundColor: C.line }]} accessibilityRole="button">
                          <View style={[s.iconBox, hi && { backgroundColor: C.soft }]}><Text style={[s.icon, hi && { color: C.accent }]}>{icon}</Text></View>
                          <Text style={[s.label, hi && { color: C.accent }]} numberOfLines={1}>{t(label)}</Text>
                          {!!note && <Text style={[s.note, label === 'Ayarlar' && s.badge]} numberOfLines={1}>{note}</Text>}
                          {!note && <Text style={s.chev}>›</Text>}
                        </Pressable>
                      </Row>
                    );
                  })}
                </View>
              ))}
            </ScrollView>
            <Row i={9}>
              {me ? (
                <Pressable onPress={() => close(() => signOut())} style={({ pressed }: any) => [s.item, s.out, pressed && { backgroundColor: C.line }]} accessibilityRole="button">
                  <View style={s.iconBox}><Text style={[s.icon, { color: C.danger }]}>↪</Text></View>
                  <Text style={[s.label, { color: C.danger }]}>{t('Çıkış yap')}</Text>
                </Pressable>
              ) : (
                <Pressable onPress={() => close(() => requireAccount(''))} style={({ pressed }: any) => [s.item, s.out, pressed && { backgroundColor: C.line }]} accessibilityRole="button">
                  <View style={s.iconBox}><Text style={[s.icon, { color: C.accent }]}>👤</Text></View>
                  <Text style={[s.label, { color: C.accent }]}>{t('Hesap aç ya da giriş yap')}</Text>
                </Pressable>
              )}
            </Row>
          </>
        )}
      </Menu>
    </>
  );
}

/* menü: profil düğmesinin olduğu sağ üst köşeden büyüyerek açılır, kapanırken oraya küçülür; arka plan solar */
function Menu({ open, onClose, topY, children }: { open: boolean; onClose: () => void; topY: number; children: (close: (then?: () => void) => void) => React.ReactNode }) {
  const [shown, setShown] = useState(false);
  const a = useRef(new Animated.Value(0)).current;
  const [sz, setSz] = useState({ w: 280, h: 400 });
  useEffect(() => {
    if (open) { setShown(true); a.setValue(0); feel.tap(); Animated.spring(a, { toValue: 1, stiffness: 420, damping: 30, mass: 1, useNativeDriver: true }).start(); }
  }, [open, a]);
  const close = (then?: () => void) => {
    Animated.timing(a, { toValue: 0, duration: reduceMotion() ? 1 : 150, easing: Easing.in(Easing.quad), useNativeDriver: true }).start(() => { setShown(false); onClose(); then?.(); });
  };
  if (!shown) return null;
  return (
    <Modal visible transparent animationType="none" onRequestClose={() => close()} statusBarTranslucent>
      <Animated.View style={[StyleSheet.absoluteFill, { backgroundColor: 'rgba(0,0,0,0.28)', opacity: a }]}>
        <RNPressable style={StyleSheet.absoluteFill} onPress={() => close()} accessibilityLabel="Kapat" />
      </Animated.View>
      <Animated.View onLayout={(e) => setSz({ w: e.nativeEvent.layout.width, h: e.nativeEvent.layout.height })}
        style={[s.pop, { top: topY, opacity: a.interpolate({ inputRange: [0, 0.35, 1], outputRange: [0, 1, 1] }), transform: [
          { translateX: a.interpolate({ inputRange: [0, 1], outputRange: [sz.w * 0.2, 0] }) },
          { translateY: a.interpolate({ inputRange: [0, 1], outputRange: [-sz.h * 0.2, 0] }) },
          { scale: a.interpolate({ inputRange: [0, 1], outputRange: [0.6, 1] }) },
        ] }]}>
        <RowClock.Provider value={a}>{children(close)}</RowClock.Provider>
      </Animated.View>
    </Modal>
  );
}
/* satırlar menüyle birlikte, sırayla hafif kayarak gelir */
const RowClock = createContext<any>(null);
function Row({ i, children }: { i: number; children: React.ReactNode }) {
  const a = useContext(RowClock);
  const st = Math.min(0.5, 0.05 * i);
  return (
    <Animated.View style={a ? { opacity: a.interpolate({ inputRange: [0, st, Math.min(1, st + 0.5), 1], outputRange: [0, 0, 1, 1] }),
      transform: [{ translateX: a.interpolate({ inputRange: [0, st, Math.min(1, st + 0.5), 1], outputRange: [14, 14, 0, 0] }) }] } : undefined}>
      {children}
    </Animated.View>
  );
}

const s = StyleSheet.create({
  btn: { backgroundColor: C.surface, alignItems: 'center', justifyContent: 'center', ...shadow },
  pop: { position: 'absolute', right: 12, width: 284, backgroundColor: C.bg, borderRadius: 24, padding: 8, borderWidth: 1, borderColor: C.chipLine, ...shadow, shadowOpacity: 0.25, shadowRadius: 24, elevation: 16 },
  head: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 10, borderRadius: 18, backgroundColor: C.surface, marginBottom: 8 },
  name: { fontSize: 17, fontWeight: '900', color: C.ink },
  mail: { fontSize: 12.5, color: C.muted, marginTop: 2 },
  group: { backgroundColor: C.surface, borderRadius: 18, overflow: 'hidden', marginBottom: 8 },
  item: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 10, paddingVertical: 9, minHeight: 48 },
  itemLine: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: C.line },
  iconBox: { width: 32, height: 32, borderRadius: 10, backgroundColor: C.line, alignItems: 'center', justifyContent: 'center' },
  icon: { fontSize: 16, color: C.ink },
  label: { flex: 1, fontSize: 15.5, fontWeight: '700', color: C.ink },
  note: { fontSize: 13, color: C.muted, maxWidth: 100 },
  chev: { color: C.muted, fontSize: 18 },
  out: { backgroundColor: C.surface, borderRadius: 18 },
  dot: { position: 'absolute', top: -2, right: -2, minWidth: 20, height: 20, borderRadius: 10, backgroundColor: C.accent, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 4, borderWidth: 2, borderColor: C.surface },
  dotTxt: { color: C.onAccent, fontSize: 10.5, fontWeight: '900' },
  badge: { backgroundColor: C.accent, color: C.onAccent, fontWeight: '800', borderRadius: 10, overflow: 'hidden', paddingHorizontal: 7, paddingVertical: 1 },
});
