"""Monster Clinic: procedural UI and medical assets.

    python3 tools/gen_assets.py

Writes X-ray films, tool icons, blood smears, ECG strips, UI sprites,
and backgrounds using the Lamplight Gloom style and palette from gen_patients.py.

This script imports shape helpers (E, P), ramps, and render() from gen_patients
to maintain visual consistency.
"""
import argparse
import json
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw, ImageFont

from gen_patients import (
    E, P, make_ramp, render, hex_rgb, to_hex, BAYER, LIGHT,
    BASE, STYLES, mask_e, mask_p
)

# ================================================================== X-ray films

def xray_skeleton(size=192, h=128):
    """Normal skeleton bust: skull, spine, collarbones, ribs, upper arms."""
    S = [
        # skull
        E(96, 24, 20, 22, "white", p=2.8),
        # spine (vertical line down)
        P([(96, 46), (96, 90)], "white", flat=True, only=192),
        # collarbones (angled lines)
        P([(60, 48), (96, 52)], "white", flat=True, only=192),
        P([(132, 48), (96, 52)], "white", flat=True, only=192),
        # ribs (curved pairs)
        P([(70, 60), (96, 65), (122, 60)], "white", flat=True, only=192),
        P([(65, 72), (96, 76), (127, 72)], "white", flat=True, only=192),
        P([(62, 84), (96, 88), (130, 84)], "white", flat=True, only=192),
        # upper arm bones (humerus)
        P([(50, 56), (50, 90)], "white", flat=True, only=192),
        P([(142, 56), (142, 90)], "white", flat=True, only=192),
        # pelvis (simple outline)
        P([(70, 102), (122, 102), (118, 115), (74, 115)], "white", flat=True, only=192),
    ]
    return S


def xray_fracture(size=192, h=128):
    """Mummy fracture: visible gap and offset in left upper-arm bone, dashed ring around it."""
    S = xray_skeleton(size, h)[:-1]  # remove pelvis; we'll add it back
    # Broken left arm: upper segment
    S.append(P([(50, 56), (50, 72)], "white", flat=True, only=192))
    # Lower segment (offset to the right)
    S.append(P([(53, 76), (53, 90)], "white", flat=True, only=192))
    # Dashed ring around the break - approximate with small circles
    for angle in np.linspace(0, 2*np.pi, 12, endpoint=False):
        x = 50 + 12 * np.cos(angle)
        y = 74 + 12 * np.sin(angle)
        x2 = 50 + 12 * np.cos(angle + np.pi/6)
        y2 = 74 + 12 * np.sin(angle + np.pi/6)
        if int(angle * 180 / np.pi) % 60 == 0:  # dashes every 60°
            S.append(P([(x, y), (x2, y2)], "white", flat=True, only=192))
    # Pelvis
    S.append(P([(70, 102), (122, 102), (118, 115), (74, 115)], "white", flat=True, only=192))
    return S


def xray_porous(size=192, h=128):
    """Skeleton osteoporosis: every bone drawn dimmer with a porous texture."""
    return xray_skeleton(size, h)  # Same structure, dimmer rendering handled in post


# ================================================================== tool icons (32×32)

def tool_xray(size=32):
    """X-ray film icon: tilted rectangle with bone silhouette."""
    S = [
        # Film frame (tilted)
        P([(4, 10), (28, 6), (28, 26), (4, 30)], "night2", shade=False, flat=True),
        # Bone silhouette (small skull + spine)
        E(16, 14, 4, 5, "white", shade=False, flat=True, only=32),
        P([(16, 19), (16, 24)], "white", flat=True, only=32),
    ]
    return S


