"""Turns a cut-out photograph into the strokes of the portrait: python3 src/portrait.py (needs numpy, opencv-python-headless, Pillow).

Reads static/portrait-cut.webp (the person on a transparent ground) and writes src/portrait.js: one character for each
stroke, sixteen tones and four steps of outline. The strokes' directions are drawn by lot in the browser; only their weight comes from here.
"""
import cv2, numpy as np
from PIL import Image

COLUMNS, BOX = 124, (52, 16, 864, 872)  # how many strokes across, and the part of the picture used
DARK, LIGHT, SHARP, LOCAL, GAMMA = .12, .78, 1.35, .14, .95  # tones below DARK are full strokes, above LIGHT the thinnest; then clarity
SIGNS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_'

picture = np.asarray(Image.open('static/portrait-cut.webp').convert('RGBA')).astype(np.float32) / 255
x0, y0, x1, y1 = BOX
grey, inside = picture[y0:y1, x0:x1, 0], picture[y0:y1, x0:x1, 3]
linear = np.where(grey <= .04045, grey / 12.92, ((grey + .055) / 1.055) ** 2.4)
light = np.clip(116 * np.cbrt(np.maximum(linear, 1e-5)) - 16, 0, 100).astype(np.float32) / 100
local = cv2.createCLAHE(2., (4, 4)).apply((light * 255).astype(np.uint8)).astype(np.float32) / 255
light = (1 - LOCAL) * light + LOCAL * local

height, width = light.shape
rows, cell = round(COLUMNS * height / width), width / COLUMNS
light = np.clip(light + SHARP * (cv2.GaussianBlur(light, (0, 0), cell * .3) - cv2.GaussianBlur(light, (0, 0), cell * 1.7)), 0, 1)
shrink = lambda im: cv2.resize(im, (COLUMNS, rows), interpolation=cv2.INTER_AREA)
outline = shrink(inside)
tone = np.clip((shrink(light * inside) / np.maximum(outline, 1e-3) - DARK) / (LIGHT - DARK), 0, 1) ** GAMMA

steps, tones = np.round(outline * 3).astype(int), np.round(tone * 15).astype(int)
tones[steps == 0] = 0
data = ''.join(SIGNS[(s << 4) | t] for s, t in zip(steps.ravel(), tones.ravel()))
open('src/portrait.js', 'w').write(f"// The portrait as {COLUMNS} by {rows} strokes, made from static/portrait-cut.webp by src/portrait.py: how bright, and how far inside the outline.\nexport const COLS = {COLUMNS}, ROWS = {rows};\nexport const DATA = '{data}';\n")
print(f'{COLUMNS} by {rows}, {int((steps > 0).sum())} strokes')
