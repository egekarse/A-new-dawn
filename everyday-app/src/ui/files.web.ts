import { copy } from './share';

type Host = { use?: (n: string) => Promise<{ save: (f: { filename: string; data: string }) => Promise<unknown> } | null> };

/** In a browser: a download when allowed, otherwise the clipboard. */
export async function saveCopy(name: string, text: string): Promise<'shared' | 'copied' | 'failed'> {
  const host = (window as unknown as { claude?: Host }).claude;
  if (host?.use) {
    try {
      const d = await Promise.race([host.use('downloads'), new Promise<null>((r) => setTimeout(() => r(null), 1500))]);
      if (d) {
        await d.save({ filename: name, data: text });
        return 'shared';
      }
    } catch {
      // Declined or unavailable: fall back to copying.
    }
    return (await copy(text)) ? 'copied' : 'failed';
  }
  const url = URL.createObjectURL(new Blob([text], { type: 'application/json' }));
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 5000);
  return 'shared';
}

export function openCopy(): Promise<string | null> {
  return new Promise((resolve) => {
    const i = document.createElement('input');
    i.type = 'file';
    i.accept = '.json,application/json,text/plain';
    i.onchange = () => (i.files?.[0] ? i.files[0].text().then(resolve, () => resolve(null)) : resolve(null));
    i.oncancel = () => resolve(null);
    i.click();
  });
}
