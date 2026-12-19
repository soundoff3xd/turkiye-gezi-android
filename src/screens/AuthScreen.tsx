import React, { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Animated, KeyboardAvoidingView, Platform, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { ThemedModal } from '../components/Sheet';
import { feel } from '../lib/feel';
import { Particles } from '../components/Backdrop';
import { Pop } from '../components/Fx';
import { Pressable } from '../components/Tap';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAuth } from '../lib/auth';
import { LANGS, useT } from '../i18n';
import LangScreen from './LangScreen';
import PrivacyScreen from './PrivacyScreen';
import { Modal } from 'react-native';
import { C, R } from '../theme';
import { TulipLogo } from '../components/Brand';

/* Açılışta (hesapsız devam edilebilir) ya da hesap isteyen bir işte pencere olarak gelir */
/* Üye ol / Giriş yap seçici: seçili tarafın zemini yaylanarak kayar */
function SegMode({ mode, onPick, labels }: { mode: 'up' | 'in'; onPick: (m: 'up' | 'in') => void; labels: [string, string] }) {
  const [w, setW] = useState(0);
  const x = useRef(new Animated.Value(mode === 'up' ? 0 : 1)).current;
  useEffect(() => { Animated.spring(x, { toValue: mode === 'up' ? 0 : 1, stiffness: 420, damping: 28, mass: 1, useNativeDriver: true }).start(); }, [mode, x]);
  return (
    <View style={s.seg} onLayout={(e) => setW(e.nativeEvent.layout.width)} accessibilityRole="tablist">
      {w > 0 && <Animated.View pointerEvents="none" style={[s.segPill, { width: (w - 8) / 2, transform: [{ translateX: x.interpolate({ inputRange: [0, 1], outputRange: [0, (w - 8) / 2] }) }] }]} />}
      {(['up', 'in'] as const).map((m, i) => (
        <Pressable key={m} scale={false} onPress={() => { if (m !== mode) feel.focus(); onPick(m); }} style={s.segBtn} accessibilityRole="tab" accessibilityState={{ selected: mode === m }}>
          <Text style={[s.segTxt, mode === m && s.segTxtOn]}>{labels[i]}</Text>
        </Pressable>
      ))}
    </View>
  );
}

