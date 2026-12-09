import AsyncStorage from '@react-native-async-storage/async-storage';
import { useEffect, useState } from 'react';
import { sfx } from './sfx';

/* Dokunsal his: titreşim + ses aynı anda (Apple: 10 ms'lik kayma bile hissi bozar).
   Titreşimler çok kısa ve seyrek (Android ilkeleri: sık olaylarda hafif, önemli anlarda belirgin). Ayarlar'dan kapatılabilir. */
let hapOn = true;
const subs = new Set<(v: boolean) => void>();
AsyncStorage.getItem('gezi-hap').then((v) => { if (v === '0') { hapOn = false; subs.forEach((f) => f(false)); } }).catch(() => {});
let H: any = undefined;
function hap(kind: 'sel' | 'light' | 'success') {
  if (!hapOn) return;
  if (H === undefined) { try { H = require('expo-haptics'); } catch { H = null; } } // eslint-disable-line @typescript-eslint/no-var-requires
  if (!H) return;
  try {
    if (kind === 'sel') H.selectionAsync()?.catch?.(() => {});
    else if (kind === 'light') H.impactAsync(H.ImpactFeedbackStyle?.Light)?.catch?.(() => {});
    else H.notificationAsync(H.NotificationFeedbackType?.Success)?.catch?.(() => {});
  } catch { /* yok */ }
}
let lastFocus = 0;
export const feel = {
  /* kart odağı değişti: kısa "tık" titreşimi + yumuşak pop, aynı anda; hızlı kaydırmada seyreltilir */
  focus() { const n = Date.now(); if (n - lastFocus < 110) return; lastFocus = n; hap('sel'); sfx.tick(); },
  /* rozet: belirgin ama kısa çift titreşim + zil */
  badge() { hap('success'); sfx.chime(); },
  /* önemli küçük eylem (favori, listeye ekle) */
  tap() { hap('light'); },
  open() { sfx.open(); },
  close() { sfx.close(); },
  set(v: boolean) { hapOn = v; AsyncStorage.setItem('gezi-hap', v ? '1' : '0').catch(() => {}); subs.forEach((f) => f(v)); if (v) hap('sel'); },
};
export function useHapOn(): [boolean, (v: boolean) => void] {
  const [v, setV] = useState(hapOn);
  useEffect(() => { subs.add(setV); return () => { subs.delete(setV); }; }, []);
  return [v, feel.set];
}
