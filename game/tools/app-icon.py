"""Makes the app icon files from tools/app-icon.webp. Needs Pillow. Usage: python3 tools/app-icon.py"""
from pathlib import Path
from PIL import Image, ImageDraw, ImageFilter

HERE = Path(__file__).parent
ASSETS = HERE.parent / 'assets'
art = Image.open(HERE / 'app-icon.webp').convert('RGB')
for name, size in (('icon', 1024), ('store-icon-512', 512), ('favicon', 96)):
    art.resize((size, size), Image.LANCZOS).save(ASSETS / f'{name}.png', optimize=True)
art.resize((512, 512), Image.LANCZOS).save(HERE.parent / 'store/images/play/icon-512.png', optimize=True)

# Android cuts its own outline out of the middle two thirds, so the picture is smaller and its sky goes on to the edges.
SIZE, INNER = 1024, 624
at = (SIZE - INNER) // 2
small = art.resize((INNER, INNER), Image.LANCZOS)
sky = art.resize((1, 1), Image.BOX, box=(0, 0, 60, art.height)).getpixel((0, 0))
out = Image.new('RGB', (SIZE, SIZE), sky)
mask = Image.new('L', (INNER, INNER), 0)
ImageDraw.Draw(mask).rectangle((18, 18, INNER - 19, INNER - 19), fill=255)
out.paste(small, (at, at), mask.filter(ImageFilter.GaussianBlur(8)))
out.save(ASSETS / 'android-icon-foreground.png', optimize=True)
print('sky #%02X%02X%02X' % sky)
