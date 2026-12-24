import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Animated, FlatList, Image, Keyboard, ScrollView, StyleSheet, Text, TextInput, View, useWindowDimensions } from 'react-native';
import { Pressable } from '../components/Tap';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Camera, GeoJSONSource, Images, Layer, Map, Marker, type CameraRef } from '@maplibre/maplibre-react-native';
import { LANDMARKS, MARKER_IMAGES, markerOf } from '../data/markers';
import { DEFAULT_LAYERS, useMapStyle, type MapLayers } from '../lib/mapstyle';
import { useT } from '../i18n';
import { useStore } from '../lib/store';
import { useLocation } from '../lib/location';
import { trError } from '../lib/auth';
import { useNav, useNavState, useToast } from '../lib/ui';
import { REGIONS, catName, fold, type Place } from '../data/catalog';
import PlaceSheet from '../components/PlaceSheet';
import AccountMenu from '../components/AccountMenu';
import { CompassBtn, Pop, PulseRing, showPreview } from '../components/Fx';
import { FadeImage } from '../components/Anim';
import { reduceMotion } from '../components/Tap';
import { photoOf, photoSrc } from '../data/photos';
import { feel } from '../lib/feel';
import { useMine } from '../lib/mine';
import { Icon } from '../components/Icons';
import { C, R, isDark, shadow } from '../theme';

/* Web sitesindeki gerçek haritanın aynısı: OpenFreeMap (ücretsiz, anahtarsız) */
export const MAP_STYLES: Record<string, [string, string, string]> = {
  std: ['Standart', 'https://tiles.openfreemap.org/styles/liberty', '#F2EFE9'],
  dark: ['Koyu', 'https://tiles.openfreemap.org/styles/dark', '#2B3134'],
  plain: ['Sade', 'https://tiles.openfreemap.org/styles/positron', '#F5F5F3'],
  sat: ['Uydu', 'https://tiles.openfreemap.org/styles/liberty', '#1B2A2E'],
};
export const MAP_STYLE = MAP_STYLES.std[1];
/* ünlü yer baloncuğu: yuvarlak gerçek fotoğraf, beyaz çerçeve, temanın renginde kuyruk ve gölge;
   haritada belirirken yaylanarak büyür, seçilince büyüyüp nabız atar; yakınlaşınca adı altında görünür */
function LandmarkPin({ id, name, count, sel, zoom }: { id: string; name: string; count: number; sel: boolean; zoom: number }) {
  const a = useRef(new Animated.Value(reduceMotion() ? 1 : 0)).current;
  const sc = useRef(new Animated.Value(1)).current;
  useEffect(() => { if (!reduceMotion()) Animated.spring(a, { toValue: 1, stiffness: 260, damping: 13, mass: 1, useNativeDriver: true }).start(); }, [a]);
  useEffect(() => { Animated.spring(sc, { toValue: sel ? 1.22 : zoom < 6 ? 0.82 : 1, stiffness: 320, damping: 14, mass: 1, useNativeDriver: true }).start(); }, [sel, zoom < 6, sc]); // eslint-disable-line
  const ph = photoOf(id), S = 52;
  return (
    <Animated.View style={{ alignItems: 'center', opacity: a, transform: [{ translateY: a.interpolate({ inputRange: [0, 1], outputRange: [-18, 0] }) }, { scale: Animated.multiply(sc, a.interpolate({ inputRange: [0, 1], outputRange: [0.4, 1] })) }] }}>
      {sel && <View style={{ position: 'absolute', top: -S * 0.7 + S / 2 }}><PulseRing color={C.accent} size={S} /></View>}
      <View style={{ width: S + 6, height: S + 6, borderRadius: (S + 6) / 2, backgroundColor: '#FFFFFF', padding: 3, shadowColor: '#000', shadowOpacity: 0.3, shadowRadius: 6, shadowOffset: { width: 0, height: 3 }, elevation: 6 }}>
        {ph ? <FadeImage source={photoSrc(ph.url(120))} style={{ width: S, height: S, borderRadius: S / 2, backgroundColor: C.soft }} />
          : <Image source={(MARKER_IMAGES as any)[`lm_${id}`]} style={{ width: S, height: S }} resizeMode="contain" />}
      </View>
      <View style={{ width: 12, height: 12, backgroundColor: '#FFFFFF', transform: [{ rotate: '45deg' }], marginTop: -7, borderBottomRightRadius: 2 }} />
      <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: C.accent, marginTop: 1, borderWidth: 2, borderColor: '#FFFFFF' }} />
      {count > 1 && <View style={{ position: 'absolute', top: -4, right: -8, minWidth: 22, height: 22, borderRadius: 11, paddingHorizontal: 5, backgroundColor: C.accent, borderWidth: 2, borderColor: '#FFFFFF', alignItems: 'center', justifyContent: 'center' }}>
        <Text style={{ color: C.onAccent, fontSize: 11, fontWeight: '900' }}>{count > 99 ? '99+' : count}</Text>
      </View>}
      {zoom >= 6.5 && <View style={{ marginTop: 3, maxWidth: 120, paddingHorizontal: 8, paddingVertical: 2, borderRadius: 10, backgroundColor: 'rgba(255,255,255,0.92)' }}>
        <Text style={{ color: '#14313A', fontSize: 11.5, fontWeight: '800' }} numberOfLines={1}>{name}</Text>
      </View>}
    </Animated.View>
  );
}

