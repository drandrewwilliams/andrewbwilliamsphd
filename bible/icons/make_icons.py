#!/usr/bin/env python3
"""Generate PNG app icons (no external deps) for the Verse Keeper PWA.

Draws an indigo vertical gradient with a soft cream cross, plus a maskable
variant with extra padding. Run from this directory:  python3 make_icons.py
"""
import struct
import zlib
import os

# Colors (R, G, B)
TOP = (49, 46, 129)      # indigo-900
BOTTOM = (76, 29, 149)   # purple-900
CROSS = (253, 246, 227)  # cream
CROSS_SHADOW = (30, 27, 75)


def lerp(a, b, t):
    return tuple(int(round(a[i] + (b[i] - a[i]) * t)) for i in range(3))


def make_image(size, pad_ratio=0.0):
    """Return a list of (r,g,b) rows for an icon of given size."""
    px = [[(0, 0, 0)] * size for _ in range(size)]
    # background gradient
    for y in range(size):
        color = lerp(TOP, BOTTOM, y / max(1, size - 1))
        for x in range(size):
            px[y][x] = color

    # cross geometry, kept inside a safe zone for maskable icons
    safe = pad_ratio
    inner = 1.0 - 2 * safe

    def rect(x0, y0, x1, y1, color):
        xa, xb = int(x0 * size), int(x1 * size)
        ya, yb = int(y0 * size), int(y1 * size)
        for y in range(max(0, ya), min(size, yb)):
            for x in range(max(0, xa), min(size, xb)):
                px[y][x] = color

    cx = 0.5
    v_w = 0.13 * inner
    h_w = 0.13 * inner
    v_top = safe + 0.14 * inner
    v_bot = safe + 0.90 * inner
    h_y0 = safe + 0.34 * inner
    h_y1 = h_y0 + h_w
    h_x0 = safe + 0.22 * inner
    h_x1 = safe + 0.78 * inner

    # subtle drop shadow
    off = 0.012
    rect(cx - v_w / 2 + off, v_top + off, cx + v_w / 2 + off, v_bot + off, CROSS_SHADOW)
    rect(h_x0 + off, h_y0 + off, h_x1 + off, h_y1 + off, CROSS_SHADOW)
    # cross
    rect(cx - v_w / 2, v_top, cx + v_w / 2, v_bot, CROSS)
    rect(h_x0, h_y0, h_x1, h_y1, CROSS)
    return px


def write_png(path, px):
    size = len(px)
    raw = bytearray()
    for y in range(size):
        raw.append(0)  # filter type 0
        for x in range(size):
            r, g, b = px[y][x]
            raw += bytes((r, g, b))

    def chunk(typ, data):
        c = struct.pack(">I", len(data)) + typ + data
        crc = zlib.crc32(typ + data) & 0xFFFFFFFF
        return c + struct.pack(">I", crc)

    sig = b"\x89PNG\r\n\x1a\n"
    ihdr = struct.pack(">IIBBBBB", size, size, 8, 2, 0, 0, 0)  # 8-bit RGB
    idat = zlib.compress(bytes(raw), 9)
    with open(path, "wb") as f:
        f.write(sig)
        f.write(chunk(b"IHDR", ihdr))
        f.write(chunk(b"IDAT", idat))
        f.write(chunk(b"IEND", b""))


here = os.path.dirname(os.path.abspath(__file__))
for size in (192, 512):
    write_png(os.path.join(here, f"icon-{size}.png"), make_image(size, pad_ratio=0.0))
# maskable with safe padding
for size in (192, 512):
    write_png(os.path.join(here, f"maskable-{size}.png"), make_image(size, pad_ratio=0.14))
# apple touch icon
write_png(os.path.join(here, "apple-touch-icon.png"), make_image(180, pad_ratio=0.06))
# favicon-ish
write_png(os.path.join(here, "icon-32.png"), make_image(32, pad_ratio=0.0))
print("icons generated")
