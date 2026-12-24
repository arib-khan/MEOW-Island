"""Draws plugins/widgets/res/drawable-nodpi/meow_preview_music.png, the picture the launcher's widget picker shows for the Meow Music Player.
It mirrors layout/meow_widget_music_play.xml (title / artist / lyrics on the left, the vinyl record with a large cover and the tonearm on the right, bar and controls below, no border) using
placeholder shapes instead of real text, so no song titles or lyrics are used. Usage: python3 tools/make_music_preview.py   (needs Pillow)"""
import os
from PIL import Image, ImageDraw, ImageFilter, ImageFont

OUT = os.path.join(os.path.dirname(__file__), '..', 'plugins', 'widgets', 'res', 'drawable-nodpi', 'meow_preview_music.png')
W, H, SS = 1672, 941, 2                      # final size and supersampling factor
DP = 4.8 * SS                                # pixels per dp (a 312 dp wide card fills about 90 % of the width)
CARD_W, CARD_H = 312, 172                    # dp

def dp(v): return int(round(v * DP))
def lerp(a, b, t): return tuple(int(a[i] + (b[i] - a[i]) * t) for i in range(3))

def vgrad(size, top, bottom):
    g = Image.new('RGB', (1, size[1]))
    for y in range(size[1]): g.putpixel((0, y), lerp(top, bottom, y / max(1, size[1] - 1)))
    return g.resize(size)

def hgrad(size, left, right):
    g = Image.new('RGB', (size[0], 1))
    for x in range(size[0]): g.putpixel((x, 0), lerp(left, right, x / max(1, size[0] - 1)))
    return g.resize(size)

def rr_mask(size, r):
    m = Image.new('L', size, 0); ImageDraw.Draw(m).rounded_rectangle((0, 0, size[0] - 1, size[1] - 1), r, fill=255); return m

