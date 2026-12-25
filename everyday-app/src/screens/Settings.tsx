import { useEffect, useState } from 'react';
import { Platform, View } from 'react-native';
import app from '../../app.json';
import { readState } from '../store/model';
import { aside, getState, replaceAll, update, useStore, wipe } from '../store';
import { openCopy, saveCopy } from '../ui/files';
import { buzz, useEnv } from '../ui/env';
import { Button, Choice, Notice, T, TextField, Toggle } from '../ui/kit';
import { Page, useNav, Ask } from '../ui/panels';
import { useTheme } from '../ui/theme';
import { HandPage } from './Hand';
import { Row } from './parts';

export function SettingsPage() {
  const c = useTheme();
  const { t } = useEnv();
  const nav = useNav();
  const s = useStore((x) => x.settings);
  const set = (p: Partial<typeof s>) => update((x) => ({ settings: { ...x.settings, ...p } }));
  const [lost, setLost] = useState<string | null>(null);
  useEffect(() => void aside().then(setLost), []);
  const exportCopy = async () => {
    const day = new Date();
    const stamp = [day.getFullYear(), day.getMonth() + 1, day.getDate()].map((n) => String(n).padStart(2, '0')).join('-');
    const how = await saveCopy(`karis-${stamp}.json`, JSON.stringify(getState(), null, 1));
    if (how === 'failed') nav.toast(t.error.title);
    else if (how === 'copied') nav.toast(t.common.copied);
    else if (Platform.OS === 'web') nav.toast(t.settings.exported);
  };
  return (
    <Page title={t.settings.title}>
      <Row icon="hand" title={t.hand.title} onPress={() => nav.open(<HandPage />)} />
      <Group title={t.settings.language}>
        <Choice label={t.settings.language} value={s.lang} onChange={(lang) => set({ lang })}
          options={[{ key: 'auto', title: t.settings.auto }, { key: 'en', title: 'English' }, { key: 'tr', title: 'Türkçe' }]} />
      </Group>
      <Group title={t.settings.theme}>
        <Choice label={t.settings.theme} value={s.theme} onChange={(theme) => set({ theme })}
          options={(['auto', 'light', 'dim', 'dark'] as const).map((k) => ({ key: k, title: t.settings.themes[k] }))} />
      </Group>
      <Group title={t.settings.unit}>
        <Choice label={t.settings.unit} value={s.unit} onChange={(unit) => set({ unit })}
          options={(['cm', 'in'] as const).map((k) => ({ key: k, title: t.settings.units[k] }))} />
      </Group>
      <Group title={t.settings.paper}>
        <Choice label={t.settings.paper} value={s.paper} onChange={(paper) => set({ paper })}
          options={[{ key: 'a4', title: 'A4' }, { key: 'letter', title: t.units.letter }]} />
      </Group>
      {Platform.OS !== 'web' && <Toggle title={t.settings.haptics} value={s.haptics} onChange={(haptics) => { set({ haptics }); if (haptics) buzz(); }} />}
      <Group title={t.settings.data} body={t.settings.dataBody}>
        <Button kind="quiet" icon="download" title={t.settings.export} onPress={exportCopy} />
        <Button kind="quiet" icon="upload" title={t.settings.import} onPress={() => nav.open(<ImportPage />)} />
        {lost && <Button kind="quiet" icon="download" title={t.settings.lost} onPress={() => void saveCopy('karis-unreadable.txt', lost)} />}
        <Button kind="danger" icon="trash" title={t.settings.wipe} onPress={() => nav.open(
          <Ask title={t.settings.wipe} body={t.settings.wipeBody} actions={[{ title: t.settings.wipeYes, kind: 'danger', onPress: () => { void wipe(); nav.close(); } }, { title: t.common.cancel, onPress: () => {} }]} />, { small: true })} />
      </Group>
      <Group title={t.settings.privacy}>
        {t.settings.privacyText.map((x) => <T key={x} color={c.soft}>{x}</T>)}
      </Group>
      <Group title={t.settings.version(app.expo.version)} body={t.settings.aboutBody}>{null}</Group>
    </Page>
  );
}

function Group({ title, body, children }: { title: string; body?: string; children: React.ReactNode }) {
  const c = useTheme();
  return (
    <View style={{ gap: 10 }}>
      <T kind="head">{title}</T>
      {body && <T color={c.soft}>{body}</T>}
      {children}
    </View>
  );
}

function ImportPage() {
  const c = useTheme();
  const { t } = useEnv();
  const nav = useNav();
  const [text, setText] = useState('');
  const [bad, setBad] = useState(false);
  const pick = async () => {
    const x = await openCopy().catch(() => null);
    if (x !== null) {
      setText(x);
      setBad(false);
    }
  };
  const bring = () => {
    let s = null;
    try {
      s = readState(JSON.parse(text));
    } catch {
      // Not JSON: handled below.
    }
    if (!s) return setBad(true);
    // The ruler's scale belongs to this phone's screen, not to the one the copy came from.
    replaceAll({ ...s, screens: getState().screens });
    buzz('done');
    nav.close();
    nav.toast(t.settings.imported);
  };
  return (
    <Page title={t.settings.import} footer={<Button title={t.settings.replace} icon="check" disabled={!text.trim()} onPress={bring} testID="import-go" />}>
      <View style={{ gap: 16 }}>
        <T color={c.soft}>{t.settings.importBody}</T>
        <Button kind="quiet" icon="upload" title={t.settings.chooseFile} onPress={pick} />
        <TextField testID="import-text" label={t.settings.importPaste} value={text} onChange={(x) => { setText(x); setBad(false); }} multiline numberOfLines={6} style={{ minHeight: 150, textAlignVertical: 'top' }} autoCapitalize="none" autoCorrect={false} />
        {bad && <Notice kind="strong" color={c.bad} urgent>{t.settings.importBad}</Notice>}
      </View>
    </Page>
  );
}
