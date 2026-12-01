"""Monster Clinic: interactive items. Tools, X-ray films, blood views, ECG, UI.

    python tools/gen_items.py [out_dir]

All sizes are final pixels (nothing is scaled up afterwards).
Layout constants that code needs are printed at the end and mirrored in
src/ui/layout.ts (keep them in sync).
"""
import math
import random
import sys
from pathlib import Path

import numpy as np
from PIL import Image, ImageFilter

from pixlib import C, Canvas, ROOT, mix, rgb, shade

OUT = Path(sys.argv[1]) if len(sys.argv) > 1 else ROOT / "public" / "assets"
SPR = OUT / "sprites"


# ====================================================================== shared
def bez(p0, p1, p2, n=24):
    pts = []
    for i in range(n + 1):
        t = i / n
        x = (1 - t) ** 2 * p0[0] + 2 * (1 - t) * t * p1[0] + t * t * p2[0]
        y = (1 - t) ** 2 * p0[1] + 2 * (1 - t) * t * p1[1] + t * t * p2[1]
        pts.append((x, y))
    return pts


def stroke(cv, pts, c, r):
    """Round-brush polyline: circles of radius r along the path."""
    for (x, y) in pts:
        cv.circle(round(x), round(y), r, c)


def taper(cv, p0, p1, r0, r1, c):
    n = int(max(abs(p1[0] - p0[0]), abs(p1[1] - p0[1]))) + 1
    for i in range(n + 1):
        t = i / max(1, n)
        cv.circle(round(p0[0] + (p1[0] - p0[0]) * t), round(p0[1] + (p1[1] - p0[1]) * t), round(r0 + (r1 - r0) * t), c)


def sprite_finish(cv):
    cv.outline("ink")
    return cv


def mask_of(cv):
    return np.array(cv.im)[:, :, 3] > 0


def erode(m):
    e = m.copy()
    e[1:, :] &= m[:-1, :]
    e[:-1, :] &= m[1:, :]
    e[:, 1:] &= m[:, :-1]
    e[:, :-1] &= m[:, 1:]
    e[0, :] = e[-1, :] = False
    e[:, 0] = e[:, -1] = False
    return e


# ====================================================================== tool icons 64x64
def tool_xray():
    cv = Canvas(64, 64)
    # film with clip
    cv.rect(8, 10, 48, 44, "#0d1b2a")
    cv.box(8, 10, 48, 44, "steel2", 1)
    cv.noise(9, 11, 46, 42, "#13273b", 0.08, 2)
    # mini skeleton
    cv.circle(32, 22, 6, "bone")
    cv.rect(29, 21, 2, 2, "#0d1b2a"), cv.rect(34, 21, 2, 2, "#0d1b2a")
    cv.rect(30, 27, 5, 2, "bone")
    cv.rect(31, 29, 3, 20, "bone")
    for i in range(4):
        cv.rect(22, 31 + i * 4, 21, 2, "#8fc0e8")
        cv.px(22, 31 + i * 4, "#0d1b2a"), cv.px(42, 31 + i * 4, "#0d1b2a")
    cv.rect(17, 30, 10, 2, "bone"), cv.rect(38, 30, 10, 2, "bone")
    cv.rect(10, 12, 44, 1, "#2a4a6e")
    cv.rect(10, 12, 1, 40, "#2a4a6e")
    # clip + highlight
    cv.rect(24, 5, 16, 8, "steel3")
    cv.rect(25, 6, 14, 3, "steel")
    cv.rect(30, 2, 4, 5, "steel2")
    cv.rect(46, 14, 6, 1, "#5f8fb8")
    return sprite_finish(cv)


def tool_stethoscope():
    cv = Canvas(64, 64)
    tube, tube_hi = "#3a4668", "#5d6c96"
    # ear tips
    for ex in (12, 46):
        cv.rect(ex, 4, 6, 6, "steel")
        cv.rect(ex, 4, 6, 2, "#e8edf7")
        cv.rect(ex + 1, 9, 4, 3, "steel2")
    # ear tubes down to the Y junction
    l = bez((15, 11), (15, 30), (30, 28))
    r = bez((49, 11), (49, 30), (34, 28))
    for pts in (l, r):
        stroke(cv, pts, tube, 2)
    for (x, y) in l[::2] + r[::2]:
        cv.px(round(x) - 1, round(y) - 1, tube_hi)
    cv.rect(29, 27, 6, 6, "steel2")
    cv.rect(29, 27, 6, 2, "steel")
    # main tube curving to the chest piece
    m = bez((32, 32), (32, 56), (50, 46), 30)
    stroke(cv, m, tube, 2)
    for (x, y) in m[::2]:
        cv.px(round(x) - 1, round(y) - 1, tube_hi)
    # chest piece: diaphragm disc
    cv.circle(49, 49, 10, "steel3")
    cv.circle(49, 49, 8, "steel")
    cv.circle(49, 49, 6, "steel2")
    cv.circle(49, 49, 4, "#dfe6f2")
    cv.circle(48, 48, 2, "cream")
    cv.rect(44, 40, 9, 2, "#e8edf7")
    return sprite_finish(cv)


