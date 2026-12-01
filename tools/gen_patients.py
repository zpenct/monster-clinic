"""Monster Clinic: procedural patient sprite sheets.

    python3 tools/gen_patients.py public/assets/sprites/patients              # shipped: gloom, 128
    python3 tools/gen_patients.py docs/art-options --style all --sizes 64,128 # all options

Writes <patient>_<size>.png (or <style>/<patient>_<size>.png with --style all):
a horizontal strip of FRAMES frames, each SIZE x SIZE, for the idle
"feeling unwell" animation.

Every patient is described once in a 64x64 "unit" space using simple shapes
(super-ellipses and polygons). The renderer rasterises those shapes at the
target size, shades them with a light from the upper left (the clinic lamp),
then applies the style: colour ramps, dithering, outlines.
Change a colour, a shape or a frame timing here and re-run: no hand redraw.
"""
import argparse
import colorsys
from pathlib import Path

import numpy as np
from PIL import Image

FRAMES = 6

# ------------------------------------------------------------------ colours
BASE = {
    # vampire
    "vskin": "#d6d2e6", "vhair": "#2f2a4d", "cape": "#8e2648", "coat": "#2c2342",
    "shirt": "#efe8dc", "gem": "#e0435b", "bags": "#8d7fb3", "iris": "#c2304a",
    "mouth": "#5e1a33", "fang": "#ffffff", "breath": "#dbe6f3",
    # mummy
    "band": "#e2d6be", "void": "#1c1626", "glow": "#ffd23f", "sling": "#3d8fd1",
    "pain": "#ffe14d", "tear": "#86d8ff",
    # werewolf
    "fur": "#b9844f", "furd": "#7f5634", "snout": "#e6d0ae", "nose": "#2b1d19",
    "earin": "#d98b8e", "tongue": "#e3607b", "flush": "#ec4a62", "weye": "#ffd23f",
    "plaid": "#6a40b0", "plaidl": "#9c6ee6", "sweat": "#8fdcff", "heat": "#ff9b5c",
    # frank (arrhythmia)
    "green": "#b8dc6e", "green2": "#79b04a", "night1": "#2b2140", "night2": "#3d2f5c",
    # skeleton (osteoporosis)
    "bone": "#f2efe4", "bone2": "#cfc8b4", "purple": "#9b5de5", "purple2": "#6a3fb0", "paper3": "#8f8270",
    # ghost (hypothermia)
    "pale": "#e6e1ef", "pale2": "#b9b0cf", "iceblue": "#cfe6f4", "frost": "#e8f6ff", "blue": "#4cc9f0", "blue2": "#2a7fb0",
    # UI/shared
    "white": "#fff7e8", "ink": "#1a1423", "yellow": "#ffd23f", "cream": "#fff7e8",
    # Palette colors from art-and-audio.md
    "night0": "#16213e", "night3": "#574a7d",
    "mist": "#b9b0cf", "lilac": "#8f7fc0", "paper": "#e8e0d0", "paper2": "#c2b6a3",
    "red": "#e0435b", "red2": "#a8324f", "red3": "#6e1f3a",
    "orange": "#f29e4c",
    "cork": "#b07a45", "wood": "#6b4a2e", "wood2": "#9c6b3f", "wood3": "#4a321f",
}

STYLES = {
    "storybook": {
        "label": "Moonlit Storybook", "outline": "#1a1423", "sat": 0.85,
        "levels": [(0.30, 1), (0.42, "d12"), (0.80, 2), (1.01, 3)],
        "inner_edges": True, "selout": False, "thick": False, "rim": False, "specks": False,
    },
    "arcade": {
        "label": "Candy Arcade", "outline": "#110c1a", "sat": 1.25,
        "levels": [(0.46, 1), (1.01, 2)],
        "inner_edges": True, "selout": False, "thick": True, "rim": False, "specks": True,
    },
    "gloom": {
        "label": "Lamplight Gloom", "outline": None, "sat": 0.70,
        "levels": [(0.20, 0), (0.38, 1), (0.68, 2), (1.01, 3)],
        "inner_edges": False, "selout": True, "thick": False, "rim": True, "specks": False,
    },
}

BAYER = np.array([[0, 8, 2, 10], [12, 4, 14, 6], [3, 11, 1, 9], [15, 7, 13, 5]]) / 16.0
LIGHT = np.array([-0.55, -0.62, 0.56])
LIGHT = LIGHT / np.linalg.norm(LIGHT)


