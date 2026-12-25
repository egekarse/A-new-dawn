import * as DocumentPicker from 'expo-document-picker';
import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';

/** Writes a copy to a file and lets the person choose where it goes. */
export async function saveCopy(name: string, text: string): Promise<'shared' | 'copied' | 'failed'> {
  try {
    const file = new File(Paths.cache, name);
    file.create({ overwrite: true });
    file.write(text);
    await Sharing.shareAsync(file.uri, { mimeType: 'application/json', UTI: 'public.json' });
    return 'shared';
  } catch {
    return 'failed';
  }
}

export async function openCopy(): Promise<string | null> {
  const r = await DocumentPicker.getDocumentAsync({ type: ['application/json', 'text/plain', 'application/octet-stream'] });
  const a = r.canceled ? null : r.assets[0];
  return a ? new File(a.uri).text() : null;
}