/* yaylanarak kayan küçük anahtar */
function Toggle({ on }: { on: boolean }) {
  const a = useRef(new Animated.Value(on ? 1 : 0)).current;
  useEffect(() => { Animated.spring(a, { toValue: on ? 1 : 0, stiffness: 500, damping: 24, mass: 1, useNativeDriver: true }).start(); }, [on, a]);
  return (
    <View style={[s.sw, on && { backgroundColor: C.accent }]}>
      <Animated.View style={[s.knob, { transform: [{ translateX: a.interpolate({ inputRange: [0, 1], outputRange: [0, 18] }) }] }]} />
    </View>
  );
}
const TR_BOUNDS: [number, number, number, number] = [25.7, 35.8, 44.8, 42.2];
const PLACE_ZOOM = 13.5;

export default function MapScreen() {
  const { t, num, lang } = useT();
  const insets = useSafeAreaInsets();
  const { height } = useWindowDimensions();
  const { places, toggle, visited, faved, error, reload, offline } = useStore();
  const { push } = useNav();
  const { focus } = useNavState();
  const toast = useToast();
  const { pos, request } = useLocation();
  const cam = useRef<CameraRef>(null);
  const mapRef = useRef<any>(null);
  const [reg, setReg] = useState(-1);
  const [q, setQ] = useState('');
  const [searching, setSearching] = useState(false);
  const my = useMine();
  const [sel, setSel] = useState<string | null>(null);
  const [pin, setPin] = useState<[number, number] | null>(null);
  const [style, setStyle] = useState(isDark ? 'dark' : 'std');
  const [layers, setLayers] = useState(false);
  const [lay, setLay] = useState<MapLayers>(DEFAULT_LAYERS);
  const mapStyle = useMapStyle(style, MAP_STYLES[style][1], lay, lang);
  const topH = insets.top + 118;

  useEffect(() => {
    AsyncStorage.multiGet(['gezi-mapstyle', 'gezi-maplayers']).then(([[, v], [, l]]) => {
      if (v && MAP_STYLES[v]) setStyle(v);
      try { if (l) setLay({ ...DEFAULT_LAYERS, ...JSON.parse(l) }); } catch { /* */ }
    }).catch(() => {});
  }, []);
  const flipLayer = (k: keyof MapLayers) => setLay((o) => { const n = { ...o, [k]: !o[k] }; AsyncStorage.setItem('gezi-maplayers', JSON.stringify(n)).catch(() => {}); return n; });
  const chooseStyle = (k: string) => { setStyle(k); AsyncStorage.setItem('gezi-mapstyle', k).catch(() => {}); };

  const shown = useMemo(() => places.filter((p) => reg < 0 || p.r === reg), [places, reg]);
  // kendi kümelememiz (web sitesindeki gibi): içinde ünlü yer olan küme o yerin çizimi ve sayısıyla görünür
  const [zoom, setZoom] = useState(5);
  const zi = Math.floor(zoom);
  const data = useMemo<GeoJSON.FeatureCollection>(() => {
    const scale = 256 * Math.pow(2, zi), R = zi >= 12 ? 0 : 40;
    const px = (p: Place) => [((p.lng + 180) / 360) * scale, ((1 - Math.log(Math.tan(Math.PI / 4 + (p.lat * Math.PI) / 360)) / Math.PI) / 2) * scale];
    const prio = (p: Place) => (LANDMARKS.has(p.id) ? 10 : p.t || 3);
    // ızgara ile kümeleme: her yer için yalnızca çevresindeki 9 hücreye bakılır (önceden tüm kümeler taranıyordu)
    type Cl = { x: number; y: number; m: Place[] };
    const cl: Cl[] = [], grid = new globalThis.Map<string, Cl[]>();
    shown.filter((p) => p.id !== sel).sort((a, b) => prio(b) - prio(a)).forEach((p) => {
      const [x, y] = px(p);
      let c: Cl | undefined;
      if (R) {
        const gx = Math.floor(x / R), gy = Math.floor(y / R);
        for (let i = -1; i <= 1 && !c; i++) for (let j = -1; j <= 1 && !c; j++) {
          const arr = grid.get(`${gx + i},${gy + j}`);
          if (arr) c = arr.find((k) => Math.abs(k.x - x) < R && Math.abs(k.y - y) < R);
        }
        if (!c) { c = { x, y, m: [] }; cl.push(c); const key = `${gx},${gy}`; (grid.get(key) || grid.set(key, []).get(key)!).push(c); }
        c.m.push(p);
      } else cl.push({ x, y, m: [p] });
    });
    const sp = sel ? shown.find((p) => p.id === sel) : undefined;
    const feat = (p: Place, props: Record<string, unknown>) => ({ type: 'Feature', properties: props, geometry: { type: 'Point', coordinates: [p.lng, p.lat] } });
    return {
      type: 'FeatureCollection',
      features: [
        ...cl.map((c) => {
          const head = c.m[0], lm = LANDMARKS.has(head.id) ? 1 : 0;
          return c.m.length === 1
            ? feat(head, { k: 'p', id: head.id, n: head.n, ic: markerOf(head.id, head.c), lm, sel: 0, t: prio(head), hid: head.id, hn: head.n })
            : feat(head, { k: 'c', ids: c.m.map((p) => p.id).join(','), n: c.m.length, ic: lm ? markerOf(head.id, head.c) : '', lm, sel: 0, t: prio(head), hid: head.id, hn: head.n });
        }),
        ...(sp ? [feat(sp, { k: 'p', id: sp.id, n: sp.n, ic: markerOf(sp.id, sp.c), lm: LANDMARKS.has(sp.id) ? 1 : 0, sel: 1, t: 99, hid: sp.id, hn: sp.n })] : []),
      ],
    } as GeoJSON.FeatureCollection;
  }, [shown, sel, zi]);
  const lmFeats = useMemo(() => data.features.filter((f: any) => f.properties?.lm === 1), [data]);
  const dark = style === 'dark' || style === 'sat';
  const pinData = useMemo<GeoJSON.FeatureCollection>(() => ({ type: 'FeatureCollection', features: pin ? [{ type: 'Feature', properties: {}, geometry: { type: 'Point', coordinates: pin } }] : [] }), [pin]);
  const hay = useMemo(() => new globalThis.Map(places.map((p) => [p.id, fold(`${p.n} ${p.il} ${p.semt || ''} ${catName(p.c)} ${t(catName(p.c))}`)])), [places, t]);
  const matches = useMemo(() => {
    const f = fold(q.trim()); if (!f) return [];
    return places.filter((p) => hay.get(p.id)?.includes(f)).slice(0, 8);
  }, [q, places, t]);
  const place = sel ? places.find((p) => p.id === sel) || null : null;
  const meData = useMemo<GeoJSON.FeatureCollection>(() => ({ type: 'FeatureCollection', features: pos ? [{ type: 'Feature', properties: {}, geometry: { type: 'Point', coordinates: [pos.lng, pos.lat] } }] : [] }), [pos]);
  async function locate() {
    try {
      const v = pos || (await request());
      if (v) cam.current?.flyTo({ center: [v.lng, v.lat], zoom: 13, duration: 900, padding: { top: topH, right: 0, left: 0, bottom: 120 } });
    } catch (e) { toast(trError(e)); }
  }

  function fly(lng: number, lat: number) {
    cam.current?.flyTo({ center: [lng, lat], zoom: PLACE_ZOOM, duration: 900, padding: { top: topH, right: 0, left: 0, bottom: height * 0.5 } });
  }
  /* fotoğraflı yer balonuna dokunma: hem işaretçinin kendi olayı hem de içteki düğme aynı işi yapar; iki kez çalışmasın diye kısa kilit */
  const lmLast = useRef(0);
  const [bearing, setBearing] = useState(0);
  function lmPress(f: any) {
    const now = Date.now(); if (now - lmLast.current < 450) return; lmLast.current = now;
    if (f.properties.k === 'c') {
      const ps = String(f.properties.ids).split(',').map((id: string) => places.find((x) => x.id === id)).filter(Boolean) as Place[];
      const xs = ps.map((p) => p.lng), ys = ps.map((p) => p.lat);
      feel.tap(); cam.current?.fitBounds([Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)], { padding: { top: topH + 40, right: 50, bottom: 140, left: 50 }, duration: 650 });
    } else { const p = places.find((x) => x.id === f.properties.hid); if (p) select(p); }
  }
  function select(p: Place) { if (q.trim().length >= 2) my.addSearch(q); Keyboard.dismiss(); feel.tap(); setSearching(false); setQ(''); setPin(null); setSel(p.id); fly(p.lng, p.lat); }

  // başka ekrandan "Haritada gör" gelince
  useEffect(() => {
    if (!focus) return;
    const go = () => {
      if (focus.id) { const p = places.find((x) => x.id === focus.id); if (p) { setReg(-1); select(p); return; } }
      if (focus.lat != null && focus.lng != null) { setSel(null); setPin([focus.lng, focus.lat]); fly(focus.lng, focus.lat); }
    };
    const h = setTimeout(go, 350); return () => clearTimeout(h);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [focus?.ts]);

  function pickRegion(i: number) {
    feel.focus(); setReg(i); setSel(null); setPin(null);
    const ps = i < 0 ? [] : places.filter((p) => p.r === i);
    const bb: [number, number, number, number] = ps.length ? [Math.min(...ps.map((p) => p.lng)), Math.min(...ps.map((p) => p.lat)), Math.max(...ps.map((p) => p.lng)), Math.max(...ps.map((p) => p.lat))] : TR_BOUNDS;
    cam.current?.fitBounds(bb, { padding: { top: topH + 16, right: 32, bottom: insets.bottom + 140, left: 32 }, duration: 800 });
  }
  async function onToggle(kind: 'visits' | 'favorites') {
    if (!place) return;
    const on = !(kind === 'visits' ? visited : faved).has(place.id);   // beklemeden: önce ekranda göster, sonra kaydet
    if (on) toast(kind === 'visits' ? 'Gittiğin yerlere eklendi' : 'Favorilere eklendi');
    try { await toggle(kind, place.id); }
    catch (e) { toast(trError(e)); }
  }

  return (
    <View style={{ flex: 1, backgroundColor: MAP_STYLES[style][2] }}>
      <Map ref={mapRef} dragPan touchZoom style={StyleSheet.absoluteFill} mapStyle={mapStyle as any} touchRotate touchPitch={false} compass={false} logo={false}
        attribution attributionPosition={{ bottom: place ? 8 : insets.bottom + 8, left: 8 }}
        onPress={() => { if (Date.now() - lmLast.current < 450) return; Keyboard.dismiss(); setSearching(false); setSel(null); setPin(null); }}
        onRegionDidChange={(e: any) => {
          const br = e?.nativeEvent?.bearing; if (typeof br === 'number' && Math.abs(br - bearing) > 1) setBearing(br);
          const z = e?.nativeEvent?.zoom;
          if (typeof z === 'number') { if (Math.floor(z) !== Math.floor(zoom)) setZoom(z); }
          else mapRef.current?.getZoom?.().then((v: number) => { if (Math.floor(v) !== Math.floor(zoom)) setZoom(v); }).catch(() => {});
        }}>
        <Camera ref={cam} initialViewState={{ bounds: TR_BOUNDS, padding: { top: topH, right: 24, bottom: 90, left: 24 } }} minZoom={4} maxZoom={18.5} />
        <Images images={MARKER_IMAGES} />
        <GeoJSONSource id="places" data={data}
          onPress={(e) => {
            e.stopPropagation();
            const f = e.nativeEvent.features[0]; if (!f) return;
            if (f.properties?.k === 'c') {
              const ps = String(f.properties.ids).split(',').map((id) => places.find((x) => x.id === id)).filter(Boolean) as Place[];
              const xs = ps.map((p) => p.lng), ys = ps.map((p) => p.lat);
              cam.current?.fitBounds([Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)], { padding: { top: topH + 40, right: 50, bottom: 140, left: 50 }, duration: 650 });
            } else { const p = places.find((x) => x.id === f.properties?.id); if (p) select(p); }
          }}>
          {/* kümeler: temanın renginde halkalı, cam görünümlü yuvarlak ve yumuşak ışık halesi */}
          <Layer type="circle" id="cluster-halo" filter={['all', ['==', ['get', 'k'], 'c'], ['==', ['get', 'lm'], 0]]}
            paint={{ 'circle-color': C.accent, 'circle-opacity': 0.2, 'circle-blur': 0.6, 'circle-radius': ['step', ['get', 'n'], 26, 10, 31, 30, 37] }} />
          <Layer type="circle" id="clusters" filter={['all', ['==', ['get', 'k'], 'c'], ['==', ['get', 'lm'], 0]]}
            paint={{ 'circle-color': dark ? '#1C2326' : '#FFFFFF', 'circle-opacity': 0.94, 'circle-stroke-color': C.accent, 'circle-stroke-width': 3, 'circle-radius': ['step', ['get', 'n'], 17, 10, 21, 30, 26] }} />
          <Layer type="symbol" id="cluster-count" filter={['all', ['==', ['get', 'k'], 'c'], ['==', ['get', 'lm'], 0]]}
            layout={{ 'text-field': ['to-string', ['get', 'n']], 'text-font': ['Noto Sans Bold'], 'text-size': 13.5, 'text-allow-overlap': true, 'text-ignore-placement': true }}
            paint={{ 'text-color': dark ? '#FFFFFF' : C.ink }} />
          <Layer type="circle" id="sel-halo" filter={['all', ['==', ['get', 'sel'], 1], ['==', ['get', 'lm'], 0]]}
            paint={{ 'circle-color': C.accent, 'circle-radius': 24, 'circle-opacity': 0.25 }} />
          <Layer type="symbol" id="points" filter={['all', ['==', ['get', 'k'], 'p'], ['==', ['get', 'lm'], 0]]}
            layout={{ 'icon-image': ['get', 'ic'], 'icon-size': ['case', ['==', ['get', 'sel'], 1], 1.35, 1], 'icon-allow-overlap': true, 'icon-ignore-placement': true, 'symbol-sort-key': ['get', 't'] }} />
          <Layer type="symbol" id="names" filter={['all', ['==', ['get', 'k'], 'p'], ['==', ['get', 'lm'], 0]]} minzoom={9}
            layout={{ 'text-field': ['get', 'n'], 'text-font': ['Noto Sans Bold'], 'text-size': 12.5, 'text-offset': ['case', ['==', ['get', 'lm'], 1], ['literal', [0, 0.3]], ['literal', [0, 1.3]]], 'text-anchor': 'top', 'text-max-width': 9, 'text-optional': true }}
            paint={{ 'text-color': (style === 'dark' || style === 'sat') ? '#FFFFFF' : C.ink, 'text-halo-color': (style === 'dark' || style === 'sat') ? '#14313A' : '#FFFFFF', 'text-halo-width': 1.6 }} />
        </GeoJSONSource>
        <GeoJSONSource id="me" data={meData}>
          <Layer type="circle" id="me-dot" paint={{ 'circle-radius': 8, 'circle-color': '#1F6FEB', 'circle-stroke-color': '#FFFFFF', 'circle-stroke-width': 3 }} />
        </GeoJSONSource>
        {/* ünlü yerler (uzaktan da görünür): gerçek fotoğraflı baloncuklar; yaylanarak belirir, içinde başka yer varsa sayı rozeti */}
        {lmFeats.map((f: any) => (
          <Marker key={f.properties.hid} id={`lm-${f.properties.hid}`} lngLat={f.geometry.coordinates} anchor="bottom"
            onPress={() => lmPress(f)}>
            <Pressable onPress={() => lmPress(f)} hitSlop={6} accessibilityRole="button" accessibilityLabel={f.properties.hn}>
            <LandmarkPin id={f.properties.hid} name={f.properties.hn} count={f.properties.k === 'c' ? f.properties.n : 1} sel={sel === f.properties.hid} zoom={zoom} />
            </Pressable>
          </Marker>
        ))}
        {/* canlı konum: nabız gibi atan mavi halka; seçili yer: vurgu renginde halka */}
        {pos && <Marker id="me-pulse" lngLat={[pos.lng, pos.lat]} anchor="center"><PulseRing color="#1F6FEB" size={22} /></Marker>}
        {place && <Marker key={place.id} id="sel-pulse" lngLat={[place.lng, place.lat]} anchor="center"><PulseRing color={C.accent} size={30} rings={2} period={2200} /></Marker>}
        <GeoJSONSource id="pin" data={pinData}>
          <Layer type="circle" id="pin-dot" paint={{ 'circle-color': C.ok, 'circle-radius': 11, 'circle-stroke-color': '#FFFFFF', 'circle-stroke-width': 3 }} />
        </GeoJSONSource>
      </Map>

      {/* üst çubuk: arama, katmanlar, bölgeler */}
      <View style={[s.top, { paddingTop: insets.top + 8 }]} pointerEvents="box-none">
        <View style={s.row}>
          <View style={s.search}>
            <Text style={s.searchIcon}>⌕</Text>
            <TextInput style={s.searchInput} value={q} onChangeText={(v) => { setQ(v); setSearching(true); }} onFocus={() => setSearching(true)}
              placeholder={t('İl veya yer ara')} placeholderTextColor={C.muted} returnKeyType="search" accessibilityLabel={t('İl veya yer ara')} autoCorrect={false}
              onSubmitEditing={() => { if (matches[0]) select(matches[0]); }} />
            {!!q && <Pressable onPress={() => setQ('')} hitSlop={10} accessibilityLabel={t('Aramayı temizle')}><Text style={{ color: C.muted, fontSize: 16 }}>✕</Text></Pressable>}
          </View>
          <AccountMenu />
        </View>
        {searching && q.trim().length > 0 ? (
          <Pop origin="t" from={0.96} style={s.results}>
            {matches.length ? (
              <FlatList data={matches} keyExtractor={(p) => p.id} keyboardShouldPersistTaps="handled"
                renderItem={({ item: p, index }) => (
                  <Pop origin="t" delay={Math.min(index, 6) * 28} from={0.98}>
                    <Pressable onPress={() => select(p)} onLongPress={() => showPreview(p.id)} delayLongPress={380} style={({ pressed }: any) => [s.res, pressed && { backgroundColor: C.line }]}>
                      <Text style={s.resName}>{p.n}</Text><Text style={s.resSub}>{`${p.il} · ${t(catName(p.c))}`}</Text>
                    </Pressable>
                  </Pop>
                )} />
            ) : <View style={{ padding: 16, alignItems: 'center' }}><Text style={{ fontSize: 30 }}>🔍</Text><Text style={[s.resSub, { marginTop: 4 }]}>{t('Sonuç bulunamadı.')}</Text></View>}
          </Pop>
        ) : searching && (my.searches.length > 0 || my.recent.length > 0) ? (
          /* kutu boşken: son aramalar ve son baktıkların */
          <Pop origin="t" from={0.96} style={s.results}>
            <ScrollView keyboardShouldPersistTaps="handled">
              {my.searches.length > 0 && (
                <ScrollView horizontal keyboardShouldPersistTaps="handled" showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8, padding: 10 }}>
                  {my.searches.map((x) => (
                    <Pressable key={x} onPress={() => setQ(x)} onLongPress={() => my.dropSearch(x)} style={[s.chip, { marginRight: 0 }]} accessibilityRole="button" accessibilityHint={t('Silmek için basılı tut')}>
                      <Text style={s.chipTxt}>{`🕘 ${x}`}</Text>
                    </Pressable>
                  ))}
                </ScrollView>
              )}
              {my.recent.map((id) => places.find((x) => x.id === id)).filter(Boolean).slice(0, 6).map((p) => (
                <Pressable key={p!.id} onPress={() => select(p!)} style={({ pressed }: any) => [s.res, pressed && { backgroundColor: C.line }]}>
                  <Text style={s.resName}>{`↺ ${p!.n}`}</Text><Text style={s.resSub}>{`${p!.il} · ${t(catName(p!.c))}`}</Text>
                </Pressable>
              ))}
            </ScrollView>
          </Pop>
        ) : (
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.chips} keyboardShouldPersistTaps="handled">
            {[-1, ...REGIONS.map((_, i) => i)].map((i) => (
              <Pressable key={i} onPress={() => pickRegion(i)} style={[s.chip, reg === i && s.chipOn]} accessibilityRole="button" accessibilityState={{ selected: reg === i }}>
                <Text style={[s.chipTxt, reg === i && { color: '#FFFFFF' }]}>{i < 0 ? t('Tüm Türkiye') : t(REGIONS[i])}</Text>
              </Pressable>
            ))}
          </ScrollView>
        )}
      </View>

      {!place && (
        <Pop origin="br" from={0.6} style={s.tools} pointerEvents="box-none">
          <CompassBtn bearing={bearing} onPress={() => { feel.tap(); cam.current?.setStop({ bearing: 0, duration: 450, easing: 'ease' }); setBearing(0); }} style={{ alignSelf: 'center' }} />
          <Pressable onPress={() => setLayers((v) => !v)} style={[s.round, layers && { backgroundColor: C.solid }]} accessibilityRole="button" accessibilityLabel={t('Harita stili')} accessibilityState={{ expanded: layers }}>
            <Icon name="layers" size={22} color={layers ? '#FFFFFF' : C.ink} />
          </Pressable>
          <Pressable onPress={locate} style={s.round} accessibilityRole="button" accessibilityLabel={t('Konumum')}>
            <Icon name="locate" size={22} color={C.link} />
          </Pressable>
        </Pop>
      )}
      {place ? (
        <PlaceSheet place={place} bottom={8} onToggle={onToggle} onClose={() => setSel(null)} onMore={() => push({ name: 'place', id: place.id })} />
      ) : (
        <Pop origin="b" from={0.94} style={s.bar}>
          <Text style={s.barTxt} numberOfLines={1}>{offline ? `📴 ${t('Çevrimdışı: kayıtlı bilgiler gösteriliyor')}` : `${t('{1} yer', num(shown.length))} · ${reg < 0 ? t('Tüm Türkiye') : t(REGIONS[reg])}`}</Text>
          {error ? <Pressable onPress={reload} hitSlop={8}><Text style={[s.barTxt, { color: C.accent }]}>{t('Yeniden dene')}</Text></Pressable>
            : <Text style={[s.barTxt, { color: C.muted, fontWeight: '500' }]}>{t('Bir yere dokun')}</Text>}
        </Pop>
      )}

      {/* harita stili: sağ alttaki düğmenin yanında açılan küçük pencere (web sitesindeki gibi) */}
      {layers && !place && (
        <>
          <Pressable style={StyleSheet.absoluteFill} onPress={() => setLayers(false)} accessibilityLabel={t('Kapat')} />
          <Pop origin="br" from={0.85} style={s.pop}>
            <Text style={s.popH}>{t('Harita stili')}</Text>
            <View style={{ flexDirection: 'row', gap: 8, marginTop: 10 }}>
              {Object.entries(MAP_STYLES).map(([k, [l, , bg]]) => (
                <Pressable key={k} onPress={() => chooseStyle(k)} style={{ flex: 1, minWidth: 0, alignItems: 'center', gap: 5 }} accessibilityRole="radio" accessibilityState={{ checked: style === k }}>
                  <View style={[s.thumb, { backgroundColor: bg }, style === k && { borderWidth: 3, borderColor: C.accent }]}>
                    <View style={[s.thumbRoad, { backgroundColor: k === 'dark' ? '#4A565B' : k === 'std' ? '#F6CF8E' : '#FFFFFF' }]} />
                    <View style={[s.thumbWater, { backgroundColor: k === 'dark' ? '#1B2A30' : k === 'std' ? '#AAD3DF' : '#DDE5E8' }]} />
                  </View>
                  <Text style={{ fontSize: 13, fontWeight: style === k ? '800' : '600', color: style === k ? C.accent : C.ink }} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.75}>{t(l)}</Text>
                </Pressable>
              ))}
            </View>
            <Text style={[s.popH, { marginTop: 14 }]}>{t('Katmanlar')}</Text>
            {([['prov', 'İl sınırları'], ['labels', 'İl adları'], ['lakes', 'Göller']] as [keyof MapLayers, string][]).map(([k, l]) => (
              <Pressable key={k} onPress={() => flipLayer(k)} style={s.lrow} accessibilityRole="switch" accessibilityState={{ checked: lay[k] }}>
                <Text style={{ flex: 1, fontSize: 15, color: C.ink, fontWeight: '600' }} numberOfLines={1}>{t(l)}</Text>
                <Toggle on={lay[k]} />
              </Pressable>
            ))}
          </Pop>
        </>
      )}
    </View>
  );
}