def tool_thermometer():
    cv = Canvas(64, 64)
    # vertical glass tube with bulb
    cv.rect(27, 6, 10, 42, "#e9f6fb")
    cv.rect(27, 6, 3, 42, "#ffffff")
    cv.rect(35, 6, 2, 42, "#b6d8e6")
    cv.rect(26, 7, 12, 40, "#e9f6fb")
    cv.rect(26, 4, 12, 3, "steel2")
    cv.rect(26, 4, 12, 1, "steel")
    cv.circle(32, 52, 8, "#e9f6fb")
    cv.circle(32, 53, 6, "red")
    cv.circle(30, 51, 2, "#f48a9c")
    # mercury column
    cv.rect(31, 24, 3, 28, "red")
    cv.rect(31, 24, 1, 28, "#f06a80")
    # scale ticks
    for i in range(9):
        y = 10 + i * 4
        cv.rect(38, y, 4 if i % 2 == 0 else 2, 1, "ink")
        if i % 2 == 0:
            cv.rect(22, y, 3, 1, "ink") if False else None
    return sprite_finish(cv)


def tool_microscope():
    cv = Canvas(64, 64)
    brass, brass_hi, brass_lo = "#b88a3e", "#e0b868", "#7a5a28"
    # base
    cv.rect(10, 54, 44, 6, "steel3")
    cv.rect(10, 54, 44, 2, "steel2")
    cv.rect(12, 52, 40, 3, "steel2")
    # pillar and arm (C curve)
    cv.rect(40, 24, 8, 30, brass)
    cv.rect(40, 24, 2, 30, brass_hi)
    cv.rect(46, 24, 2, 30, brass_lo)
    # body tube (tilted: stepped)
    for i in range(30):
        x = 18 + i // 2
        cv.rect(x, 6 + i, 11, 1, "steel")
        cv.rect(x, 6 + i, 3, 1, "#e8edf7")
        cv.rect(x + 8, 6 + i, 3, 1, "steel2")
    # eyepiece
    cv.rect(14, 2, 12, 8, "steel3")
    cv.rect(15, 3, 10, 2, "steel2")
    # objective lenses
    cv.rect(26, 36, 6, 6, "brass")
    cv.rect(27, 36, 2, 6, brass_hi)
    cv.rect(26, 41, 8, 3, "steel3")
    # stage
    cv.rect(14, 46, 30, 4, "steel3")
    cv.rect(14, 46, 30, 1, "steel")
    # slide on stage with a red smear
    cv.rect(18, 44, 18, 2, "#dfeff7")
    cv.rect(22, 44, 6, 1, "red")
    # mirror
    cv.circle(30, 51, 3, "blue") if False else None
    # focus knob
    cv.circle(44, 38, 5, brass_lo)
    cv.circle(44, 38, 4, brass)
    cv.circle(43, 37, 1, brass_hi)
    return sprite_finish(cv)


def tool_chart():
    cv = Canvas(32, 32)
    cv.rect(6, 4, 20, 26, "wood2")
    cv.rect(8, 7, 16, 21, "paper")
    cv.rect(12, 2, 8, 5, "steel3")
    cv.rect(13, 3, 6, 2, "steel")
    for i in range(4):
        cv.rect(10, 11 + i * 4, 12, 1, "paper3")
    cv.rect(10, 11, 4, 1, "red")
    return sprite_finish(cv)


# ====================================================================== big (in-use) props
def big_stethoscope():
    """Chest piece shown on the patient: 96x96. Hotspot = disc centre (48, 56)."""
    cv = Canvas(96, 96)
    tube, hi = "#3a4668", "#5d6c96"
    stroke(cv, bez((48, 0), (48, 20), (60, 28), 30), tube, 3)
    for (x, y) in bez((48, 0), (48, 20), (60, 28), 30)[::2]:
        cv.px(round(x) - 2, round(y) - 2, hi)
    cv.circle(48, 56, 30, "steel3")
    cv.circle(48, 56, 27, "steel2")
    cv.circle(48, 56, 24, "steel")
    cv.circle(48, 56, 21, "#dfe6f2")
    cv.ring(48, 56, 15, "steel2", 1)
    cv.circle(48, 56, 9, "steel2")
    cv.circle(48, 56, 7, "steel")
    cv.circle(46, 54, 3, "cream")
    cv.rect(30, 34, 12, 2, "#f4f8ff")
    cv.rect(26, 40, 2, 8, "#f4f8ff")
    return sprite_finish(cv)