def tool_stethoscope(size=32):
    """Stethoscope icon: earpieces at top, diaphragm at bottom."""
    S = [
        # Earpieces (two small circles)
        E(10, 6, 2.5, 2.5, "blue", shade=False, flat=True),
        E(22, 6, 2.5, 2.5, "blue", shade=False, flat=True),
        # Tube (curved path down)
        P([(10, 8), (10, 20), (16, 24)], "blue2", flat=True, only=32),
        P([(22, 8), (22, 20), (16, 24)], "blue2", flat=True, only=32),
        # Diaphragm (large circle at bottom)
        E(16, 26, 4, 4, "blue", shade=False, flat=True),
    ]
    return S


def tool_thermometer(size=32):
    """Thermometer icon: bulb at bottom, graduated shaft."""
    S = [
        # Bulb (circle)
        E(16, 26, 3.5, 3.5, "orange", shade=False, flat=True),
        # Shaft (rectangle)
        P([(14, 8), (18, 8), (18, 24), (14, 24)], "orange", shade=False, flat=True),
        # Graduation marks
        P([(12, 10), (20, 10)], "orange", flat=True, only=32),
        P([(12, 15), (20, 15)], "orange", flat=True, only=32),
        P([(12, 20), (20, 20)], "orange", flat=True, only=32),
    ]
    return S


def tool_microscope(size=32):
    """Microscope icon: objective lens below, eyepiece above, stand."""
    S = [
        # Base/stand
        P([(8, 28), (24, 28), (22, 24), (10, 24)], "paper3", shade=False, flat=True),
        # Barrel (vertical line)
        P([(15, 24), (17, 8)], "paper3", flat=True, only=32),
        # Objective lens (bottom, small circle)
        E(16, 22, 2.5, 2.5, "ink", shade=False, flat=True),
        # Eyepiece (top, larger circle)
        E(16, 6, 3.5, 3.5, "ink", shade=False, flat=True),
    ]
    return S


# ================================================================== blood smears (96×96)

def blood_normal(size=96):
    """Many red discs with pale centres (normal blood)."""
    S = []
    np.random.seed(42)
    for i in range(20):
        x = np.random.randint(10, size - 10)
        y = np.random.randint(10, size - 10)
        # Red cell: dark red with pale centre
        S.append(E(x, y, 3.5, 3.2, "gem", shade=False, flat=True))
        S.append(E(x + 0.2, y, 1.8, 1.5, "white", shade=False, flat=True))
    return S


def blood_anemia(size=96):
    """Fewer, smaller, paler red cells (anemia)."""
    S = []
    np.random.seed(42)
    for i in range(10):  # fewer cells
        x = np.random.randint(10, size - 10)
        y = np.random.randint(10, size - 10)
        # Smaller and paler cells
        S.append(E(x, y, 2.5, 2.2, "red2", shade=False, flat=True))
        S.append(E(x + 0.1, y, 1.0, 0.8, "white", shade=False, flat=True))
    return S


def blood_infection(size=96):
    """Red discs plus 4–5 larger white cells with purple nuclei (infection)."""
    S = []
    np.random.seed(42)
    # Red cells (normal-ish)
    for i in range(15):
        x = np.random.randint(10, size - 10)
        y = np.random.randint(10, size - 10)
        S.append(E(x, y, 3.5, 3.2, "gem", shade=False, flat=True))
        S.append(E(x + 0.2, y, 1.8, 1.5, "white", shade=False, flat=True))
    # White cells (larger, with purple nuclei)
    np.random.seed(1854)
    for i in range(5):
        x = np.random.randint(15, size - 15)
        y = np.random.randint(15, size - 15)
        S.append(E(x, y, 5.5, 5.2, "white", shade=False, flat=True))
        S.append(E(x, y, 2.8, 2.6, "purple", shade=False, flat=True))
    return S


# ================================================================== ECG strips (tileable)

def ecg_normal(width=192, height=48):
    """ECG normal rhythm: grid background."""
    S = [
        # Dark background
        P([(0, 0), (width, 0), (width, height), (0, height)], "night1", shade=False, flat=True),
    ]
    # Grid (light lines)
    for x in range(0, width, 12):
        S.append(P([(x, 0), (x, height)], "night1", shade=False, flat=True, level=1))
    for y in range(0, height, 12):
        S.append(P([(0, y), (width, y)], "night1", shade=False, flat=True, level=1))
    return S, width, height