def hex_rgb(h):
    h = h.lstrip("#")
    return tuple(int(h[i:i + 2], 16) / 255 for i in (0, 2, 4))


def to_hex(rgb):
    return "#" + "".join(f"{max(0, min(255, round(c * 255))):02x}" for c in rgb)


def make_ramp(hexcol, sat_mul):
    """4 colours: deep shadow, shadow, base, highlight. Shadows shift toward
    violet, highlights toward warm lamp yellow (hue shifting)."""
    r, g, b = hex_rgb(hexcol)
    h, l, s = colorsys.rgb_to_hls(r, g, b)
    s = min(1, s * sat_mul)

    def shift(dh_to, amt, dl, ds):
        hh = h + (((dh_to - h + 0.5) % 1) - 0.5) * amt
        return colorsys.hls_to_rgb(hh % 1, max(0, min(1, l + dl)), max(0, min(1, s + ds)))

    return [
        shift(0.72, 0.30, -0.30, 0.05),
        shift(0.72, 0.15, -0.15, 0.03),
        colorsys.hls_to_rgb(h, l, s),
        shift(0.13, 0.20, +0.11, -0.04),
    ]


# ------------------------------------------------------------------ shapes
def E(cx, cy, rx, ry, key, p=2.0, rot=0.0, shade=True, flat=False, level=None, only=None, within=None):
    return {"k": "e", "cx": cx, "cy": cy, "rx": rx, "ry": ry, "p": p, "rot": rot,
            "key": key, "shade": shade, "flat": flat, "level": level, "only": only, "within": within}


def P(pts, key, shade=False, flat=False, level=None, only=None, within=None):
    return {"k": "p", "pts": pts, "key": key, "shade": shade, "flat": flat,
            "level": level, "only": only, "within": within}


def mask_e(s, X, Y):
    c, sn = np.cos(s["rot"]), np.sin(s["rot"])
    dx, dy = X - s["cx"], Y - s["cy"]
    ux = (dx * c + dy * sn) / s["rx"]
    uy = (-dx * sn + dy * c) / s["ry"]
    m = (np.abs(ux) ** s["p"] + np.abs(uy) ** s["p"]) <= 1.0
    rr = np.clip(ux * ux + uy * uy, 0, 1)
    nz = np.sqrt(1 - rr)
    nx = ux * c - uy * sn
    ny = ux * sn + uy * c
    t = np.clip((nx * LIGHT[0] + ny * LIGHT[1] + nz * LIGHT[2]) * 0.5 + 0.5, 0, 1)
    return m, t


def mask_p(s, X, Y):
    pts = s["pts"]
    m = np.zeros(X.shape, bool)
    n = len(pts)
    j = n - 1
    for i in range(n):
        xi, yi = pts[i]
        xj, yj = pts[j]
        cond = ((yi > Y) != (yj > Y)) & (X < (xj - xi) * (Y - yi) / ((yj - yi) + 1e-9) + xi)
        m ^= cond
        j = i
    return m, np.full(X.shape, 0.62)


