"""Monster Clinic: full-screen backgrounds, 640x360 each.

    python tools/gen_backgrounds.py [out_dir]

Layout follows docs/concept/page1-3.png (storyboard coordinates / 4).
Dynamic things (fog layer on the map, pins, text panels) are NOT baked in.
"""
import random
import sys
from pathlib import Path

from pixlib import C, Canvas, ROOT, mix, rgb, shade

W, H = 640, 360
OUT = Path(sys.argv[1]) if len(sys.argv) > 1 else ROOT / "public" / "assets"


# ====================================================================== helpers
def starfield(cv, x, y, w, h, n, seed):
    r = random.Random(seed)
    for _ in range(n):
        sx, sy = x + r.randrange(w), y + r.randrange(h)
        cv.px(sx, sy, "cream" if r.random() < 0.5 else "mist")
        if r.random() < 0.12:
            cv.px(sx + 1, sy, "mist")
            cv.px(sx, sy + 1, "mist")


def moon(cv, cx, cy, r, sky):
    cv.glow(cx, cy, r + 10, "yellow", 0.12)
    cv.circle(cx, cy, r, "#fff0b8")
    cv.circle(cx + r // 3 + 1, cy - r // 4, r - 1, sky)  # crescent cut
    cv.circle(cx, cy, r, "#fff0b8") if False else None
    cv.ring(cx, cy, r, "#e8d28c")
    cv.circle(cx + r // 3 + 1, cy - r // 4, r - 1, sky)


def fog_band(cv, x, y, w, h, a=0.28, seed=1, c="mist"):
    """Stepped fog: stacked translucent strips with ragged ends."""
    r = random.Random(seed)
    rows = max(2, h // 4)
    rh = h / rows
    for i in range(rows):
        inset_l = r.randrange(0, max(1, w // 6))
        inset_r = r.randrange(0, max(1, w // 6))
        cv.overlay_rect(x + inset_l, int(y + i * rh), max(4, w - inset_l - inset_r), int(rh) + 1, c, a * (0.6 + 0.4 * (i / rows)))


def house(cv, x, y, roof="roof", body="night3", lit=True, w=20, h=14):
    """Small town house. (x, y) is the top-left of the roof."""
    rh = 7
    cv.rect(x - 2, y + rh - 1, w + 4, 1, "ink")
    # roof (trapezoid)
    for i in range(rh):
        cv.rect(x - 2 + i // 2 - 0, y + i, w + 4 - (i // 2) * 2 + 0, 1, roof if i % 3 else shade(roof, -0.25))
    cv.rect(x - 2, y, w + 4, 1, shade(roof, 0.25))
    cv.rect(x - 2, y + rh - 1, w + 4, 1, shade(roof, -0.4))
    # body
    cv.rect(x, y + rh, w, h, "ink")
    cv.rect(x + 1, y + rh, w - 2, h - 1, body)
    cv.rect(x + 1, y + rh, w - 2, 1, shade(body, -0.3))
    cv.rect(x + 1, y + rh + h - 3, w - 2, 2, shade(body, -0.25))
    # door and window
    cv.rect(x + 3, y + rh + 5, 5, h - 6, "wood3")
    cv.rect(x + 3, y + rh + 5, 5, 1, "wood")
    cv.px(x + 6, y + rh + 8, "yellow")
    wc = "yellow" if lit else "night1"
    cv.rect(x + 11, y + rh + 3, 6, 5, "ink")
    cv.rect(x + 12, y + rh + 4, 4, 3, wc)
    if lit:
        cv.px(x + 12, y + rh + 4, "cream")
    cv.rect(x + 13, y + rh + 4, 1, 3, shade(wc, -0.4))


def tombstone(cv, x, y, w=8, h=12, c="stone"):
    cv.rect(x + 1, y, w - 2, 1, "ink")
    cv.rect(x, y + 1, w, h - 1, "ink")
    cv.rect(x + 2, y + 1, w - 4, 1, c)
    cv.rect(x + 1, y + 2, w - 2, h - 3, c)
    cv.rect(x + 1, y + 2, 1, h - 3, shade(c, 0.25))
    cv.rect(x + w - 2, y + 2, 1, h - 3, shade(c, -0.25))
    cv.rect(x + w // 2 - 1, y + 4, 2, 1, shade(c, -0.4))
    cv.rect(x + w // 2 - 1, y + 3, 1, 3, shade(c, -0.4)) if w >= 8 else None


def label(cv, x, y, s):
    from PIL import ImageFont
    from pixlib import FONT_DIR
    f = ImageFont.truetype(str(FONT_DIR / "Silkscreen-Regular.ttf"), 8)
    tw = int(f.getlength(s)) + 5
    cv.rect(x, y, tw, 12, "ink")
    cv.text(x + 3, y + 2, s, 8, "cream")


# ====================================================================== clinic (page1)
def bg_clinic():
    cv = Canvas(W, H)
    # wall with panel seams
    cv.rect(0, 24, W, 214, "wall")
    cv.noise(0, 24, W, 214, "wall2", 0.02, 3)
    for x in (59, 120, 179, 240, 299, 359, 419, 479, 539, 599):
        cv.rect(x, 24, 1, 166, "wall3")
        cv.rect(x + 1, 24, 1, 166, "wall2")
    # crown band
    cv.rect(0, 24, W, 5, "wall3")
    cv.rect(0, 29, W, 1, "night2")
    # wainscot
    cv.rect(0, 190, W, 48, "wall3")
    cv.rect(0, 190, W, 2, "night3")
    cv.rect(0, 192, W, 1, "night2")
    for x in range(0, W, 40):
        cv.rect(x, 196, 1, 40, "wall")
        cv.rect(x + 1, 196, 1, 40, "night1")
        cv.rect(x + 8, 200, 24, 32, "wall3")
        cv.box(x + 8, 200, 24, 32, "wall", 1)
    # ledge / counter top
    cv.rect(0, 236, W, 11, "night3")
    cv.rect(0, 236, W, 1, "#7a6ca8")
    cv.rect(0, 237, W, 1, "lilac")
    cv.rect(0, 245, W, 2, "night2")
    # floor: checkerboard, darker toward the bottom
    for ty in range((H - 247) // 16 + 1):
        for tx in range(W // 16):
            cv.rect(tx * 16, 247 + ty * 16, 16, 16, "floor1" if (tx + ty) % 2 == 0 else "floor2")
    cv.rect(0, 247, W, 1, "ink")
    for i, a in enumerate((0.0, 0.08, 0.16, 0.24)):
        cv.overlay_rect(0, 247 + i * 28, W, 28, "ink", a)

    # ---- window with moon (32,48) 116x108
    wx, wy, ww, wh = 32, 48, 116, 108
    cv.rect(wx - 2, wy - 2, ww + 4, wh + 4, "ink")
    cv.rect(wx, wy, ww, wh, "night3")
    cv.rect(wx, wy, ww, 1, "#7a6ca8")
    cv.rect(wx, wy, 1, wh, "#6a5d97")
    panes = [(wx + 8, wy + 8, 48, 46), (wx + 60, wy + 8, 48, 46), (wx + 8, wy + 58, 48, 42), (wx + 60, wy + 58, 48, 42)]
    sky = Canvas(ww - 16, wh - 16)
    # night sky + hills + fog drawn once, then cut into panes
    sky.grad_dither(0, 0, ww - 16, wh - 16, "#101a38", "#2a2f5c", 7)
    starfield(sky, 0, 0, ww - 16, 60, 26, 5)
    cx, cy = 76, 18
    sky.glow(cx, cy, 20, "yellow", 0.10)
    sky.crescent(cx, cy, 11, "#fff0b8", (5, -3), 10)
    sky.px(cx - 6, cy + 4, "#e8d28c"), sky.px(cx - 7, cy + 2, "#e8d28c")
    # far hills + a tiny castle silhouette
    hills = [(0, 62, "#1b2147"), (0, 66, "#161c3d")]
    for hx0, hy0, hc in hills:
        for x in range(ww - 16):
            yy = hy0 + int(3 * ((x * 0.07) % 3.14 > 1.2) + 2 * ((x * 0.13) % 2 > 1))
            sky.rect(x, yy, 1, (wh - 16) - yy, hc)
    sky.rect(60, 54, 12, 12, "#161c3d")
    sky.rect(60, 51, 3, 3, "#161c3d"), sky.rect(69, 51, 3, 3, "#161c3d"), sky.rect(64, 50, 4, 4, "#161c3d")
    sky.px(65, 58, "yellow"), sky.px(67, 58, "yellow")
    fog_band(sky, 0, 64, ww - 16, 30, 0.45, 9, "#8a86b8")
    sky.overlay_rect(0, 72, ww - 16, 24, "#9893c4", 0.35)
    cv.paste(sky, wx + 8, wy + 8)
    # mullions
    cv.rect(wx + 8 + 48, wy + 8, 4, wh - 16, "night3")
    cv.rect(wx + 8, wy + 8 + 46, ww - 16, 4, "night3")
    cv.rect(wx + 8 + 48, wy + 8, 1, wh - 16, "#7a6ca8")
    cv.rect(wx + 8, wy + 8 + 46, ww - 16, 1, "#7a6ca8")
    for (px_, py_, pw, ph) in panes:
        cv.box(px_ - 1, py_ - 1, pw + 2, ph + 2, "ink", 1)
    cv.rect(wx - 4, wy + wh, ww + 8, 4, "night3")
    cv.rect(wx - 4, wy + wh, ww + 8, 1, "lilac")
    cv.rect(wx - 4, wy + wh + 3, ww + 8, 1, "ink")
    # curtains
    for side in (0, 1):
        cx0 = wx - 10 if side == 0 else wx + ww - 2
        cv.rect(cx0, wy - 6, 12, wh + 8, "red3")
        for k in range(0, 12, 3):
            cv.rect(cx0 + k, wy - 6, 1, wh + 8, "red2" if k % 6 == 0 else "#521630")
        cv.rect(cx0, wy - 6, 12, 2, "ink")
    cv.rect(wx - 12, wy - 8, ww + 24, 3, "wood2")
    cv.rect(wx - 12, wy - 8, ww + 24, 1, "#c08a54")

    # ---- hanging lamp (192, 26..58)
    cv.rect(191, 26, 2, 20, "ink")
    cv.rect(188, 44, 8, 3, "ink")
    cv.poly([(176, 58), (181, 47), (203, 47), (208, 58)], "ink")
    cv.poly([(178, 57), (182, 48), (202, 48), (206, 57)], "red2")
    cv.rect(181, 48, 22, 1, "#d0586f")
    cv.rect(180, 50, 2, 6, "red")
    cv.rect(176, 57, 33, 2, "ink")
    cv.rect(179, 59, 27, 1, "yellow")
    cv.overlay_rect(180, 60, 25, 3, "yellow", 0.5)
    cv.glow(192, 62, 56, "yellow", 0.10, 40)

    # ---- patient halo (192, 155, r 80)
    cv.overlay_ell(192, 155, 80, 80, "lilac", 0.10)
    cv.overlay_ell(192, 155, 60, 60, "lilac", 0.10)

    # ---- wall poster: skeleton chart
    px0, py0 = 252, 56
    cv.rect(px0, py0, 46, 62, "ink")
    cv.rect(px0 + 2, py0 + 2, 42, 58, "paper")
    cv.rect(px0 + 2, py0 + 2, 42, 1, "cream")
    cv.rect(px0 + 5, py0 + 5, 36, 38, "#0d1b2a")
    cv.circle(px0 + 23, py0 + 14, 6, "#bfe3ff")
    cv.rect(px0 + 20, py0 + 16, 2, 2, "#0d1b2a"), cv.rect(px0 + 25, py0 + 16, 2, 2, "#0d1b2a")
    cv.rect(px0 + 22, py0 + 20, 2, 18, "#bfe3ff")
    for k in range(4):
        cv.rect(px0 + 14, py0 + 24 + k * 4, 18, 1, "#bfe3ff")
    cv.rect(px0 + 9, py0 + 22, 6, 1, "#bfe3ff"), cv.rect(px0 + 31, py0 + 22, 6, 1, "#bfe3ff")
    cv.rect(px0 + 6, py0 + 47, 34, 1, "paper3")
    cv.rect(px0 + 6, py0 + 51, 24, 1, "paper3")
    cv.rect(px0 + 6, py0 + 55, 28, 1, "paper3")
    cv.px(px0 + 1, py0 + 1, "red"), cv.px(px0 + 44, py0 + 1, "red")

    # ---- fog on the ledge and floor
    fog_band(cv, 0, 222, 130, 30, 0.34, 21)
    fog_band(cv, 150, 216, 130, 18, 0.26, 22)
    fog_band(cv, 380, 226, 200, 14, 0.18, 23)
    # top bar base
    cv.rect(0, 0, W, 24, "ink")
    cv.rect(0, 24, W, 1, "night2")
    return cv


# ====================================================================== desk (examine surface)
def bg_desk():
    cv = Canvas(W, H, "wood3")
    # planks
    for i, y in enumerate(range(0, H, 30)):
        cv.rect(0, y, W, 29, "wood" if i % 2 == 0 else "#5d4128")
        cv.rect(0, y + 29, W, 1, "ink")
        rr = random.Random(100 + i)
        for _ in range(26):
            gx, gy = rr.randrange(W), y + rr.randrange(2, 27)
            cv.rect(gx, gy, rr.randrange(8, 40), 1, "wood2" if rr.random() < 0.5 else "wood3")
        # nail heads
        for nx in (6, W - 8):
            cv.px(nx, y + 14, "wood3"), cv.px(nx + 1, y + 14, "wood2")
    cv.rect(0, 0, W, 24, "ink")
    cv.rect(0, 24, W, 1, "night2")
    # blotter
    cv.rect(46, 52, 548, 262, "ink")
    cv.rect(48, 54, 544, 258, "night1")
    cv.rect(52, 58, 536, 250, "wall")
    cv.box(55, 61, 530, 244, "night2", 1)
    cv.noise(52, 58, 536, 250, "wall2", 0.02, 7)
    # lamp pool
    cv.glow(190, 150, 250, "yellow", 0.20, 170)
    return cv


# ====================================================================== evidence board (page2)
def bg_board():
    cv = Canvas(W, H, "#4b3021")
    cv.noise(0, 0, W, H, "#44291c", 0.03, 11)
    # outer frame
    fx, fy, fw, fh = 10, 34, 620, 316
    cv.rect(fx, fy, fw, fh, "ink")
    cv.rect(fx + 1, fy + 1, fw - 2, fh - 2, "wood3")
    cv.rect(fx + 3, fy + 3, fw - 6, fh - 6, "wood")
    cv.rect(fx + 3, fy + 3, fw - 6, 1, "wood2")
    cv.rect(fx + 3, fy + 3, 1, fh - 6, "wood2")
    cv.rect(fx + 3, fy + fh - 4, fw - 6, 1, "wood3")
    cv.rect(fx + 7, fy + 7, fw - 14, fh - 14, "ink")
    # cork
    cx, cy, cw, ch = fx + 8, fy + 8, fw - 16, fh - 16
    cv.rect(cx, cy, cw, ch, "cork")
    r = random.Random(4)
    for _ in range(int(cw * ch * 0.05)):
        x, y = cx + r.randrange(cw), cy + r.randrange(ch)
        cv.px(x, y, "#a06c3a" if r.random() < 0.6 else "#bd8650")
    for y in range(cy + 4, cy + ch, 10):
        for x in range(cx + 5, cx + cw, 10):
            cv.px(x, y, "#8d5d30")
    # inner shadow
    cv.rect(cx, cy, cw, 2, "#8d5d30")
    cv.rect(cx, cy, 2, ch, "#8d5d30")
    # top bar
    cv.rect(0, 0, W, 34, "#4b3021")
    return cv


# ====================================================================== town map (page3)
def map_river(cv, x0, y0):
    """River as vertical bands with a wobble. Coordinates are map-local."""
    path = [(232, 0), (232, 56), (218, 70), (218, 120), (206, 134), (206, 170), (214, 180), (214, 316)]
    w = 22
    for i in range(len(path) - 1):
        (ax, ay), (bx, by) = path[i], path[i + 1]
        for y in range(ay, by + 1):
            t = (y - ay) / max(1, by - ay)
            x = round(ax + (bx - ax) * min(1, t * 3)) if bx != ax else ax
            cv.rect(x0 + x - w // 2 - 1, y0 + y, w + 2, 1, "#1f5f8a")
            cv.rect(x0 + x - w // 2, y0 + y, w, 1, "blue2")
            cv.rect(x0 + x - w // 2 + 2, y0 + y, 3, 1, "#4a9fcb") if y % 7 < 3 else None
    r = random.Random(8)
    for _ in range(26):
        y = r.randrange(0, 314)
        # ripple near the nearest path x
        for i in range(len(path) - 1):
            if path[i][1] <= y <= path[i + 1][1]:
                x = path[i + 1][0] if y > (path[i][1] + path[i + 1][1]) // 2 else path[i][0]
                cv.rect(x0 + x + r.randrange(-6, 4), y0 + y, 4, 1, "blue")
                break


def castle(cv, x, y):
    stone, st2, st3 = "#6a5a96", "#574a7d", "#473c68"
    # hill
    cv.ell(x + 40, y + 70, 60, 14, "grass3")
    # main wall
    cv.rect(x, y + 36, 80, 30, "ink")
    cv.rect(x + 1, y + 37, 78, 28, stone)
    for ry in range(y + 40, y + 65, 6):
        cv.rect(x + 1, ry, 78, 1, st3)
        for rx in range(x + 2 + ((ry - y) // 6 % 2) * 4, x + 78, 9):
            cv.rect(rx, ry, 1, 6, st3)
    cv.rect(x + 1, y + 37, 78, 1, "#8171b0")
    # battlements
    for bx in range(x + 1, x + 78, 8):
        cv.rect(bx, y + 32, 5, 5, "ink")
        cv.rect(bx + 1, y + 33, 3, 4, stone)
    # central keep
    cv.rect(x + 30, y + 4, 20, 34, "ink")
    cv.rect(x + 31, y + 5, 18, 33, "#7466a3")
    for ry in range(y + 9, y + 36, 6):
        cv.rect(x + 31, ry, 18, 1, st3)
    for bx in range(x + 31, x + 49, 6):
        cv.rect(bx, y + 1, 4, 5, "ink")
        cv.rect(bx + 1, y + 2, 2, 4, "#7466a3")
    # side towers
    for tx in (x - 6, x + 66):
        cv.rect(tx, y + 14, 20, 52, "ink")
        cv.rect(tx + 1, y + 15, 18, 51, st2 if tx < x else st2)
        cv.rect(tx + 1, y + 15, 3, 51, "#6a5a96")
        for bx in range(tx + 1, tx + 19, 6):
            cv.rect(bx, y + 10, 4, 5, "ink")
            cv.rect(bx + 1, y + 11, 2, 4, st2)
        for ry in range(y + 20, y + 64, 6):
            cv.rect(tx + 1, ry, 18, 1, st3)
    # windows
    for wx_, wy_ in ((x - 1, y + 28), (x + 67, y + 28), (x + 36, y + 14)):
        cv.rect(wx_ + 1, wy_, 6, 9, "ink")
        cv.rect(wx_ + 2, wy_ + 1, 4, 7, "yellow")
        cv.rect(wx_ + 2, wy_ + 1, 1, 7, "cream")
        cv.rect(wx_ + 4, wy_ + 1, 1, 7, "#b88f20")
        cv.rect(wx_ + 1, wy_ - 1, 6, 1, "ink")
    # door arch
    cv.rect(x + 33, y + 44, 14, 22, "ink")
    cv.rect(x + 35, y + 47, 10, 19, "#1a1423")
    cv.rect(x + 36, y + 46, 8, 1, "wood")
    cv.rect(x + 39, y + 47, 2, 19, "wood3")
    # flag
    cv.rect(x + 39, y - 12, 1, 14, "ink")
    cv.poly([(x + 40, y - 12), (x + 49, y - 9), (x + 40, y - 6)], "red")
    cv.px(x + 41, y - 11, "#f06a80")


def night_market(cv, x, y):
    cv.rect(x, y + 12, 76, 34, "ink")
    cv.rect(x + 1, y + 13, 74, 32, "wood3")
    for ry in range(y + 18, y + 44, 5):
        cv.rect(x + 1, ry, 74, 1, "#3a2818")
    cv.rect(x + 1, y + 13, 74, 1, "wood")
    # awning stripes
    for i in range(7):
        col = "red" if i % 2 == 0 else "yellow"
        cv.rect(x + i * 11, y, 11, 8, col)
        cv.rect(x + i * 11, y, 11, 1, shade(col, 0.3))
        cv.poly([(x + i * 11, y + 8), (x + i * 11 + 11, y + 8), (x + i * 11 + 5, y + 13)], col)
    cv.rect(x - 1, y - 1, 78, 1, "ink")
    # closed shutters
    for sx in (x + 6, x + 29, x + 52):
        cv.rect(sx, y + 20, 18, 12, "ink")
        cv.rect(sx + 1, y + 21, 16, 10, "#241b38")
        for k in range(3):
            cv.rect(sx + 1, y + 23 + k * 3, 16, 1, "#3a2c5a")
    cv.rect(x + 22, y + 37, 32, 4, "paper3")
    cv.rect(x + 22, y + 37, 32, 1, "paper2")
    # sign
    cv.rect(x + 27, y + 33, 22, 1, "ink")


def old_well(cv, x, y):
    cv.ell(x + 14, y + 22, 18, 5, "grass2")
    cv.rect(x, y + 6, 28, 18, "ink")
    cv.rect(x + 1, y + 7, 26, 16, "stone")
    for ry in range(y + 9, y + 23, 4):
        cv.rect(x + 1, ry, 26, 1, "stone2")
        for rx in range(x + 2 + ((ry - y) // 4 % 2) * 3, x + 26, 7):
            cv.rect(rx, ry, 1, 4, "stone2")
    cv.rect(x + 1, y + 7, 26, 1, "#b0aab6")
    cv.rect(x + 6, y + 10, 16, 10, "ink")
    cv.rect(x + 7, y + 11, 14, 8, "#10283a")
    cv.rect(x + 8, y + 12, 2, 2, "green")  # glow in the water
    cv.px(x + 11, y + 12, "green2")
    # roof frame
    cv.rect(x + 3, y - 2, 2, 10, "wood3"), cv.rect(x + 23, y - 2, 2, 10, "wood3")
    cv.rect(x + 1, y - 5, 26, 4, "ink")
    cv.rect(x + 2, y - 4, 24, 2, "wood2")
    cv.rect(x + 13, y - 1, 1, 6, "paper3")


def graveyard(cv, x, y, w, h):
    cv.rect(x, y, w, h, "ink")
    cv.rect(x + 2, y + 2, w - 4, h - 4, "night3")
    cv.rect(x + 3, y + 3, w - 6, h - 6, "#2b3a2f")
    cv.noise(x + 3, y + 3, w - 6, h - 6, "#233028", 0.1, 5)
    # fence ticks
    for fx in range(x + 2, x + w - 2, 6):
        cv.rect(fx, y, 2, 3, "lilac")
        cv.rect(fx, y + h - 3, 2, 3, "lilac")
    # tombstones
    rows = [(y + 10, [10, 32, 54, 76]), (y + 42, [10, 32, 54, 76]), (y + 70, [22, 46, 70])]
    for ry, xs in rows:
        for i, tx in enumerate(xs):
            tombstone(cv, x + tx, ry, 9, 13, "#a79fb0" if i % 2 else "#8f8aa0")
            cv.ell(x + tx + 4, ry + 14, 8, 2, "#233028")
    # dead tree
    cv.rect(x + 86, y + 56, 3, 14, "wood3")
    cv.rect(x + 82, y + 52, 3, 1, "wood3"), cv.rect(x + 88, y + 50, 4, 1, "wood3"), cv.rect(x + 84, y + 54, 1, 3, "wood3")


def swamp(cv, x, y, w, h):
    cv.rect(x + 2, y, w - 4, h, "#3a5a33")
    cv.rect(x, y + 2, w, h - 4, "#3a5a33")
    cv.rect(x + 2, y + 2, w - 4, h - 4, "#33502d")
    r = random.Random(12)
    for _ in range(80):
        cv.px(x + r.randrange(w), y + r.randrange(h), "#41653a")
    for px_, py_, pw_, ph_ in ((x + 8, y + 24, 16, 8), (x + 38, y + 10, 18, 7), (x + 42, y + 32, 14, 7)):
        cv.rect(px_ + 1, py_, pw_ - 2, ph_, "#1c3a30")
        cv.rect(px_, py_ + 1, pw_, ph_ - 2, "#1c3a30")
        cv.rect(px_ + 2, py_ + 1, 4, 1, "#2a5a4a")
    for rx, ry in ((x + 12, y + 20), (x + 52, y + 27), (x + 24, y + 36)):
        cv.rect(rx, ry, 1, 6, "#79b04a")
        cv.rect(rx + 2, ry + 1, 1, 5, "#79b04a")
        cv.rect(rx - 2, ry + 2, 1, 4, "#79b04a")
        cv.rect(rx, ry, 1, 1, "#7a4a2e")
    for bx, by in ((x + 28, y + 4), (x + 8, y + 40)):
        cv.circle(bx, by, 1, "#8fe0a0")


def lightning_tower(cv, x, y):
    cv.rect(x + 4, y + 22, 18, 30, "ink")
    cv.rect(x + 5, y + 23, 16, 29, "#6a5a96")
    for ry in range(y + 27, y + 51, 5):
        cv.rect(x + 5, ry, 16, 1, "#473c68")
    cv.rect(x + 5, y + 23, 3, 29, "#8171b0")
    cv.poly([(x + 2, y + 24), (x + 13, y + 6), (x + 24, y + 24)], "ink")
    cv.poly([(x + 5, y + 23), (x + 13, y + 9), (x + 21, y + 23)], "roof2")
    cv.rect(x + 13, y - 6, 1, 14, "ink")
    cv.poly([(x + 14, y - 4), (x + 10, y + 2), (x + 13, y + 2), (x + 11, y + 8), (x + 17, y)], "yellow")
    cv.rect(x + 10, y + 32, 6, 9, "ink")
    cv.rect(x + 11, y + 33, 4, 7, "yellow")
    cv.rect(x + 9, y + 44, 8, 8, "ink")
    cv.rect(x + 10, y + 45, 6, 7, "#1a1423")


def crypt(cv, x, y):
    cv.rect(x, y + 10, 40, 24, "ink")
    cv.rect(x + 1, y + 11, 38, 23, "stone2")
    for ry in range(y + 15, y + 33, 5):
        cv.rect(x + 1, ry, 38, 1, "stone3")
    cv.rect(x + 1, y + 11, 38, 1, "stone")
    cv.poly([(x - 2, y + 11), (x + 20, y - 2), (x + 42, y + 11)], "ink")
    cv.poly([(x + 1, y + 10), (x + 20, y + 1), (x + 39, y + 10)], "stone")
    cv.rect(x + 14, y + 18, 12, 16, "ink")
    cv.rect(x + 16, y + 20, 8, 14, "#1a1423")
    cv.rect(x + 19, y + 4, 2, 5, "stone3"), cv.rect(x + 18, y + 6, 4, 1, "stone3")


def tree(cv, x, y, c="#294833"):
    cv.rect(x + 3, y + 10, 3, 6, "wood3")
    cv.circle(x + 4, y + 6, 6, "ink")
    cv.circle(x + 4, y + 6, 5, c)
    cv.circle(x + 2, y + 4, 2, shade(c, 0.25))


def bg_townmap():
    cv = Canvas(W, H, "ink")
    # frame (storyboard 12..440 x 28..348)
    fx, fy, fw, fh = 12, 28, 428, 320
    cv.rect(fx, fy, fw, fh, "night3")
    cv.rect(fx + 1, fy + 1, fw - 2, fh - 2, "ink")
    cv.rect(fx + 3, fy + 3, fw - 6, fh - 6, "ink")
    mx, my, mw, mh = fx + 3, fy + 3, fw - 6, fh - 6  # map interior 422x314 at (15,31)
    m = Canvas(mw, mh, "grass")
    r = random.Random(2)
    for _ in range(900):
        x, y = r.randrange(mw), r.randrange(mh)
        m.px(x, y, "grass2" if r.random() < 0.55 else "grass3")
    for _ in range(90):
        x, y = r.randrange(mw), r.randrange(mh)
        m.px(x, y, "#4a6a4a"), m.px(x, y - 1, "#4a6a4a")
    # roads (map-local coords = storyboard/4 minus map origin)
    ox, oy = mx, my
    def road_h(y, x0, x1, t=10):
        m.rect(x0, y, x1 - x0, t, "road")
        m.rect(x0, y, x1 - x0, 1, "#7d6a52")
        m.rect(x0, y + t - 1, x1 - x0, 1, "road2")
        for x in range(x0, x1, 9):
            m.px(x + (y % 5), y + 4, "road2")
    def road_v(x, y0, y1, t=10):
        m.rect(x, y0, t, y1 - y0, "road")
        m.rect(x, y0, 1, y1 - y0, "#7d6a52")
        m.rect(x + t - 1, y0, 1, y1 - y0, "road2")
        for y in range(y0, y1, 9):
            m.px(x + 4, y, "road2")
    road_h(194 - oy, 0, mw)                 # main street
    road_v(150 - ox, 110 - oy, mh)          # west road
    road_v(300 - ox, 130 - oy, 194 - oy)    # market road
    road_h(150 - oy, 300 - ox, 362 - ox, 10)
    map_river(m, 0, 0) if False else None
    # river: map-local
    def river():
        path = [(232 - ox, 0), (232 - ox, 54), (218 - ox, 66), (218 - ox, 120), (206 - ox, 132), (206 - ox, 164), (212 - ox, 176), (212 - ox, mh)]
        wdt = 22
        for i in range(len(path) - 1):
            (ax, ay), (bx, by) = path[i], path[i + 1]
            for y in range(ay, by + 1):
                x = bx if y > (ay + by) // 2 else ax
                m.rect(x - wdt // 2 - 1, y, wdt + 2, 1, "#1f5f8a")
                m.rect(x - wdt // 2, y, wdt, 1, "blue2")
                if y % 9 < 3:
                    m.rect(x - wdt // 2 + 3, y, 4, 1, "#4a9fcb")
                if y % 13 == 5:
                    m.rect(x + 2, y, 3, 1, "blue")
        # shore highlight
        m.rect(0, 0, 0, 0, "ink")
    river()
    # bridge over the river on the main street
    bx0 = 198 - ox - 2
    m.rect(bx0, 192 - oy, 30, 14, "ink")
    m.rect(bx0 + 1, 193 - oy, 28, 12, "wood2")
    for k in range(0, 28, 4):
        m.rect(bx0 + 1 + k, 193 - oy, 1, 12, "wood")
    m.rect(bx0, 192 - oy, 30, 2, "wood3")
    m.rect(bx0, 204 - oy, 30, 2, "wood3")
    # features
    swamp(m, 245 - ox, 288 - oy, 66, 52)
    graveyard(m, 32 - ox, 235 - oy, 98, 92)
    crypt(m, 38 - ox, 160 - oy)
    castle(m, 35 - ox, 50 - oy)
    night_market(m, 250 - ox, 85 - oy)
    old_well(m, 348 - ox, 226 - oy)
    lightning_tower(m, 372 - ox, 56 - oy)
    for hx_, hy_, lit in ((125, 76, True), (100, 126, False), (170, 116, True), (170, 146, True),
                          (325, 206, True), (385, 208, False), (330, 261, True), (395, 256, True), (360, 286, False)):
        house(m, hx_ - ox, hy_ - oy, lit=lit)
    for tx, ty in ((40, 130), (60, 215), (130, 150), (170, 215), (255, 230), (300, 240), (320, 300), (330, 320),
                   (400, 110), (415, 150), (270, 56), (410, 310), (180, 280), (190, 60)):
        tree(m, tx - ox, ty - oy)
    label(m, 40 - ox, 112 - oy, "CASTLE HILL")
    label(m, 250 - ox, 138 - oy, "NIGHT MARKET (CLOSED)")
    label(m, 342 - ox, 250 - oy, "OLD WELL")
    label(m, 249 - ox, 294 - oy, "SWAMP")
    label(m, 40 - ox, 330 - oy, "GRAVEYARD")
    label(m, 36 - ox, 196 - oy, "OLD TOMBS") if False else None
    label(m, 40 - ox, 196 - oy, "OLD TOMBS")
    label(m, 366 - ox, 44 - oy, "TOWER")
    cv.paste(m, mx, my)
    return cv


# ====================================================================== title + dawn
def skyline(cv, base_y, col, seed, castle_at=None):
    r = random.Random(seed)
    x = 0
    while x < W:
        bw = r.randrange(14, 34)
        bh = r.randrange(14, 46)
        cv.rect(x, base_y - bh, bw, bh + 40, col)
        cv.poly([(x - 2, base_y - bh), (x + bw // 2, base_y - bh - r.randrange(8, 16)), (x + bw + 2, base_y - bh)], col)
        for wx_ in range(x + 4, x + bw - 4, 7):
            for wy_ in range(base_y - bh + 8, base_y - 6, 10):
                if r.random() < 0.35:
                    cv.rect(wx_, wy_, 3, 4, "yellow")
        x += bw + r.randrange(0, 4)


def bg_title():
    cv = Canvas(W, H)
    cv.grad_dither(0, 0, W, 250, "#0f1630", "#2b2a58", 9)
    starfield(cv, 0, 0, W, 180, 120, 31)
    cv.glow(500, 80, 70, "yellow", 0.10)
    cv.crescent(500, 80, 30, "#fff0b8", (11, -6), 27)
    cv.crescent(500, 80, 30, "#e8d28c", (11, -6), 27) if False else None
    # distant castle on a hill
    cv.ell(130, 262, 170, 50, "#151a3a")
    castle(cv, 90, 150) if False else None
    cv.rect(0, 252, W, 108, "#121733")
    skyline(cv, 270, "#171c3f", 41)
    cv.rect(0, 280, W, 80, "#10142e")
    skyline(cv, 300, "#0e1229", 77)
    cv.rect(0, 310, W, 50, "#0b0e1f")
    for i, a in enumerate((0.10, 0.14, 0.18)):
        fog_band(cv, 0, 246 + i * 34, W, 30, a, 50 + i, "#7f7ab0")
    return cv


def bg_dawn():
    cv = Canvas(W, H)
    cv.grad_dither(0, 0, W, 260, "#3a3f78", "#f2a46a", 10)
    starfield(cv, 0, 0, W, 60, 20, 2)
    cv.glow(320, 250, 140, "#ffd9a0", 0.22, 90)
    cv.circle(320, 246, 28, "#ffe7b0")
    cv.circle(320, 246, 24, "#fff2c8")
    cv.rect(0, 246, W, 120, "#4a3a58")
    skyline(cv, 270, "#4a3a5e", 61)
    cv.rect(0, 286, W, 80, "#3b2f4d")
    skyline(cv, 306, "#2f2540", 63)
    cv.rect(0, 318, W, 42, "#251c33")
    fog_band(cv, 0, 262, W, 24, 0.20, 70, "#f0d0b8")
    return cv


def main():
    bgs = {"clinic": bg_clinic, "desk": bg_desk, "board": bg_board, "townmap": bg_townmap,
           "title": bg_title, "dawn": bg_dawn}
    for name, fn in bgs.items():
        fn().save(OUT / "backgrounds" / f"{name}.png")


if __name__ == "__main__":
    main()