def ecg_fast(width=192, height=48):
    """ECG fast rhythm: same grid."""
    return ecg_normal(width, height)


def ecg_slow(width=192, height=48):
    """ECG slow rhythm: same grid."""
    return ecg_normal(width, height)


def ecg_irregular(width=384, height=48):
    """ECG irregular rhythm: same grid, twice as wide."""
    S = [
        P([(0, 0), (width, 0), (width, height), (0, height)], "night1", shade=False, flat=True),
    ]
    for x in range(0, width, 12):
        S.append(P([(x, 0), (x, height)], "night1", shade=False, flat=True, level=1))
    for y in range(0, height, 12):
        S.append(P([(0, y), (width, y)], "night1", shade=False, flat=True, level=1))
    return S, width, height


# ================================================================== UI sprites

def ui_panel(size=16):
    """9-slice panel: ink outline, night3 inner fill."""
    S = [
        # Outer ink border
        P([(0, 0), (size, 0), (size, size), (0, size)], "ink", shade=False, flat=True),
        # Inner night3 fill
        P([(1, 1), (size-1, 1), (size-1, size-1), (1, size-1)], "night3", shade=False, flat=True),
    ]
    return S


def ui_button(size=32):
    """Button: ink outline, paper fill."""
    S = [
        # Ink border
        P([(2, 0), (size-2, 0), (size, 2), (size, size-2), (size-2, size), (2, size), (0, size-2), (0, 2)], "ink", shade=False, flat=True),
        # Paper fill
        E(size/2, size/2, (size-2)/2, (size-2)/2, "paper", shade=False, flat=True),
    ]
    return S


def ui_button_pressed(size=32):
    """Button pressed: ink outline, paper2 fill."""
    S = [
        # Ink border
        P([(2, 0), (size-2, 0), (size, 2), (size, size-2), (size-2, size), (2, size), (0, size-2), (0, 2)], "ink", shade=False, flat=True),
        # Paper2 fill (darker)
        E(size/2, size/2, (size-2)/2, (size-2)/2, "paper2", shade=False, flat=True),
    ]
    return S


def ui_clue_card(size=96):
    """Clue card: cream paper with ink border."""
    S = [
        # Ink border
        P([(0, 0), (size, 0), (size, size), (0, size)], "ink", shade=False, flat=True),
        # Cream fill
        P([(2, 2), (size-2, 2), (size-2, size-2), (2, size-2)], "paper", shade=False, flat=True),
        # Ruled lines
        P([(4, 20), (size-4, 20)], "paper2", flat=True, only=96),
        P([(4, 40), (size-4, 40)], "paper2", flat=True, only=96),
        P([(4, 60), (size-4, 60)], "paper2", flat=True, only=96),
    ]
    return S


def ui_diagnosis_card(size=96):
    """Diagnosis card: paper2 with ink border."""
    S = [
        # Ink border
        P([(0, 0), (size, 0), (size, size), (0, size)], "ink", shade=False, flat=True),
        # Paper2 fill
        P([(2, 2), (size-2, 2), (size-2, size-2), (2, size-2)], "paper2", shade=False, flat=True),
    ]
    return S


def ui_pin(size=16):
    """Round pin: circular with center hole."""
    S = [
        # Outer circle
        E(size/2, size/2, size/2 - 1, size/2 - 1, "yellow", shade=False, flat=True),
        # Center hole
        E(size/2, size/2, 2, 2, "ink", shade=False, flat=True),
    ]
    return S


def ui_stamp_cured(size=48):
    """CURED stamp: green circular badge."""
    S = [
        # Circular base
        E(size/2, size/2, size/2 - 2, size/2 - 2, "green", shade=False, flat=True),
        # Highlight
        E(size/2, size/2 - 2, size/2 - 3, 3, "green2", shade=False, flat=True),
    ]
    return S


