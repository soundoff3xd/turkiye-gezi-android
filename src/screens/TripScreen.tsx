import React, { useEffect, useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, Switch, Text, TextInput, View } from 'react-native';
import { photoOf } from '../data/photos';
import { Pop } from '../components/Fx';
import { Ambient } from '../components/Backdrop';
import { Pressable } from '../components/Tap';
import { Icon } from '../components/Icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useT } from '../i18n';
import { useStore } from '../lib/store';
import { DAYS_MAX, dayDate, isoDay, useTrip } from '../lib/trip';
import { useMine } from '../lib/mine';
import { fmtDist, useLocation } from '../lib/location';
import { useNav, useToast } from '../lib/ui';
import { nearestOrder } from '../lib/routing';
import { shareTrip } from '../lib/share';
import { addDayToCalendar, openInGoogleMaps } from '../lib/handoff';
import { askReminderPermission } from '../lib/remind';
import { hhmm } from '../lib/hours';
import { mosqueWindows, prayerTimes } from '../lib/prayer';
import OfflineBox from '../components/OfflineBox';
import { SpringModal } from '../components/Sheet';
import { Btn, Empty, b, PageScroll } from '../components/common';
import { catName, meters, type Place } from '../data/catalog';
import { C, R } from '../theme';

/* Gezi listem: gezmek istediğin yerleri günlere böl, her günü ayrı rotada dolaş */
export default function TripScreen({ shared, g }: { shared?: string[]; g?: number[] }) {
  const { t, num, lang } = useT();
  const insets = useSafeAreaInsets();
  const { byId } = useStore();
  const trip = useTrip();
  const mine = useMine();
  const { pos } = useLocation();
  const { pop, push } = useNav();
  const toast = useToast();
  const [moving, setMoving] = useState<string | null>(null);   // günü değiştirilen durak
  const [noteFor, setNoteFor] = useState<string | null>(null);
  const [noteTxt, setNoteTxt] = useState('');
  const [dateOpen, setDateOpen] = useState(false);
  const P = (id: string) => byId(id) as Place | undefined;
  const items = trip.ids.map(P).filter(Boolean) as Place[];
  const inc = (shared || []).map(P).filter(Boolean) as Place[];
  const dayItems = (d: number) => trip.idsOfDay(d).map(P).filter(Boolean) as Place[];
  const dist = (ps: Place[]) => ps.reduce((a, p, i) => a + (i ? meters(ps[i - 1].lat, ps[i - 1].lng, p.lat, p.lng) : 0), 0);
  const fmtDate = (d: Date | null) => (d ? d.toLocaleDateString(lang, { weekday: 'long', day: 'numeric', month: 'long' }) : '');
  const multi = trip.days > 1;

  const shareNow = () => {
    // paylaşım sırası gün gün: önce 1. günün durakları
    const ordered: string[] = []; for (let d = 1; d <= trip.days; d++) ordered.push(...trip.idsOfDay(d).filter((id) => byId(id)));
    shareTrip(ordered, t, num, multi ? trip.dayCounts() : undefined);
  };
  const toggleRemind = async (on: boolean) => {
    if (on) {
      if (!trip.start) { toast('Önce başlangıç tarihini seç'); setDateOpen(true); return; }
      if (!(await askReminderPermission())) { toast('Bildirim izni verilmedi'); return; }
    }
    trip.setRemind(on);
    toast(on ? 'Gezi günlerinde hatırlatacağız' : 'Hatırlatmalar kapatıldı');
  };
  // silmeden önce yerleri ve günleri saklanır; alttaki çubuktan 8 saniye içinde geri alınabilir
  const [undo, setUndo] = useState<{ msg: string; items: { id: string; at: number; day: number }[] } | null>(null);
  useEffect(() => { if (!undo) return undefined; const h = setTimeout(() => setUndo(null), 8000); return () => clearTimeout(h); }, [undo]);
  const drop = (ids: string[], msg: string) => {
    const saved = ids.map((id) => ({ id, at: trip.ids.indexOf(id), day: trip.dayOf(id) }));
    if (ids.length === 1) trip.remove(ids[0]); else trip.clear();
    setUndo({ msg, items: saved });
  };
  const openNote = (id: string) => { setNoteFor(id); setNoteTxt(mine.notes[id] || ''); };

  const stopRow = (p: Place, i: number, list: Place[], d: number) => {
    const date = dayDate(trip.start, d);
    const mosque = p.c === 'cami' && date ? mosqueWindows(prayerTimes(p.lat, p.lng, date), date.getDay() === 5).closed[0] : null;
    const note = mine.notes[p.id];
    return (
      <Pop key={p.id} origin="l" from={0.95} delay={Math.min(i, 8) * 35}>
        <View style={[b.card, { marginTop: 8, padding: 10 }]}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
            <Text style={{ width: 28, height: 28, borderRadius: 14, backgroundColor: C.accent, color: C.onAccent, textAlign: 'center', lineHeight: 28, fontWeight: '800' }}>{i + 1}</Text>
            <Pressable style={{ flex: 1, marginLeft: 6 }} onPress={() => push({ name: 'place', id: p.id })} accessibilityRole="button">
              <Text style={{ fontWeight: '800', color: C.ink, fontSize: 15.5 }} numberOfLines={1}>{p.n}</Text>
              <Text style={{ color: C.muted, fontSize: 13 }} numberOfLines={1}>{`${p.il} · ${t(catName(p.c))}`}{i > 0 ? ` · ${fmtDist(meters(list[i - 1].lat, list[i - 1].lng, p.lat, p.lng), num)}` : ''}</Text>
            </Pressable>
            <Pressable onPress={() => trip.move(p.id, -1)} disabled={i === 0} hitSlop={{ top: 4, bottom: 4 }} style={[arrow, i === 0 && { opacity: 0.3 }]} accessibilityLabel={t('Yukarı taşı')}><Icon name="up" size={20} color={C.ink} /></Pressable>
            <Pressable onPress={() => trip.move(p.id, 1)} disabled={i === list.length - 1} hitSlop={{ top: 4, bottom: 4 }} style={[arrow, i === list.length - 1 && { opacity: 0.3 }]} accessibilityLabel={t('Aşağı taşı')}><Icon name="down" size={20} color={C.ink} /></Pressable>
            <Pressable onPress={() => drop([p.id], 'Gezi listenden çıkarıldı')} hitSlop={{ top: 4, bottom: 4 }} style={arrow} accessibilityLabel={t('Listeden çıkar')}><Icon name="close" size={18} color={C.muted} /></Pressable>
          </View>
          {!!note && <Pressable onPress={() => openNote(p.id)} accessibilityRole="button"><Text style={{ color: C.ink, marginTop: 8, backgroundColor: C.soft, borderRadius: R.sm, padding: 8, fontSize: 14 }}>{`📝 ${note}`}</Text></Pressable>}
          {mosque && <Text style={{ color: C.warn, marginTop: 6, fontSize: 13 }}>{`🕌 ${t('{1} {2}–{3} arası ziyarete kapalı olabilir. Öncesinde ya da sonrasında git.', t(mosque[2]), hhmm(mosque[0]), hhmm(mosque[1]))}`}</Text>}
          <View style={{ flexDirection: 'row', gap: 8, marginTop: 8, flexWrap: 'wrap' }}>
            <Pressable onPress={() => openNote(p.id)} style={chip} accessibilityRole="button"><Text style={chipT}>{note ? `✏️ ${t('Notu düzenle')}` : `📝 ${t('Not ekle')}`}</Text></Pressable>
            {multi && <Pressable onPress={() => setMoving(moving === p.id ? null : p.id)} style={[chip, moving === p.id && { borderColor: C.accent }]} accessibilityRole="button" accessibilityState={{ expanded: moving === p.id }}><Text style={chipT}>{`📅 ${t('Başka güne taşı')}`}</Text></Pressable>}
          </View>
          {moving === p.id && (
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6, paddingTop: 8 }}>
              {Array.from({ length: trip.days }, (_, k) => k + 1).map((dd) => (
                <Pressable key={dd} onPress={() => { trip.setDay(p.id, dd); setMoving(null); toast('{1}. güne taşındı', dd); }} disabled={dd === d}
                  style={[chip, dd === d && { backgroundColor: C.accent, borderColor: C.accent }]} accessibilityRole="button" accessibilityState={{ selected: dd === d }}>
                  <Text style={[chipT, dd === d && { color: C.onAccent }]}>{t('{1}. gün', dd)}</Text>
                </Pressable>
              ))}
            </ScrollView>
          )}
        </View>
      </Pop>
    );
  };

  return (
    <View style={{ flex: 1, backgroundColor: C.screen }}>
      <Ambient placeId={items.find((p) => photoOf(p.id))?.id || null} strong={0.76} />
      <PageScroll onBack={pop} title={t('Gezi listem')} right={items.length ? (
        <Pressable onPress={() => drop(trip.ids, 'Gezi listen temizlendi')} hitSlop={14} accessibilityRole="button"><Text style={{ color: C.muted, fontWeight: '700' }}>{t('Temizle')}</Text></Pressable>
      ) : undefined} contentContainerStyle={{ padding: 16, paddingBottom: insets.bottom + 30 }}>
        {inc.length > 0 && (
          <View style={[b.card, { borderColor: C.accent, backgroundColor: C.soft, marginTop: 0, marginBottom: 14 }]}>
            <Text style={{ color: C.ink, fontWeight: '800', fontSize: 16 }}>{`📬 ${t('Seninle bir gezi listesi paylaşıldı')}`}</Text>
            <Text style={{ color: C.muted, marginTop: 2 }}>{`${t('{1} durak', num(inc.length))}${g ? ` · ${t('{1} gün', num(g.length))}` : ''}`}</Text>
            {(() => {
              // gün planlıysa günlere göre göster
              let k = 0; const rows: React.ReactNode[] = [];
              (g || [inc.length]).forEach((c, di) => {
                if (g) rows.push(<Text key={'d' + di} style={{ color: C.accent, fontWeight: '800', marginTop: 8 }}>{t('{1}. gün', di + 1)}</Text>);
                for (let i = 0; i < c && k < inc.length; i++, k++) if (k < 12) rows.push(<Text key={inc[k].id} style={{ color: C.ink, marginTop: 4 }} numberOfLines={1}>{`${i + 1}. ${inc[k].n} · ${inc[k].il}`}</Text>);
              });
              return rows;
            })()}
            {inc.length > 12 && <Text style={{ color: C.muted, marginTop: 4 }}>{`+${num(inc.length - 12)}`}</Text>}
            <View style={{ flexDirection: 'row', gap: 8, marginTop: 12 }}>
              <Btn small kind="pri" label={`＋ ${t('Listeme ekle')}`} style={{ flex: 1 }} onPress={() => { const n = trip.addMany(inc.map((p) => p.id), g); toast(n ? 'Gezi listene {1} yer eklendi' : 'Bu yerler zaten gezi listende', n); pop(); push({ name: 'trip' }); }} />
              <Btn small label={`🧭 ${t('Rotayı göster')}`} style={{ flex: 1 }} onPress={() => push({ name: 'route', ids: inc.map((p) => p.id) })} />
            </View>
          </View>
        )}
        {!items.length ? (
          <Empty icon="🧳" title={t('Gezi listen boş')} note={t('Yer kartlarındaki “Gezi listeme ekle” düğmesiyle gezmek istediğin yerleri buraya topla; uygulama hepsini tek rotada birleştirsin.')}
            action={t('Nereye gitmeliyim?')} onAction={() => push({ name: 'recommend' })} />
        ) : (
          <>
            {/* plan ayarları: gün sayısı, başlangıç, hatırlatma */}
            <View style={[b.box, { marginTop: 0 }]}>
              <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
                <View style={{ flex: 1 }}>
                  <Text style={{ color: C.ink, fontWeight: '800', fontSize: 16 }}>{t('Kaç günlük gezi?')}</Text>
                  <Text style={{ color: C.muted, fontSize: 13 }}>{`${t('{1} durak', num(items.length))} · ${t('Kuş uçuşu toplam {1}', fmtDist(dist(items), num))}`}</Text>
                </View>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                  <Pressable onPress={() => trip.setDays(trip.days - 1)} disabled={trip.days <= 1} style={[step, trip.days <= 1 && { opacity: 0.35 }]} accessibilityRole="button" accessibilityLabel={t('Bir gün azalt')}><Text style={stepT}>−</Text></Pressable>
                  <Text style={{ color: C.ink, fontWeight: '900', fontSize: 18, minWidth: 28, textAlign: 'center' }} accessibilityLabel={t('{1} gün', num(trip.days))}>{num(trip.days)}</Text>
                  <Pressable onPress={() => trip.setDays(trip.days + 1)} disabled={trip.days >= DAYS_MAX} style={[step, trip.days >= DAYS_MAX && { opacity: 0.35 }]} accessibilityRole="button" accessibilityLabel={t('Bir gün ekle')}><Text style={stepT}>＋</Text></Pressable>
                </View>
              </View>
              <Pressable onPress={() => setDateOpen(true)} style={[chip, { marginTop: 12, alignSelf: 'flex-start', }]} accessibilityRole="button">
                <Text style={chipT}>{`📅 ${trip.start ? t('Başlangıç: {1}', fmtDate(dayDate(trip.start, 1))) : t('Başlangıç tarihi seç')}`}</Text>
              </Pressable>
              <View style={{ flexDirection: 'row', alignItems: 'center', marginTop: 12, gap: 10 }}>
                <View style={{ flex: 1 }}>
                  <Text style={{ color: C.ink, fontWeight: '700' }}>{`🔔 ${t('Gezi günlerinde hatırlat')}`}</Text>
                  <Text style={{ color: C.muted, fontSize: 12.5, lineHeight: 17 }}>{t('Sabah günün planı, yerler kapanmadan 1 saat önce ve camide namaz vakti yaklaşınca')}</Text>
                </View>
                <Switch value={trip.remind} onValueChange={toggleRemind} trackColor={{ true: C.accent, false: C.line }} accessibilityLabel={t('Gezi günlerinde hatırlat')} />
              </View>
              {multi && items.length > 1 && (
                <Btn small label={`🪄 ${t('Yakınlığa göre günlere dağıt')}`} onPress={() => { trip.spread(nearestOrder(items, pos).map((p) => p.id)); toast('Duraklar günlere dağıtıldı'); }} style={{ marginTop: 12 }} />
              )}
            </View>

            {Array.from({ length: trip.days }, (_, k) => k + 1).map((d) => {
              const list = dayItems(d), date = dayDate(trip.start, d);
              return (
                <View key={d} style={{ marginTop: 18 }}>
                  {multi && (
                    <View style={{ flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between' }}>
                      <Text style={{ color: C.ink, fontWeight: '900', fontSize: 18 }} accessibilityRole="header">{t('{1}. gün', d)}</Text>
                      <Text style={{ color: C.muted, fontSize: 13 }}>{date ? fmtDate(date) : t('{1} durak', num(list.length))}</Text>
                    </View>
                  )}
                  {list.length ? list.map((p, i) => stopRow(p, i, list, d)) : <Text style={[b.fine, { marginTop: 8 }]}>{t('Bu güne henüz durak eklemedin. Bir durağın altındaki “Başka güne taşı” ile buraya getirebilirsin.')}</Text>}
                  {list.length > 0 && (
                    <View style={{ flexDirection: 'row', gap: 8, marginTop: 10, flexWrap: 'wrap' }}>
                      {list.length > 2 && <Btn small label={`⇅ ${t('Sırayı en kısa yap')}`} onPress={() => {
                        const best = nearestOrder(list, d === 1 ? pos : null).map((p) => p.id);
                        // yalnızca bu günün duraklarını yeniden sırala, diğerleri yerinde kalır
                        const q = [...best]; trip.setAll(trip.ids.map((id) => (trip.dayOf(id) === d ? q.shift() || id : id)));
                        toast('Duraklar en kısa sıraya dizildi');
                      }} style={{ flexGrow: 1 }} />}
                      <Btn small kind="pri" label={`🧭 ${t('Rotayı göster')}`} onPress={() => push({ name: 'route', ids: list.map((p) => p.id) })} style={{ flexGrow: 1 }} />
                      <Btn small label={`🗺 ${t('Google Haritalar')}`} onPress={() => openInGoogleMaps(list).then((ok) => { if (!ok) toast('Açılamadı'); })} style={{ flexGrow: 1 }} />
                      {date && <Btn small label={`🗓 ${t('Takvime ekle')}`} onPress={() => addDayToCalendar({
                        title: multi ? `${t('Gezi planım')} · ${t('{1}. gün', d)}` : t('Gezi planım'), date, stops: list,
                        notes: list.filter((p) => mine.notes[p.id]).map((p) => `${p.n}: ${mine.notes[p.id]}`).join('\n'),
                      }).then((ok) => { if (!ok) toast('Açılamadı'); })} style={{ flexGrow: 1 }} />}
                    </View>
                  )}
                </View>
              );
            })}
            <Btn label={`↗ ${t('Listeyi paylaş')}`} onPress={shareNow} style={{ marginTop: 18 }} />
            <OfflineBox pts={items} doneText="Bu gezinin haritası telefonuna indirildi. İnternet olmadan da açılır." introText="İnternetin zayıf olduğu yerler için gezi listendeki yerlerin çevresini telefonuna indir." />
            <Text style={b.fine}>{t('Rota konumundan başlar ve durakları bu sırayla dolaşır. Rota ekranından sesli navigasyonu başlatabilirsin.')}</Text>
            <Text style={b.fine}>{t('Paylaştığın bağlantı uygulaması olmayanlarda web sitesinde açılır.')}</Text>
          </>
        )}
      </PageScroll>

      {undo && (
        <Pop origin="b" from={0.95} style={{ position: 'absolute', left: 16, right: 16, bottom: insets.bottom + 16 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: C.solid, borderRadius: R.md, paddingLeft: 16, paddingRight: 6, minHeight: 56 }} accessibilityLiveRegion="polite">
            <Text style={{ flex: 1, color: '#FFFFFF', fontSize: 15, fontWeight: '600' }}>{t(undo.msg)}</Text>
            <Pressable onPress={() => { trip.restore(undo.items); setUndo(null); }} style={{ minHeight: 48, paddingHorizontal: 14, justifyContent: 'center' }}><Text style={{ color: '#FFFFFF', fontSize: 15, fontWeight: '900', textDecorationLine: 'underline' }}>{t('Geri al')}</Text></Pressable>
          </View>
        </Pop>
      )}

      {/* kişisel not */}
      <SpringModal visible={!!noteFor} onRequestClose={() => setNoteFor(null)} kind="center">
        <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={{ flex: 1, alignItems: 'center', justifyContent: 'center', padding: 20 }}>
          <View style={{ backgroundColor: C.surface, borderRadius: 22, padding: 18, alignSelf: 'stretch' }}>
            <Text style={{ color: C.ink, fontWeight: '900', fontSize: 18 }}>{`📝 ${noteFor ? P(noteFor)?.n || '' : ''}`}</Text>
            <Text style={{ color: C.muted, marginTop: 4, fontSize: 13 }}>{t('Yalnızca sen görürsün; bu telefonda saklanır.')}</Text>
            <TextInput value={noteTxt} onChangeText={setNoteTxt} multiline maxLength={500} autoFocus accessibilityLabel={t('Notum')} placeholder={t('Örn. rezervasyon 19:00, kapıda bilet al')} placeholderTextColor={C.muted}
              style={{ minHeight: 96, marginTop: 12, borderWidth: 1, borderColor: C.chipLine, borderRadius: R.md, padding: 12, color: C.ink, fontSize: 15, textAlignVertical: 'top' }} />
            <View style={{ flexDirection: 'row', gap: 8, marginTop: 12 }}>
              {!!(noteFor && mine.notes[noteFor]) && <Btn small label={t('Sil')} onPress={() => { mine.setNote(noteFor!, ''); setNoteFor(null); }} style={{ flex: 1 }} />}
              <Btn small kind="pri" label={t('Kaydet')} onPress={() => { if (noteFor) mine.setNote(noteFor, noteTxt); setNoteFor(null); }} style={{ flex: 1 }} />
            </View>
          </View>
        </KeyboardAvoidingView>
      </SpringModal>

      {/* başlangıç tarihi: önümüzdeki 120 gün */}
      <SpringModal visible={dateOpen} onRequestClose={() => setDateOpen(false)} kind="center">
        <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', padding: 20 }}>
          <View style={{ backgroundColor: C.surface, borderRadius: 22, padding: 18, alignSelf: 'stretch', maxHeight: '80%' }}>
            <Text style={{ color: C.ink, fontWeight: '900', fontSize: 18, marginBottom: 8 }}>{t('Gezi ne zaman başlıyor?')}</Text>
            <ScrollView>
              {Array.from({ length: 120 }, (_, i) => { const d = new Date(); d.setHours(12, 0, 0, 0); d.setDate(d.getDate() + i); return d; }).map((d) => {
                const iso = isoDay(d), on = trip.start === iso;
                return (
                  <Pressable key={iso} onPress={() => { trip.setStart(iso); setDateOpen(false); }} style={{ paddingVertical: 12, paddingHorizontal: 10, borderRadius: R.sm, backgroundColor: on ? C.soft : 'transparent' }} accessibilityRole="button" accessibilityState={{ selected: on }}>
                    <Text style={{ color: C.ink, fontWeight: on ? '900' : '600', fontSize: 15.5 }}>{fmtDate(d)}</Text>
                  </Pressable>
                );
              })}
            </ScrollView>
            <View style={{ flexDirection: 'row', gap: 8, marginTop: 10 }}>
              {!!trip.start && <Btn small label={t('Tarihi kaldır')} onPress={() => { trip.setStart(null); trip.setRemind(false); setDateOpen(false); }} style={{ flex: 1 }} />}
              <Btn small label={t('Kapat')} onPress={() => setDateOpen(false)} style={{ flex: 1 }} />
            </View>
          </View>
        </View>
      </SpringModal>
    </View>
  );
}

const chip = { borderWidth: 1, borderColor: C.chipLine, borderRadius: R.pill, paddingHorizontal: 14, minHeight: 44, justifyContent: 'center', backgroundColor: C.surface } as const;
const arrow = { width: 36, height: 44, alignItems: 'center' as const, justifyContent: 'center' as const };
const chipT = { color: C.ink, fontWeight: '700' as const, fontSize: 13.5 };
const step = { width: 44, height: 44, borderRadius: 22, borderWidth: 1, borderColor: C.chipLine, alignItems: 'center' as const, justifyContent: 'center' as const, backgroundColor: C.surface };
const stepT = { color: C.ink, fontSize: 20, fontWeight: '800' as const };
