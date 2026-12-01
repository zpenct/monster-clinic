"""Small pixel-art drawing helpers shared by the asset generators.

Everything here draws hard-edged pixels (no anti-aliasing) on an RGBA canvas.
Colours are palette names from art-and-audio.md, hex strings, or RGBA tuples.
"""
import math
import random
from pathlib import Path

from PIL import Image, ImageDraw, ImageFont

ROOT = Path(__file__).resolve().parent.parent
FONT_DIR = ROOT / "public" / "assets" / "fonts"

# Palette from .kiro/steering/art-and-audio.md, plus a few helper shades.
C = {
    "ink": "#1a1423", "night0": "#16213e", "night1": "#2b2140", "night2": "#3d2f5c", "night3": "#574a7d",
    "lilac": "#8f7fc0", "mist": "#b9b0cf", "paper": "#e8e0d0", "paper2": "#c2b6a3", "paper3": "#8f8270",
    "cream": "#fff7e8", "red": "#e0435b", "red2": "#a8324f", "red3": "#6e1f3a",
    "green": "#b8dc6e", "green2": "#79b04a", "yellow": "#ffd23f", "orange": "#f29e4c",
    "blue": "#4cc9f0", "blue2": "#2a7fb0", "purple": "#9b5de5",
    "wood": "#6b4a2e", "wood2": "#9c6b3f", "wood3": "#4a321f", "cork": "#b07a45",
    "xbg": "#0d1b2a", "bone": "#bfe3ff", "ecgbg": "#0b2219", "ecg": "#5cff9d",
    # helper shades (derived from the palette, hue-shifted)
    "wall": "#2b2140", "wall2": "#32274a", "wall3": "#241b38",
    "floor1": "#3b3259", "floor2": "#342b4f",
    "grass": "#2f4538", "grass2": "#284032", "grass3": "#38503f",
    "road": "#6b5842", "road2": "#5c4b38", "dirt": "#4a3a2c",
    "stone": "#8f8a96", "stone2": "#6c6776", "stone3": "#4d4858",
    "roof": "#a8324f", "roof2": "#8a2842",
    "glass": "#9fd7ee", "steel": "#c9cfdc", "steel2": "#8b93a7", "steel3": "#5a6178",
    "white": "#ffffff", "brass": "#b88a3e", "brass_hi": "#e0b868", "brass_lo": "#7a5a28",
}

BAYER = [[0, 8, 2, 10], [12, 4, 14, 6], [3, 11, 1, 9], [15, 7, 13, 5]]


def rgb(c, a=255):
    """Palette name / hex / tuple -> RGBA tuple."""
    if isinstance(c, tuple):
        return c if len(c) == 4 else (*c, a)
    h = C.get(c, c).lstrip("#")
    return (int(h[0:2], 16), int(h[2:4], 16), int(h[4:6], 16), a)


def mix(c1, c2, t):
    a, b = rgb(c1), rgb(c2)
    return tuple(round(a[i] + (b[i] - a[i]) * t) for i in range(3)) + (255,)


def shade(c, t):
    """t<0 darkens toward violet-ink, t>0 lightens toward warm cream."""
    return mix(c, "ink" if t < 0 else "cream", abs(t))