def big_thermometer():
    """Vertical thermometer, 56x144. Constants used by code (see layout.ts):
    channel x=24..27, 35.0 C at y=112, 13 px per degree, bulb centre (26,128)."""
    cv = Canvas(56, 144)
    cv.rect(18, 4, 18, 116, "ink")
    cv.rect(19, 5, 16, 114, "#e9f6fb")
    cv.rect(19, 5, 4, 114, "#ffffff")
    cv.rect(32, 5, 3, 114, "#b6d8e6")
    cv.rect(24, 8, 4, 108, "#9ec6d8")   # empty channel
    cv.circle(26, 128, 11, "ink")
    cv.circle(26, 128, 10, "#e9f6fb")
    cv.circle(26, 128, 7, "red")
    cv.circle(23, 125, 2, "#f48a9c")
    cv.rect(24, 116, 4, 8, "red")
    cv.rect(18, 0, 18, 5, "steel2")
    cv.rect(18, 0, 18, 1, "steel")
    # scale: 35..42 C, 13 px per degree, major ticks every 1, minor every 0.5
    for k in range(0, 15):
        deg = 35 + k * 0.5
        y = round(112 - (deg - 35) * 13)
        major = k % 2 == 0
        cv.rect(37, y, 6 if major else 3, 1, "cream")
        if major:
            cv.text(44, y - 4, str(int(deg)), 8, "cream")
    cv.rect(37, round(112 - 1.8 * 13), 6, 1, "red") if False else None
    return cv


def big_microscope_frame():
    """Eyepiece ring 160x160 with a 128 px round hole in the middle."""
    cv = Canvas(160, 160)
    cv.circle(80, 80, 79, "ink")
    cv.circle(80, 80, 78, "#7a5a28")
    cv.circle(80, 80, 76, "#b88a3e")
    cv.circle(80, 80, 72, "#e0b868")
    cv.circle(80, 80, 69, "#7a5a28")
    cv.circle(80, 80, 66, "ink")
    # transparent hole (r=64 -> 128 px)
    cv.d.ellipse([16, 16, 143, 143], fill=(0, 0, 0, 0))
    # screws
    for (sx, sy) in ((16, 80), (143, 80), (80, 16), (80, 143)):
        cv.circle(sx, sy, 3, "#7a5a28")
        cv.rect(sx - 2, sy, 5, 1, "ink")
    # highlight arc top-left
    for a in range(200, 260, 2):
        x = 80 + 74 * math.cos(math.radians(a))
        y = 80 + 74 * math.sin(math.radians(a))
        cv.px(round(x), round(y), "#fff0c8")
    return cv


def big_xray_lightbox():
    """Light box 288x192 with a 256x160 window at (16,16)."""
    cv = Canvas(288, 192)
    cv.rect(0, 0, 288, 192, "ink")
    cv.rect(2, 2, 284, 188, "steel3")
    cv.rect(2, 2, 284, 2, "steel2")
    cv.rect(4, 4, 280, 184, "#3a4160")
    cv.rect(14, 14, 260, 164, "ink")
    cv.d.rectangle([16, 16, 271, 175], fill=(0, 0, 0, 0))
    # film clips
    for cx in (40, 144, 232):
        cv.rect(cx, 6, 20, 10, "steel")
        cv.rect(cx, 6, 20, 2, "#e8edf7")
        cv.rect(cx, 14, 20, 2, "steel2")
        cv.box(cx, 6, 20, 10, "ink", 1)
    # base strip: power light + knob
    cv.rect(14, 178, 260, 10, "steel3")
    cv.circle(30, 183, 3, "green")
    cv.circle(29, 182, 1, "cream")
    cv.circle(256, 183, 4, "steel")
    cv.rect(255, 180, 2, 4, "ink")
    cv.text(46, 180, "X-RAY VIEWER", 8, "steel", "Silkscreen-Regular.ttf")
    return cv


def big_ecg_monitor():
    """ECG monitor 224x112 with a 192x48 screen at (16,28)."""
    cv = Canvas(224, 112)
    cv.rect(0, 0, 224, 112, "ink")
    cv.rect(2, 2, 220, 108, "steel3")
    cv.rect(2, 2, 220, 2, "steel2")
    cv.rect(6, 6, 212, 100, "#232a40")
    cv.text(16, 12, "HEART MONITOR", 8, "steel2")
    cv.rect(14, 26, 196, 52, "ink")
    cv.d.rectangle([16, 28, 207, 75], fill=(0, 0, 0, 0))
    cv.rect(14, 82, 196, 18, "ink")
    cv.rect(16, 84, 192, 14, "#0b2219")
    cv.circle(206, 12, 3, "red")
    cv.px(205, 11, "#f48a9c")
    return cv


