import AsyncStorage from '@react-native-async-storage/async-storage';
import { useEffect, useState } from 'react';

/* Arayüz sesleri (PS5'teki gibi): kart değişince hafif bir "tık", rozet kazanınca zil.
   Ses dosyaları uygulamanın içinde; ayarlardan kapatılabilir. Ses kütüphanesi yüklenemezse sessizce çalışır. */
type Player = { play: () => void; seekTo: (s: number) => Promise<void> | void; volume: number };
let on = true;
const subs = new Set<(v: boolean) => void>();
let players: Record<string, Player | null> | null = null;
let lastTick = 0;

AsyncStorage.getItem('gezi-sfx').then((v) => { if (v === '0') { on = false; subs.forEach((f) => f(on)); } }).catch(() => {});

function load() {
  if (players) return players;
  players = { tick: null, chime: null, open: null };
  try {
    // eslint-disable-next-line @typescript-eslint/no-var-requires
    const A = require('expo-audio');
    A.setAudioModeAsync?.({ playsInSilentMode: false, interruptionMode: 'mixWithOthers', shouldPlayInBackground: false }).catch?.(() => {});
    const mk = (src: any, vol: number) => { try { const p = A.createAudioPlayer(src); p.volume = vol; return p as Player; } catch { return null; } };
    players.tick = mk(require('../../assets/sfx/tick.wav'), 0.35);
    players.chime = mk(require('../../assets/sfx/chime.wav'), 0.6);
    players.open = mk(require('../../assets/sfx/open.wav'), 0.3);
  } catch { /* ses kütüphanesi yok: sessiz */ }
  return players;
}
function play(name: 'tick' | 'chime' | 'open') {
  if (!on) return;
  const p = load()[name]; if (!p) return;
  try { const r = p.seekTo(0); if (r && typeof (r as any).then === 'function') (r as Promise<void>).then(() => p.play(), () => p.play()); else p.play(); } catch { /* yok say */ }
}
export const sfx = {
  /* odak değişimi; art arda çok hızlı gelirse (hızlı kaydırma) seyreltilir */
  tick() { const n = Date.now(); if (n - lastTick < 70) return; lastTick = n; play('tick'); },
  chime() { play('chime'); },
  open() { play('open'); },
  enabled: () => on,
  set(v: boolean) { on = v; AsyncStorage.setItem('gezi-sfx', v ? '1' : '0').catch(() => {}); subs.forEach((f) => f(v)); if (v) play('tick'); },
};
export function useSfxOn(): [boolean, (v: boolean) => void] {
  const [v, setV] = useState(on);
  useEffect(() => { subs.add(setV); return () => { subs.delete(setV); }; }, []);
  return [v, sfx.set];
}