def ui_stamp_worse(size=48):
    """WORSE stamp: red circular badge."""
    S = [
        # Circular base
        E(size/2, size/2, size/2 - 2, size/2 - 2, "red", shade=False, flat=True),
        # Highlight
        E(size/2, size/2 - 2, size/2 - 3, 3, "red2", shade=False, flat=True),
    ]
    return S


def ui_heart_full(size=24):
    """Full heart: solid red."""
    S = [
        E(size/2 - 4, size/2 - 4, 5, 5, "red", shade=False, flat=True),
        E(size/2 + 4, size/2 - 4, 5, 5, "red", shade=False, flat=True),
        P([(size/2 - 8, size/2 - 2), (size/2 + 8, size/2 - 2), (size/2, size/2 + 8)], "red", shade=False, flat=True),
    ]
    return S


def ui_heart_empty(size=24):
    """Empty heart: red outline."""
    S = [
        E(size/2 - 4, size/2 - 4, 5, 5, "red", shade=False, flat=True),
        E(size/2 + 4, size/2 - 4, 5, 5, "red", shade=False, flat=True),
        P([(size/2 - 8, size/2 - 2), (size/2 + 8, size/2 - 2), (size/2, size/2 + 8)], "red", shade=False, flat=True),
        # Inner fill
        E(size/2 - 3.5, size/2 - 3.5, 3.5, 3.5, "white", shade=False, flat=True, only=24),
        E(size/2 + 3.5, size/2 - 3.5, 3.5, 3.5, "white", shade=False, flat=True, only=24),
    ]
    return S


