import React, { useEffect, useRef, useState } from 'react';
import { AccessibilityInfo, Animated, Image, StyleSheet } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useVideoPlayer, VideoView } from 'expo-video';

/* Açılış: Blender'da çizilmiş lale tarlası + logo (videonun içinde).
   Video sabit hızda oynamaz: oynatma hızı yükleme ilerlemesine göre ayarlanır (0,2×–3×).
   Yükleme bitince video son kareye kadar yetişir, logo yazısıyla bir an durur ve ekran solarak uygulamaya geçer.
   Video açılamazsa (eski cihaz, kod çözücü yok) son kare resim olarak gösterilir. */
const VIDEO = require('../../assets/splash/lale.mp4');
const END = require('../../assets/splash/end.jpg');
export const SPLASH_BG = '#D3DADD'; // ilk karenin gökyüzü tonu (yerel açılış ekranı da bu renkte)
const A_END = 89 / 30;      // son karenin zamanı (sn)
const HOLD = 450;           // son karede bekleme (ms)
const FADE = 380;

export default function LaleSplash({ ready, label, onDone }: { ready: boolean; label?: string; onDone: () => void }) {
  const [still, setStill] = useState(false);     // video yerine son kare resmi
  const fade = useRef(new Animated.Value(0)).current;  // 0 → görünür olurken, sonra 1 → 0 kapanırken
  const readyRef = useRef(ready); readyRef.current = ready;
  const t0 = useRef(Date.now()).current;
  const finished = useRef(false);
  const player = useVideoPlayer(VIDEO, (p) => { p.muted = true; p.loop = false; p.playbackRate = 1; p.play(); });

  // ilk karede yumuşak giriş (yerel açılış renginden)
  useEffect(() => { Animated.timing(fade, { toValue: 1, duration: 260, useNativeDriver: true }).start(); }, [fade]);
  // hareketi azalt (telefonun ayarı ya da uygulamadaki anahtar) açıksa video yerine sabit resim
  useEffect(() => { 
    AccessibilityInfo.isReduceMotionEnabled().then((r) => { if (r) setStill(true); }).catch(() => {});
    AsyncStorage.getItem('gezi-reduce').then((v) => { if (v === '1') setStill(true); }).catch(() => {});
  }, []);
  useEffect(() => {
    const sub = player.addListener('statusChange', ({ status }) => { if (status === 'error') setStill(true); });
    return () => sub.remove();
  }, [player]);

  useEffect(() => {
    let readyAt = 0;
    const finish = () => {
      if (finished.current) return; finished.current = true;
      setTimeout(() => {
        Animated.timing(fade, { toValue: 0, duration: FADE, useNativeDriver: true }).start(() => { try { player.pause(); } catch { /* */ } onDone(); });
      }, HOLD);
    };
    const id = setInterval(() => {
      if (finished.current) return;
      const el = (Date.now() - t0) / 1000;
      const isReady = readyRef.current;
      if (isReady && !readyAt) readyAt = Date.now();
      let t = 0;
      try { t = player.currentTime || 0; } catch { /* */ }
      // 2,5 sn'de hiç ilerlemediyse video oynamıyor say
      if (!still && el > 2.5 && t < 0.05) { setStill(true); return; }
      if (still) { if (isReady) finish(); return; }
      // yükleme ilerlemesi: hazır olunca 1; değilse yavaşça %88'e yaklaşır
      const target = isReady ? 1 : 0.88 * (1 - Math.exp(-el / 1.4));
      const diff = target * A_END - t;
      try {
        if (diff > 0.015) { player.playbackRate = Math.max(0.2, Math.min(3, diff * 2.2 + 0.25)); if (!player.playing) player.play(); }
        else if (diff < -0.05) { if (player.playing) player.pause(); }
        else player.playbackRate = 0.2;
      } catch { /* */ }
      if (isReady && (t >= A_END - 0.04 || Date.now() - readyAt > 4000)) finish();
    }, 50);
    return () => clearInterval(id);
  }, [player, still, fade, onDone, t0]);

  return (
    <Animated.View pointerEvents="auto" accessible accessibilityLabel={label} style={[StyleSheet.absoluteFill, { backgroundColor: SPLASH_BG, opacity: fade, zIndex: 1000, elevation: 1000 }]}>
      {still
        ? <Image source={END} style={StyleSheet.absoluteFill} resizeMode="cover" />
        : <VideoView player={player} style={StyleSheet.absoluteFill} contentFit="cover" nativeControls={false} surfaceType="textureView" />}
    </Animated.View>
  );
}
