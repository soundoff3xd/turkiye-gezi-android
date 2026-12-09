import React, { useEffect, useRef, useState } from 'react';
import { Animated, Easing, Text, View } from 'react-native';
import { useT } from '../i18n';
import { useToast } from '../lib/ui';
import { track } from '../lib/telemetry';
import { deletePack, downloadTrip, packInfo, tripBox, NAME } from '../lib/offline';
import { Btn, b } from './common';
import { Pop } from './Fx';
import { reduceMotion } from './Tap';
import { C } from '../theme';
import { feel } from '../lib/feel';

/* İlerleme çubuğu: yüzde değiştikçe yaylanarak dolar, üstünden ışık geçer */
function Bar({ pct }: { pct: number }) {
  const [w, setW] = useState(0);
  const k = useRef(new Animated.Value(0)).current;
  const sh = useRef(new Animated.Value(0)).current;
  useEffect(() => { Animated.spring(k, { toValue: Math.max(0.03, pct / 100), stiffness: 160, damping: 22, mass: 1, useNativeDriver: true }).start(); }, [pct, k]);
  useEffect(() => {
    if (reduceMotion()) return;
    const l = Animated.loop(Animated.timing(sh, { toValue: 1, duration: 1300, easing: Easing.inOut(Easing.quad), useNativeDriver: true }));
    l.start(); return () => l.stop();
  }, [sh]);
  return (
    <View onLayout={(e) => setW(e.nativeEvent.layout.width)} style={{ height: 10, backgroundColor: C.line, borderRadius: 5, marginTop: 12, overflow: 'hidden' }}>
      <Animated.View style={{ width: w, height: '100%', backgroundColor: C.accent, borderRadius: 5, transform: [{ translateX: k.interpolate({ inputRange: [0, 1], outputRange: [-w, 0] }) }] }} />
      <Animated.View pointerEvents="none" style={{ position: 'absolute', top: 0, bottom: 0, width: 60, backgroundColor: 'rgba(255,255,255,0.35)',
        transform: [{ translateX: sh.interpolate({ inputRange: [0, 1], outputRange: [-60, Math.max(60, w)] }) }, { skewX: '-20deg' }] }} />
    </View>
  );
}

/* Çevrimdışı harita kutusu: gezi listesi ya da bir ilin tamamı için (paket adı ayrı tutulur) */
export default function OfflineBox({ pts, name = NAME, doneText, introText }: { pts: { lat: number; lng: number }[]; name?: string; doneText: string; introText: string }) {
  const { t, num } = useT();
  const toast = useToast();
  const [dl, setDl] = useState<{ state: 'none' | 'busy' | 'done' | 'error'; pct: number }>({ state: 'none', pct: 0 });
  useEffect(() => { packInfo(name).then((i) => { if (i) setDl({ state: i.state === 'complete' || i.pct >= 100 ? 'done' : 'none', pct: i.pct }); }); }, [name]);
  async function download() {
    const bx = tripBox(pts); if (!bx) return;
    setDl({ state: 'busy', pct: 0 }); track(name === NAME ? 'act:offline_map' : 'act:offline_il');
    try {
      await downloadTrip(bx, (pct, done) => { setDl({ state: done ? 'done' : 'busy', pct }); if (done) feel.badge(); }, () => setDl({ state: 'error', pct: 0 }), name);
    } catch { setDl({ state: 'error', pct: 0 }); }
  }
  const done = dl.state === 'done';
  return (
    <View style={b.box}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
        <View style={{ width: 38, height: 38, borderRadius: 12, alignItems: 'center', justifyContent: 'center', backgroundColor: done ? C.ok : C.solid }}>
          <Pop key={dl.state} from={0.5}><Text style={{ fontSize: 18, color: '#FFFFFF' }}>{done ? '✓' : '📥'}</Text></Pop>
        </View>
        <Text style={[b.boxH, { flex: 1, marginBottom: 0 }]}>{t('Çevrimdışı harita')}</Text>
        {dl.state === 'busy' && <Text style={{ color: C.accent, fontWeight: '800', fontVariant: ['tabular-nums'] }}>{`%${num(dl.pct)}`}</Text>}
      </View>
      <Text style={[b.boxT, { marginTop: 8 }]}>{t(done ? doneText : introText)}</Text>
      {dl.state === 'busy' && <Bar pct={dl.pct} />}
      {dl.state === 'error' && <Pop origin="t" from={0.96}><Text style={[b.fine, { color: C.danger }]}>{t('İndirme tamamlanamadı. İnternet bağlantını kontrol edip tekrar dene.')}</Text></Pop>}
      <View style={{ flexDirection: 'row', gap: 8, marginTop: 12 }}>
        <Btn small kind={done ? 'out' : 'pri'} busy={dl.state === 'busy'} label={dl.state === 'busy' ? `%${num(dl.pct)}` : done ? t('Yeniden indir') : t('Haritayı indir')} onPress={download} style={{ flex: 1 }} />
        {done && <Btn small label={t('Sil')} onPress={() => { deletePack(name).then(() => { setDl({ state: 'none', pct: 0 }); toast('Çevrimdışı harita silindi'); }); }} style={{ flex: 1 }} />}
      </View>
    </View>
  );
}
