"""Contact sheets for reviewing generated assets (docs/previews/).

    python tools/contact_sheet.py
"""
from pathlib import Path

from PIL import Image

from pixlib import Canvas, ROOT

A = ROOT / "public" / "assets"
OUT = ROOT / "docs" / "previews"
OUT.mkdir(parents=True, exist_ok=True)


def put(sheet, path, x, y, scale=1, label=None):
    im = Image.open(path).convert("RGBA")
    if scale != 1:
        im = im.resize((im.width * scale, im.height * scale), Image.NEAREST)
    sheet.im.alpha_composite(im, (x, y))
    if label:
        sheet.text(x, y + im.height + 3, label, 8, "mist")
    return im.width, im.height


def items_sheet():
    s = Canvas(1400, 1180, "#2b2140")
    y = 8
    s.text(8, y, "TOOL ICONS 64x64 (shown 2x) + IN-USE PROPS", 8, "yellow")
    y += 14
    x = 8
    for n in ("xray", "stethoscope", "thermometer", "microscope"):
        w, h = put(s, A / "sprites/tools" / f"{n}.png", x, y, 2, n)
        x += w + 16
    for n in ("big_stethoscope", "big_thermometer", "big_microscope"):
        w, h = put(s, A / "sprites/tools" / f"{n}.png", x, y, 1, n)
        x += w + 16
    y += 176
    x = 8
    for n in ("big_xray", "big_ecg"):
        w, h = put(s, A / "sprites/tools" / f"{n}.png", x, y, 1, n)
        x += w + 16
    y += 220
    s.text(8, y, "X-RAY FILMS 256x160", 8, "yellow")
    y += 14
    x = 8
    names = ["vampire-anemia", "mummy-fracture", "werewolf-fever", "skeleton-osteoporosis", "frank-arrhythmia", "ghost-hypothermia"]
    for i, n in enumerate(names):
        w, h = put(s, A / "sprites/xray" / f"{n}.png", x, y, 1, n)
        x += w + 12
        if i == 4:
            x, y = 8, y + h + 24
    y += 186
    s.text(8, y, "BLOOD 128x128, ECG 192x48", 8, "yellow")
    y += 14
    x = 8
    for n in ("normal", "anemia", "infection"):
        w, h = put(s, A / "sprites/blood" / f"{n}.png", x, y, 1, n)
        x += w + 12
    ex, ey = x + 20, y
    for n in ("normal", "fast", "slow", "irregular"):
        w, h = put(s, A / "sprites/ecg" / f"{n}.png", ex, ey, 1, n)
        ey += h + 16
    return s


def ui_sheet():
    s = Canvas(900, 420, "#2b2140")
    s.text(8, 6, "UI (9-slice textures shown 4x, then stretched examples)", 8, "yellow")
    x, y = 8, 24
    for n in ("panel", "panel_dark", "button", "button_hover", "button_pressed", "button_primary", "tab", "tab_active", "clue_card", "diagnosis_card", "letter_paper"):
        w, h = put(s, A / "sprites/ui" / f"{n}.png", x, y, 3, n)
        x += w + 10
        if x > 780:
            x, y = 8, y + 120
    x, y = 8, 190
    for n in ("pin_red", "pin_blue", "map_pin_fever", "map_pin_bone", "map_pin_cold", "map_pin_other", "heart_full", "heart_empty", "stamp_cured", "stamp_worse", "xray_lens"):
        w, h = put(s, A / "sprites/ui" / f"{n}.png", x, y, 3, n)
        x += w + 14
    x, y = 8, 330
    for n in ("fog_patch_a", "fog_patch_b", "fog_patch_c"):
        w, h = put(s, A / "sprites/ui" / f"{n}.png", x, y, 1, n)
        x += w + 20
    return s


def bg_sheet():
    s = Canvas(1300, 740, "#1a1423")
    for i, n in enumerate(("clinic", "desk", "board", "townmap", "title", "dawn")):
        put(s, A / "backgrounds" / f"{n}.png", 10 + (i % 2) * 650, 10 + (i // 2) * 245, 1, None)
    return s


def patients_sheet():
    names = ["vampire", "mummy", "werewolf", "frank", "skeleton", "ghost"]
    s = Canvas(768 * 2, 256 * 6, "#3d2f5c")
    for i, n in enumerate(names):
        put(s, A / "sprites/patients" / f"{n}_128.png", 0, i * 256, 2)
    return s


if __name__ == "__main__":
    items_sheet().im.save(OUT / "items_sheet.png")
    ui_sheet().im.save(OUT / "ui_sheet.png")
    bg_sheet().im.save(OUT / "bg_sheet.png")
    patients_sheet().im.save(OUT / "patients_sheet.png")
    print("wrote docs/previews/{items,ui,bg,patients}_sheet.png")