# ------------------------------------------------------------------ patients
def vampire(f, size):
    br = [0, 0, 1, 1, 1, 0][f]                       # breathing (units)
    sway = [0, 0, 0, 0.5, 0.5, 0][f]
    lid = [0.25, 0.45, 0.65, 0.85, 0.55, 0.30][f]    # droopy eyelids
    exhale = f in (3, 4)
    hy = 24 + br * 0.5
    hx = 32 + sway
    S = [
        P([(4, 64), (9, 40), (21, 35), (23, 64)], "cape", shade=False),
        P([(60, 64), (55, 40), (43, 35), (41, 64)], "cape", shade=False),
        E(32, 60 + br * 0.5, 27, 13, "coat", p=3),
        P([(26, 47 + br * 0.5), (32, 60), (38, 47 + br * 0.5)], "shirt", flat=True),
        E(32, 51 + br * 0.5, 1.6, 1.8, "gem", shade=False, flat=True),
        E(32, 41 + br * 0.5, 4.5, 6, "vskin", p=4),
        P([(hx - 12, 22 + br * .5), (hx - 18, 14 + br * .5), (hx - 11, 28 + br * .5)], "vskin"),
        P([(hx + 12, 22 + br * .5), (hx + 18, 14 + br * .5), (hx + 11, 28 + br * .5)], "vskin"),
        E(hx, hy, 12.5, 14.5, "vskin"),
        E(hx, hy - 10, 13.5, 8, "vhair", p=2.4),
        P([(hx - 6.5, hy - 11), (hx, hy - 3), (hx + 6.5, hy - 11)], "vhair"),
        P([(hx - 13, hy - 9), (hx - 12.5, hy + 1), (hx - 10, hy - 8)], "vhair"),
        P([(hx + 13, hy - 9), (hx + 12.5, hy + 1), (hx + 10, hy - 8)], "vhair"),
    ]
    for ex in (hx - 5.5, hx + 5.5):
        ey = hy + 1
        S += [
            E(ex, ey + 3.2, 3.4, 1.3, "bags", shade=False, flat=True),
            E(ex, ey, 2.8, 2.1, "white", shade=False, flat=True),
            E(ex + 0.2, ey + 0.4, 1.2, 1.5, "iris", shade=False, flat=True),
            P([(ex - 3, ey - 2.4), (ex + 3, ey - 2.4), (ex + 3, ey - 2.4 + 4.6 * lid), (ex - 3, ey - 2.4 + 4.6 * lid)],
              "vskin", flat=True, level=2),
            P([(ex - 3, ey - 2.4 + 4.6 * lid), (ex + 3, ey - 2.4 + 4.6 * lid), (ex + 3, ey - 1.8 + 4.6 * lid), (ex - 3, ey - 1.8 + 4.6 * lid)],
              "vhair", flat=True, only=128),
        ]
    mo = 2.2 if exhale else 0.8
    S += [
        E(hx, hy + 8, 3, mo, "mouth", shade=False, flat=True),
        P([(hx - 2.4, hy + 8), (hx - 1.4, hy + 8), (hx - 1.9, hy + 10.2)], "fang", flat=True),
        P([(hx + 1.4, hy + 8), (hx + 2.4, hy + 8), (hx + 1.9, hy + 10.2)], "fang", flat=True),
    ]
    if exhale:
        k = 0 if f == 3 else 1
        S += [E(hx + 9 + k * 3, hy + 9 - k, 2.2 + k, 1.6 + k * .6, "breath", shade=False, flat=True),
              E(hx + 13 + k * 3, hy + 7 - k, 1.4, 1.1, "breath", shade=False, flat=True)]
    return S


def mummy(f, size):
    wince = f in (2, 3)
    tw = [0, 0, -0.6, 0.6, 0, 0][f] if wince else 0
    hx, hy = 32 + tw, 24
    drop = [None, None, 16, 18.5, 21, None][f]
    S = [
        E(32, 60, 27, 13, "band", p=3),
        E(32, 42, 8, 8, "band", p=3.5),
        E(hx, hy, 12.5, 14.5, "band"),
    ]
    for i, y in enumerate((12, 16.5, 31, 35)):
        S.append(P([(hx - 13, y), (hx + 13, y - 2.2), (hx + 13, y - 1.3), (hx - 13, y + 0.9)], "band", flat=True, level=1, within="band"))
    for y in (52, 57, 62):
        S.append(P([(5, y), (59, y + 2.6), (59, y + 3.6), (5, y + 1)], "band", flat=True, level=1, within="band"))
    S.append(P([(hx - 12.5, hy - 4.5), (hx + 12.5, hy - 5.5), (hx + 12.5, hy + 2.5), (hx - 12.5, hy + 3.5)], "void", flat=True, within="band"))
    if wince:
        for ex, d in ((hx - 5.5, 1), (hx + 5.5, -1)):
            S.append(P([(ex - 2.6 * d, hy - 3), (ex + 2.6 * d, hy - 1), (ex - 2.6 * d, hy + 1),
                        (ex - 2.6 * d, hy + 0.1), (ex + 1.2 * d, hy - 1), (ex - 2.6 * d, hy - 2.1)], "glow", flat=True))
        S += [P([(46, 42), (49, 37), (50, 42), (55, 40), (51, 45), (55, 49), (49, 47), (47, 52), (46, 46), (41, 46)], "pain", flat=True)]
    else:
        for ex in (hx - 5.5, hx + 5.5):
            S.append(E(ex, hy - 0.8, 2.2, 1.7, "glow", shade=False, flat=True))
            S.append(E(ex - 0.6, hy - 1.3, 0.7, 0.6, "white", shade=False, flat=True, only=128))
    S += [
        P([(9, 64), (40, 40), (44, 42), (16, 64)], "sling", flat=True, level=1),
        P([(14, 64), (17, 49), (46, 46), (50, 64)], "sling"),
        E(30, 52, 15, 4.2, "band", p=3.5),
        P([(16, 50), (44, 51), (44, 52), (16, 51)], "band", flat=True, level=1, only=128),
        E(45, 52, 3.4, 3.6, "band"),
    ]
    if drop is not None:
        S += [P([(hx + 12, drop - 3.2), (hx + 10.6, drop), (hx + 13.4, drop)], "tear", flat=True),
              E(hx + 12, drop + 0.6, 1.5, 1.5, "tear", shade=False, flat=True)]
    return S


