#!/usr/bin/env python3
"""Draws the artwork of the music player widget (needs Pillow + numpy):
  meow_vinyl.png            the record (grooves, sheen, purple rim); the album cover is placed on top of it at run time
  meow_tonearm_play.png     tonearm resting on the record      meow_tonearm_rest.png   tonearm lifted away
  meow_bars_0..5.png        the four equalizer bars (frames of the looping animation)  meow_bars_idle.png  still bars
Usage: python3 tools/make_music_player.py   -> plugins/widgets/res/drawable-nodpi/ (+ a preview sheet in card-out/)"""
import os, math
import numpy as np
from PIL import Image, ImageDraw, ImageFilter

OUT = os.path.join(os.path.dirname(__file__), '..', 'plugins', 'widgets', 'res', 'drawable-nodpi')
S = 400; SS = 2                       # final size and supersampling
VIOLET = (124, 77, 255); PINK = (208, 112, 242)

def vinyl():
    n = S * SS; c = n / 2
    y, x = np.mgrid[0:n, 0:n].astype(np.float32); r = np.hypot(x - c, y - c) / SS; th = np.arctan2(y - c, x - c)
    R = 188.0
    base = np.zeros((n, n, 4), np.float32)
    disc = np.clip(R + 0.8 - r, 0, 1)                                                  # anti-aliased disc mask
    shade = 0.050 + 0.030 * (1 - r / R)                                                 # near-black, a little lighter inside
    groove = 0.5 + 0.5 * np.sin(r * 2.4)                                                # fine concentric grooves
    band = np.clip((r - 120) / 12, 0, 1) * np.clip((R - 6 - r) / 10, 0, 1)             # grooves only on the playing surface
    sheen = np.maximum(0, np.cos(2 * (th - math.radians(-35)))) ** 6                    # two soft light fans like a real record
    lum = shade + band * (0.040 * groove + 0.200 * sheen * (0.35 + 0.65 * groove))
    for i, ch in enumerate((0.78, 0.62, 1.0)): base[..., i] = np.clip(lum * ch, 0, 1)   # slightly violet black
    base[..., 3] = disc
    img = Image.fromarray((base * 255).astype(np.uint8), 'RGBA')
    d = ImageDraw.Draw(img)
    # purple rim light + inner label ring
    d.ellipse([c - R * SS, c - R * SS, c + R * SS, c + R * SS], outline=VIOLET + (255,), width=3 * SS)
    d.ellipse([c - (R - 7) * SS, c - (R - 7) * SS, c + (R - 7) * SS, c + (R - 7) * SS], outline=(90, 60, 190, 120), width=SS)
    # label under the cover (visible when there is no cover): violet disc with a hole
    lab = Image.new('RGBA', (n, n), (0, 0, 0, 0)); ld = ImageDraw.Draw(lab)
    for k in range(60, 0, -1):
        t = k / 60; col = (int(60 + 120 * (1 - t)), int(30 + 60 * (1 - t)), int(150 + 100 * (1 - t)), 255)
        ld.ellipse([c - 112 * SS * t, c - 112 * SS * t, c + 112 * SS * t, c + 112 * SS * t], fill=col)
    ld.ellipse([c - 112 * SS, c - 112 * SS, c + 112 * SS, c + 112 * SS], outline=(235, 200, 255, 200), width=2 * SS)
    ld.ellipse([c - 9 * SS, c - 9 * SS, c + 9 * SS, c + 9 * SS], fill=(14, 10, 30, 255))
    img = Image.alpha_composite(img, lab)
    glow = Image.new('RGBA', (n, n), (0, 0, 0, 0)); gd = ImageDraw.Draw(glow)
    gd.ellipse([c - (R + 3) * SS, c - (R + 3) * SS, c + (R + 3) * SS, c + (R + 3) * SS], outline=VIOLET + (150,), width=9 * SS)
    glow = glow.filter(ImageFilter.GaussianBlur(7 * SS))
    img = Image.alpha_composite(glow, img)
    return img.resize((S, S), Image.LANCZOS)

def arm(playing):
    n = S * SS; img = Image.new('RGBA', (n, n), (0, 0, 0, 0)); d = ImageDraw.Draw(img)
    px, py = 350 * SS, 52 * SS                                                          # pivot, top right
    pts = ([(px, py), (366 * SS, 120 * SS), (356 * SS, 190 * SS), (322 * SS, 232 * SS)] if playing
           else [(px, py), (374 * SS, 118 * SS), (382 * SS, 178 * SS), (376 * SS, 218 * SS)])
    def smooth(p):
        out = []
        for t in np.linspace(0, 1, 60):                                                   # cubic bezier through the 4 points
            a = [(1 - t) ** 3, 3 * t * (1 - t) ** 2, 3 * t ** 2 * (1 - t), t ** 3]
            out.append((sum(a[i] * p[i][0] for i in range(4)), sum(a[i] * p[i][1] for i in range(4))))
        return out
    path = smooth(pts)
    d.line(path, fill=(30, 28, 44, 255), width=11 * SS, joint='curve')                    # dark core
    d.line(path, fill=(150, 150, 172, 255), width=7 * SS, joint='curve')                  # steel
    d.line(path, fill=(235, 235, 250, 255), width=2 * SS, joint='curve')                  # highlight
    ex, ey = path[-1]; px2, py2 = path[-6]
    ang = math.atan2(ey - py2, ex - px2)
    hx, hy = ex + 10 * SS * math.cos(ang), ey + 10 * SS * math.sin(ang)                   # headshell
    d.polygon([(hx + 12 * SS * math.cos(ang + 1.9), hy + 12 * SS * math.sin(ang + 1.9)), (hx + 12 * SS * math.cos(ang - 1.9), hy + 12 * SS * math.sin(ang - 1.9)),
               (hx + 22 * SS * math.cos(ang - 0.3), hy + 22 * SS * math.sin(ang - 0.3)), (hx + 22 * SS * math.cos(ang + 0.3), hy + 22 * SS * math.sin(ang + 0.3))], fill=(40, 36, 64, 255), outline=VIOLET + (255,))
    for rr, col in ((27, (22, 20, 34, 255)), (21, (70, 66, 92, 255)), (14, (150, 150, 175, 255)), (7, (34, 32, 48, 255))):    # pivot cap
        d.ellipse([px - rr * SS, py - rr * SS, px + rr * SS, py + rr * SS], fill=col)
    return img.resize((S, S), Image.LANCZOS)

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
    vinyl().save(os.path.join(OUT, 'meow_vinyl.png'))
    arm(True).save(os.path.join(OUT, 'meow_tonearm_play.png')); arm(False).save(os.path.join(OUT, 'meow_tonearm_rest.png'))
    frames = [(0.40, 0.62, 0.95, 0.55), (0.70, 0.45, 0.70, 0.90), (0.95, 0.75, 0.40, 0.65), (0.55, 0.95, 0.60, 0.40), (0.35, 0.60, 0.90, 0.80), (0.80, 0.50, 0.55, 0.95)]
    for i, f in enumerate(frames): bars(f).save(os.path.join(OUT, 'meow_bars_%d.png' % i))
    bars((0.45, 0.68, 1.0, 0.72)).save(os.path.join(OUT, 'meow_bars_idle.png'))
    print('written to', os.path.abspath(OUT))