export default function AuthScreen({ onGuest, reason, onClose }: { onGuest?: () => void; reason?: string; onClose?: () => void } = {}) {
  const { signIn, signUp } = useAuth();
  const insets = useSafeAreaInsets();
  const { t, lang } = useT();
  const [langOpen, setLangOpen] = useState(false);
  const [privOpen, setPrivOpen] = useState(false);
  const [mode, setMode] = useState<'in' | 'up'>('up');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [pass, setPass] = useState('');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);

  async function submit() {
    setMsg(null);
    const e = email.trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(e)) return setMsg({ ok: false, text: t('Geçerli bir e-posta adresi gir.') });
    if (pass.length < 8) return setMsg({ ok: false, text: t('Şifre en az 8 karakter olmalı.') });
    setBusy(true);
    try {
      if (mode === 'up') {
        const r = await signUp(name, e, pass);
        if (r === 'confirm') {
          setMode('in'); setPass('');
          setMsg({ ok: true, text: t('Hesabını doğrulamak için e-postana bir bağlantı gönderdik. Bağlantıya tıkladıktan sonra giriş yap.') });
        }
      } else {
        await signIn(e, pass);
      }
    } catch (err) {
      setMsg({ ok: false, text: t((err as Error).message) });
    } finally { setBusy(false); }
  }

  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: C.screen }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <View pointerEvents="none" style={StyleSheet.absoluteFill}><Particles /></View>
      <ScrollView contentContainerStyle={[s.wrap, { paddingTop: insets.top + 16, paddingBottom: insets.bottom + 24 }]} keyboardShouldPersistTaps="handled">
        <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 16 }}>
          {onClose && <Pressable onPress={onClose} style={s.closeBtn} accessibilityRole="button" accessibilityLabel={t('Kapat')}><Text style={{ color: C.ink, fontSize: 18, fontWeight: '800' }}>✕</Text></Pressable>}
          <View style={{ flex: 1 }} />
          <Pressable onPress={() => setLangOpen(true)} style={[s.langBtn, { marginBottom: 0 }]} accessibilityRole="button" accessibilityLabel={t('Dil')}>
            <Text style={{ color: C.ink, fontWeight: '700' }}>{`🌐 ${LANGS[lang]}`}</Text>
          </Pressable>
        </View>
        {!!reason && <Pop origin="t" from={0.95}><View style={s.reason}><Text style={{ color: C.ink, fontWeight: '800', fontSize: 15 }}>{`🔒 ${t(reason)}`}</Text><Text style={{ color: C.muted, marginTop: 4, lineHeight: 20 }}>{t('Gezi listen, Gittim ve Favori işaretlerin hesabına taşınır.')}</Text></View></Pop>}
        <Pop from={0.4} style={{ alignSelf: 'center' }}><View style={s.logo}><TulipLogo size={64} /></View></Pop>
        <Pop delay={90}><Text style={s.title}>{t('Türkiye Gezi Rehberi')}</Text></Pop>
        <Pop delay={160}><Text style={s.sub}>{t('Gezilecek yerleri keşfet, gittiğin yerleri işaretle, deneyimlerini paylaş.')}</Text></Pop>

        <Pop delay={230}><SegMode mode={mode} onPick={(m) => { setMode(m); setMsg(null); }} labels={[t('Üye ol'), t('Giriş yap')]} /></Pop>

        {mode === 'up' && (
          <Pop key="name" origin="t" from={0.96}>
            <Text style={s.label}>{t('Adın')}</Text>
            <TextInput style={s.input} value={name} onChangeText={setName} placeholder={t('Diğer gezginler bu adı görür')}
              placeholderTextColor={C.muted} autoComplete="name" maxLength={30} returnKeyType="next" />
          </Pop>
        )}
        <Text style={s.label}>{t('E-posta')}</Text>
        <TextInput style={s.input} value={email} onChangeText={setEmail} placeholder="ornek@eposta.com" placeholderTextColor={C.muted}
          keyboardType="email-address" autoCapitalize="none" autoComplete="email" autoCorrect={false} returnKeyType="next" />
        <Text style={s.label}>{t('Şifre')}</Text>
        <TextInput style={s.input} value={pass} onChangeText={setPass} placeholder={t('En az 8 karakter')} placeholderTextColor={C.muted}
          secureTextEntry autoCapitalize="none" autoComplete={mode === 'up' ? 'new-password' : 'current-password'} onSubmitEditing={submit} returnKeyType="go" />

        {msg && <Pop key={msg.text} origin="t" from={0.95}><Text style={[s.msg, { color: msg.ok ? C.ok : C.danger }]} accessibilityLiveRegion="polite">{msg.text}</Text></Pop>}

        <Pressable onPress={submit} disabled={busy} style={({ pressed }) => [s.go, (pressed || busy) && { opacity: 0.8 }]} accessibilityRole="button">
          {busy ? <ActivityIndicator color={C.onAccent} /> : <Text style={s.goTxt}>{mode === 'up' ? t('Hesap oluştur') : t('Giriş yap')}</Text>}
        </Pressable>
        {onGuest && (
          <Pressable onPress={onGuest} style={({ pressed }) => [s.guest, pressed && { opacity: 0.7 }]} accessibilityRole="button">
            <Text style={s.guestTxt}>{t('Hesapsız devam et')}</Text>
            <Text style={s.guestSub}>{t('Gezinme, liste ve rota hesapsız da çalışır; yorum ve fotoğraf için sonra hesap açabilirsin.')}</Text>
          </Pressable>
        )}
        <Text style={s.fine}>{t('Hesabın web sitesinde de geçerlidir.')}</Text>
        <Text style={s.fine}>
          {t('Devam ederek gizlilik politikasını kabul etmiş olursun.')}{' '}
          <Text onPress={() => setPrivOpen(true)} style={{ color: C.accent, fontWeight: '800' }} accessibilityRole="link">{t('Gizlilik ve KVKK')}</Text>
        </Text>
      </ScrollView>
      <ThemedModal visible={privOpen} onRequestClose={() => setPrivOpen(false)}>
        <PrivacyScreen onClose={() => setPrivOpen(false)} />
      </ThemedModal>
      <ThemedModal visible={langOpen} onRequestClose={() => setLangOpen(false)}>
        <LangScreen onClose={() => setLangOpen(false)} />
      </ThemedModal>
    </KeyboardAvoidingView>
  );
}