def werewolf(f, size):
    pant = [0, 1, 0, 1, 0, 1][f]
    shiv = [0, 0.5, 0, -0.5, 0, 0][f]
    hx, hy = 32 + shiv, 25
    S = [
        E(32, 60, 27, 13, "plaid", p=3),
    ]
    for x in (12, 20, 28, 36, 44, 52):
        S.append(P([(x, 48), (x + 2, 48), (x + 2, 64), (x, 64)], "plaidl", flat=True, level=2, within="plaid"))
    S.append(P([(6, 56), (58, 56), (58, 58), (6, 58)], "plaidl", flat=True, level=1, within="plaid"))
    S += [
        E(32, 42, 5.5, 6, "fur", p=4),
        P([(hx - 13, hy - 6), (hx - 12, hy - 22), (hx - 4, hy - 12)], "fur"),
        P([(hx + 13, hy - 6), (hx + 12, hy - 22), (hx + 4, hy - 12)], "fur"),
        P([(hx - 11.5, hy - 9), (hx - 11, hy - 18), (hx - 6.5, hy - 12)], "earin", flat=True),
        P([(hx + 11.5, hy - 9), (hx + 11, hy - 18), (hx + 6.5, hy - 12)], "earin", flat=True),
        P([(hx - 13, hy + 2), (hx - 18, hy + 8), (hx - 11, hy + 9)], "furd"),
        P([(hx + 13, hy + 2), (hx + 18, hy + 8), (hx + 11, hy + 9)], "furd"),
        E(hx, hy, 13.5, 13.5, "fur"),
        P([(hx - 4, hy - 13), (hx - 1, hy - 8), (hx + 1, hy - 13), (hx + 4, hy - 8), (hx + 6, hy - 12.5), (hx + 3, hy - 14)], "furd", flat=True),
        E(hx, hy + 6, 7, 5.5, "snout"),
        E(hx, hy + 2.5, 2.6, 1.8, "nose", shade=False, flat=True),
        E(hx - 0.8, hy + 2, 0.8, 0.5, "white", shade=False, flat=True, only=128),
        E(hx, hy + 9 + pant * 0.5, 3.4, 1.6 + pant, "mouth", shade=False, flat=True),
        E(hx + 0.5, hy + 10.5 + pant * 1.5, 1.7, 1.6 + pant * 0.6, "tongue", shade=False, flat=True),
        E(hx - 9, hy + 5, 3, 1.8, "flush", shade=False, flat=True),
        E(hx + 9, hy + 5, 3, 1.8, "flush", shade=False, flat=True),
    ]
    blink = f == 4
    for ex in (hx - 5.5, hx + 5.5):
        if blink:
            S.append(P([(ex - 2.6, hy - 1.6), (ex + 2.6, hy - 1.6), (ex + 2.6, hy - 0.6), (ex - 2.6, hy - 0.6)], "ink", flat=True))
        else:
            S += [E(ex, hy - 1.5, 2.5, 2, "weye", shade=False, flat=True),
                  E(ex, hy - 1.1, 0.9, 1.4, "ink", shade=False, flat=True),
                  P([(ex - 3, hy - 4), (ex + 3, hy - 4), (ex + 3, hy - 2), (ex - 3, hy - 2)], "fur", flat=True, level=1)]
    for sx, phase in ((hx - 11, 0), (hx + 11.5, 3)):
        y = 10 + ((f + phase) % FRAMES) * 2.2
        S += [P([(sx, y - 3), (sx - 1.4, y), (sx + 1.4, y)], "sweat", flat=True),
              E(sx, y + 0.6, 1.5, 1.6, "sweat", shade=False, flat=True)]
    for i, x in enumerate((hx - 6, hx, hx + 6)):
        o = ((f + i) % 2) * 1.2
        S.append(P([(x - 0.6, 6 - o), (x + 0.6, 6 - o), (x + 1.6, 3.5 - o), (x + 0.6, 1 - o), (x - 0.6, 1 - o), (x + 0.4, 3.5 - o)],
                   "heat", flat=True))
    return S


