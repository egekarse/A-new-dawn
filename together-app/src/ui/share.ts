import { Platform, Share } from 'react-native';

export async function shareText(message: string): Promise<'shared' | 'copied' | 'failed'> {
  if (Platform.OS !== 'web') {
    try { await Share.share({ message }); return 'shared'; } catch { return 'failed'; }
  }
  try { await navigator.clipboard.writeText(message); return 'copied'; } catch { return 'failed'; }
}

/** Browsers only: turn the drawing into a PNG and offer it as a file. */
export async function savePicture(svg: string, width: number, height: number): Promise<boolean> {
  try {
    const scale = Math.min(2, 8000 / height);
    const img = new Image();
    img.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
    await img.decode();
    const c = document.createElement('canvas');
    c.width = Math.round(width * scale);
    c.height = Math.round(height * scale);
    c.getContext('2d')!.drawImage(img, 0, 0, c.width, c.height);
    const data = await new Promise<Blob | null>((r) => c.toBlob(r, 'image/png'));
    if (!data) return false;
    const host = (window as { claude?: { use(n: string): Promise<{ save(o: { filename: string; data: Blob }): Promise<unknown> } | null> } }).claude;
    if (host) {
      const downloads = await host.use('downloads');
      if (!downloads) return false;
      await downloads.save({ filename: 'ikilim.png', data });
      return true;
    }
    const a = document.createElement('a');
    a.href = URL.createObjectURL(data);
    a.download = 'ikilim.png';
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 5000);
    return true;
  } catch { return false; }
}
