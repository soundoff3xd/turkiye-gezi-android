import React, { useState } from 'react';
import { ActionSheetIOS, Alert, Platform, ScrollView, Text, View } from 'react-native';
import { Pop, TabsBar } from '../components/Fx';
import { FillBar } from '../components/Anim';
import { photoOf } from '../data/photos';
import { Ambient } from '../components/Backdrop';
import { Pressable } from '../components/Tap';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { LANGS, useT } from '../i18n';
import { useAuth, trError } from '../lib/auth';
import { useStore } from '../lib/store';
import { pickImage } from '../lib/images';
import { useNav, useToast } from '../lib/ui';
import { Avatar, Btn, Empty, Header, PageScroll, PlaceRow, Stars, b } from '../components/common';
import { INTERESTS, usePrefs } from '../lib/prefs';
import { BADGES, needOf } from '../data/badges';
import { VERSION } from '../lib/update';
import { SkeletonPage, useDeferred } from '../components/Anim';
import { LEVELS, NEED, STATUS_TXT, level } from '../data/catalog';
import { C, R } from '../theme';

type PTab = 'visited' | 'faved' | 'posts' | 'sugg';

export default function ProfileScreen() {
  const { t, num, lang } = useT();
  const insets = useSafeAreaInsets();
  const { me, signOut, setAvatar, deleteAccount, requireAccount } = useAuth();
  const { visited, faved, posts, sugg, byId, places } = useStore();
  const { push, pop } = useNav();
  const { interests } = usePrefs();
  const ready = useDeferred(0);
  const toast = useToast();
  const [tab, setTab] = useState<PTab>('visited');
  const [busy, setBusy] = useState(false);
  const [cap, setCap] = useState(40); // uzun listeler parça parça çizilir
  if (!me) {
    // hesapsız: telefondaki işaretler + hesap açmanın getirdikleri
    const guestList = (ids: Set<string>) => [...ids].map((id) => byId(id)).filter(Boolean).slice(0, 30).map((p) => <PlaceRow key={p!.id} p={p!} onPress={() => push({ name: 'place', id: p!.id })} />);
    return (
      <View style={{ flex: 1, backgroundColor: C.screen }}>
        <PageScroll onBack={pop} title={t('Profilim')} style={{ flex: 1 }} contentContainerStyle={{ padding: 16, paddingBottom: insets.bottom + 28 }}>
          <View style={[b.box, { marginTop: 0 }]}>
            <Text style={[b.h2, { fontSize: 20 }]}>{t('Hesapsız kullanıyorsun')}</Text>
            <Text style={{ color: C.muted, marginTop: 6, lineHeight: 21 }}>{t('Gezi listen, notların, Gittim ve Favori işaretlerin bu telefonda saklanıyor. Hesap açarsan hepsi hesabına taşınır ve şunları da yapabilirsin:')}</Text>
            {['✍️ Yorum yaz ve puan ver', '📷 Fotoğraf paylaş', '📔 Gezi günlüğü tut', '👥 Arkadaşlarınla ortak liste', '🔔 Yanıt ve beğeni bildirimleri', '📱 Her telefonda ve web sitesinde aynı hesap'].map((x) => (
              <Text key={x} style={{ color: C.ink, marginTop: 8, fontSize: 15 }}>{t(x)}</Text>
            ))}
            <Btn kind="pri" label={t('Hesap aç ya da giriş yap')} onPress={() => requireAccount('')} style={{ marginTop: 16 }} />
          </View>
          <Text style={[b.boxH, { marginTop: 18 }]}>{t('Gittiklerim ({1})', num(visited.size))}</Text>
          {visited.size ? guestList(visited) : <Text style={b.fine}>{t('Henüz gittiğin bir yer işaretlemedin.')}</Text>}
          <Text style={[b.boxH, { marginTop: 18 }]}>{t('Favorilerim ({1})', num(faved.size))}</Text>
          {faved.size ? guestList(faved) : <Text style={b.fine}>{t('Henüz favorin yok.')}</Text>}
          {([['settings', '⚙️', 'Ayarlar'], ['interests', '✨', 'İlgi alanlarım'], ['trip', '🧳', 'Gezi listem'], ['privacy', '🔒', 'Gizlilik ve KVKK']] as ['settings' | 'interests' | 'trip' | 'privacy', string, string][]).map(([k, i, l]) => (
            <Pressable key={k} onPress={() => push({ name: k })} style={[b.card, { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 8 }]} accessibilityRole="button">
              <Text style={{ fontWeight: '700', color: C.ink }}>{`${i}  ${t(l)}`}</Text><Text style={{ color: C.muted }}>›</Text>
            </Pressable>
          ))}
          <Text style={[b.fine, { textAlign: 'center' }]}>{t('Sürüm {1}', VERSION)}</Text>
        </PageScroll>
      </View>
    );
  }

  const mine = posts.filter((p) => p.uid === me.id), mySugg = sugg.filter((g) => g.uid === me.id);
  const points = visited.size + mine.length * 3 + mySugg.filter((g) => g.state === 'ok').length * 10;
  const lv = level(points);
  const pct = lv.next ? Math.round(((lv.p - LEVELS[lv.i][0]) / (lv.next[0] - LEVELS[lv.i][0])) * 100) : 100;

  async function changePhoto(src: 'library' | 'camera' | 'remove') {
    setBusy(true);
    try {
      if (src === 'remove') { await setAvatar(null); toast('Profil fotoğrafın kaldırıldı'); return; }
      const img = await pickImage(src, true);
      if (img) { await setAvatar(img); toast('Profil fotoğrafın güncellendi'); }
    } catch (e) { toast(trError(e)); } finally { setBusy(false); }
  }
  function photoMenu() {
    const opts: [string, () => void][] = [[t('Galeriden seç'), () => changePhoto('library')], [t('Fotoğraf çek'), () => changePhoto('camera')]];
    if (me!.av) opts.push([t('Kaldır'), () => changePhoto('remove')]);
    if (Platform.OS === 'ios') {
      ActionSheetIOS.showActionSheetWithOptions({ options: [...opts.map((o) => o[0]), t('Vazgeç')], cancelButtonIndex: opts.length }, (i) => { if (i < opts.length) opts[i][1](); });
    } else {
      Alert.alert(me!.av ? t('Profil fotoğrafını değiştir') : t('Profil fotoğrafı ekle'), undefined, [...opts.map(([text, onPress]) => ({ text, onPress })), { text: t('Vazgeç'), style: 'cancel' as const }]);
    }
  }
  function confirmDelete() {
    Alert.alert(t('Hesabın silinsin mi?'), t('Hesabın, yorumların, fotoğrafların ve önerilerin kalıcı olarak silinir. Bu işlem geri alınamaz.'), [
      { text: t('Vazgeç'), style: 'cancel' },
      { text: t('Evet, sil'), style: 'destructive', onPress: async () => { try { await deleteAccount(); toast('Hesabın silindi'); } catch (e) { toast(trError(e)); } } },
    ]);
  }

  const tabs: [PTab, string, number][] = [['visited', t('Gittiklerim ({1})', num(visited.size)), 0], ['faved', t('Favorilerim ({1})', num(faved.size)), 0], ['posts', t('Yorumlarım ({1})', num(mine.length)), 0], ['sugg', t('Önerilerim ({1})', num(mySugg.length)), 0]];
  const more = (n: number) => (n > cap ? <Btn small label={t('Daha fazla göster')} onPress={() => setCap((c) => c + 40)} style={{ marginTop: 10 }} /> : null);
  const placeList = (ids: Set<string>, empty: string) => {
    const ps = [...ids].map((id) => byId(id)).filter(Boolean);
    return ps.length ? <>{ps.slice(0, cap).map((p) => <PlaceRow key={p!.id} p={p!} onPress={() => push({ name: 'place', id: p!.id })} />)}{more(ps.length)}</> : <Text style={[b.fine, { textAlign: 'center' }]}>{t(empty)}</Text>;
  };

  // profilde son gittiğin yerin fotoğrafı arka plana yayılır
  const ambId = [...visited].reverse().find((id) => photoOf(id)) || null;
  return (
    <View style={{ flex: 1, backgroundColor: C.screen }}>
    <Ambient placeId={ambId} strong={0.76} />
    {!ready ? <><Header onBack={pop} title={t('Profilim')} /><SkeletonPage /></> : <PageScroll onBack={pop} title={t('Profilim')} style={{ flex: 1 }} contentContainerStyle={{ padding: 16, paddingBottom: insets.bottom + 28 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 16 }}>
        <Pressable onPress={photoMenu} disabled={busy} accessibilityRole="button" accessibilityLabel={me.av ? t('Profil fotoğrafını değiştir') : t('Profil fotoğrafı ekle')} style={{ opacity: busy ? 0.5 : 1 }}>
          <Avatar name={me.name} url={me.av} size={76} />
          <View style={{ position: 'absolute', right: -2, bottom: -2, width: 28, height: 28, borderRadius: 14, backgroundColor: C.accent, borderWidth: 2, borderColor: C.bg, alignItems: 'center', justifyContent: 'center' }}>
            <Text style={{ color: '#FFFFFF', fontSize: 13 }}>📷</Text>
          </View>
        </Pressable>
        <View style={{ flex: 1 }}>
          <Text style={[b.h2, { fontSize: 24 }]} numberOfLines={1}>{me.name}</Text>
          <Text style={{ color: C.muted }} numberOfLines={1}>{me.email}</Text>
          <Text style={{ color: C.muted, fontSize: 13 }}>{t('Üyelik: {1}', new Date(me.created).toLocaleDateString(lang))}</Text>
          {me.isMod && <Text style={{ color: C.accent, fontWeight: '800', fontSize: 13 }}>{t('Moderatör')}</Text>}
        </View>
      </View>

      <View style={{ flexDirection: 'row', gap: 8, marginTop: 12 }}>
        <Btn small label={`👤 ${t('Gezgin profilim')}`} onPress={() => push({ name: 'traveler', id: me.id })} style={{ flex: 1 }} />
        <Btn small label={`📅 ${t('Yıllık özetim')}`} onPress={() => push({ name: 'year' })} style={{ flex: 1 }} />
      </View>
      <View style={b.box}>
        <Text style={b.boxH}>{t('Gezgin seviyesi')}</Text>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
          <Text style={{ fontWeight: '800', color: C.ink, fontSize: 16 }}>{t(lv.name)}</Text>
          <Text style={{ color: C.muted }}>{t('{1} puan', num(lv.p))}</Text>
        </View>
        <FillBar pct={pct} style={{ marginTop: 8 }} />
        <Text style={b.fine}>{lv.next ? `${t('Sonraki seviye:')} ${t(lv.next[1])} · ${t('{1} puan', num(lv.next[0]))}` : t('En üst seviyedesin.')}</Text>
        <Text style={b.fine}>{t('Puanlar: gidilen yer 1, yorum 3, onaylanan öneri 10. Güvenilir rehberlerin onayı 2 oy sayılır.')}</Text>
      </View>
      {(() => {
        const ils = new Set([...visited].map((id) => byId(id)?.il).filter(Boolean));
        return (
          <Pressable onPress={() => push({ name: 'paint' })} style={[b.box, { flexDirection: 'row', alignItems: 'center', gap: 12 }]} accessibilityRole="button">
            <Text style={{ fontSize: 28 }}>🗺</Text>
            <View style={{ flex: 1 }}>
              <Text style={{ color: C.ink, fontWeight: '800', fontSize: 16 }}>{t('Türkiye haritam')}</Text>
              <Text style={{ color: C.muted, marginTop: 2 }}>{`${t('{1} / {2} il', num(ils.size), num(81))} · ${t('Gezdiğin illeri boya, paylaş')}`}</Text>
            </View>
            <Text style={{ color: C.muted, fontSize: 22 }}>›</Text>
          </Pressable>
        );
      })()}
      {(() => {
        const ctx = { visited: [...visited].map((id) => byId(id)).filter(Boolean) as NonNullable<ReturnType<typeof byId>>[], reviews: mine.length, photos: mine.filter((x) => x.photo).length, all: places };
        const rows = BADGES.map((bd) => ({ bd, c: bd.count(ctx), n: needOf(bd, ctx) }));
        const got = rows.filter((r) => r.c >= r.n).length;
        return (
          <View style={b.box}>
            <Text style={b.boxH}>{`${t('Rozetler')} · ${num(got)}/${num(rows.length)}`}</Text>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 6 }}>
              {rows.map(({ bd, c, n }, i) => {
                const ok = c >= n;
                return (
                  <Pop key={bd.id} from={0.85} delay={Math.min(i, 9) * 30} style={{ width: '31.5%' }}><View style={{ flex: 1, alignItems: 'center', padding: 8, borderRadius: R.md, backgroundColor: ok ? C.soft : C.bg, borderWidth: 1, borderColor: ok ? C.accent : C.line }}
                    accessible accessibilityLabel={`${t(bd.name)}: ${t(bd.desc)} (${num(Math.min(c, n))}/${num(n)})`}>
                    <Text style={{ fontSize: 26, opacity: ok ? 1 : 0.35 }}>{bd.icon}</Text>
                    <Text style={{ fontSize: 12.5, fontWeight: '800', color: ok ? C.ink : C.muted, textAlign: 'center' }} numberOfLines={2}>{t(bd.name)}</Text>
                    <Text style={{ fontSize: 12, color: C.muted, textAlign: 'center', marginTop: 2 }} numberOfLines={3}>{t(bd.desc)}</Text>
                    {!ok && <FillBar pct={(100 * c) / n} h={4} style={{ alignSelf: 'stretch', marginTop: 5 }} />}
                    <Text style={{ fontSize: 12, color: ok ? C.ok : C.muted, fontWeight: '700', marginTop: 3 }}>{ok ? `✓ ${t('Kazanıldı')}` : `${num(c)}/${num(n)}`}</Text>
                  </View></Pop>
                );
              })}
            </View>
          </View>
        );
      })()}

      <TabsBar pill items={tabs.map(([k, l]) => [k, l] as [PTab, string])} value={tab} onChange={setTab} style={{ marginTop: 16 }} />
      <View style={{ marginTop: 8, marginHorizontal: -16 }}>
        {tab === 'visited' && placeList(visited, 'Bir yerin kartındaki “Gittim mi?” düğmesiyle gittiğin yerleri işaretle.')}
        {tab === 'faved' && placeList(faved, 'Beğendiğin yerleri “Favori” düğmesiyle kaydet.')}
      </View>
      {tab === 'posts' && (mine.length ? <>{mine.slice(0, cap).map((x) => (
        <Pressable key={x.id} onPress={() => push({ name: 'place', id: x.pid, tab: 'rev' })} style={b.card}>
          <Text style={{ fontWeight: '800', color: C.ink }}>{byId(x.pid)?.n}</Text>
          <Stars value={x.rating} />
          {!!x.text && <Text style={{ color: C.ink, marginTop: 4 }}>{x.text}</Text>}
        </Pressable>
      ))}{more(mine.length)}</> : <Text style={[b.fine, { textAlign: 'center' }]}>{t('Henüz yorum yazmadın.')}</Text>)}
      {tab === 'sugg' && (mySugg.length ? mySugg.map((g) => (
        <View key={g.id} style={b.card}>
          <Text style={{ fontWeight: '800', color: C.ink }}>{g.n}</Text>
          <Text style={{ color: C.muted }}>{g.il}</Text>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginTop: 6 }}>
            <Text style={{ fontWeight: '700', color: g.state === 'ok' ? C.ok : g.state === 'wait' ? C.warn : C.danger }}>{t(STATUS_TXT[g.state])}</Text>
            <Text style={{ color: C.muted }}>{t('{1}/{2} onay', num(g.ok), num(NEED))}</Text>
          </View>
        </View>
      )) : <Empty title={t('Henüz öneri yapmadın.')} note={t('Uygulamada olmayan bir yeri “Yer öner” ile ekleyebilirsin.')} action={t('Yer öner')} onAction={() => push({ name: 'suggest' })} />)}

      <Pressable onPress={() => push({ name: 'support' })} style={[b.card, { flexDirection: 'row', alignItems: 'center', gap: 12, borderColor: C.accent, backgroundColor: C.soft, marginTop: 24 }]} accessibilityRole="button">
        <Text style={{ fontSize: 26, color: C.accent }}>♥</Text>
        <View style={{ flex: 1 }}>
          <Text style={{ fontWeight: '800', color: C.ink, fontSize: 16 }}>{t('Bize destek olun')}</Text>
          <Text style={{ color: C.muted, fontSize: 13 }}>{t('Kredi veya banka kartıyla öde')}</Text>
        </View>
        <Text style={{ color: C.accent, fontSize: 22 }}>›</Text>
      </Pressable>

      <Text style={[b.h2, { fontSize: 18, marginTop: 26 }]}>{t('Ayarlar')}</Text>
      <Pressable onPress={() => push({ name: 'lang' })} style={[b.card, { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }]} accessibilityRole="button">
        <Text style={{ fontWeight: '700', color: C.ink }}>{t('Dil')}</Text>
        <Text style={{ color: C.muted }}>{`${LANGS[lang]}  ›`}</Text>
      </Pressable>
      <Pressable onPress={() => push({ name: 'interests' })} style={[b.card, { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 12 }]} accessibilityRole="button">
        <Text style={{ fontWeight: '700', color: C.ink }}>{t('İlgi alanlarım')}</Text>
        <Text style={{ color: C.muted, flexShrink: 1, textAlign: 'right' }} numberOfLines={1}>{`${interests.length ? INTERESTS.filter(([k]) => interests.includes(k)).map(([, i]) => i).join(' ') : t('Seçilmedi')}  ›`}</Text>
      </Pressable>
      {([['trip', '🧳', 'Gezi listem'], ['feedback', '💬', 'Görüş ve öneri gönder'], ['privacy', '🔒', 'Gizlilik ve KVKK'], ...(me.isMod ? [['mod', '🛡', 'Moderatör paneli']] : [])] as ['trip' | 'feedback' | 'privacy' | 'mod', string, string][]).map(([k, i, l]) => (
        <Pressable key={k} onPress={() => push({ name: k })} style={[b.card, { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }]} accessibilityRole="button">
          <Text style={{ fontWeight: '700', color: C.ink }}>{`${i}  ${t(l)}`}</Text><Text style={{ color: C.muted }}>›</Text>
        </Pressable>
      ))}
      <View style={{ flexDirection: 'row', gap: 8, marginTop: 16 }}>
        <Btn label={t('Çıkış yap')} onPress={() => signOut()} style={{ flex: 1 }} />
        <Btn label={t('Hesabı sil')} onPress={confirmDelete} style={{ flex: 1, borderColor: C.danger }} />
      </View>
      <Text style={b.fine}>{t('Hesabın web sitesinde de geçerlidir.')}</Text>
      <Text style={[b.fine, { textAlign: 'center' }]}>{t('Sürüm {1}', VERSION)}</Text>
    </PageScroll>}
    </View>
  );
}
