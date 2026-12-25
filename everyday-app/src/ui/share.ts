import * as Clipboard from 'expo-clipboard';
import { Platform, Share } from 'react-native';

export async function copy(text: string): Promise<boolean> {
  try {
    return (await Clipboard.setStringAsync(text)) !== false;
  } catch {
    return false;
  }
}

/** Hands text to the phone's share sheet. In a browser it goes to the clipboard. */
export async function shareText(title: string, message: string): Promise<'shared' | 'copied' | 'failed'> {
  if (Platform.OS === 'web') return (await copy(message)) ? 'copied' : 'failed';
  try {
    await Share.share({ title, message });
    return 'shared';
  } catch {
    return (await copy(message)) ? 'copied' : 'failed';
  }
}
