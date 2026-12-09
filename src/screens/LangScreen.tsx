import React from 'react';
import { FlatList, StyleSheet, Text, View } from 'react-native';
import { feel } from '../lib/feel';
import { Pop } from '../components/Fx';
import { Pressable } from '../components/Tap';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { LANGS, useT } from '../i18n';
import { useNav } from '../lib/ui';
import { Header, PageScroll } from '../components/common';
import { C } from '../theme';

export default function LangScreen({ onClose }: { onClose?: () => void }) {
  const { t, lang, setLang } = useT();
  const nav = useNav();
  const close = onClose || (() => nav?.pop());
  const insets = useSafeAreaInsets();
  return (
    <View style={{ flex: 1, backgroundColor: C.screen }}>
      <PageScroll onBack={close} title={t('Dil')} contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: insets.bottom + 20 }}>
        <View style={{ backgroundColor: C.surface, borderRadius: 18, overflow: 'hidden', borderWidth: 1, borderColor: C.line }}>
          {Object.entries(LANGS).map(([k, name], i) => (
            <Pressable key={k} scale={false} onPress={() => { feel.focus(); setLang(k); setTimeout(close, 180); }} style={({ pressed }: any) => ({ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: 14, paddingHorizontal: 16, borderTopWidth: i ? StyleSheet.hairlineWidth : 0, borderTopColor: C.line, backgroundColor: pressed || lang === k ? C.soft : 'transparent' })}
              accessibilityRole="radio" accessibilityState={{ checked: lang === k }}>
              <Text style={{ fontSize: 16.5, color: C.ink, fontWeight: lang === k ? '800' : '500' }}>{name}</Text>
              {lang === k && <Pop key={lang} from={0.3}><Text style={{ color: C.accent, fontSize: 18, fontWeight: '900' }}>✓</Text></Pop>}
            </Pressable>
          ))}
        </View>
      </PageScroll>
    </View>
  );
}
