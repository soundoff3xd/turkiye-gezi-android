import React, { useEffect, useState } from 'react';
import { Text, TextInput, View } from 'react-native';
import { Pressable } from './Tap';
import { useT } from '../i18n';
import { useMine } from '../lib/mine';
import { Btn, b } from './common';
import { C, R } from '../theme';

/* yer sayfasında kişisel not: yalnızca sen görürsün, telefonda saklanır (hesap gerekmez) */
export default function NoteBox({ id }: { id: string }) {
  const { t } = useT();
  const { notes, setNote } = useMine();
  const cur = notes[id] || '';
  const [edit, setEdit] = useState(false);
  const [txt, setTxt] = useState(cur);
  useEffect(() => { if (!edit) setTxt(cur); }, [cur, edit]);
  if (!edit && !cur) {
    return (
      <Pressable onPress={() => setEdit(true)} style={[b.box, { flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 48 }]} accessibilityRole="button">
        <Text style={{ fontSize: 18 }}>📝</Text>
        <View style={{ flex: 1 }}>
          <Text style={{ color: C.ink, fontWeight: '800' }}>{t('Kişisel not ekle')}</Text>
          <Text style={{ color: C.muted, fontSize: 12.5 }}>{t('Örn. rezervasyon 19:00, kapıda bilet al')}</Text>
        </View>
      </Pressable>
    );
  }
  return (
    <View style={b.box}>
      <Text style={b.boxH}>{`📝 ${t('Notum')}`}</Text>
      {edit ? (
        <>
          <TextInput value={txt} onChangeText={setTxt} multiline maxLength={500} autoFocus placeholder={t('Örn. rezervasyon 19:00, kapıda bilet al')} placeholderTextColor={C.muted}
            style={{ minHeight: 80, borderWidth: 1, borderColor: C.chipLine, borderRadius: R.md, padding: 10, color: C.ink, fontSize: 15, textAlignVertical: 'top', backgroundColor: C.surface }} accessibilityLabel={t('Notum')} />
          <View style={{ flexDirection: 'row', gap: 8, marginTop: 10 }}>
            <Btn small label={t('Vazgeç')} onPress={() => { setTxt(cur); setEdit(false); }} style={{ flex: 1 }} />
            <Btn small kind="pri" label={t('Kaydet')} onPress={() => { setNote(id, txt); setEdit(false); }} style={{ flex: 1 }} />
          </View>
        </>
      ) : (
        <Pressable onPress={() => setEdit(true)} accessibilityRole="button" accessibilityHint={t('Notu düzenle')}>
          <Text style={b.boxT}>{cur}</Text>
          <Text style={{ color: C.link, fontWeight: '700', marginTop: 6 }}>{`✏️ ${t('Notu düzenle')}`}</Text>
        </Pressable>
      )}
      <Text style={[b.fine, { marginTop: 6 }]}>{t('Yalnızca sen görürsün; bu telefonda saklanır.')}</Text>
    </View>
  );
}