const s = StyleSheet.create({
  top: { position: 'absolute', left: 0, right: 0, top: 0 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 12 },
  search: { flex: 1, flexDirection: 'row', alignItems: 'center', backgroundColor: C.surface, borderRadius: R.pill, paddingHorizontal: 16, height: 50, gap: 8, ...shadow },
  searchIcon: { fontSize: 22, color: C.muted, marginTop: -2 },
  searchInput: { flex: 1, fontSize: 16, color: C.ink, paddingVertical: 0 },
  round: { width: 50, height: 50, borderRadius: 25, backgroundColor: C.surface, alignItems: 'center', justifyContent: 'center', ...shadow },
  chips: { paddingHorizontal: 12, paddingVertical: 10, gap: 8 },
  chip: { backgroundColor: C.surface, borderRadius: R.pill, paddingHorizontal: 16, paddingVertical: 9, borderWidth: 1, borderColor: C.chipLine },
  chipOn: { backgroundColor: C.solid, borderColor: C.solid },
  chipTxt: { color: C.ink, fontSize: 14.5, fontWeight: '600' },
  results: { marginHorizontal: 12, marginTop: 8, backgroundColor: C.surface, borderRadius: R.md, maxHeight: 360, overflow: 'hidden', ...shadow },
  res: { paddingHorizontal: 16, paddingVertical: 12, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: C.line },
  resName: { color: C.ink, fontSize: 16, fontWeight: '700' },
  resSub: { color: C.muted, fontSize: 13.5, marginTop: 2 },
  bar: { position: 'absolute', left: 12, right: 12, bottom: 12, backgroundColor: C.surface, borderRadius: R.pill, paddingHorizontal: 18, paddingVertical: 14, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', ...shadow },
  tools: { position: 'absolute', right: 14, bottom: 82, gap: 12 },
  pop: { position: 'absolute', left: 12, right: 74, bottom: 82, backgroundColor: C.surface, borderRadius: R.lg, padding: 14, borderWidth: 1, borderColor: C.line, ...shadow, elevation: 12 },
  popH: { fontSize: 14, fontWeight: '800', color: C.muted },
  lrow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: 9 },
  sw: { width: 42, height: 24, borderRadius: 12, backgroundColor: C.chipLine, padding: 3, justifyContent: 'center' },
  knob: { width: 18, height: 18, borderRadius: 9, backgroundColor: '#FFFFFF' },
  thumb: { width: '100%', aspectRatio: 1.2, borderRadius: R.sm, overflow: 'hidden', borderWidth: 1, borderColor: C.chipLine },
  thumbRoad: { position: 'absolute', left: -6, right: -6, top: 24, height: 6, transform: [{ rotate: '-18deg' }] },
  thumbWater: { position: 'absolute', right: -10, bottom: -14, width: 40, height: 34, borderRadius: 20 },
  barTxt: { color: C.ink, fontSize: 14.5, fontWeight: '700' },
});
