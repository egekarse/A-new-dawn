import React, { useState } from 'react';
import { FlatList, KeyboardAvoidingView, Platform, Pressable, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { MOTIF_IDS } from '../core/motifs';
import { Page } from '../ui/Page';
import { useBack } from '../ui/back';
import { Motif, Txt } from '../ui/parts';
import { useStore } from '../ui/store';
import { TYPE, useTheme } from '../ui/theme';

export function Words({ onBack }: { onBack: () => void }) {
  const t = useTheme();
  const { s, save, setWord } = useStore();
  const inset = useSafeAreaInsets();
  const [edit, setEdit] = useState<string | null>(null);
  const [text, setText] = useState('');
  const met = new Set(save.met);
  const ids = [...MOTIF_IDS].sort((a, b) => Number(met.has(b)) - Number(met.has(a)));
  const done = () => { if (edit) setWord(edit, text); setEdit(null); };
  useBack(() => { done(); onBack(); });

  return (
    <Page title={s.ourWords} onBack={() => { done(); onBack(); }}>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior="padding" enabled={Platform.OS !== 'web'}>
        <FlatList
          data={ids}
          keyExtractor={(id) => id}
          initialNumToRender={14}
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: inset.bottom + 32, width: '100%', maxWidth: 600, alignSelf: 'center' }}
          ListHeaderComponent={<Txt color={t.soft} style={{ marginBottom: 10 }}>{s.wordsLead}</Txt>}
          renderItem={({ item: id }) => {
            const known = met.has(id);
            const old = s.motifs[id];
            const word = save.words[id];
            const editing = edit === id;
            return (
              <Pressable testID={`word-${id}`} disabled={!known || editing} accessibilityRole="button" onPress={() => { done(); setText(word ?? ''); setEdit(id); }}
                style={{ flexDirection: 'row', gap: 18, alignItems: 'center', paddingVertical: 14, borderBottomWidth: 1, borderColor: t.line }}>
                <View style={{ opacity: known ? 1 : 0.55 }}><Motif id={id} size={60} color={known ? t.ink : t.soft} /></View>
                <View style={{ flex: 1, gap: 2 }}>
                  {!known ? <Txt color={t.soft}>{s.notMet}</Txt> : (
                    <>
                      {editing ? (
                        <TextInput autoFocus value={text} onChangeText={setText} onBlur={done} onSubmitEditing={done} maxLength={40} returnKeyType="done" placeholder={s.namePlaceholder} placeholderTextColor={t.soft} accessibilityLabel={s.namePlaceholder}
                          style={[TYPE.head, { lineHeight: undefined, color: t.ink, borderBottomWidth: 2, borderColor: t.ink, paddingVertical: 6, minWidth: 0, outlineWidth: 0 }]} />
                      ) : <Txt kind="head" style={!word && !old && { textDecorationLine: 'underline' }}>{word ? `“${word}”` : old ? old[0] : s.nameIt}</Txt>}
                      <Txt kind="small" color={t.soft}>{old ? `${word ? `${s.weaversCall(old[0])}. ` : ''}${old[1]}` : s.noOldName}</Txt>
                    </>
                  )}
                </View>
              </Pressable>
            );
          }}
        />
      </KeyboardAvoidingView>
    </Page>
  );
}