class Canvas:
    def __init__(self, w, h, bg=None):
        self.w, self.h = w, h
        self.im = Image.new("RGBA", (w, h), rgb(bg) if bg else (0, 0, 0, 0))
        self.d = ImageDraw.Draw(self.im)

    # ---- primitives (all inclusive of x,y and exclusive of x+w,y+h) -------
    def px(self, x, y, c):
        if 0 <= x < self.w and 0 <= y < self.h:
            self.im.putpixel((int(x), int(y)), rgb(c))

    def get(self, x, y):
        return self.im.getpixel((int(x), int(y)))

    def blend_px(self, x, y, c, a):
        if 0 <= x < self.w and 0 <= y < self.h:
            under = self.im.getpixel((int(x), int(y)))
            top = rgb(c)
            out = tuple(round(under[i] + (top[i] - under[i]) * a) for i in range(3))
            self.im.putpixel((int(x), int(y)), (*out, max(under[3], round(255 * a))))

    def rect(self, x, y, w, h, c):
        if w > 0 and h > 0:
            self.d.rectangle([x, y, x + w - 1, y + h - 1], fill=rgb(c))

    def box(self, x, y, w, h, c, t=1):
        self.rect(x, y, w, t, c)
        self.rect(x, y + h - t, w, t, c)
        self.rect(x, y, t, h, c)
        self.rect(x + w - t, y, t, h, c)

    def framed(self, x, y, w, h, fill, edge="ink", t=1):
        self.rect(x, y, w, h, edge)
        self.rect(x + t, y + t, w - 2 * t, h - 2 * t, fill)

    def line(self, pts, c, w=1):
        self.d.line(pts, fill=rgb(c), width=w)

    def poly(self, pts, c):
        self.d.polygon(pts, fill=rgb(c))

    def ell(self, cx, cy, rx, ry, c):
        self.d.ellipse([cx - rx, cy - ry, cx + rx - 1, cy + ry - 1], fill=rgb(c))

    def circle(self, cx, cy, r, c):
        """Filled circle centred on pixel (cx, cy) with radius r pixels."""
        self.d.ellipse([cx - r, cy - r, cx + r, cy + r], fill=rgb(c))

    def ring(self, cx, cy, r, c, t=1):
        self.d.ellipse([cx - r, cy - r, cx + r, cy + r], outline=rgb(c), width=t)

    def paste(self, other, x, y):
        im = other.im if isinstance(other, Canvas) else other
        self.im.alpha_composite(im, (int(x), int(y)))

    # ---- dither / texture ---------------------------------------------------
    def dither(self, x, y, w, h, c, level):
        """Bayer-dithered fill. level 0..1 = share of pixels painted."""
        thr = level * 16
        col = rgb(c)
        for yy in range(y, y + h):
            for xx in range(x, x + w):
                if BAYER[yy % 4][xx % 4] < thr:
                    self.px(xx, yy, col)

    def grad_v(self, x, y, w, h, c1, c2, steps=None):
        """Vertical gradient from c1 to c2 with ordered dithering between bands."""
        for yy in range(h):
            t = yy / max(1, h - 1)
            base = mix(c1, c2, t)
            self.rect(x, y + yy, w, 1, base)

    def grad_dither(self, x, y, w, h, c1, c2, bands=6):
        """Vertical gradient in `bands` flat colours; neighbouring bands are
        blended with a Bayer dither so there are no hard scanlines."""
        cols = [mix(c1, c2, i / max(1, bands - 1)) for i in range(bands)]
        for yy in range(h):
            t = yy / max(1, h - 1) * (bands - 1)
            k = min(int(t), bands - 2) if bands > 1 else 0
            frac = t - k
            for xx in range(w):
                use_next = BAYER[(y + yy) % 4][(x + xx) % 4] < frac * 16
                self.px(x + xx, y + yy, cols[k + 1] if use_next and bands > 1 else cols[k])

    def crescent(self, cx, cy, r, c, off=(5, -3), r2=None):
        """Crescent moon: pixels in circle A and not in circle B."""
        r2 = r2 or r - 1
        for yy in range(cy - r, cy + r + 1):
            for xx in range(cx - r, cx + r + 1):
                in_a = (xx - cx) ** 2 + (yy - cy) ** 2 <= r * r
                in_b = (xx - cx - off[0]) ** 2 + (yy - cy - off[1]) ** 2 <= r2 * r2
                if in_a and not in_b:
                    self.px(xx, yy, c)

    def glow(self, cx, cy, r, c, strength=0.35, ry=None):
        """Soft translucent halo built from stepped rings (reads as pixel art)."""
        ry = ry or r
        steps = 6
        for i in range(steps):
            k = 1 - i / steps
            self.overlay_ell(cx, cy, r * k, ry * k, c, strength / steps)

    def overlay_ell(self, cx, cy, rx, ry, c, a):
        layer = Image.new("RGBA", (self.w, self.h), (0, 0, 0, 0))
        ImageDraw.Draw(layer).ellipse([cx - rx, cy - ry, cx + rx, cy + ry], fill=(*rgb(c)[:3], round(255 * a)))
        self.im.alpha_composite(layer)

    def overlay_rect(self, x, y, w, h, c, a):
        layer = Image.new("RGBA", (w, h), (*rgb(c)[:3], round(255 * a)))
        self.im.alpha_composite(layer, (int(x), int(y)))

    def noise(self, x, y, w, h, c, density, seed=1):
        r = random.Random(seed)
        for yy in range(y, y + h):
            for xx in range(x, x + w):
                if r.random() < density:
                    self.px(xx, yy, c)

    # ---- text ---------------------------------------------------------------
    def text(self, x, y, s, size=8, c="cream", font="Silkscreen-Regular.ttf", anchor="la"):
        f = ImageFont.truetype(str(FONT_DIR / font), size)
        d = ImageDraw.Draw(self.im)
        d.fontmode = "1"
        d.text((x, y), s, font=f, fill=rgb(c), anchor=anchor)

    # ---- sprite helpers -----------------------------------------------------
    def outline(self, c="ink", diag=False):
        """1 px outline around every opaque shape (for sprites on transparent bg)."""
        src = self.im.copy()
        col = rgb(c)
        for y in range(self.h):
            for x in range(self.w):
                if src.getpixel((x, y))[3] > 0:
                    continue
                for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)) + (((1, 1), (-1, 1), (1, -1), (-1, -1)) if diag else ()):
                    nx, ny = x + dx, y + dy
                    if 0 <= nx < self.w and 0 <= ny < self.h and src.getpixel((nx, ny))[3] > 0:
                        self.im.putpixel((x, y), col)
                        break

    def save(self, path):
        path = Path(path)
        path.parent.mkdir(parents=True, exist_ok=True)
        self.im.save(path)
        print("wrote", path.relative_to(ROOT) if ROOT in path.parents else path, f"{self.w}x{self.h}")


def stepped_blob(cv, x, y, w, h, c, a, seed=0):
    """Fog patch: a few stacked translucent rectangles with stepped edges."""
    r = random.Random(seed)
    rows = max(2, h // 8)
    for i in range(rows):
        inset = r.randint(0, w // 5)
        ww = w - inset - r.randint(0, w // 5)
        cv.overlay_rect(x + inset, y + i * (h // rows), max(8, ww), h // rows + 1, c, a)


def circle_points(cx, cy, r, n=32):
    return [(cx + r * math.cos(2 * math.pi * i / n), cy + r * math.sin(2 * math.pi * i / n)) for i in range(n)]