def frank(f, size):
    """Franky (arrhythmia): green flat-top head joined to the body by a thick neck,
    stitched scar, neck bolts, dark jacket. A small heart on the chest blinks
    off-beat (F1, F2, F4 only); eyes widen on the skipped beat (F3)."""
    hx, hy = 32, 22
    wide = f == 3
    S = [
        E(32, 60, 27, 14, "night2", p=3),
        P([(24, 45), (32, 62), (40, 45)], "paper3", flat=True),
        P([(17, 46), (25, 45), (32, 64), (20, 64)], "night1"),
        P([(47, 46), (39, 45), (32, 64), (44, 64)], "night1"),
        E(32, 41, 7.5, 7.5, "green2", p=3),
        E(hx - 9.5, 41, 2.1, 2.6, "paper3", shade=False, flat=True),
        E(hx + 9.5, 41, 2.1, 2.6, "paper3", shade=False, flat=True),
        P([(hx - 12.5, 40), (hx - 8, 40), (hx - 8, 42), (hx - 12.5, 42)], "paper3", flat=True),
        P([(hx + 8, 40), (hx + 12.5, 40), (hx + 12.5, 42), (hx + 8, 42)], "paper3", flat=True),
        E(hx - 14.2, 22, 2, 3.2, "green2"),
        E(hx + 14.2, 22, 2, 3.2, "green2"),
        E(hx, hy, 14.5, 16.5, "green", p=3.0),
        E(hx, hy - 11.5, 14.8, 6, "vhair", p=2.6),
        P([(hx - 14, hy - 8), (hx - 6, hy - 6), (hx, hy - 9), (hx + 6, hy - 6), (hx + 14, hy - 8),
           (hx + 14, hy - 12), (hx - 14, hy - 12)], "vhair", flat=True, level=1),
        # scar with stitches
        P([(hx - 8, hy - 4.2), (hx + 8, hy - 4.2), (hx + 8, hy - 3), (hx - 8, hy - 3)], "ink", flat=True),
    ]
    for sx in (-6, -2, 2, 6):
        S.append(P([(hx + sx - 0.5, hy - 6), (hx + sx + 0.5, hy - 6), (hx + sx + 0.5, hy - 1.4), (hx + sx - 0.5, hy - 1.4)], "ink", flat=True))
    for ex in (hx - 5.5, hx + 5.5):
        ey = hy + 2
        rr = 3.4 if wide else 2.8
        S += [
            P([(ex - 3.6, ey - 3.8), (ex + 3.6, ey - 3.8), (ex + 3.6, ey - 2.8), (ex - 3.6, ey - 2.8)], "ink", flat=True),
            E(ex, ey, rr, rr + 0.5, "white", shade=False, flat=True),
            E(ex + (0.3 if wide else 0), ey + 0.2, 1.1 if wide else 1.4, 1.1 if wide else 1.6, "ink", shade=False, flat=True),
        ]
    S += [
        E(hx, hy + 7, 1.8, 2.2, "green2", shade=False, flat=True),
        P([(hx - 5.5, hy + 11), (hx + 5.5, hy + 11), (hx + 5.5, hy + 12), (hx - 5.5, hy + 12)], "ink", flat=True),
    ]
    for sx in (-4, -1.5, 1.5, 4):
        S.append(P([(hx + sx - 0.4, hy + 10), (hx + sx + 0.4, hy + 10), (hx + sx + 0.4, hy + 13), (hx + sx - 0.4, hy + 13)], "ink", flat=True))
    if f in (1, 2, 4):
        s = 1.25 if f == 2 else 1.0
        S += [E(30.2, 54, 1.9 * s, 1.9 * s, "gem", shade=False, flat=True),
              E(33.8, 54, 1.9 * s, 1.9 * s, "gem", shade=False, flat=True),
              P([(28.4, 54.8), (35.6, 54.8), (32, 59.2 * 1.0)], "gem", flat=True)]
    return S


