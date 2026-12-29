"""Cuts the picture of the app icon into the parts of the opening: its two halves, the T they become, and what flies around them.
Needs Pillow, numpy, scipy and opencv. Usage: python3 tools/opening-art.py
All parts are drawn in the squares of the mark (4 wide, src/ui/mark.ts), so src/ui/Glossy.tsx can lay them where the start picture has them."""
from pathlib import Path
import cv2
import numpy as np
from PIL import Image, ImageDraw
from scipy import ndimage as nd

HERE = Path(__file__).parent
ASSETS = HERE.parent / 'assets'
a = np.asarray(Image.open(HERE / 'app-icon.webp').convert('RGB')).astype(np.float32)
H, W, _ = a.shape

# The outlines of the two halves, measured in the picture: corners in order, each with the radius of its bend.
LEFT = [(148, 332, 67), (621.5, 332, 45), (621.5, 995.5, 47), (391.5, 995.5, 47), (391.5, 611.5, 24), (148, 611.5, 62)]
RIGHT = [(622.5, 332.5, 45), (1097.5, 332.5, 68), (1097.5, 612, 62), (849.5, 612, 24), (849.5, 996, 47), (622.5, 996, 47)]
FINE = 4

def fill(corners):
    """How much of each pixel lies inside."""
    pts = []
    for i, (x, y, r) in enumerate(corners):
        c = np.array((x, y))
        a0, b0 = (np.array(corners[i + d][:2]) if i + d < len(corners) else np.array(corners[0][:2]) for d in (-1, 1))
        v, w = (a0 - c) / np.linalg.norm(a0 - c), (b0 - c) / np.linalg.norm(b0 - c)
        for g in np.linspace(0, np.pi / 2, 24):
            pts.append(tuple((c + r * (v * (1 - np.sin(g)) + w * (1 - np.cos(g)))) * FINE))
    im = Image.new('L', (W * FINE, H * FINE))
    ImageDraw.Draw(im).polygon(pts, fill=255)
    return np.asarray(im.resize((W, H), Image.BOX)).astype(np.float32) / 255

lf, rf = fill(LEFT), fill(RIGHT)
both = np.maximum(lf, rf) > 0
x0, x1, y0, y1 = 148, 1098, 332, 996
u = (x1 - x0) / 4

def cut(mask):
    """A piece with a soft edge that has kept nothing of the sky."""
    inner = nd.binary_erosion(mask > 0.99, iterations=2)
    where = nd.distance_transform_edt(~inner, return_distances=False, return_indices=True)
    rgb = np.where(inner[..., None], a, a[where[0], where[1]])
    return np.dstack([rgb, mask * 255])

left, right = cut(lf), cut(rf)

# The sky without anything on it, and then everything else as a see-through layer over it.
yy, xx = np.mgrid[0:H, 0:W] / H
terms = np.dstack([np.ones_like(xx), xx, yy, xx * yy, xx * xx, yy * yy])
edge = np.zeros((H, W), bool)
edge[:50], edge[-140:], edge[:, :40], edge[:, -40:] = True, True, True, True
sky = np.dstack([terms @ np.linalg.lstsq(terms[edge], a[edge][:, c], rcond=None)[0] for c in range(3)])
hole = nd.binary_dilation(both, iterations=5)
bare = cv2.inpaint(a.astype(np.uint8), hole.astype(np.uint8), 5, cv2.INPAINT_TELEA).astype(np.float32)
d = bare - sky
alpha = np.maximum(np.where(d > 0, d / np.maximum(255 - sky, 1), -d / np.maximum(sky, 1)).max(2), 0)
alpha = np.clip((alpha - 0.07) / 0.93, 0, 1)
rgb = np.clip(sky + d / np.maximum(alpha, 0.02)[..., None], 0, 255)
# Solid pieces stay solid.
alpha = np.clip(alpha * 1.05, 0, 1)
# The shadow close around the mark stays with it, everything else flies. Under the mark the light runs out softly, so that no edge of it is ever seen.
inside = nd.distance_transform_edt(both)
close = nd.distance_transform_edt(~both) < 48
dark = np.clip(-d.mean(2) / 6, 0, 1) * close
soft = np.clip(1 - inside / 45, 0, 1) ** 2
shade = np.dstack([rgb, alpha * dark * np.clip(1 - inside / 8, 0, 1) * 255])
burst = np.dstack([rgb, alpha * (1 - dark) * soft * 255])

def pic(x):
    return Image.fromarray(np.clip(x, 0, 255).astype(np.uint8), 'RGBA')

def crop(x, box, k):
    p = pic(x).crop(box)
    return p.resize((round(p.width * k), round(p.height * k)), Image.LANCZOS)

art = ASSETS / 'opening'
art.mkdir(exist_ok=True)
SQ = 128  # pixels of a square: 32 points on a phone with four pixels to a point
pad = round(u * 0.06)
k = SQ / u
box = lambda ax, bx: (round(x0 + ax * u) - pad, y0 - pad, round(x0 + bx * u) + pad, y1 + pad)
crop(left, box(0, 2), k).save(art / 'left.png', optimize=True)
crop(right, box(2, 4), k).save(art / 'right.png', optimize=True)

# The T: the outer part of the left half, and the same mirrored.
half = left.copy()
mid = round(x0 + 1.5 * u)
part = half[:, :mid]
w = mid - x0 + pad
# No light edge in the middle of it.
t = np.concatenate([part[:, mid - w:], part[:, mid - w:][:, ::-1]], 1)[y0 - pad:y1 + pad]
p = pic(t)
p.resize((round(p.width * k), round(p.height * k)), Image.LANCZOS).save(art / 'whole.png', optimize=True)

# All of the picture, with the T in the middle. A little smaller, because Android shows only a circle of it.
SPAN, NEAR = 5.625, 0.94
side = round(SPAN * u)
cx, cy = (x0 + x1) / 2, (y0 + y1) / 2
def middle(x, near=1.0, px=1024):
    r = side / 2 / near
    p = pic(x)
    pre = Image.new('RGBA', (W * 3, H * 3))
    pre.paste(p, (W, H))
    return pre.crop((round(cx - r) + W, round(cy - r) + H, round(cx + r) + W, round(cy + r) + H)).resize((px, px), Image.LANCZOS)
fly = middle(burst, NEAR)
fly.resize((768, 768), Image.LANCZOS).save(art / 'burst.png', optimize=True)
under = middle(shade)
under.resize((512, 512), Image.LANCZOS).save(art / 'shade.png', optimize=True)
# On the sky itself: Expo makes smaller copies of this one, and that turns light that can be seen through dark.
out = Image.new('RGBA', under.size, '#8BCDEF')
out.alpha_composite(under)
for layer in (fly, middle(right), middle(left)):
    out = Image.alpha_composite(out, layer)
out.convert('RGB').save(ASSETS / 'splash-icon.png', optimize=True)
q = np.asarray(Image.alpha_composite(fly, middle(left)))[..., 3]
qy, qx = np.where(q > 60)
far = np.hypot(qx - 511.5, qy - 511.5).max() / 1024 * SPAN * 32
print('square', u, 'high', (y1 - y0) / u, 'pad', pad / u, 'sky', sky[H // 2, 20], 'farthest %.1f dp of 96' % far, 'width %.1f' % (SPAN * 32))