def main():
    img = vgrad((W * SS, H * SS), (58, 42, 108), (30, 22, 60))          # a dark, slightly violet "wallpaper"
    cx, cy = (W * SS - dp(CARD_W)) // 2, (H * SS - dp(CARD_H)) // 2
    card_size = (dp(CARD_W), dp(CARD_H))
    # soft shadow, then the card: dark gradient, no border
    sh = Image.new('L', img.size, 0); ImageDraw.Draw(sh).rounded_rectangle((cx, cy + dp(5), cx + card_size[0], cy + card_size[1] + dp(5)), dp(28), fill=150)
    img.paste((0, 0, 0), (0, 0), sh.filter(ImageFilter.GaussianBlur(dp(8))))
    card = vgrad(card_size, (27, 23, 49), (14, 12, 26))
    img.paste(card, (cx, cy), rr_mask(card_size, dp(28)))
    d = ImageDraw.Draw(img)
    X = lambda v: cx + dp(v); Y = lambda v: cy + dp(v)

    # the vinyl record with the album cover (72 % of the record) and the tonearm, as large as the row allows (here 100 dp), on the right
    rec = 100
    res = os.path.join(os.path.dirname(OUT))
    vinyl = Image.open(os.path.join(res, 'meow_vinyl.png')).convert('RGBA').resize((dp(rec), dp(rec)), Image.LANCZOS)
    d_art = int(dp(rec) * 0.72)
    cover = hgrad((d_art, d_art), (255, 138, 91), (123, 47, 247))
    cd = ImageDraw.Draw(cover)
    cd.ellipse((d_art * 0.2, d_art * 0.2, d_art * 0.8, d_art * 0.8), outline=(255, 255, 255), width=dp(2.5))
    cd.ellipse((d_art * 0.4, d_art * 0.4, d_art * 0.6, d_art * 0.6), fill=(255, 255, 255))
    cm = Image.new('L', cover.size, 0); ImageDraw.Draw(cm).ellipse((0, 0, d_art - 1, d_art - 1), fill=255)
    vinyl.paste(cover, ((dp(rec) - d_art) // 2, (dp(rec) - d_art) // 2), cm)
    arm = Image.open(os.path.join(res, 'meow_tonearm_play.png')).convert('RGBA').resize((dp(rec), dp(rec)), Image.LANCZOS)
    vinyl.alpha_composite(arm)
    img.paste(vinyl, (X(312 - 14 - rec), Y(12)), vinyl)

    # text column on the left (skeleton bars)
    tx = 14
    def bar(x, y, w, h, fill): d.rounded_rectangle((X(x), Y(y), X(x + w), Y(y + h)), dp(h) // 2, fill=fill)
    bar(tx, 18, 104, 14, (255, 255, 255))                      # title
    bar(tx, 38, 70, 9, (169, 155, 245))                        # artist
    bar(tx, 56, 120, 7, (59, 53, 92))                          # previous lyric
    bar(tx, 69, 150, 11, (255, 255, 255)); bar(tx, 69, 60, 11, (197, 139, 255))   # current line, the sung part in violet
    bar(tx, 86, 104, 7, (59, 53, 92))                          # next lyric
    for i, hgt in enumerate((9, 16, 22, 13)):                  # equalizer, right of the title
        x = 14 + 110 + 6 + i * 6; bar(x, 18 + (22 - hgt) // 2, 3.5, hgt, lerp((124, 77, 255), (208, 112, 242), i / 3))

    # progress bar: neutral track, violet fill, plain white thumb
    by, bh, bx0, bx1 = 124, 4, 14, 312 - 14
    d.rounded_rectangle((X(bx0), Y(by), X(bx1), Y(by + bh)), dp(bh) // 2, fill=(58, 56, 82))
    tx_thumb = bx0 + 6 + (bx1 - bx0 - 12) * 0.35
    fill = hgrad((X(tx_thumb) - X(bx0), dp(bh)), (124, 77, 255), (208, 112, 242))
    img.paste(fill, (X(bx0), Y(by)), rr_mask(fill.size, dp(bh) // 2))
    d.ellipse((X(tx_thumb - 6), Y(by + bh / 2 - 6), X(tx_thumb + 6), Y(by + bh / 2 + 6)), fill=(255, 255, 255))

    # times
    font = None
    for f in ('/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf', '/usr/share/fonts/dejavu/DejaVuSans.ttf'):
        if os.path.exists(f): font = ImageFont.truetype(f, dp(11)); break
    if font:
        d.text((X(14), Y(150)), '1:41', fill=(163, 155, 216), font=font, anchor='lm')
        d.text((X(312 - 14), Y(150)), '4:53', fill=(163, 155, 216), font=font, anchor='rm')
    # controls: previous / next without outlines, filled violet play button
    mid, y0 = 156, 150
    def tri(x, y, s, right=True):
        pts = [(x - s / 2, y - s), (x - s / 2, y + s), (x + s, y)] if right else [(x + s / 2, y - s), (x + s / 2, y + s), (x - s, y)]
        d.polygon([(X(a), Y(b)) for a, b in pts], fill=(255, 255, 255))
    px = mid
    for (x, right) in ((mid - 36, False), (mid + 36, True)):
        tri(x, y0, 5.5, right)
        bx = x - 6 if not right else x + 6.5
        d.rectangle((X(bx - 1), Y(y0 - 5.5), X(bx + 1), Y(y0 + 5.5)), fill=(255, 255, 255))
    pb = hgrad((dp(40), dp(40)), (162, 92, 255), (111, 63, 234))
    m = Image.new('L', pb.size, 0); ImageDraw.Draw(m).ellipse((0, 0, pb.size[0] - 1, pb.size[1] - 1), fill=255)
    img.paste(pb, (X(px - 20), Y(y0 - 20)), m)
    d.rectangle((X(px - 5.5), Y(y0 - 6), X(px - 2), Y(y0 + 6)), fill=(255, 255, 255))
    d.rectangle((X(px + 2), Y(y0 - 6), X(px + 5.5), Y(y0 + 6)), fill=(255, 255, 255))

    img.resize((W, H), Image.LANCZOS).save(OUT, optimize=True)
    print('wrote', os.path.normpath(OUT))

if __name__ == '__main__': main()