def skeleton(f, size):
    """Grandma Bonnie (osteoporosis): skull with grey hair bun and reading glasses,
    neck vertebrae, purple shawl over the ribs. Slow sway, hand to lower back on
    F3-F4, small creak lines near the hip, glasses glint on F5."""
    sway = [0, -0.5, 0, 0.5, 0.5, 0][f]
    back = f in (3, 4)
    hx = 32 + sway
    S = [
        # shawl and shoulders
        P([(6, 64), (8, 49), (20, 43), (44, 43), (56, 49), (58, 64)], "purple2"),
        P([(10, 64), (11, 52), (20, 46), (44, 46), (53, 52), (54, 64)], "purple", flat=True, level=2),
        # open V showing ribs
        P([(24, 44), (40, 44), (32, 60)], "bone2"),
    ]
    for ry in (48, 51.5, 55):
        S.append(P([(hx - 6 + (ry - 48) * 0.8, ry), (hx + 6 - (ry - 48) * 0.8, ry), (hx + 6 - (ry - 48) * 0.8, ry + 0.9), (hx - 6 + (ry - 48) * 0.8, ry + 0.9)], "ink", flat=True))
    S += [
        # shawl fringe
        P([(6, 62), (58, 62), (58, 64), (6, 64)], "purple2", flat=True, level=1),
    ]
    for fx in range(8, 58, 5):
        S.append(P([(fx, 62), (fx + 1.6, 62), (fx + 1.6, 64), (fx, 64)], "purple", flat=True, level=3))
    # neck vertebrae
    for ny in (37.5, 40.5, 43.5):
        S.append(E(hx, ny, 3.6, 1.7, "bone2"))
    S += [
        # hair bun + cap
        E(hx, 6.5, 5.5, 4.8, "paper3"),
        E(hx, 13, 14, 7, "paper3", p=2.4),
        # skull + jaw
        E(hx, 22, 13, 13.5, "bone"),
        E(hx, 12.5, 14, 4.5, "paper3", p=2.4),
        E(hx, 33.5, 8, 4.2, "bone2"),
        P([(hx - 6, 32.6), (hx + 6, 32.6), (hx + 6, 33.4), (hx - 6, 33.4)], "ink", flat=True),
    ]
    for tx in (-4.5, -1.5, 1.5, 4.5):
        S.append(P([(hx + tx - 0.35, 32.6), (hx + tx + 0.35, 32.6), (hx + tx + 0.35, 35.6), (hx + tx - 0.35, 35.6)], "ink", flat=True))
    S += [P([(hx - 1.8, 27.6), (hx + 1.8, 27.6), (hx, 24.4)], "ink", flat=True)]
    for ex in (hx - 6.2, hx + 6.2):
        S += [
            E(ex, 22, 5.4, 4.6, "paper3", shade=False, flat=True),
            E(ex, 22, 4.4, 3.7, "bone", shade=False, flat=True, level=3),
            E(ex, 22.2, 2.4, 2.7, "ink", shade=False, flat=True),
        ]
    S += [
        P([(hx - 1.3, 21), (hx + 1.3, 21), (hx + 1.3, 22), (hx - 1.3, 22)], "paper3", flat=True),
        P([(hx - 13.5, 21), (hx - 11.4, 21), (hx - 11.4, 22), (hx - 13.5, 22)], "paper3", flat=True),
        P([(hx + 11.4, 21), (hx + 13.5, 21), (hx + 13.5, 22), (hx + 11.4, 22)], "paper3", flat=True),
        # hands holding the shawl
        E(hx - 16, 55, 3.6, 3.4, "bone"),
        E(hx + 16.5, 58 if back else 54, 3.6, 3.4, "bone"),
    ]
    if f in (2, 3, 4):
        for k in (0, 1):
            y = 47 + k * 3
            S.append(P([(hx + 22, y), (hx + 25, y - 1.6), (hx + 25, y - 0.6), (hx + 22.6, y + 0.8)], "paper2", flat=True, only=128))
            S.append(P([(hx - 22, y), (hx - 25, y - 1.6), (hx - 25, y - 0.6), (hx - 22.6, y + 0.8)], "paper2", flat=True, only=128))
    if f == 5:
        S += [E(hx - 8, 20.2, 1.1, 0.9, "yellow", shade=False, flat=True),
              P([(hx - 8, 18), (hx - 7.6, 19.8), (hx - 6, 20.2), (hx - 7.6, 20.6), (hx - 8, 22.4), (hx - 8.4, 20.6), (hx - 10, 20.2), (hx - 8.4, 19.8)], "yellow", flat=True)]
    return S


