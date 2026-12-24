import React, { useState } from 'react';
import { ScrollView, StyleSheet, Switch, Text, View } from 'react-native';
import { Pressable } from '../components/Tap';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { LANGS, useT } from '../i18n';
import { useNav } from '../lib/ui';
import { useUnread } from '../lib/inbox';
import { Header, PageScroll } from '../components/common';
import { C, R, isDark } from '../theme';
import { useSfxOn } from '../lib/sfx';
import { useHapOn } from '../lib/feel';
import { appReduceMotion, setAppReduceMotion, systemReduceMotion } from '../components/Tap';

/* Ayarlar: bildirimler, dil, temalar, gizlilik ve yardım (hesap menüsünden taşındı) */
export default function SettingsScreen() {
  const { t, lang } = useT();
  const insets = useSafeAreaInsets();
  const { pop, push } = useNav();
  const unread = useUnread();
  const [sfxOn, setSfx] = useSfxOn();
  const [hapOn, setHap] = useHapOn();
  const [calm, setCalmS] = useState(appReduceMotion());
  const setCalm = (v: boolean) => { setCalmS(v); setAppReduceMotion(v); };
  const rows: [string, string, () => void, string?, boolean?][] = [
    ['🔔', 'Bildirimler', () => push({ name: 'inbox' }), unread ? String(unread) : undefined, true],
    ['🌐', 'Dil', () => push({ name: 'lang' }), LANGS[lang]],
    ['🎨', 'Temalar', () => push({ name: 'theme' }), isDark ? t('Koyu tema') : t('Açık tema')],
    ['🔒', 'Gizlilik ve KVKK', () => push({ name: 'privacy' })],
    ['❔', 'Yardım', () => push({ name: 'help' })],
  ];
  return (
    <View style={{ flex: 1, backgroundColor: C.screen }}>
      <PageScroll onBack={pop} title={t('Ayarlar')} contentContainerStyle={{ padding: 16, paddingBottom: insets.bottom + 24 }}>
        <View style={s.card}>
          {rows.map(([icon, label, fn, note, badge], i) => (
            <Pressable key={label} onPress={fn} style={({ pressed }) => [s.row, i > 0 && s.line, pressed && { backgroundColor: C.line }]} accessibilityRole="button">
              <Text style={s.icon}>{icon}</Text>
              <Text style={s.label} numberOfLines={1}>{t(label)}</Text>
              {!!note && <Text style={[s.note, badge && s.badge]} numberOfLines={1}>{note}</Text>}
              <Text style={s.chev}>›</Text>
            </Pressable>
          ))}
        </View>
        <View style={[s.card, { marginTop: 14 }]}>
          <Pressable onPress={() => setSfx(!sfxOn)} style={s.row} accessibilityRole="switch" accessibilityState={{ checked: sfxOn }}>
            <Text style={s.icon}>🔊</Text>
            <View style={{ flex: 1 }}>
              <Text style={s.label}>{t('Arayüz sesleri')}</Text>
              <Text style={{ color: C.muted, fontSize: 13, marginTop: 2 }}>{t('Kart değişince hafif tık, rozet kazanınca zil')}</Text>
            </View>
            <Switch value={sfxOn} onValueChange={setSfx} trackColor={{ true: C.accent, false: C.chipLine }} thumbColor="#FFFFFF" importantForAccessibility="no" />
          </Pressable>
          <Pressable onPress={() => setHap(!hapOn)} style={[s.row, s.line]} accessibilityRole="switch" accessibilityState={{ checked: hapOn }}>
            <Text style={s.icon}>📳</Text>
            <View style={{ flex: 1 }}>
              <Text style={s.label}>{t('Titreşim')}</Text>
              <Text style={{ color: C.muted, fontSize: 13, marginTop: 2 }}>{t('Kart değişince ve rozet kazanınca kısa titreşim')}</Text>
            </View>
            <Switch value={hapOn} onValueChange={setHap} trackColor={{ true: C.accent, false: C.chipLine }} thumbColor="#FFFFFF" importantForAccessibility="no" />
          </Pressable>
          <Pressable onPress={() => setCalm(!calm)} style={[s.row, s.line]} accessibilityRole="switch" accessibilityState={{ checked: calm || systemReduceMotion() }}>
            <Text style={s.icon}>🌙</Text>
            <View style={{ flex: 1 }}>
              <Text style={s.label}>{t('Animasyonları azalt')}</Text>
              <Text style={{ color: C.muted, fontSize: 13, marginTop: 2 }}>{systemReduceMotion() ? t('Telefonunun ayarı açık; hareketler zaten azaltıldı.') : t('Kayan ve zıplayan hareketler yerine yumuşak solmalar')}</Text>
            </View>
            <Switch value={calm || systemReduceMotion()} disabled={systemReduceMotion()} onValueChange={setCalm} trackColor={{ true: C.accent, false: C.chipLine }} thumbColor="#FFFFFF" importantForAccessibility="no" />
          </Pressable>
        </View>
      </PageScroll>
    </View>
  );
}

const s = StyleSheet.create({
  card: { backgroundColor: C.surface, borderRadius: R.lg, borderWidth: 1, borderColor: C.line, overflow: 'hidden' },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 16, paddingVertical: 15 },
  line: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: C.line },
  icon: { width: 24, textAlign: 'center', fontSize: 18 },
  label: { flex: 1, fontSize: 16, fontWeight: '700', color: C.ink },
  note: { fontSize: 14, color: C.muted, maxWidth: 130 },
  badge: { backgroundColor: C.accent, color: C.onAccent, fontWeight: '800', borderRadius: 10, overflow: 'hidden', paddingHorizontal: 7, paddingVertical: 1 },
  chev: { fontSize: 22, color: C.muted, marginLeft: 2 },
});
