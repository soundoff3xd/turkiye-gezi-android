import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { Animated, BackHandler, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useT } from '../i18n';
import { C, R } from '../theme';
import type { Stop } from './stops';
import { useAuth } from './auth';

/* Basit gezinme: alt sekmeler + üstte açılan ekran yığını (Android geri tuşu yığını kapatır) */
export type Tab = 'map' | 'explore' | 'plan' | 'photos';
export type Route =
  | { name: 'place'; id: string; tab?: 'ov' | 'rev' | 'pho' | 'qa' }
  | { name: 'compose'; id: string }
  | { name: 'suggest' }
  | { name: 'pending' }
  | { name: 'photo'; id: string }
  | { name: 'lang' }
  | { name: 'support' }
  | { name: 'route'; id?: string; ids?: string[]; stops?: Stop[]; mode?: string; avoid?: string[] }
  | { name: 'nav'; stops: Stop[]; mode: string; avoid?: string[] }
  | { name: 'profile' }
  | { name: 'interests' }
  | { name: 'trip'; shared?: string[]; g?: number[] }
  | { name: 'recommend' }
  | { name: 'city'; il: string; subs: string[] }
  | { name: 'feedback' }
  | { name: 'mod' }
  | { name: 'privacy' }
  | { name: 'theme' }
  | { name: 'paint' }
  | { name: 'inbox' }
  | { name: 'journals' }
  | { name: 'routes' }
  | { name: 'phrases' }
  | { name: 'festivals' }
  | { name: 'help' }
  | { name: 'settings' }
  | { name: 'emergency' }
  | { name: 'traveler'; id: string }
  | { name: 'sharedTrips' }
  | { name: 'sharedTrip'; id: string }
  | { name: 'year' }
  | { name: 'collections' }
  | { name: 'collection'; id: string }
  | { name: 'quiz' }
  | { name: 'trails' }
  | { name: 'trail'; id: string }
  | { name: 'blueflag' }
  | { name: 'packing' }
  | { name: 'fx' }
  | { name: 'prices' }
  | { name: 'journal'; id: string };
const NEEDS_ACCOUNT: Partial<Record<Route['name'], string>> = {
  compose: 'Yorum yazmak için giriş yap', suggest: 'Yer önermek için giriş yap', journals: 'Gezi günlüğü için giriş yap',
  sharedTrips: 'Ortak liste için giriş yap', sharedTrip: 'Ortak liste için giriş yap', inbox: 'Bildirimler için giriş yap',
  year: 'Özetini görmek için giriş yap', feedback: 'Mesaj göndermek için giriş yap', mod: 'Bu bölüm yalnızca moderatörler içindir.',
};
export type MapFocus = { id?: string; lat?: number; lng?: number; ts: number } | null;

/* Gezinme iki parça: eylemler (hiç değişmez) ve durum (sekme, yığın, harita odağı).
   Ekranların çoğu yalnızca eylemleri kullanır; böylece sekme değişince ya da bildirim çıkınca hepsi yeniden çizilmez. */
type NavActions = {
  setTab: (t: Tab) => void; push: (r: Route) => void; pop: () => void; reset: () => void;
  showOnMap: (f: { id?: string; lat?: number; lng?: number }) => void;
};
type NavState = { tab: Tab; stack: Route[]; focus: MapFocus };
const NavCtx = createContext<NavActions | null>(null);
const NavStateCtx = createContext<NavState>({ tab: 'map', stack: [], focus: null });
export const useNav = () => useContext(NavCtx) as NavActions;
export const useNavState = () => useContext(NavStateCtx);

type Toast = (msg: string, ...args: (string | number)[]) => void;
const ToastCtx = createContext<Toast>(() => {});
export const useToast = () => useContext(ToastCtx);

export function UIProvider({ children }: { children: React.ReactNode }) {
  const { t } = useT();
  const insets = useSafeAreaInsets();
  const [tab, setTab] = useState<Tab>('map');
  const [stack, setStack] = useState<Route[]>([]);
  const [focus, setFocus] = useState<MapFocus>(null);
  const [msg, setMsg] = useState<string | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  // hesap isteyen ekranlar: hesapsızken giriş penceresi açılır
  const { requireAccount } = useAuth();
  const push = useCallback((r: Route) => {
    const why = NEEDS_ACCOUNT[r.name];
    if (why && !requireAccount(why)) return;
    setStack((s) => [...s, r]);
  }, [requireAccount]);
  const pop = useCallback(() => setStack((s) => s.slice(0, -1)), []);
  const reset = useCallback(() => setStack([]), []);
  const showOnMap = useCallback((f: { id?: string; lat?: number; lng?: number }) => {
    setStack([]); setTab('map'); setFocus({ ...f, ts: Date.now() });
  }, []);

  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      if (stack.length) { pop(); return true; }
      if (tab !== 'map') { setTab('map'); return true; }
      return false;
    });
    return () => sub.remove();
  }, [stack.length, tab, pop]);

  const toast = useCallback<Toast>((m, ...args) => {
    setMsg(t(m, ...args));
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => setMsg(null), 2600);
  }, [t]);

  const actions = useMemo<NavActions>(() => ({ setTab, push, pop, reset, showOnMap }), [push, pop, reset, showOnMap]);
  const navState = useMemo<NavState>(() => ({ tab, stack, focus }), [tab, stack, focus]);
  return (
    <NavCtx.Provider value={actions}>
      <NavStateCtx.Provider value={navState}>
      <ToastCtx.Provider value={toast}>
        {children}
        <ToastView msg={msg} bottom={insets.bottom + 96} />
      </ToastCtx.Provider>
      </NavStateCtx.Provider>
    </NavCtx.Provider>
  );
}

/* bildirim kutusu: alttan yaylanarak gelir, yeni mesajda hafifçe zıplar, kaybolurken solar */
function ToastView({ msg, bottom }: { msg: string | null; bottom: number }) {
  const a = useRef(new Animated.Value(0)).current;
  const [txt, setTxt] = useState<string | null>(null);
  useEffect(() => {
    if (msg) {
      setTxt(msg); a.stopAnimation();
      a.setValue(0);
      Animated.spring(a, { toValue: 1, stiffness: 380, damping: 22, mass: 1, useNativeDriver: true }).start();
    } else Animated.timing(a, { toValue: 0, duration: 180, useNativeDriver: true }).start(({ finished }) => { if (finished) setTxt(null); });
  }, [msg, a]);
  if (!txt) return null;
  return (
    <Animated.View style={[s.toast, { bottom, opacity: a.interpolate({ inputRange: [0, 0.4, 1], outputRange: [0, 1, 1] }), transform: [{ translateY: a.interpolate({ inputRange: [0, 1], outputRange: [24, 0] }) }, { scale: a.interpolate({ inputRange: [0, 1], outputRange: [0.9, 1] }) }] }]}
      pointerEvents="none" accessibilityLiveRegion="polite">
      <Text style={s.txt}>{txt}</Text>
    </Animated.View>
  );
}

const s = StyleSheet.create({
  toast: { position: 'absolute', alignSelf: 'center', maxWidth: '90%', backgroundColor: C.solid, borderRadius: R.pill, paddingHorizontal: 18, paddingVertical: 12, zIndex: 100, elevation: 20 },
  txt: { color: '#FFFFFF', fontSize: 14.5, fontWeight: '600', textAlign: 'center' },
});