def ghost(f, size):
    """Boo (hypothermia): bed-sheet ghost with a blue scarf. Shivering wobble +-1 px,
    chattering mouth, frost specks, bluer tint on F3-F4."""
    import random
    wobble = [0, -1, 1, -1, 1, 0][f]
    hx = 32 + wobble
    cold = f in (3, 4)
    body = "iceblue" if cold else "white"
    mouth_open = f % 2 == 0
    S = [
        # sheet: dome head + flowing body with a wavy hem
        E(hx, 24, 15.5, 17, body, p=2.3),
        P([(hx - 15, 26), (hx + 15, 26), (hx + 20, 60), (hx + 15.5, 62.5), (hx + 11, 59.5), (hx + 6, 62.5),
           (hx + 1, 59.5), (hx - 4, 62.5), (hx - 9, 59.5), (hx - 14, 62.5), (hx - 20, 59.5)], body),
        # stubby arms under the sheet
        E(hx - 17.5, 44, 3.4, 6.5, body, p=2.2),
        E(hx + 17.5, 44, 3.4, 6.5, body, p=2.2),
        # scarf
        P([(hx - 14.5, 36), (hx + 14.5, 36), (hx + 15.5, 41), (hx - 15.5, 41)], "blue", shade=False, flat=True),
        P([(hx - 15, 38.5), (hx + 15, 38.5), (hx + 15, 39.5), (hx - 15, 39.5)], "blue2", flat=True, only=128),
        P([(hx + 8, 40), (hx + 13, 40), (hx + 14, 52), (hx + 9, 52)], "blue", shade=False, flat=True),
        P([(hx + 9, 50), (hx + 14, 50), (hx + 14, 52), (hx + 9, 52)], "blue2", flat=True),
    ]
    for ex in (hx - 6.5, hx + 6.5):
        S += [E(ex, 22, 3.2, 3.9, "ink", shade=False, flat=True),
              E(ex - 0.8, 20.8, 1.0, 1.2, "white", shade=False, flat=True, only=128)]
    S.append(E(hx - 10.5, 29, 2.6, 1.6, "blue", shade=False, flat=True, level=3))
    S.append(E(hx + 10.5, 29, 2.6, 1.6, "blue", shade=False, flat=True, level=3))
    if mouth_open:
        S.append(E(hx, 31, 2.6, 2.4, "ink", shade=False, flat=True))
    else:
        S.append(P([(hx - 2.2, 30.5), (hx + 2.2, 30.5), (hx + 2.2, 31.7), (hx - 2.2, 31.7)], "ink", flat=True))
    rnd = random.Random(7 + f)
    for _ in range(7):
        fx = hx - 22 + rnd.randint(0, 44)
        fy = 12 + rnd.randint(0, 48)
        S.append(E(fx, fy, 0.9, 0.9, "frost", shade=False, flat=True, only=128))
    return S


PATIENTS = {"vampire": vampire, "mummy": mummy, "werewolf": werewolf, "frank": frank, "skeleton": skeleton, "ghost": ghost}