# ====================================================================== X-ray films 256x160
FILM_W, FILM_H = 256, 160


def bones(variant):
    """Draw a bone mask (white on transparent). Returns canvas and info dict."""
    m = Canvas(FILM_W, FILM_H)
    w = "white"
    cx = 128
    info = {}
    # skull
    skull_rx = 20 if variant != "frank" else 21
    m.ell(cx, 31, skull_rx, 22, w)
    if variant == "frank":
        m.rect(cx - 21, 12, 42, 6, w)
    m.rect(cx - 13, 44, 26, 12, w)  # maxilla
    if variant == "werewolf":
        m.rect(cx - 9, 52, 18, 8, w)  # muzzle
    # eye sockets, nose
    m.d.ellipse([cx - 14, 25, cx - 4, 37], fill=(0, 0, 0, 0))
    m.d.ellipse([cx + 4, 25, cx + 14, 37], fill=(0, 0, 0, 0))
    m.d.polygon([(cx, 38), (cx - 3, 46), (cx + 3, 46)], fill=(0, 0, 0, 0))
    # teeth gap lines
    for tx in range(cx - 12, cx + 13, 3):
        m.rect(tx, 51, 1, 4, (0, 0, 0, 0))
    # jaw
    jy = 58 if variant != "werewolf" else 61
    m.rect(cx - 14, jy - 1, 28, 1, (0, 0, 0, 0)) if False else None
    m.poly([(cx - 16, jy - 1), (cx + 16, jy - 1), (cx + 13, jy + 9), (cx, jy + 13), (cx - 13, jy + 9)], w)
    m.rect(cx - 14, jy - 2, 28, 1, (0, 0, 0, 0))
    for tx in range(cx - 12, cx + 13, 3):
        m.rect(tx, jy - 1, 1, 3, (0, 0, 0, 0))
    if variant == "vampire":
        for fx in (cx - 8, cx + 6):
            m.poly([(fx, 54), (fx + 3, 54), (fx + 1, 62)], w)
    if variant == "frank":
        for bx in (cx - 33, cx + 30):
            m.rect(bx, 78, 4, 10, w)
            m.rect(bx - 2, 80, 8, 2, w)
    # neck + spine (vertebrae)
    for i, y in enumerate(range(70, 150, 7)):
        vw = 9 + min(i, 6)
        m.rect(cx - vw // 2, y, vw, 5, w)
        m.rect(cx - 1, y - 1, 3, 7, w)
        m.rect(cx - vw // 2 - 3, y + 1, 3, 2, w)
        m.rect(cx + vw // 2, y + 1, 3, 2, w)
    # sternum
    m.rect(cx - 3, 76, 6, 36, w)
    m.poly([(cx - 3, 112), (cx + 3, 112), (cx, 120)], w)
    # clavicles
    for s in (-1, 1):
        stroke(m, bez((cx + s * 6, 74), (cx + s * 30, 66), (cx + s * 52, 70)), w, 2)
    # ribs
    reach = [46, 52, 54, 52, 46, 36]
    for i in range(6):
        y0 = 80 + i * 10
        for s in (-1, 1):
            pts = bez((cx + s * 6, y0), (cx + s * reach[i] * 0.75, y0 - 8), (cx + s * reach[i], y0 + 16))
            stroke(m, pts, w, 1 if i > 3 else 2)
    # scapula shadows (subtle plates)
    for s in (-1, 1):
        m.poly([(cx + s * 52, 70), (cx + s * 66, 74), (cx + s * 62, 100), (cx + s * 50, 92)], (255, 255, 255, 255))
        m.poly([(cx + s * 55, 76), (cx + s * 62, 78), (cx + s * 59, 94), (cx + s * 53, 90)], (0, 0, 0, 0))
    # arms: humerus + forearm. The fracture case breaks the viewer-left humerus:
    # a 14 px gap and the lower half shifted 6 px outward.
    for s in (-1, 1):
        sh = (cx + s * 56, 70)
        el = (cx + s * 66, 118)
        broken = variant == "fracture" and s == -1
        if broken:
            taper(m, sh, (68, 86), 4, 4, w)
            taper(m, (58, 102), (el[0] - 6, el[1]), 4, 4, w)
            info["fracture_center"] = (64, 94)
            el = (el[0] - 6, el[1])
        else:
            taper(m, sh, el, 4, 4, w)
        m.circle(sh[0], sh[1], 6, w)  # shoulder head
        m.circle(el[0], el[1], 5, w)
        # forearm: two bones
        taper(m, (el[0] - 1, el[1]), (el[0] + s * 4 - 1, 155), 2, 2, w)
        taper(m, (el[0] + 3, el[1]), (el[0] + s * 4 + 3, 155), 2, 2, w)
    return m, info


def porous(m, seed=3):
    """Osteoporosis: hollow, dotted bones with thin cortex."""
    a = np.array(m.im)
    mask = a[:, :, 3] > 0
    inner = erode(mask)
    inner2 = erode(inner)
    r = np.random.RandomState(seed)
    holes = (r.rand(*mask.shape) < 0.42) & inner
    holes |= inner2 & (r.rand(*mask.shape) < 0.20)
    a[holes] = (0, 0, 0, 0)
    m.im = Image.fromarray(a, "RGBA")


def film_from_bones(m, tag="R", ghost=False):
    cv = Canvas(FILM_W, FILM_H, "#0d1b2a")
    cv.noise(0, 0, FILM_W, FILM_H, "#10202f", 0.10, 4)
    if m is not None:
        mask = np.array(m.im)[:, :, 3] > 0
        # haze: blurred mask quantised into 3 steps
        blur = np.array(Image.fromarray((mask * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(5))) / 255.0
        for thr, col in ((0.12, "#102338"), (0.25, "#14304c"), (0.4, "#1a3d5e")):
            ys, xs = np.where(blur > thr)
            for y, x in zip(ys, xs):
                cv.px(x, y, col)
        e1 = erode(mask)
        e2 = erode(e1)
        left = mask.copy()
        left[:, 1:] &= ~mask[:, :-1]
        top = mask.copy()
        top[1:, :] &= ~mask[:-1, :]
        ys, xs = np.where(mask)
        for y, x in zip(ys, xs):
            if e2[y, x]:
                col = "#d8f0ff"
            elif e1[y, x]:
                col = "#a8d4f4"
            else:
                col = "#6fa3cf"
            if left[y, x] or top[y, x]:
                col = "#eaf7ff"
            # dither shading lower right
            if e1[y, x] and (x + y) % 2 == 0 and x > FILM_W // 2:
                col = "#8fc0e8"
            cv.px(x, y, col)
    if ghost:
        r = random.Random(9)
        for k in range(4):
            cx, cy = 128 + r.randrange(-30, 30), 80 + r.randrange(-20, 20)
            cv.ring(cx, cy, 30 + k * 10, "#14304c", 1)
        cv.text(128, 78, "???", 44, "#5f8fb8", "Silkscreen-Bold.ttf", anchor="mm")
        cv.text(128, 78, "???", 28, "#bfe3ff", "Silkscreen-Bold.ttf", anchor="mm") if False else None
    # film edge + notch + marker
    cv.box(0, 0, FILM_W, FILM_H, "#060d16", 3)
    cv.box(3, 3, FILM_W - 6, FILM_H - 6, "#1d3550", 1)
    cv.poly([(FILM_W - 14, 0), (FILM_W, 0), (FILM_W, 14)], "#060d16")
    cv.text(10, 8, tag, 8, "#bfe3ff")
    return cv


def make_xrays():
    cases = [
        ("vampire-anemia", "vampire", False, "R"),
        ("mummy-fracture", "fracture", False, "L"),
        ("werewolf-fever", "werewolf", False, "R"),
        ("skeleton-osteoporosis", "skeleton", True, "R"),
        ("frank-arrhythmia", "frank", False, "L"),
    ]
    regions = {}
    for cid, variant, is_porous, tag in cases:
        m, info = bones(variant)
        if is_porous:
            porous(m)
        film_from_bones(m, tag).save(SPR / "xray" / f"{cid}.png")
        if "fracture_center" in info:
            regions[cid] = info["fracture_center"]
    film_from_bones(None, "R", ghost=True).save(SPR / "xray" / "ghost-hypothermia.png")
    return regions


# ====================================================================== blood views 128x128 (round)
def rbc(cv, x, y, r, base, pallor, pallor_r):
    cv.circle(x, y, r, shade(base, -0.45))
    cv.circle(x, y, r - 1, base)
    cv.circle(x - 1, y - 1, max(1, r // 3), shade(base, 0.2))
    cv.circle(x, y, max(1, int((r - 1) * pallor_r)), pallor)
    cv.px(x - r + 2, y - r // 2, shade(base, 0.35))


def blood_view(kind, seed):
    S = 128
    cv = Canvas(S, S, "#e9c2c8")
    cv.noise(0, 0, S, S, "#e3b8c0", 0.08, seed)
    r = random.Random(seed)
    # plasma speckles
    for _ in range(40):
        cv.px(r.randrange(S), r.randrange(S), "#f2d2d6")
    cells = []
    if kind == "normal":
        n, rad, base, pal, pr = 26, 9, "#c4364f", "#e58aa0", 0.38
    elif kind == "anemia":
        n, rad, base, pal, pr = 16, 6, "#d77d90", "#f3d6dc", 0.68
    else:
        n, rad, base, pal, pr = 24, 9, "#c4364f", "#e58aa0", 0.38
    tries = 0
    while len(cells) < n and tries < 2000:
        tries += 1
        x, y = r.randrange(6, S - 6), r.randrange(6, S - 6)
        rr = rad + r.randrange(-1, 2) if kind != "anemia" else rad + r.randrange(-2, 2)
        if all((x - cx) ** 2 + (y - cy) ** 2 > (rr + cr + 1) ** 2 for cx, cy, cr in cells):
            cells.append((x, y, rr))
    for x, y, rr in cells:
        rbc(cv, x, y, rr, base, pal, pr)
    if kind == "infection":
        # white blood cells with purple lobed nuclei
        placed = []
        while len(placed) < 3:
            x, y = r.randrange(16, S - 16), r.randrange(16, S - 16)
            if all((x - cx) ** 2 + (y - cy) ** 2 > 26 ** 2 for cx, cy, _ in cells[:0]) and all((x - px) ** 2 + (y - py) ** 2 > 34 ** 2 for px, py in placed):
                placed.append((x, y))
        for x, y in placed:
            cv.circle(x, y, 13, "#6a3fb0")
            cv.circle(x, y, 12, "#d9ccef")
            cv.circle(x - 3, y - 3, 3, "#efe8fa")
            for dx, dy in ((-5, -2), (0, 4), (5, -3)):
                cv.circle(x + dx, y + dy, 4, "#6a3fb0")
                cv.circle(x + dx, y + dy, 3, "#9b5de5")
            for _ in range(8):
                cv.px(x + r.randrange(-9, 10), y + r.randrange(-9, 10), "#b9a2e0")
    # round lens mask + vignette
    a = np.array(cv.im)
    yy, xx = np.mgrid[0:S, 0:S]
    d = np.sqrt((xx - 63.5) ** 2 + (yy - 63.5) ** 2)
    a[d > 64, 3] = 0
    out = Canvas(S, S)
    out.im = Image.fromarray(a, "RGBA")
    out.d = __import__("PIL.ImageDraw", fromlist=["ImageDraw"]).Draw(out.im)
    for rr, al in ((63, 0.10), (60, 0.10), (57, 0.08)):
        ring = Image.new("RGBA", (S, S), (0, 0, 0, 0))
        __import__("PIL.ImageDraw", fromlist=["ImageDraw"]).Draw(ring).ellipse([63.5 - 64, 63.5 - 64, 63.5 + 64, 63.5 + 64], outline=(26, 20, 35, round(255 * al * 2)), width=64 - rr + 1)
        out.im.alpha_composite(ring)
    return out


def make_blood():
    for i, kind in enumerate(("normal", "anemia", "infection")):
        blood_view(kind, 20 + i).save(SPR / "blood" / f"{kind}.png")


# ====================================================================== ECG strips
def beat_points(L, kind="normal"):
    """Points (x, dy) for one beat of length L; baseline dy=0 (negative = up)."""
    s = L / 96.0
    if kind == "normal":
        pts = [(0, 0), (10, 0), (14, -3), (18, 0), (26, 0), (29, 2), (32, -24), (35, 8), (38, 0), (48, 0), (54, -7), (62, 0), (96, 0)]
    else:  # wide ectopic beat, no P wave
        pts = [(0, 0), (14, 0), (20, -4), (26, -26), (34, 10), (42, 4), (52, -9), (66, 0), (96, 0)]
    return [(x * s, dy) for x, dy in pts]


def ecg_strip(w, beats):
    h, base = 48, 30
    cv = Canvas(w, h, "ecgbg")
    for x in range(0, w, 8):
        cv.rect(x, 0, 1, h, "#103324" if x % 40 else "#14442f")
    for y in range(0, h, 8):
        cv.rect(0, y, w, 1, "#103324" if y % 40 else "#14442f")
    pts = []
    x0 = 0
    for L, kind in beats:
        for x, dy in beat_points(L, kind):
            pts.append((x0 + x, base + dy))
        x0 += L
    # dedupe x collisions between beats
    clean = [pts[0]]
    for p in pts[1:]:
        if p[0] > clean[-1][0]:
            clean.append(p)
    pts = [(round(x), round(y)) for x, y in clean]
    pts[0] = (0, base)
    pts[-1] = (w - 1, base)
    cv.line(pts, "#1f6b45", 4)
    cv.line(pts, "ecg", 2)
    return cv


def make_ecg():
    out = SPR / "ecg"
    ecg_strip(192, [(96, "normal"), (96, "normal")]).save(out / "normal.png")      # 2 beats = base 72 BPM
    ecg_strip(192, [(64, "normal")] * 3).save(out / "fast.png")                    # 3 beats = base 120 BPM
    ecg_strip(192, [(192, "normal")]).save(out / "slow.png")                       # 1 beat  = base 40 BPM
    ecg_strip(384, [(84, "normal"), (70, "normal"), (60, "ectopic"), (110, "normal"), (60, "normal")]).save(out / "irregular.png")


# ====================================================================== UI
def nine(w, h, fill, border="ink", rim=None, hi=None, lo=None, notch=True, shadow=None):
    """Nine-slice-friendly box: 1px ink, optional rim, top highlight, bottom band."""
    cv = Canvas(w, h)
    cv.rect(0, 0, w, h, border)
    inner_x, inner_y, iw, ih = 1, 1, w - 2, h - 2
    if rim:
        cv.rect(1, 1, w - 2, h - 2, rim)
        inner_x, inner_y, iw, ih = 3, 3, w - 6, h - 6
        cv.rect(2, 2, w - 4, h - 4, border) if False else None
    cv.rect(inner_x, inner_y, iw, ih, fill)
    if hi:
        cv.rect(inner_x, inner_y, iw, 2, hi)
    if lo:
        cv.rect(inner_x, inner_y + ih - 3, iw, 3, lo)
    if notch:
        for (x, y) in ((0, 0), (w - 1, 0), (0, h - 1), (w - 1, h - 1)):
            cv.im.putpixel((x, y), (0, 0, 0, 0))
    return cv


def make_ui():
    ui = SPR / "ui"
    # panels (9-slice, inset 6)
    p = Canvas(24, 24)
    p.rect(0, 0, 24, 24, "ink")
    p.rect(1, 1, 22, 22, "night3")
    p.rect(3, 3, 18, 18, "ink")
    p.rect(4, 4, 16, 16, "night1")
    p.rect(4, 4, 16, 1, "#34294f")
    for (x, y) in ((0, 0), (23, 0), (0, 23), (23, 23)):
        p.im.putpixel((x, y), (0, 0, 0, 0))
    p.save(ui / "panel.png")
    d = Canvas(16, 16)
    d.rect(0, 0, 16, 16, "night3")
    d.rect(1, 1, 14, 14, "ink")
    d.save(ui / "panel_dark.png")
    # buttons (9-slice inset 6)
    nine(24, 24, "night2", "ink", None, "#4f4079", "#241b38").save(ui / "button.png")
    nine(24, 24, "#4d3f74", "ink", None, "#6a5aa0", "#2b2140").save(ui / "button_hover.png")
    nine(24, 24, "#33264f", "ink", None, "#2b2140", "#1a1423").save(ui / "button_pressed.png")
    nine(24, 24, "red", "ink", None, "#f06a80", "red2").save(ui / "button_primary.png")
    nine(24, 24, "#c43a52", "ink", None, "#f06a80", "red3").save(ui / "button_primary_pressed.png")
    # tabs
    for name, fill, hi in (("tab", "night1", "night2"), ("tab_active", "night3", "#7a6ca8")):
        t = Canvas(24, 24)
        t.rect(0, 2, 24, 22, "ink")
        t.rect(2, 0, 20, 2, "ink")
        t.rect(1, 3, 22, 21, "night3" if name == "tab_active" else "night2")
        t.rect(3, 3, 18, 21, fill)
        t.rect(3, 3, 18, 2, hi)
        t.save(ui / f"{name}.png")
    # cards: paper with ink border + drop shadow (9-slice inset 8)
    for name, fill in (("clue_card", "cream"), ("diagnosis_card", "paper")):
        c = Canvas(32, 32)
        c.rect(2, 2, 30, 30, (26, 20, 35, 90))   # shadow
        c.rect(0, 0, 30, 30, "ink")
        c.rect(2, 2, 26, 26, fill)
        c.rect(2, 2, 26, 1, "#ffffff") if name == "clue_card" else None
        c.save(ui / f"{name}.png")
    # letter paper
    lt = Canvas(48, 48)
    lt.rect(0, 0, 48, 48, "ink")
    lt.rect(2, 2, 44, 44, "#e6decb")
    lt.rect(2, 2, 44, 2, "#f6f0e0")
    lt.noise(2, 2, 44, 44, "#ddd4be", 0.05, 3)
    lt.poly([(48, 36), (48, 48), (36, 48)], "#c9bfa6")
    lt.poly([(47, 38), (47, 47), (38, 47)], "#e6decb") if False else None
    lt.save(ui / "letter_paper.png")
    # pins (12x12)
    for name, col in (("pin_red", "red"), ("pin_blue", "blue")):
        pn = Canvas(12, 12)
        pn.circle(5, 5, 5, shade(col, -0.5))
        pn.circle(5, 5, 4, col)
        pn.rect(3, 2, 3, 2, shade(col, 0.45))
        pn.circle(6, 6, 1, shade(col, -0.35))
        pn.outline("ink")
        pn.save(ui / f"{name}.png")
    # map pins (14x14)
    for name, shape, col in (("map_pin_fever", "sq", "red"), ("map_pin_bone", "ci", "blue"),
                             ("map_pin_cold", "sq", "cream"), ("map_pin_other", "di", "yellow")):
        pn = Canvas(14, 14)
        if shape == "sq":
            pn.rect(1, 1, 12, 12, "ink")
            pn.rect(3, 3, 8, 8, col)
            pn.rect(3, 3, 8, 2, shade(col, 0.35))
        elif shape == "ci":
            pn.circle(6, 6, 6, "ink")
            pn.circle(6, 6, 4, col)
            pn.rect(4, 3, 3, 2, shade(col, 0.45))
        else:
            pn.poly([(6, 0), (13, 6), (6, 13), (0, 6)], "ink")
            pn.poly([(6, 3), (10, 6), (6, 10), (3, 6)], col)
        pn.save(ui / f"{name}.png")
    # hearts 16x16
    heart = ["0011001100", "0111111110", "1111111111", "1111111111", "0111111110", "0011111100", "0001111000", "0000110000"]
    for name, full in (("heart_full", True), ("heart_empty", False)):
        h = Canvas(16, 16)
        for y, row in enumerate(heart):
            for x, ch in enumerate(row):
                if ch == "1":
                    h.rect(3 + x, 4 + y, 1, 1, ("red" if full else "night2"))
        if full:
            h.rect(5, 5, 2, 1, "#f48a9c"), h.rect(4, 6, 1, 1, "#f48a9c")
            for y in range(7, 11):
                h.px(11 - (y - 7), y, "red2")
        h.outline("ink")
        h.save(ui / f"{name}.png")
    # stamps (rotated)
    for name, text, col in (("stamp_cured", "CURED", "green"), ("stamp_worse", "WORSE", "red")):
        s = Canvas(72, 40)
        s.box(0, 0, 72, 40, col, 3)
        s.box(5, 5, 62, 30, col, 1)
        s.text(36, 20, text, 12, col, "Silkscreen-Bold.ttf", anchor="mm")
        r = s.im.rotate(8, resample=Image.NEAREST, expand=True)
        out = Canvas(r.width, r.height)
        out.im = r
        out.save(ui / f"{name}.png")
    # magnifier lens 64x64 (transparent glass)
    lz = Canvas(64, 64)
    lz.circle(26, 26, 24, "ink")
    lz.circle(26, 26, 22, "#b88a3e")
    lz.circle(26, 26, 18, "ink")
    lz.d.ellipse([9, 9, 43, 43], fill=(159, 215, 238, 70))
    lz.d.ellipse([9, 9, 43, 43], outline=rgb("#e0b868"), width=1)
    for a in range(200, 250, 3):
        lz.px(round(26 + 20 * math.cos(math.radians(a))), round(26 + 20 * math.sin(math.radians(a))), "cream")
    taper(lz, (43, 43), (60, 60), 3, 3, "ink")
    taper(lz, (43, 43), (59, 59), 2, 2, "wood2")
    lz.save(ui / "xray_lens.png")
    # fog patches for the map (stepped, translucent)
    for i, (w, h) in enumerate(((160, 40), (112, 28), (200, 48))):
        f = Canvas(w, h)
        r = random.Random(30 + i)
        rows = h // 8
        for k in range(rows):
            il = r.randrange(0, w // 4)
            ir = r.randrange(0, w // 4)
            f.rect(il, k * 8, w - il - ir, 8, (185, 176, 207, 92))
        f.save(ui / f"fog_patch_{'abc'[i]}.png")


# ====================================================================== main
def main():
    tools = {"xray": tool_xray, "stethoscope": tool_stethoscope, "thermometer": tool_thermometer,
             "microscope": tool_microscope, "chart": tool_chart}
    for k, fn in tools.items():
        fn().save(SPR / "tools" / f"{k}.png")
    big_stethoscope().save(SPR / "tools" / "big_stethoscope.png")
    big_thermometer().save(SPR / "tools" / "big_thermometer.png")
    big_microscope_frame().save(SPR / "tools" / "big_microscope.png")
    big_xray_lightbox().save(SPR / "tools" / "big_xray.png")
    big_ecg_monitor().save(SPR / "tools" / "big_ecg.png")
    regions = make_xrays()
    make_blood()
    make_ecg()
    make_ui()
    print("\nX-ray regions (image-local px, film 256x160):")
    for k, v in regions.items():
        print(" ", k, v)


if __name__ == "__main__":
    main()