const s = StyleSheet.create({
  wrap: { paddingHorizontal: 24, maxWidth: 480, width: '100%', alignSelf: 'center' },
  langBtn: { alignSelf: 'flex-end', backgroundColor: C.surface, borderWidth: 1, borderColor: C.chipLine, borderRadius: R.pill, paddingHorizontal: 14, paddingVertical: 8, marginBottom: 16 },
  closeBtn: { width: 44, height: 44, borderRadius: 22, backgroundColor: C.surface, borderWidth: 1, borderColor: C.chipLine, alignItems: 'center', justifyContent: 'center' },
  reason: { backgroundColor: C.soft, borderRadius: R.md, padding: 14, marginBottom: 16 },
  guest: { alignItems: 'center', paddingVertical: 14, paddingHorizontal: 8, marginTop: 10, minHeight: 48 },
  guestTxt: { color: C.accent, fontSize: 16, fontWeight: '800' },
  guestSub: { color: C.muted, fontSize: 13, marginTop: 4, textAlign: 'center', lineHeight: 18 },
  logo: { width: 64, height: 64, alignItems: 'center', justifyContent: 'center', marginBottom: 20 },
  logoTxt: { color: C.onAccent, fontSize: 24, fontWeight: '800', letterSpacing: 1 },
  title: { fontSize: 30, fontWeight: '800', color: C.ink, fontFamily: Platform.select({ android: 'serif', ios: 'Georgia' }) },
  sub: { fontSize: 15.5, color: C.muted, marginTop: 8, lineHeight: 22 },
  seg: { flexDirection: 'row', backgroundColor: C.line, borderRadius: R.md, padding: 4, marginTop: 28, marginBottom: 8 },
  segBtn: { flex: 1, paddingVertical: 10, borderRadius: R.sm, alignItems: 'center' },
  segOn: { backgroundColor: C.surface },
  segPill: { position: 'absolute', left: 4, top: 4, bottom: 4, borderRadius: R.sm, backgroundColor: C.surface, shadowColor: '#000', shadowOpacity: 0.1, shadowRadius: 4, elevation: 2 },
  segTxt: { fontSize: 15, fontWeight: '600', color: C.muted },
  segTxtOn: { color: C.ink },
  label: { fontSize: 13.5, fontWeight: '700', color: C.ink, marginTop: 14, marginBottom: 6 },
  input: { backgroundColor: C.surface, borderWidth: 1, borderColor: C.chipLine, borderRadius: R.md, paddingHorizontal: 14, paddingVertical: 12, fontSize: 16, color: C.ink },
  msg: { marginTop: 14, fontSize: 14.5, lineHeight: 20 },
  go: { backgroundColor: C.accent, borderRadius: R.pill, paddingVertical: 15, alignItems: 'center', marginTop: 20 },
  goTxt: { color: C.onAccent, fontSize: 16, fontWeight: '700' },
  fine: { textAlign: 'center', color: C.muted, fontSize: 13, marginTop: 14 },
});