# ------------------------------------------------------------------ render
def render(shapes, size, style):
    u = size / 64.0
    ys, xs = np.mgrid[0:size, 0:size]
    X = (xs + 0.5) / u
    Y = (ys + 0.5) / u
    key = np.full((size, size), "", dtype=object)
    tt = np.zeros((size, size))
    sid = np.full((size, size), -1)
    flat = np.zeros((size, size), bool)
    lvl = np.full((size, size), -1)
    for i, s in enumerate(shapes):
        if s.get("only") and s["only"] != size:
            continue
        m, t = (mask_e if s["k"] == "e" else mask_p)(s, X, Y)
        if s.get("within"):
            m &= (key == s["within"])
        if not s["shade"]:
            t = np.full(X.shape, 0.66)
        key[m] = s["key"]
        tt[m] = t[m]
        sid[m] = i
        flat[m] = s["flat"]
        lvl[m] = -1 if s["level"] is None else s["level"]

    ramps = {k: make_ramp(v, style["sat"]) for k, v in BASE.items()}
    img = np.zeros((size, size, 4))
    filled = sid >= 0
    bay = BAYER[ys % 4, xs % 4]

    level = np.full((size, size), 2)
    for y in range(size):
        for x in range(size):
            if not filled[y, x]:
                continue
            if lvl[y, x] >= 0:
                level[y, x] = lvl[y, x]
                continue
            t = tt[y, x]
            if flat[y, x]:
                level[y, x] = 2
                continue
            for thr, out in style["levels"]:
                if t < thr:
                    if out == "d12":
                        level[y, x] = 1 if bay[y, x] > (t - 0.30) / 0.12 else 2
                    else:
                        level[y, x] = out
                    break
            if style["specks"] and t > 0.93:
                level[y, x] = 3

    if style["inner_edges"]:
        for y in range(size):
            for x in range(size):
                if not filled[y, x] or flat[y, x]:
                    continue
                for dx, dy in ((1, 0), (0, 1), (-1, 0), (0, -1)):
                    nx, ny = x + dx, y + dy
                    if 0 <= nx < size and 0 <= ny < size and filled[ny, nx] and not flat[ny, nx] \
                            and key[ny, nx] != key[y, x] and sid[ny, nx] > sid[y, x]:
                        level[y, x] = -9
                        break

    out_col = hex_rgb(style["outline"]) if style["outline"] else None
    for y in range(size):
        for x in range(size):
            if filled[y, x]:
                if level[y, x] == -9:
                    c = out_col if style["thick"] else ramps[key[y, x]][0]
                else:
                    c = ramps[key[y, x]][level[y, x]]
                img[y, x, :3] = c
                img[y, x, 3] = 1

    if style["rim"]:
        warm = hex_rgb("#ffd9a0")
        for y in range(size):
            for x in range(1, size):
                if filled[y, x] and not filled[y, x - 1] and not flat[y, x] and y < size * 0.8:
                    img[y, x, :3] = np.clip(np.array(img[y, x, :3]) * 0.4 + np.array(warm) * 0.6, 0, 1)

    passes = 2 if (style["thick"] and size >= 128) else 1
    for _ in range(passes):
        a = img[:, :, 3] > 0
        add = []
        for y in range(size):
            for x in range(size):
                if a[y, x]:
                    continue
                for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)):
                    nx, ny = x + dx, y + dy
                    if 0 <= nx < size and 0 <= ny < size and a[ny, nx]:
                        if style["selout"] and filled[ny, nx]:
                            c = np.array(ramps[key[ny, nx]][0]) * 0.55
                        elif style["selout"]:
                            c = np.array(img[ny, nx, :3]) * 0.5
                        else:
                            c = out_col
                        add.append((y, x, c))
                        break
        for y, x, c in add:
            img[y, x, :3] = c
            img[y, x, 3] = 1
    return Image.fromarray((img * 255).round().astype(np.uint8), "RGBA")


def main():
    ap = argparse.ArgumentParser(description="Generate patient sprite sheets.")
    ap.add_argument("out", nargs="?", default="public/assets/sprites/patients")
    ap.add_argument("--style", default="gloom", help="gloom | storybook | arcade | all")
    ap.add_argument("--sizes", default="128", help="comma list, e.g. 64,128")
    ap.add_argument("--patients", default="all", help="comma list of patient names, or all")
    a = ap.parse_args()
    out = Path(a.out)
    styles = list(STYLES) if a.style == "all" else [a.style]
    sizes = [int(x) for x in a.sizes.split(",")]
    names = list(PATIENTS) if a.patients == "all" else a.patients.split(",")
    for sname in styles:
        style = STYLES[sname]
        for pname in names:
            fn = PATIENTS[pname]
            for size in sizes:
                strip = Image.new("RGBA", (size * FRAMES, size), (0, 0, 0, 0))
                for f in range(FRAMES):
                    strip.paste(render(fn(f, size), size, style), (f * size, 0))
                p = (out / sname if a.style == "all" else out) / f"{pname}_{size}.png"
                p.parent.mkdir(parents=True, exist_ok=True)
                strip.save(p)
                print("wrote", p)


if __name__ == "__main__":
    main()
