import AsyncStorage from '@react-native-async-storage/async-storage';
import { useEffect, useState } from 'react';

/* Arayüz sesleri (PS5'teki gibi): kart değişince yumuşak bir ses, rozet kazanınca zil.
   Sesler kulağın en hassas olduğu tiz bölgeden (2–5 kHz) uzak, yumuşak başlangıçlı ve kısa; seslilikleri bildirim sesinin çok altında.
   Üç ses seçeneği Temalar ekranından seçilir; her birinin üç hafif farklı sürümü var (aynı ses tekrar tekrar çalınca bıktırmasın).
   Ses dosyaları uygulamanın içinde; Ayarlar'dan kapatılabilir. Ses kütüphanesi yüklenemezse sessizce çalışır. */
export type SoundKind = 'pop' | 'wood' | 'drop';
export const SOUND_KINDS: [SoundKind, string, string][] = [['pop', '🫧', 'Yumuşak pop'], ['wood', '🪵', 'Ahşap'], ['drop', '💧', 'Damla']];
type Player = { play: () => void; seekTo: (s: number) => Promise<void> | void; volume: number };
let on = true;
let kind: SoundKind = 'pop';
const subs = new Set<() => void>();
const emit = () => subs.forEach((f) => f());
const SRC: Record<SoundKind, any[]> = {
  pop: [require('../../assets/sfx/tick1.wav'), require('../../assets/sfx/tick2.wav'), require('../../assets/sfx/tick3.wav')],
  wood: [require('../../assets/sfx/wood1.wav'), require('../../assets/sfx/wood2.wav'), require('../../assets/sfx/wood3.wav')],
  drop: [require('../../assets/sfx/drop1.wav'), require('../../assets/sfx/drop2.wav'), require('../../assets/sfx/drop3.wav')],
};
let A: any = undefined;
const ticks: Partial<Record<SoundKind, (Player | null)[]>> = {};
const one: Record<string, Player | null | undefined> = {};
let lastTick = 0;

AsyncStorage.multiGet(['gezi-sfx', 'gezi-sfx-kind']).then((r) => {
  const m = Object.fromEntries(r);
  if (m['gezi-sfx'] === '0') on = false;
  const k = m['gezi-sfx-kind']; if (k === 'pop' || k === 'wood' || k === 'drop') kind = k;
  emit();
}).catch(() => {});

function lib() {
  if (A !== undefined) return A;
  try {
    A = require('expo-audio'); // eslint-disable-line @typescript-eslint/no-var-requires
    A.setAudioModeAsync?.({ playsInSilentMode: false, interruptionMode: 'mixWithOthers', shouldPlayInBackground: false })?.catch?.(() => {});
  } catch { A = null; }
  return A;
}
function mk(src: any, vol: number): Player | null {
  const L = lib(); if (!L) return null;
  try { const p = L.createAudioPlayer(src); p.volume = vol; return p as Player; } catch { return null; }
}
function fire(p: Player | null | undefined) {
  if (!p) return;
  try { const r = p.seekTo(0); if (r && typeof (r as any).then === 'function') (r as Promise<void>).then(() => p.play(), () => p.play()); else p.play(); } catch { /* yok say */ }
}
function playTick(k = kind) {
  const list = ticks[k] || (ticks[k] = SRC[k].map((s) => mk(s, k === 'drop' ? 0.24 : 0.28)));
  fire(list[Math.floor(Math.random() * list.length)]);
}
function playOne(name: 'chime' | 'open' | 'close') {
  if (one[name] === undefined) {
    one[name] = name === 'chime' ? mk(require('../../assets/sfx/chime.wav'), 0.5)
      : name === 'open' ? mk(require('../../assets/sfx/open.wav'), 0.12) : mk(require('../../assets/sfx/close.wav'), 0.1);
  }
  fire(one[name]);
}
export const sfx = {
  /* odak değişimi; art arda çok hızlı gelirse (hızlı kaydırma) seyreltilir */
  tick() { if (!on) return; const n = Date.now(); if (n - lastTick < 110) return; lastTick = n; playTick(); },
  chime() { if (on) playOne('chime'); },
  /* yönlü geçiş sesleri: açılırken yukarı, kapanırken aşağı (Apple TV gibi); çok kısık */
  open() { if (on) playOne('open'); },
  close() { if (on) playOne('close'); },
  enabled: () => on,
  kind: () => kind,
  set(v: boolean) { on = v; AsyncStorage.setItem('gezi-sfx', v ? '1' : '0').catch(() => {}); emit(); if (v) playTick(); },
  setKind(k: SoundKind) { kind = k; AsyncStorage.setItem('gezi-sfx-kind', k).catch(() => {}); emit(); playTick(k); },
};
export function useSfxOn(): [boolean, (v: boolean) => void] {
  const [, force] = useState(0);
  useEffect(() => { const f = () => force((x) => x + 1); subs.add(f); return () => { subs.delete(f); }; }, []);
  return [on, sfx.set];
}
export function useSoundKind(): [SoundKind, (k: SoundKind) => void] {
  const [, force] = useState(0);
  useEffect(() => { const f = () => force((x) => x + 1); subs.add(f); return () => { subs.delete(f); }; }, []);
  return [kind, sfx.setKind];
}
