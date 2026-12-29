"""Turns the two cut-out photographs into the strokes of the portraits: python3 src/portrait.py (needs numpy, opencv-python-headless, Pillow).

Reads static/portrait-cut.webp (the front page) and static/portrait-contact.webp (the contact section), each the person on a transparent
ground, and writes src/portrait.js: one character for each stroke, its weight in fiftieths. The strokes' directions are drawn by lot in
the browser; only their weight comes from here.
"""
import cv2, numpy as np
from PIL import Image

SIGNS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_'
# columns: how many strokes across. curve: from brightness to the weight of a stroke (dark is heavy on paper, light is heavy at night).
# marks: eyes and mouth as (x, y, half width, half height, extra clarity, share of red), in parts of the picture's width and height.
# even, calm: how far the light on the skin is evened out, at large and at medium scale. crisp, wide: clarity at the scale of one stroke and of a few.
DAY = dict(file='static/portrait-cut.webp', columns=180, even=.55, calm=.45, crisp=.95, wide=.2, red=.8,
  curve=[(0, 1.25), (.04, 1.2), (.1, 1.05), (.2, .86), (.35, .64), (.5, .48), (.64, .345), (.76, .225), (.88, .13), (1, .05)],
  marks=[(.411, .382, .070, .038, .8, .3), (.543, .347, .056, .038, .8, .3), (.510, .536, .080, .040, .8, .35)])
NIGHT = dict(file='static/portrait-contact.webp', columns=184, even=.42, calm=.35, crisp=.9, wide=.25, red=.85,
  curve=[(0, .07), (.05, .11), (.1, .19), (.16, .3), (.24, .4), (.35, .49), (.5, .62), (.62, .77), (.75, .95), (.88, 1.12), (1, 1.24)],
  marks=[(.438, .258, .062, .032, .55, .45), (.543, .248, .062, .032, .55, .45), (.500, .361, .085, .032, .4, .55)])

blur = lambda im, r: cv2.GaussianBlur(im, (0, 0), r)
disc = lambda n: cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (n, n))
def lightness(grey):  # as the eye judges it, 0 to 1
    linear = np.where(grey <= .04045, grey / 12.92, ((grey + .055) / 1.055) ** 2.4)
    return (np.clip(116 * np.cbrt(np.maximum(linear, 1e-5)) - 16, 0, 100) / 100).astype(np.float32)

def strokes(p, picture=None):
    picture = np.asarray((picture or Image.open(p['file'])).convert('RGBA')).astype(np.float32) / 255
    size = min(1, p['columns'] * 10 / picture.shape[1])
    picture = cv2.resize(picture, None, fx=size, fy=size, interpolation=cv2.INTER_AREA)
    rgb, inside = picture[..., :3], picture[..., 3]
    height, width = inside.shape
    cell, y, x = width / p['columns'], *np.mgrid[0:height, 0:width].astype(np.float32)
    x, y = x / width, y / height
    grey, warm, cool = (lightness(rgb @ np.array(w, np.float32)) for w in ((.299, .587, .114), (.7, .3, 0), (0, .7, .3)))

    colour = cv2.cvtColor((rgb * 255).astype(np.uint8), cv2.COLOR_RGB2YCrCb)
    skin = ((colour[..., 1] > 138) & (colour[..., 2] < 122) & (grey > .28)).astype(np.uint8)
    skin = cv2.morphologyEx(cv2.morphologyEx(skin, cv2.MORPH_OPEN, disc(9)), cv2.MORPH_CLOSE, disc(41))
    count, label, stats, _ = cv2.connectedComponentsWithStats(skin)
    skin = np.isin(label, [i for i in range(1, count) if stats[i, 4] > .004 * grey.size]).astype(np.float32)
    soft = blur(skin, 6)
    clear, lips = np.zeros_like(grey), np.zeros_like(grey)
    for mx, my, rx, ry, more, red in p['marks']:
        g = np.exp(-(((x - mx) / rx) ** 2 + ((y - my) / ry) ** 2) ** 2)
        clear, lips = np.maximum(clear, g * more), np.maximum(lips, g * (1 - red))

    share = soft * p['red'] * (1 - lips)  # red light is kind to skin, green shows eyes and mouth
    light = (grey * (1 - share) + warm * share) * (1 - lips * soft) + cool * lips * soft
    r = cell * 10
    around, mean = blur(light * skin, r) / np.maximum(blur(skin, r), 1e-3), float((light * skin).sum() / max(skin.sum(), 1))
    light = light + soft * p['even'] * (mean - around)
    near = lambda r: blur(light * inside, r) / np.maximum(blur(inside, r), 1e-3)
    fine, middle, broad = near(cell * .3), near(cell * 1.7), near(cell * 6)
    light = np.clip(light + p['crisp'] * (1 + clear) * (fine - middle) + (p['wide'] + .5 * clear - p['calm'] * soft * (1 - np.minimum(clear * 1.4, 1))) * (middle - broad), 0, 1)

    rows = round(p['columns'] * height / width)
    shrink = lambda im: cv2.resize(im, (p['columns'], rows), interpolation=cv2.INTER_AREA)
    outline = shrink(inside)
    weight = np.interp(shrink(light * inside) / np.maximum(outline, 1e-3), *zip(*p['curve'])) * np.round(outline * 3) / 3
    marks = np.minimum(np.round(weight * 50), 63).astype(int)
    print(f"{p['file']}: {p['columns']} by {rows}, {int((marks > 1).sum())} strokes")
    return f"{{ cols: {p['columns']}, rows: {rows}, data: '{''.join(SIGNS[m] for m in marks.ravel())}' }}"

if __name__ == '__main__':
    day, night = strokes(DAY), strokes(NIGHT)
    open('src/portrait.js', 'w').write(f"// The two portraits, made from the pictures in static/ by src/portrait.py: how many strokes across and down, and the weight of each in fiftieths.\nexport const DAY = {day};\nexport const NIGHT = {night};\n")