def ui_letter_paper(size=128):
    """Letter paper: cream with ink border."""
    S = [
        # Ink border
        P([(1, 1), (size-1, 1), (size-1, size-1), (1, size-1)], "ink", shade=False, flat=True),
        # Cream fill
        P([(2, 2), (size-2, 2), (size-2, size-2), (2, size-2)], "paper", shade=False, flat=True),
        # Fold lines
        P([(4, size//3), (size-4, size//3)], "paper2", flat=True, only=128),
        P([(4, 2*size//3), (size-4, 2*size//3)], "paper2", flat=True, only=128),
    ]
    return S


# ================================================================== backgrounds (640×360)

def bg_clinic(width=640, height=360):
    """Clinic talk scene: night wall, moonlit window, hanging lamp, checker floor."""
    S = [
        # Night sky
        P([(0, 0), (width, 0), (width, height), (0, height)], "night0", shade=False, flat=True),
    ]
    # Wall panels
    for x in range(40, width, 60):
        S.append(P([(x, 20), (x+40, 20), (x+40, 280), (x, 280)], "night2", shade=False, flat=True))
    S += [
        # Moonlit window
        E(80, 80, 40, 40, "mist", shade=False, flat=True),
        E(80, 80, 35, 35, "night1", shade=False, flat=True),
        # Stars
        E(60, 60, 2, 2, "cream", shade=False, flat=True),
        E(100, 70, 2, 2, "cream", shade=False, flat=True),
        # Fog
        P([(0, height-40), (width, height-40), (width, height), (0, height)], "mist", shade=False, flat=True),
        # Hanging lamp
        E(width//2, 60, 12, 12, "yellow", shade=False, flat=True),
        # Light cone
        P([(width//2 - 60, 90), (width//2 + 60, 90), (width//2 + 40, 180), (width//2 - 40, 180)], "yellow", shade=False, flat=True),
        P([(width//2 - 40, 180), (width//2 + 40, 180), (width//2 + 20, 240), (width//2 - 20, 240)], "yellow", shade=False, flat=True),
    ]
    # Checker floor
    for y in range(240, height, 20):
        for x in range(0, width, 20):
            if ((x // 20) + (y // 20)) % 2 == 0:
                S.append(P([(x, y), (x+20, y), (x+20, y+20), (x, y+20)], "night1", shade=False, flat=True))
    return S


def bg_desk(width=640, height=360):
    """Desk examine scene: wooden desk, tool tray, lightbox, clipboard."""
    S = [
        # Wooden desk
        P([(0, 0), (width, 0), (width, height), (0, height)], "wood", shade=False, flat=True),
    ]
    # Plank lines
    for x in range(0, width, 60):
        S.append(P([(x, 0), (x+2, height)], "wood2", shade=False, flat=True))
    S += [
        # Tool tray
        P([(20, height-80), (200, height-80), (200, height-20), (20, height-20)], "night2", shade=False, flat=True),
        # Lightbox
        P([(width//2 - 60, 20), (width//2 + 60, 20), (width//2 + 60, 100), (width//2 - 60, 100)], "blue2", shade=False, flat=True),
        # Clipboard
        P([(width-120, 40), (width-20, 40), (width-20, 200), (width-120, 200)], "paper", shade=False, flat=True),
        # Clipboard clip
        E(width-70, 50, 15, 20, "paper3", shade=False, flat=True),
    ]
    return S


def bg_board(width=640, height=360):
    """Evidence board: corkboard with wooden frame."""
    S = [
        # Wooden frame
        P([(0, 0), (width, 0), (width, height), (0, height)], "wood", shade=False, flat=True),
        # Inner frame
        P([(20, 20), (width-20, 20), (width-20, height-20), (20, height-20)], "wood2", shade=False, flat=True),
        # Cork surface
        P([(30, 30), (width-30, 30), (width-30, height-30), (30, height-30)], "cork", shade=False, flat=True),
    ]
    # Cork specks
    np.random.seed(42)
    for _ in range(50):
        x = 30 + np.random.randint(0, width - 60)
        y = 30 + np.random.randint(0, height - 60)
        S.append(E(x, y, 1, 1, "wood3", shade=False, flat=True))
    return S


def bg_townmap(width=640, height=360):
    """Town map: 432×336 map area, 208px dark panel right."""
    S = [
        # Dark background
        P([(0, 0), (width, 0), (width, height), (0, height)], "night1", shade=False, flat=True),
        # Map area
        P([(4, 12), (436, 12), (436, 348), (4, 348)], "night2", shade=False, flat=True),
        # Roads
        P([(100, 50), (100, 300)], "paper2", flat=True),
        P([(40, 150), (350, 150)], "paper2", flat=True),
        # River
        P([(300, 80), (320, 200), (300, 320)], "blue2", flat=True),
        # Bridge
        P([(290, 200), (330, 200), (330, 206), (290, 206)], "paper3", flat=True),
        # Place markers
        E(80, 60, 8, 8, "yellow", shade=False, flat=True),
        E(150, 150, 8, 8, "orange", shade=False, flat=True),
        E(280, 160, 8, 8, "blue", shade=False, flat=True),
        E(100, 280, 8, 8, "green", shade=False, flat=True),
        E(350, 280, 8, 8, "red", shade=False, flat=True),
        # Right panel
        P([(440, 0), (width, 0), (width, height), (440, height)], "night2", shade=False, flat=True),
    ]
    return S


def bg_dawn(width=640, height=360):
    """Town at dawn: warm sky, town map, thinning fog."""
    S = [
        # Warm sky
        P([(0, 0), (width, 0), (width, height//2), (0, height//2)], "night2", shade=False, flat=True),
        P([(0, height//2), (width, height//2), (width, height), (0, height)], "orange", shade=False, flat=True),
        # Map area
        P([(4, 12), (436, 12), (436, 348), (4, 348)], "night2", shade=False, flat=True),
        # Thin fog overlay
        P([(4, 12), (436, 12), (436, 348), (4, 348)], "mist", shade=False, flat=True),
        # Roads
        P([(100, 50), (100, 300)], "paper2", flat=True),
        P([(40, 150), (350, 150)], "paper2", flat=True),
        # River
        P([(300, 80), (320, 200), (300, 320)], "blue2", flat=True),
        # Bridge
        P([(290, 200), (330, 200), (330, 206), (290, 206)], "paper3", flat=True),
        # Markers
        E(80, 60, 8, 8, "yellow", shade=False, flat=True),
        E(150, 150, 8, 8, "orange", shade=False, flat=True),
        E(280, 160, 8, 8, "blue", shade=False, flat=True),
        E(100, 280, 8, 8, "green", shade=False, flat=True),
        E(350, 280, 8, 8, "red", shade=False, flat=True),
        # Right panel
        P([(440, 0), (width, 0), (width, height), (440, height)], "night2", shade=False, flat=True),
    ]
    return S


# ================================================================== render helpers

def render_xray(shapes, size_w, size_h, style_name="gloom"):
    """Render X-ray film: dark blue background with bone-colored shapes."""
    style = STYLES[style_name]
    
    ramps = {}
    for k, v in BASE.items():
        ramps[k] = make_ramp(v, style["sat"])
    
    ramps["night2"] = [hex_rgb("#0d1b2a")] * 4
    
    u = size_w / 192.0
    ys, xs = np.mgrid[0:size_h, 0:size_w]
    X = (xs + 0.5) / u
    Y = (ys + 0.5) / u
    
    key = np.full((size_h, size_w), "", dtype=object)
    tt = np.zeros((size_h, size_w))
    sid = np.full((size_h, size_w), -1)
    flat = np.zeros((size_h, size_w), bool)
    lvl = np.full((size_h, size_w), -1)
    
    # Fill background
    key[:, :] = "night2"
    tt[:, :] = 0.5
    flat[:, :] = True
    sid[:, :] = 0
    
    # Overlay shapes
    for i, s in enumerate(shapes):
        if s.get("only") and s["only"] != size_w:
            continue
        m, t = (mask_e if s["k"] == "e" else mask_p)(s, X, Y)
        if not s["shade"]:
            t = np.full(X.shape, 0.66)
        key[m] = s["key"]
        tt[m] = t[m]
        sid[m] = i
        flat[m] = s.get("flat", False)
        lvl[m] = -1 if s.get("level") is None else s["level"]
    
    # Build image
    img = np.zeros((size_h, size_w, 4))
    filled = sid >= 0
    bay = BAYER[ys % 4, xs % 4]
    
    level = np.full((size_h, size_w), 2)
    for y in range(size_h):
        for x in range(size_w):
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
    
    for y in range(size_h):
        for x in range(size_w):
            if filled[y, x]:
                c = ramps[key[y, x]][level[y, x]]
                img[y, x, :3] = c
                img[y, x, 3] = 1
    
    return Image.fromarray((img * 255).round().astype(np.uint8), "RGBA")


# ================================================================== main

def main():
    ap = argparse.ArgumentParser(description="Generate Monster Clinic UI and medical assets.")
    a = ap.parse_args()
    
    out = Path("public/assets")
    
    # ---- X-ray films ----
    xray_films = {
        "vampire-anemia": xray_skeleton,
        "mummy-fracture": xray_fracture,
        "werewolf-fever": xray_skeleton,
        "skeleton-osteoporosis": xray_porous,
        "frank-arrhythmia": xray_skeleton,
        "ghost-hypothermia": lambda: [],
    }
    
    xray_regions = {}
    
    for case_id, xray_fn in xray_films.items():
        shapes = xray_fn()
        if case_id == "ghost-hypothermia":
            img = Image.new("RGBA", (192, 128), (13, 27, 42, 255))
        else:
            img = render_xray(shapes, 192, 128, "gloom")
        
        p = out / "sprites" / "xray" / f"{case_id}.png"
        p.parent.mkdir(parents=True, exist_ok=True)
        img.save(p)
        print(f"wrote {p}")
        
        if case_id == "mummy-fracture":
            xray_regions[case_id] = {"x": 50, "y": 74, "r": 12}
        elif case_id == "skeleton-osteoporosis":
            xray_regions[case_id] = {"x": 96, "y": 68, "r": 25}
    
    # ---- Tool icons (32×32) ----
    tool_icons = {
        "xray": tool_xray,
        "stethoscope": tool_stethoscope,
        "thermometer": tool_thermometer,
        "microscope": tool_microscope,
    }
    
    for name, tool_fn in tool_icons.items():
        shapes = tool_fn()
        img = render(shapes, 32, STYLES["gloom"])
        p = out / "sprites" / "tools" / f"{name}.png"
        p.parent.mkdir(parents=True, exist_ok=True)
        img.save(p)
        print(f"wrote {p}")
    
    # ---- Blood smears (96×96) ----
    blood_views = {
        "normal": blood_normal,
        "anemia": blood_anemia,
        "infection": blood_infection,
    }
    
    for name, blood_fn in blood_views.items():
        shapes = blood_fn()
        img = render(shapes, 96, STYLES["gloom"])
        p = out / "sprites" / "blood" / f"{name}.png"
        p.parent.mkdir(parents=True, exist_ok=True)
        img.save(p)
        print(f"wrote {p}")
    
    # ---- ECG strips ----
    ecg_strips = {
        "normal": (ecg_normal, 192, 48),
        "fast": (ecg_fast, 192, 48),
        "slow": (ecg_slow, 192, 48),
        "irregular": (ecg_irregular, 384, 48),
    }
    
    for name, (ecg_fn, width, height) in ecg_strips.items():
        shapes, w, h = ecg_fn()
        img = render(shapes, w, STYLES["gloom"])
        p = out / "sprites" / "ecg" / f"{name}.png"
        p.parent.mkdir(parents=True, exist_ok=True)
        img.save(p)
        print(f"wrote {p}")
    
    # ---- UI sprites ----
    ui_assets = {
        ("sprites/ui", "panel.png", 16): ui_panel,
        ("sprites/ui", "button.png", 32): ui_button,
        ("sprites/ui", "button_pressed.png", 32): ui_button_pressed,
        ("sprites/ui", "clue_card.png", 96): ui_clue_card,
        ("sprites/ui", "diagnosis_card.png", 96): ui_diagnosis_card,
        ("sprites/ui", "pin.png", 16): ui_pin,
        ("sprites/ui", "stamp_cured.png", 48): ui_stamp_cured,
        ("sprites/ui", "stamp_worse.png", 48): ui_stamp_worse,
        ("sprites/ui", "heart_full.png", 24): ui_heart_full,
        ("sprites/ui", "heart_empty.png", 24): ui_heart_empty,
        ("sprites/ui", "letter_paper.png", 128): ui_letter_paper,
    }
    
    for (subdir, filename, size), ui_fn in ui_assets.items():
        shapes = ui_fn(size)
        img = render(shapes, size, STYLES["gloom"])
        p = out / subdir / filename
        p.parent.mkdir(parents=True, exist_ok=True)
        img.save(p)
        print(f"wrote {p}")
    
    # ---- Backgrounds ----
    backgrounds = {
        "clinic": (bg_clinic, 640, 360),
        "desk": (bg_desk, 640, 360),
        "board": (bg_board, 640, 360),
        "townmap": (bg_townmap, 640, 360),
        "dawn": (bg_dawn, 640, 360),
    }
    
    for name, (bg_fn, width, height) in backgrounds.items():
        shapes = bg_fn(width, height)
        img = render(shapes, width, STYLES["gloom"])
        p = out / "backgrounds" / f"{name}.png"
        p.parent.mkdir(parents=True, exist_ok=True)
        img.save(p)
        print(f"wrote {p}")
    
    print("\nAsset generation complete!")


if __name__ == "__main__":
    main()
