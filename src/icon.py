"""The icon, 32 by 32 of the portrait's strokes: python3 src/icon.py writes static/icon.svg from the cut-out of the profile picture.

The PNG icons and favicon.ico are pictures of icon.svg. After changing it, change ICON in build.mjs. In a browser tab the dark strokes grow.
"""
import re, numpy as np
from PIL import Image
from portrait import SIGNS, strokes

cut, (x, y), size, n = Image.open('static/press/marcel-mordarski-4-cut-out.png'), (470, -55), 1030, 32  # the head and a bit of shoulder
face = Image.new('RGBA', (size, size)); face.paste(cut, (-x, -y))
part = lambda ex, ey, rx, ry: ((ex - x) / size, (ey - y) / size, rx / size, ry / size, 1., .3)
data = strokes(dict(file='the icon', columns=n, even=.75, calm=.3, crisp=1.1, wide=.35, red=.85, marks=[part(880, 543, 95, 50), part(1090, 498, 95, 50), part(1000, 798, 120, 55)],
  curve=[(0, 1.25), (.06, 1.2), (.15, 1.02), (.28, .8), (.42, .6), (.56, .44), (.7, .33), (.82, .24), (.92, .1), (1, .04)]), face.resize((800, 800), Image.LANCZOS))
weight = np.array([SIGNS.index(c) for c in re.search("data: '([^']+)'", data)[1]]).reshape(n, n) / 50

lot, by, s = np.random.default_rng(9), {}, 512 // n
for j in range(n):
    for i in range(n):
        if weight[j, i] < .05: continue
        a, b, turn = i * s, j * s, lot.integers(4)
        by.setdefault(max(1, round(s * .72 * weight[j, i])), []).append((f'M{a} {b + s // 2}h{s}', f'M{a + s // 2} {b}v{s}', f'M{a + 2} {b + 2}l12 12', f'M{a + 2} {b + 14}l12-12')[turn])
paths = ''.join(f'<path stroke-width="{w}" style="--w:{min(17, max(1, round((w / 11.5) ** 1.5 * 18)))}px" d="{"".join(d)}"/>' for w, d in sorted(by.items()))
open('static/icon.svg', 'w').write(f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512"><style>@media(max-width:24px){{g path{{stroke-width:var(--w)}}}}</style><path fill="#f3f3f1" d="M0 0h512v512H0z"/><g stroke="#111214">{paths}</g></svg>')
