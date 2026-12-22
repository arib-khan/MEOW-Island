#!/usr/bin/env python3
"""Draws the equalizer artwork of the music player widget (needs Pillow + numpy). The record and tonearm of the first design are gone: the album cover is shown large and square now (see docs/MUSIC_WIDGET.md); the picker preview comes from tools/make_music_preview.py.
  meow_bars_0..5.png        the four equalizer bars (frames of the looping animation)  meow_bars_idle.png  still bars
Usage: python3 tools/make_music_player.py   -> plugins/widgets/res/drawable-nodpi/ (+ a preview sheet in card-out/)"""
import os, math
import numpy as np
from PIL import Image, ImageDraw, ImageFilter

OUT = os.path.join(os.path.dirname(__file__), '..', 'plugins', 'widgets', 'res', 'drawable-nodpi')
S = 400; SS = 2                       # final size and supersampling
VIOLET = (124, 77, 255); PINK = (208, 112, 242)

def bars(heights, w=120, h=100):
    n = 4; bw = 17; gap = 10; total = n * bw + (n - 1) * gap; x0 = (w - total) // 2
    img = Image.new('RGBA', (w * SS, h * SS), (0, 0, 0, 0)); d = ImageDraw.Draw(img)
    for i, f in enumerate(heights):
        bh = max(bw, int((h - 8) * f)); x = (x0 + i * (bw + gap)) * SS; y1 = (h - 4) * SS; y0 = y1 - bh * SS
        for yy in range(y0, y1):                                                           # vertical gradient pink -> violet
            t = (yy - y0) / max(1, y1 - y0); col = tuple(int(PINK[k] * (1 - t) + VIOLET[k] * t) for k in range(3))
            d.line([(x, yy), (x + bw * SS, yy)], fill=col + (255,))
        mask = Image.new('L', img.size, 0); md = ImageDraw.Draw(mask); md.rounded_rectangle([x, y0, x + bw * SS, y1], radius=bw * SS // 2, fill=255)
        img = Image.composite(img, Image.new('RGBA', img.size, (0, 0, 0, 0)), mask) if False else img
    # round the caps: redraw each bar through a rounded mask
    final = Image.new('RGBA', img.size, (0, 0, 0, 0))
    for i, f in enumerate(heights):
        bh = max(bw, int((h - 8) * f)); x = (x0 + i * (bw + gap)) * SS; y1 = (h - 4) * SS; y0 = y1 - bh * SS
        bar = Image.new('RGBA', img.size, (0, 0, 0, 0)); bd = ImageDraw.Draw(bar)
        for yy in range(y0, y1):
            t = (yy - y0) / max(1, y1 - y0); col = tuple(int(PINK[k] * (1 - t) + VIOLET[k] * t) for k in range(3)); bd.line([(x, yy), (x + bw * SS, yy)], fill=col + (255,))
        mask = Image.new('L', img.size, 0); ImageDraw.Draw(mask).rounded_rectangle([x, y0, x + bw * SS, y1], radius=bw * SS // 2, fill=255)
        final = Image.alpha_composite(final, Image.composite(bar, Image.new('RGBA', img.size, (0, 0, 0, 0)), mask))
    return final.resize((w, h), Image.LANCZOS)

if __name__ == '__main__':
    os.makedirs(OUT, exist_ok=True)
    frames = [(0.40, 0.62, 0.95, 0.55), (0.70, 0.45, 0.70, 0.90), (0.95, 0.75, 0.40, 0.65), (0.55, 0.95, 0.60, 0.40), (0.35, 0.60, 0.90, 0.80), (0.80, 0.50, 0.55, 0.95)]
    for i, f in enumerate(frames): bars(f).save(os.path.join(OUT, 'meow_bars_%d.png' % i))
    bars((0.45, 0.68, 1.0, 0.72)).save(os.path.join(OUT, 'meow_bars_idle.png'))
    print('written to', os.path.abspath(OUT))
