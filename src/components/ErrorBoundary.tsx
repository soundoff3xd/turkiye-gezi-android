import React from 'react';
import { Text, View } from 'react-native';
import { logCrash } from '../lib/telemetry';
import { C } from '../theme';
import { Btn } from './common';
import { FloatIcon, Pop } from './Fx';

/* Bir ekran hata verirse uygulama kapanmasın: hata kaydedilir, kullanıcıya "Tekrar dene" gösterilir */
type P = { children: React.ReactNode; label?: string; t?: (s: string) => string };
export default class ErrorBoundary extends React.Component<P, { err: boolean; n: number }> {
  state = { err: false, n: 0 };
  static getDerivedStateFromError() { return { err: true }; }
  componentDidCatch(e: unknown, info: { componentStack?: string | null }) { logCrash(e, `${this.props.label || 'screen'} ${(info?.componentStack || '').slice(0, 150)}`); }
  render() {
    if (!this.state.err) return this.props.children;
    const t = this.props.t || ((s: string) => s);
    return (
      <View style={{ flex: 1, backgroundColor: C.screen, alignItems: 'center', justifyContent: 'center', padding: 28 }}>
        <FloatIcon icon="🧭" size={64} />
        <Pop delay={60} from={0.92}>
          <Text style={{ fontSize: 21, fontWeight: '800', color: C.ink, marginTop: 14, textAlign: 'center' }}>{t('Bir şeyler ters gitti')}</Text>
        </Pop>
        <Pop delay={120} from={0.94}>
          <Text style={{ color: C.muted, marginTop: 6, textAlign: 'center', lineHeight: 21, fontSize: 15 }}>{t('Sorunu kaydettik ve inceleyeceğiz. Tekrar deneyebilirsin.')}</Text>
        </Pop>
        <Pop delay={180} from={0.85} style={{ marginTop: 20, alignSelf: 'stretch', alignItems: 'center' }}>
          <Btn kind="pri" label={t('Tekrar dene')} onPress={() => this.setState((s) => ({ err: false, n: s.n + 1 }))} style={{ minWidth: 180 }} />
        </Pop>
      </View>
    );
  }
}
